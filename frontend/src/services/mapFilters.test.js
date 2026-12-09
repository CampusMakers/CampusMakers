import { test } from "node:test";
import assert from "node:assert/strict";
import { filterMapEvents } from "./mapFilters.js";
const now = new Date(2027, 0, 10, 12);
const event = (id, day, extra = {}) => ({
    id,
    startsAt: new Date(2027, 0, day, 14),
    hasCoordinates: true,
    lat: 35.3,
    lng: -120.66,
    ...extra
});
test("map time filters and joined events use the event dates and current user's RSVP", () => {
    const events = [
        event("today", 10),
        event("next", 14, { myRsvp: "going" }),
        event("later", 29)
    ];
    const ids = (filter) =>
        filterMapEvents(events, filter, null, now).map(
            (item) => item.id
        );
    assert.deepEqual(ids("today"), ["today"]);
    assert.deepEqual(ids("week"), ["today", "next"]);
    assert.deepEqual(ids("month"), ["today", "next", "later"]);
    assert.deepEqual(ids("going"), ["next"]);
});
test("location search limits events to 5 km and excludes unlocated events", () => {
    const events = [
        event("near", 10),
        event("far", 10, { lat: 36.3 }),
        event("unknown", 10, { hasCoordinates: false })
    ];
    assert.deepEqual(
        filterMapEvents(
            events,
            "all",
            { lat: 35.3, lng: -120.66 },
            now
        ).map((item) => item.id),
        ["near"]
    );
    assert.equal(
        filterMapEvents(events, "all", null, now).length,
        3
    );
});
