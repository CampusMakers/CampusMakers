import { test, mock } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
let writes = [];
let parent = { id: 5, author_id: "buyer", parent_id: null };
const comment = { id: 10, author_id: "seller", content: "Thanks", author: { id: "seller", username: "maker" } };
mock.module("../../src/auth.js", { namedExports: { auth: {} } });
mock.module("../../src/db/pool.js", { namedExports: {
    many: async () => [comment],
    one: async (sql, args) => {
        if (sql.includes("join stores")) return args[1] === "seller" ? { id: 1, author_id: "seller" } : null;
        if (sql.includes("select id, author_id, parent_id")) return parent;
        if (sql.startsWith("insert into")) { writes.push(args); return { id: 10 }; }
        if (sql.includes("from posts where") || sql.includes("from listings where")) return { id: 1 };
        if (sql.includes("where c.id")) return comment;
        throw new Error(`Unexpected query: ${sql}`);
    }
} });
const { default: posts } = await import("../../src/routes/postComments.js");
const { default: listings } = await import("../../src/routes/listingActivity.js");
const app = express();
app.use(express.json());
app.use((req, res, next) => { if (req.get("x-user")) req.user = { id: req.get("x-user") }; next(); });
app.use("/posts/:postId/comments", posts);
app.use("/listings/:listingId/activity", listings);
app.use((error, req, res, next) => res.status(error.status || 500).json({ error: error.message }));
for (const path of ["/posts/1/comments", "/listings/1/activity/comments"]) {
    test(`${path}: only the owning seller can reply; buyers can still comment`, async () => {
        parent = { id: 5, author_id: "buyer", parent_id: null };
        writes = [];
        await request(app).post(path).send({ content: "Reply", parentId: 5 }).expect(401);
        for (const user of ["buyer", "other-seller", "admin"]) {
            await request(app).post(path).set("x-user", user).send({ content: "Reply", parentId: 5 }).expect(403);
        }
        assert.equal(writes.length, 0);
        await request(app).post(path).set("x-user", "seller").send({ content: "Thanks", parentId: 5 }).expect(201);
        assert.equal(writes.length, 1);
        await request(app).post(path).set("x-user", "buyer").send({ content: "Question" }).expect(201);
        assert.equal(writes.length, 2);
    });
    test(`${path}: replies must target another person's original comment on this item`, async () => {
        writes = [];
        for (const value of [
            { id: 5, author_id: "seller", parent_id: null },
            { id: 5, author_id: "buyer", parent_id: 2 }
        ]) {
            parent = value;
            await request(app).post(path).set("x-user", "seller").send({ content: "Reply", parentId: 5 }).expect(400);
        }
        parent = null;
        await request(app).post(path).set("x-user", "seller").send({ content: "Reply", parentId: 5 }).expect(404);
        assert.equal(writes.length, 0);
    });
}
