import { test } from "node:test";
import assert from "node:assert/strict";
import {
    calendarFilters,
    sellerAppointmentFilters,
    appointmentTone,
    matchesCalendarFilter
} from "./calendarFilters.js";
test("events include scheduled content without a separate posts category", () => {
    assert.equal(
        calendarFilters.some(([key]) => key === "posts"),
        false
    );
    assert.equal(
        matchesCalendarFilter({ id: "event" }, "events"),
        true
    );
    assert.equal(
        matchesCalendarFilter(
            { id: "scheduled-event", post: true },
            "events"
        ),
        true
    );
});
test("appointment filters distinguish bookings and followed availability", () => {
    const items = [
        { id: "event" },
        { id: "booking", appointment: true, booked: true },
        { id: "slot", appointment: true, booked: false }
    ];
    const ids = (filter) =>
        items
            .filter((item) =>
                matchesCalendarFilter(item, filter)
            )
            .map((item) => item.id);
    assert.deepEqual(ids("all"), ["event", "booking", "slot"]);
    assert.deepEqual(ids("appointments"), ["booking", "slot"]);
    assert.deepEqual(ids("mine"), ["booking"]);
    assert.deepEqual(ids("following"), ["slot"]);
});

test("seller slots have separate filters from personal bookings and followed availability", () => {
    const items = [
        { id: "available", appointment: true, owned: true },
        {
            id: "customer",
            appointment: true,
            owned: true,
            customerBooked: true
        },
        { id: "personal", appointment: true, booked: true },
        { id: "followed", appointment: true }
    ];
    const ids = (filter) =>
        items
            .filter((item) =>
                matchesCalendarFilter(item, filter)
            )
            .map((item) => item.id);
    assert.deepEqual(ids("seller"), ["available", "customer"]);
    assert.deepEqual(ids("customers"), ["available", "customer"]);
    assert.deepEqual(sellerAppointmentFilters, [["seller", "My seller appointments"]]);
    assert.deepEqual(ids("mine"), ["personal"]);
    assert.deepEqual(ids("following"), ["followed"]);
    assert.equal(ids("appointments").length, 4);
});

test("seller availability, customer bookings, and personal bookings have distinct colors", () => {
    const colors = [
        appointmentTone({ owned: true }),
        appointmentTone({ owned: true, customerBooked: true }),
        appointmentTone({ booked: true }),
        appointmentTone({})
    ];
    assert.equal(new Set(colors).size, 4);
});
