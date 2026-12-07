import assert from "node:assert/strict";
import test from "node:test";
import {
    createIndividualSlots,
    datesForStartDate,
    createScheduleSlots,
    maxSlotsForSchedule,
    nearestAvailableSlotStart,
    parseAppointmentPrice,
    suggestSlotStarts,
    validateSlotTimetable
} from "../src/pages/appointmentSlotGeneration.js";

test("changing a start date keeps the new date selected and preserves later batch days", () => {
    const dates = datesForStartDate(
        ["2030-01-07", "2030-01-21"],
        "2030-01-07",
        "2030-01-14"
    );
    assert.deepEqual(dates, ["2030-01-14", "2030-01-21"]);
    const { slots } = createIndividualSlots(
        { ...options, dates, start: "09:00", end: "10:00" },
        [],
        new Date("2029-01-01")
    );
    assert.equal(slots.length, 2);
    assert.deepEqual(
        datesForStartDate([], "", "2030-01-14", [1]),
        ["2030-01-14"]
    );
});

const schedule = {
    days: [1],
    start: "09:00",
    end: "11:00"
};
const options = {
    from: "2030-01-07",
    through: "2030-01-07",
    title: "Office hours",
    duration: 30,
    maxPerDay: 0,
    location: "Library",
    description: "Bring a question",
    form_id: "form-1",
    payment_method: "in_person",
    price: "12.50",
    time_zone: "America/Los_Angeles"
};

test("creates regular-schedule slots with the selected length", () => {
    const { slots, skipped } = createScheduleSlots(
        schedule,
        options,
        [],
        new Date("2029-01-01")
    );
    assert.equal(skipped, 0);
    assert.deepEqual(
        slots.map(
            (slot) =>
                new Date(slot.starts_at).getHours() * 60 +
                new Date(slot.starts_at).getMinutes()
        ),
        [540, 570, 600, 630]
    );
    assert.ok(
        slots.every(
            (slot) =>
                new Date(slot.ends_at) -
                    new Date(slot.starts_at) ===
                30 * 60000
        )
    );
    assert.ok(
        slots.every(
            (slot) => slot.payment_method === "in_person"
        )
    );
    assert.ok(slots.every((slot) => slot.price === 12.5));
});

test("skips conflicts and respects the per-day limit", () => {
    const existing = [
        {
            starts_at: new Date(
                "2030-01-07T09:45:00"
            ).toISOString(),
            ends_at: new Date(
                "2030-01-07T10:15:00"
            ).toISOString(),
            status: "Available"
        }
    ];
    const { slots, skipped } = createScheduleSlots(
        schedule,
        {
            ...options,
            maxPerDay: 2,
            slotStarts: ["09:00", "09:45"]
        },
        existing,
        new Date("2029-01-01")
    );
    assert.equal(slots.length, 1);
    assert.equal(skipped, 1);
});

test("suggests spaced-out times when a daily maximum is selected", () => {
    const fullDay = { ...schedule, end: "17:00" };
    assert.deepEqual(suggestSlotStarts(fullDay, 60, 2), [
        "09:00",
        "16:00"
    ]);
    assert.deepEqual(suggestSlotStarts(fullDay, 60, 1), [
        "12:30"
    ]);
    assert.equal(maxSlotsForSchedule(fullDay, 60), 8);
});

test("N/A fills the day with evenly distributed slots", () => {
    const fullDay = { ...schedule, end: "17:00" };
    const { slots } = createScheduleSlots(
        fullDay,
        { ...options, duration: 60, maxPerDay: 0 },
        [],
        new Date("2029-01-01")
    );
    const starts = slots.map(
        (slot) =>
            new Date(slot.starts_at).getHours() * 60 +
            new Date(slot.starts_at).getMinutes()
    );
    assert.equal(
        starts.length,
        maxSlotsForSchedule(fullDay, 60)
    );
    assert.equal(starts[0], 540);
    assert.equal(starts.at(-1), 960);
    assert.ok(
        starts
            .slice(1)
            .every(
                (start, index) => start - starts[index] >= 60
            )
    );
});

test("uses adjusted timetable times and rejects overlap", () => {
    const adjusted = createScheduleSlots(
        schedule,
        {
            ...options,
            maxPerDay: 2,
            slotStarts: ["09:20", "10:20"]
        },
        [],
        new Date("2029-01-01")
    );
    assert.deepEqual(
        adjusted.slots.map(
            (slot) =>
                new Date(slot.starts_at).getHours() * 60 +
                new Date(slot.starts_at).getMinutes()
        ),
        [560, 620]
    );
    assert.match(
        validateSlotTimetable(schedule, 30, ["09:20", "09:45"]),
        /Move slots apart/
    );
    assert.throws(
        () =>
            createScheduleSlots(
                schedule,
                {
                    ...options,
                    maxPerDay: 2,
                    slotStarts: ["09:20", "09:45"]
                },
                [],
                new Date("2029-01-01")
            ),
        /Move slots apart/
    );
});

test("dragging finds the nearest open space and leaves user-chosen gaps", () => {
    assert.equal(
        nearestAvailableSlotStart(
            schedule,
            30,
            ["09:00", "10:00"],
            0,
            605
        ),
        "10:30"
    );
    assert.equal(
        nearestAvailableSlotStart(
            schedule,
            30,
            ["09:00", "10:00"],
            1,
            635
        ),
        "10:30"
    );
    assert.equal(
        validateSlotTimetable(schedule, 30, ["09:00", "09:35"]),
        ""
    );
});

test("counts existing appointments toward the daily maximum", () => {
    const existing = [
        {
            starts_at: new Date(
                "2030-01-07T14:00:00"
            ).toISOString(),
            ends_at: new Date(
                "2030-01-07T14:30:00"
            ).toISOString(),
            status: "Available"
        }
    ];
    const { slots, skipped } = createScheduleSlots(
        schedule,
        {
            ...options,
            maxPerDay: 2,
            slotStarts: ["09:00", "10:30"]
        },
        existing,
        new Date("2029-01-01")
    );
    assert.equal(slots.length, 1);
    assert.equal(skipped, 1);
});

test("keeps the through-app payment choice on generated slots", () => {
    const { slots } = createScheduleSlots(
        schedule,
        { ...options, payment_method: "in_app", maxPerDay: 1 },
        [],
        new Date("2029-01-01")
    );
    assert.equal(slots[0].payment_method, "in_app");
    assert.equal(slots[0].price, 12.5);
});

test("requires a nonnegative price with at most two decimal places", () => {
    assert.equal(parseAppointmentPrice("0.00"), 0);
    assert.equal(parseAppointmentPrice(".50"), 0.5);
    assert.throws(() => parseAppointmentPrice(""), /price/);
    assert.throws(
        () => parseAppointmentPrice("12.345"),
        /price/
    );
    assert.throws(() => parseAppointmentPrice("-1"), /price/);
});

test("rejects a date range longer than 90 days", () => {
    assert.throws(
        () =>
            createScheduleSlots(
                schedule,
                { ...options, through: "2030-06-01" },
                [],
                new Date("2029-01-01")
            ),
        /up to 90 valid days/
    );
});

test("regular-schedule batches use only selected calendar days", () => {
    const { slots } = createScheduleSlots(
        schedule,
        {
            ...options,
            dates: ["2030-01-07", "2030-01-14"],
            maxPerDay: 1
        },
        [],
        new Date("2029-01-01")
    );
    assert.deepEqual(
        [
            ...new Set(
                slots.map((slot) =>
                    new Date(slot.starts_at).getDate()
                )
            )
        ],
        [7, 14]
    );
});

test("individual batches create the same time on selected days and skip conflicts", () => {
    const existing = [
        {
            starts_at: new Date(
                "2030-01-14T09:00:00"
            ).toISOString(),
            ends_at: new Date(
                "2030-01-14T10:00:00"
            ).toISOString(),
            status: "Available"
        }
    ];
    const result = createIndividualSlots(
        {
            ...options,
            dates: ["2030-01-07", "2030-01-14", "2030-01-15"],
            start: "09:00",
            end: "10:00"
        },
        existing,
        new Date("2029-01-01")
    );
    assert.equal(result.slots.length, 2);
    assert.equal(result.skipped, 1);
    assert.deepEqual(
        result.slots.map((slot) =>
            new Date(slot.starts_at).getDate()
        ),
        [7, 15]
    );
    assert.ok(
        result.slots.every((slot) => slot.price === 12.5)
    );
});
