import { test, mock } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
let calls = [],
    oneResult = null;
mock.module("../../src/auth.js", {
    namedExports: { auth: {} }
});
mock.module("../../src/db/pool.js", {
    namedExports: {
        many: async (sql, args) => {
            calls.push({ sql, args });
            return [
                {
                    id: 1,
                    name: "Ideas",
                    posts: [{ id: 42, kind: "posts" }],
                    listings: []
                }
            ];
        },
        one: async (sql, args) => {
            calls.push({ sql, args });
            return oneResult;
        }
    }
});
const { default: router } =
    await import("../../src/routes/savedFolders.js");
const app = express();
app.use(express.json());
app.use((req, res, next) => {
    if (req.get("x-user")) req.user = { id: req.get("x-user") };
    next();
});
app.use("/folders", router);
app.use((error, req, res, next) =>
    res
        .status(error.status || 500)
        .json({ error: error.message })
);
test("folder access requires authentication", async () => {
    calls = [];
    await request(app).get("/folders").expect(401);
    await request(app)
        .post("/folders")
        .send({ name: "Ideas" })
        .expect(401);
    assert.equal(calls.length, 0);
});
test("folder list uses the session owner and returns membership", async () => {
    calls = [];
    const response = await request(app)
        .get("/folders?userId=bob")
        .set("x-user", "alice")
        .expect(200);
    assert.deepEqual(calls[0].args, ["alice"]);
    assert.deepEqual(response.body.data[0].items, [
        { id: 42, kind: "posts" }
    ]);
});
test("folder names are validated and trimmed", async () => {
    calls = [];
    oneResult = { id: 1, name: "Ideas" };
    await request(app)
        .post("/folders")
        .set("x-user", "alice")
        .send({ name: "  " })
        .expect(400);
    assert.equal(calls.length, 0);
    await request(app)
        .post("/folders")
        .set("x-user", "alice")
        .send({ name: " Ideas " })
        .expect(201);
    assert.deepEqual(calls[0].args, ["alice", "Ideas"]);
});
test("folder membership and deletion stay scoped to the session user", async () => {
    calls = [];
    oneResult = null;
    await request(app)
        .put("/folders/2/items")
        .set("x-user", "alice")
        .send({ kind: "posts", itemId: 42, userId: "bob" })
        .expect(404);
    assert.deepEqual(calls[0].args, [2, "alice", 42]);
    await request(app)
        .delete("/folders/2")
        .set("x-user", "alice")
        .expect(404);
    assert.deepEqual(calls[1].args, [2, "alice"]);
    calls = [];
    await request(app)
        .put("/folders/2/items")
        .set("x-user", "alice")
        .send({ kind: "users", itemId: 42 })
        .expect(400);
    assert.equal(calls.length, 0);
});
