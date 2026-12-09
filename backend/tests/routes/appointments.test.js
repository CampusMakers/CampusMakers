import { test, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
let records, settings, nextId;
async function query(sql, args) {
    if (sql.startsWith("select id from stores"))
        return { rows: [{ id: args[0] }] };
    if (sql.startsWith("select * from seller_appointments"))
        return {
            rows: records.filter((r) => r.seller_id === args[0])
        };
    if (
        sql.startsWith(
            "select data from seller_appointment_preferences"
        )
    )
        return {
            rows: settings[args[0]]
                ? [{ data: settings[args[0]] }]
                : []
        };
    if (
        sql.startsWith(
            "insert into seller_appointment_preferences"
        )
    ) {
        settings[args[0]] = JSON.parse(args[1]);
        return { rows: [{ data: settings[args[0]] }] };
    }
    if (sql.startsWith("insert into seller_appointments")) {
        const row = {
            id: String(nextId++),
            seller_id: args[0],
            data: JSON.parse(args[1])
        };
        records.push(row);
        return { rows: [row] };
    }
    if (sql.startsWith("update seller_appointments")) {
        const row = records.find(
            (r) => r.id === args[0] && r.seller_id === args[1]
        );
        row.data = JSON.parse(args[2]);
        return { rows: [row] };
    }
    throw new Error(`Unhandled SQL: ${sql}`);
}
mock.module("../../src/auth.js", {
    namedExports: { auth: {} }
});
mock.module("../../src/db/pool.js", {
    namedExports: {
        many: async (sql, args) =>
            (await query(sql, args)).rows,
        one: async (sql, args) =>
            sql.includes("from stores")
                ? args[0] === "buyer"
                    ? null
                    : {
                          id: args[0],
                          verifiedAt:
                              args[0] === "unverified"
                                  ? null
                                  : "today"
                      }
                : ((await query(sql, args)).rows[0] ?? null),
        transaction: async (fn) => {
            const snapshot = structuredClone({
                records,
                settings
            });
            try {
                return await fn({ query });
            } catch (e) {
                records = snapshot.records;
                settings = snapshot.settings;
                throw e;
            }
        }
    }
});
const { default: router } =
    await import("../../src/routes/appointments.js");
const app = express();
app.use(express.json());
app.use((req, res, next) => {
    if (req.get("x-user")) req.user = { id: req.get("x-user") };
    next();
});
app.use("/appointments", router);
app.use((err, req, res, next) =>
    res.status(err.status || 500).json({ error: err.message })
);
const preferences = {
    days: [1],
    start: "09:00",
    end: "17:00",
    location: "Campus",
    activeFormId: "form1",
    forms: [
        {
            id: "form1",
            name: "Consultation",
            description: "",
            questions: [
                {
                    id: "q1",
                    label: "What do you need?",
                    type: "short",
                    options: ""
                }
            ]
        }
    ]
};
const slot = {
    title: "Consultation",
    starts_at: "2099-01-05T09:00:00Z",
    ends_at: "2099-01-05T10:00:00Z",
    form_id: "form1",
    payment_method: "in_person",
    price: 12.5,
    time_zone: "America/Los_Angeles"
};
beforeEach(() => {
    records = [];
    settings = { seller: preferences, other: preferences };
    nextId = 1;
});
test("appointment endpoints require a verified seller", async () => {
    await request(app).get("/appointments").expect(401);
    await request(app)
        .get("/appointments")
        .set("x-user", "buyer")
        .expect(403);
    await request(app)
        .get("/appointments")
        .set("x-user", "unverified")
        .expect(403);
});
test("forms and slots survive fresh reads; sellers cannot read or edit another seller's slots", async () => {
    await request(app)
        .put("/appointments/preferences")
        .set("x-user", "seller")
        .send(preferences)
        .expect(200);
    const saved = await request(app)
        .post("/appointments")
        .set("x-user", "seller")
        .send({ slots: [{ ...slot, seller_id: "other" }] })
        .expect(201);
    const id = saved.body.data[0].id;
    const fetched = await request(app)
        .get("/appointments")
        .set("x-user", "seller")
        .expect(200);
    assert.equal(fetched.body.data[0].price, 12.5);
    assert.equal(fetched.body.data[0].seller_id, "seller");
    assert.deepEqual(
        (
            await request(app)
                .get("/appointments")
                .set("x-user", "other")
        ).body.data,
        []
    );
    await request(app)
        .patch(`/appointments/${id}`)
        .set("x-user", "other")
        .send({ title: "Hijack" })
        .expect(404);
    await request(app)
        .patch(`/appointments/${id}`)
        .set("x-user", "seller")
        .send({ status: "Unavailable" })
        .expect(200);
    assert.equal(
        (
            await request(app)
                .get("/appointments")
                .set("x-user", "seller")
        ).body.data[0].status,
        "Unavailable"
    );
});
test("overlapping batch is rejected atomically and existing slots block conflicts", async () => {
    await request(app)
        .post("/appointments")
        .set("x-user", "seller")
        .send({ slots: [slot, slot] })
        .expect(409);
    assert.equal(records.length, 0);
    await request(app)
        .post("/appointments")
        .set("x-user", "seller")
        .send({ slots: [slot] })
        .expect(201);
    await request(app)
        .post("/appointments")
        .set("x-user", "seller")
        .send({ slots: [slot] })
        .expect(409);
    assert.equal(records.length, 1);
});
test("invalid dates, prices, forms and spoofed bookings are rejected", async () => {
    for (const changes of [
        { ends_at: slot.starts_at },
        { price: -1 },
        { form_id: "missing" },
        { buyer: "someone" },
        {
            starts_at: "2000-01-01T09:00:00Z",
            ends_at: "2000-01-01T10:00:00Z"
        }
    ])
        await request(app)
            .post("/appointments")
            .set("x-user", "seller")
            .send({ slots: [{ ...slot, ...changes }] })
            .expect(400);
    assert.equal(records.length, 0);
});
test("booked reschedules preserve original time and cancellations require a reason", async () => {
    records.push({
        id: "1",
        seller_id: "seller",
        data: { ...slot, buyer: "@buyer", status: "Scheduled" }
    });
    await request(app)
        .patch("/appointments/1")
        .set("x-user", "seller")
        .send({ starts_at: "2099-01-05T11:00:00Z" })
        .expect(400);
    await request(app)
        .patch("/appointments/1")
        .set("x-user", "seller")
        .send({ status: "Reschedule Requested" })
        .expect(400);
    await request(app)
        .patch("/appointments/1")
        .set("x-user", "seller")
        .send({
            status: "Reschedule Requested",
            proposed_starts_at: "2099-01-05T11:00:00Z",
            proposed_ends_at: "2099-01-05T12:00:00Z",
            reschedule_reason: "Schedule conflict"
        })
        .expect(200);
    assert.equal(records[0].data.starts_at, slot.starts_at);
    await request(app)
        .patch("/appointments/1")
        .set("x-user", "seller")
        .send({ status: "Cancelled" })
        .expect(400);
    await request(app)
        .patch("/appointments/1")
        .set("x-user", "seller")
        .send({
            status: "Cancelled",
            cancellation_reason: "Unavailable"
        })
        .expect(200);
});
