import test from "node:test";
import assert from "node:assert/strict";
import {
    eventDays,
    eventHours,
    eventHoursError
} from "../src/pages/eventSchedule.js";

test("multi-day hours preserve each day's edits across a week boundary", () => {
    const start = "2030-01-05T09:00",
        end = "2030-01-07T17:00";
    const hours = eventHours(start, end, [
        { date: "2030-01-06", start: "11:00", end: "15:00" }
    ]);
    assert.equal(hours.length, 3);
    assert.equal(hours[1].start, "11:00");
    assert.equal(eventHoursError(start, end, hours), "");
});
test("rejects hours outside the event and spans longer than seven calendar days", () => {
    assert.match(
        eventHoursError(
            "2030-01-05T09:00",
            "2030-01-06T17:00",
            [
                {
                    date: "2030-01-05",
                    start: "08:00",
                    end: "12:00"
                }
            ]
        ),
        /within/
    );
    assert.equal(
        eventDays("2030-01-01T09:00", "2030-01-08T17:00")
            .length,
        8
    );
    assert.match(
        eventHoursError(
            "2030-01-01T09:00",
            "2030-01-08T17:00",
            []
        ),
        /seven/
    );
});
test("overnight events split into valid daily blocks", () => {
    const start = "2030-01-05T20:00",
        end = "2030-01-06T02:00";
    const hours = eventHours(start, end);
    assert.deepEqual(
        hours.map(({ start, end }) => [start, end]),
        [
            ["20:00", "23:59"],
            ["00:00", "02:00"]
        ]
    );
    assert.equal(eventHoursError(start, end, hours), "");
});
