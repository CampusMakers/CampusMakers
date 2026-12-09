import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarEventDays } from "./calendarEventDays.js";
const day = (number) => new Date(2027, 2, number);
const dates = [day(1), day(2), day(3), day(4)];
test("multi-day events occupy every overlapping day, including when they start in the previous month", () => {
    assert.deepEqual(
        calendarEventDays(
            {
                startsAt: new Date(2027, 1, 28, 12),
                endsAt: new Date(2027, 2, 3, 12)
            },
            dates,
            day(1)
        ),
        ["2027-03-01", "2027-03-02", "2027-03-03"]
    );
});
test("midnight endings and finished events do not occupy an extra day", () => {
    assert.deepEqual(
        calendarEventDays(
            { startsAt: day(1), endsAt: day(3) },
            dates,
            day(1)
        ),
        ["2027-03-01", "2027-03-02"]
    );
    assert.deepEqual(
        calendarEventDays(
            { startsAt: day(1), endsAt: day(2) },
            dates,
            day(3)
        ),
        []
    );
});
