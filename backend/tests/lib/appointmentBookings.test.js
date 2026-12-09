import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { cancelSellerBooking, dismissRejectedBooking, rejectBooking } from "../../src/lib/appointmentBookings.js";

function bookingClient(status = "Scheduled") {
    const booking = {
        id: 7,
        appointment_id: 12,
        seller_id: "seller",
        buyer_id: "buyer",
        status,
        data: { title: "Consultation", starts_at: "2027-01-01T18:00:00Z", status }
    };
    const slot = { id: 12, seller_id: "seller", data: { ...booking.data, buyer: "@buyer", buyer_id: "buyer", booking_id: 7 } };
    const writes = [];
    return {
        writes,
        async query(sql, params) {
            if (sql.startsWith("select id, verified_at")) return { rows: [{ id: 1 }] };
            if (sql.startsWith("select * from appointment_bookings")) return { rows: [booking] };
            if (sql.startsWith("select * from seller_appointments")) return { rows: [slot] };
            writes.push({ sql, params });
            if (sql.startsWith("update appointment_bookings")) return { rows: [{ ...booking, status: JSON.parse(params[2]).status, data: JSON.parse(params[2]) }] };
            return { rows: [] };
        }
    };
}

describe("appointment rejection", () => {
    it("saves the reason and releases the slot", async () => {
        const client = bookingClient();
        const result = await rejectBooking(client, { id: 7, sellerId: "seller", reason: "Unavailable that day" });
        assert.equal(result.status, "Rejected");
        assert.equal(result.rejection_reason, "Unavailable that day");
        const slotWrite = client.writes.find(({ sql }) => sql.startsWith("update seller_appointments"));
        const available = JSON.parse(slotWrite.params[2]);
        assert.equal(available.status, "Available");
        assert.equal(available.booking_id, undefined);
        assert.equal(available.buyer, undefined);
    });

    it("only dismisses rejected bookings", async () => {
        const rejected = bookingClient("Rejected");
        await dismissRejectedBooking(rejected, { id: 7, buyerId: "buyer" });
        assert.ok(rejected.writes.some(({ sql }) => sql.startsWith("delete from appointment_bookings")));
        const scheduled = bookingClient();
        await assert.rejects(dismissRejectedBooking(scheduled, { id: 7, buyerId: "buyer" }), { status: 409 });
        assert.equal(scheduled.writes.length, 0);
    });
    it("seller cancellation preserves the reason and releases the slot", async () => {
        const client = bookingClient("Confirmed");
        const result = await cancelSellerBooking(client, { id: 7, sellerId: "seller", reason: "Schedule conflict" });
        assert.equal(result.status, "Cancelled");
        assert.equal(result.cancellation_reason, "Schedule conflict");
        const slotWrite = client.writes.find(({ sql }) => sql.startsWith("update seller_appointments"));
        assert.equal(JSON.parse(slotWrite.params[2]).status, "Available");
    });
});
