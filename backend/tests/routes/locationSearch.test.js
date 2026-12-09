import { test, mock } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
let queries = [];
mock.module("../../src/auth.js", {
    namedExports: { auth: {} }
});
mock.module("../../src/db/pool.js", {
    namedExports: {
        many: async () => [],
        one: async () => null
    }
});
mock.module("../../src/lib/locationCoordinates.js", {
    namedExports: {
        addressForCoordinates: async () => null,
        ensureLocationCoordinates: async () => new Map()
    }
});
mock.module("../../src/lib/geocode.js", {
    namedExports: {
        geocode: async (query) => {
            queries.push(query);
            return query.q === "Unknown place"
                ? null
                : {
                      latitude: 35.3,
                      longitude: -120.66,
                      displayName: "Campus Library"
                  };
        }
    }
});
const { default: router } =
    await import("../../src/routes/locations.js");
const app = express();
app.use("/locations", router);
app.use((error, req, res, next) =>
    res
        .status(error.status || 500)
        .json({ error: error.message })
);
test("location search accepts public address searches and uses the search route rather than an ID", async () => {
    queries = [];
    const response = await request(app)
        .get("/locations/search?q=Campus%20Library")
        .expect(200);
    assert.equal(response.body.data.latitude, 35.3);
    assert.deepEqual(queries, [{ q: "Campus Library" }]);
});
test("invalid location searches are rejected and missing locations return no match", async () => {
    queries = [];
    await request(app).get("/locations/search?q=x").expect(400);
    assert.equal(queries.length, 0);
    await request(app)
        .get("/locations/search?q=Unknown%20place")
        .expect(200, { data: null });
});
