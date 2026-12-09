import { test, mock } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";

const people = [
    { id: "alice", username: "alice", name: "Alice", image: "alice.jpg" },
    { id: "bob", username: "bob", name: "Bob", image: "bob.jpg" }
];
const follows = new Set(["alice:bob"]);

mock.module("../../src/auth.js", { namedExports: { auth: {} } });
mock.module("../../src/db/pool.js", {
    namedExports: {
        many: async (sql, [userId]) => {
            const following = sql.includes("f.follower_id=$1");
            return [...follows].map((entry) => entry.split(":"))
                .filter(([follower, followee]) => (following ? follower : followee) === userId)
                .map(([follower, followee]) => people.find((person) => person.id === (following ? followee : follower)));
        },
        one: async (sql, args) => {
            if (sql.startsWith("select username from users")) return people.find((person) => person.id === args[0]) ?? null;
            if (sql.includes('as "followingCount"')) {
                const [profileId, viewerId] = args;
                return {
                    followingCount: [...follows].filter((entry) => entry.startsWith(`${profileId}:`)).length,
                    followerCount: [...follows].filter((entry) => entry.endsWith(`:${profileId}`)).length,
                    isFollowing: follows.has(`${viewerId}:${profileId}`)
                };
            }
            return null;
        },
        transaction: async () => { throw new Error("Unexpected mutation"); }
    }
});

const { default: users } = await import("../../src/routes/users.js");
const app = express();
app.use((req, res, next) => { if (req.get("x-user")) req.user = { id: req.get("x-user") }; next(); });
app.use("/users", users);
app.use((error, req, res, next) => res.status(error.status || 500).json({ error: error.message }));

test("own follow lists resolve people and preserve their counts", async () => {
    const { body } = await request(app).get("/users/by-id/alice/connections").set("x-user", "alice").expect(200);
    assert.deepEqual(body.data.following, [people[1]]);
    assert.deepEqual(body.data.followers, []);
    assert.equal(body.data.followingCount, 1);
    assert.equal(body.data.followerCount, 0);
});

test("other profiles hide lists while retaining accurate counts", async () => {
    const { body } = await request(app).get("/users/by-id/bob/connections").set("x-user", "alice").expect(200);
    assert.deepEqual(body.data.following, []);
    assert.deepEqual(body.data.followers, []);
    assert.equal(body.data.followingCount, 0);
    assert.equal(body.data.followerCount, 1);
    assert.equal(body.data.isFollowing, true);
});
