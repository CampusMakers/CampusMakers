import { test, mock } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
let calls = [];
mock.module("../../src/auth.js", {
    namedExports: { auth: {} }
});
mock.module("../../src/db/pool.js", {
    namedExports: {
        many: async (sql, args) => {
            calls.push({ sql, args });
            return [];
        },
        one: async () => null,
        transaction: async () => {
            throw new Error("Unexpected mutation");
        }
    }
});
const { default: notifications } =
    await import("../../src/routes/notifications.js");
const { default: appointments } =
    await import("../../src/routes/appointments.js");
const app = express();
app.use((req, res, next) => {
    if (req.get("x-user")) req.user = { id: req.get("x-user") };
    next();
});
app.use("/notifications", notifications);
app.use("/appointments", appointments);
app.use((error, req, res, next) =>
    res
        .status(error.status || 500)
        .json({ error: error.message })
);
test("activity endpoints reject guests before querying private activity", async () => {
    calls = [];
    await request(app).get("/notifications").expect(401);
    await request(app)
        .get("/appointments/calendar")
        .expect(401);
    assert.equal(calls.length, 0);
});
test("notifications use the session identity despite a supplied user ID", async () => {
    calls = [];
    await request(app)
        .get("/notifications?userId=other")
        .set("x-user", "buyer")
        .expect(200, { data: [] });
    assert.deepEqual(calls[0].args, ["buyer"]);
});
test("calendar is available to buyers without requiring a seller account", async () => {
    calls = [];
    await request(app)
        .get("/appointments/calendar?userId=other")
        .set("x-user", "buyer")
        .expect(200, { data: [] });
    assert.deepEqual(calls[0].args, ["buyer"]);
});

test("status notifications read immutable history scoped to both participants", async () => {
    calls = [];
    await request(app).get("/notifications").set("x-user", "seller").expect(200);
    assert.match(calls[0].sql, /from status_notifications n where n.buyer_id=\$1 or n.seller_id=\$1/);
    assert.doesNotMatch(calls[0].sql, /from orders|from appointment_bookings/);
    assert.deepEqual(calls[0].args, ["seller"]);
});
