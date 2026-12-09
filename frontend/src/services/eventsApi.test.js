import { test } from "node:test";
import assert from "node:assert/strict";
import { listEvents } from "./eventsApi.js";
test("shared discovery loads beyond 1,000 events across creators without following or owner restrictions", async () => {
    const original = globalThis.fetch;
    const requests = [];
    globalThis.fetch = async (url) => {
        const params = new URL(String(url), "http://localhost")
            .searchParams;
        requests.push(params);
        const offset = Number(params.get("offset"));
        const rows = Array.from(
            {
                length: Math.min(
                    100,
                    Math.max(0, 1101 - offset)
                )
            },
            (_, i) => ({
                id: String(offset + i),
                creator: { id: `creator-${i % 5}` },
                startsAt: "2027-03-01T12:00:00Z"
            })
        );
        return new Response(JSON.stringify({ data: rows }), {
            status: 200
        });
    };
    try {
        const rows = await listEvents();
        assert.equal(rows.length, 1101);
        assert.equal(
            new Set(rows.map((row) => row.creatorId)).size,
            5
        );
        assert.equal(requests.length, 12);
        assert.ok(
            requests.every(
                (params) =>
                    !params.has("mine") &&
                    !params.has("rsvp") &&
                    !params.has("campusId")
            )
        );
    } finally {
        globalThis.fetch = original;
    }
});
