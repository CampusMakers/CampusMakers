import { test, mock } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";

let inserted;
mock.module("../../src/auth.js", { namedExports: { auth: {} } });
mock.module("../../src/db/pool.js", { namedExports: {
    many: async () => [],
    one: async () => ({
        id: 1, author: { id: "creator" },
        moderationStatus: inserted[5],
        isDraft: JSON.parse(inserted[4]).is_draft
    }),
    transaction: async (fn) => fn({ query: async (sql, args) => {
        if (sql.includes("insert into posts")) inserted = args;
        return { rows: [{ id: 1 }] };
    } })
} });
const { default: posts } = await import("../../src/routes/posts.js");
const app = express();
app.use(express.json());
app.use((req, res, next) => {
    req.user = { id: "creator", role: req.get("x-role") || "user" };
    next();
});
app.use("/posts", posts);
app.use((error, req, res, next) => res.status(error.status || 500).json({ error: error.message }));

for (const role of ["user", "admin"]) {
    for (const isEvent of [false, true]) {
        test(`${role} ${isEvent ? "event post" : "post"} requires approval`, async () => {
            await request(app).post("/posts").set("x-role", role).send({
                type: "text", caption: "New campus content", metadata: { is_event: isEvent }
            }).expect(201);
            assert.equal(inserted[5], "pending");
        });
    }
}
test("claiming to be an admin announcement cannot bypass approval", async () => {
    await request(app).post("/posts").send({
        type: "text", caption: "Announcement", metadata: { is_admin_post: true }
    }).expect(201);
    assert.equal(inserted[5], "pending");
});
test("explicit admin announcements remain publishable by admins", async () => {
    await request(app).post("/posts").set("x-role", "admin").send({
        type: "text", caption: "Official announcement", metadata: { is_admin_post: true }
    }).expect(201);
    assert.equal(inserted[5], "approved");
});
