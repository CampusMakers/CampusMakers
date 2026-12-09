import { badRequest, conflict, notFound, forbidden } from "./httpError.js";
export const activeBooking = status => ["Scheduled", "Confirmed", "Reschedule Requested"].includes(status);
export const bookingRow = row => ({ ...row.data, id: row.id, appointment_id: row.appointment_id, status: row.status, seller: row.seller });
async function lockSeller(client, sellerId, requireActive = true) {
    const { rows: [store] } = await client.query("select id, verified_at, inactive_since from stores where owner_id=$1 for update", [sellerId]);
    if (!store || (requireActive && (!store.verified_at || store.inactive_since))) throw conflict("This seller is not accepting appointments");
}
async function slotById(client, id) {
    const { rows: [slot] } = await client.query("select * from seller_appointments where id=$1", [id]);
    if (!slot) throw notFound("Appointment not found");
    return slot;
}
function assertAvailable(slot, buyerId) {
    if (slot.seller_id === buyerId) throw badRequest("You cannot book your own appointment");
    if (slot.data.status !== "Available" || slot.data.buyer || new Date(slot.data.starts_at) <= new Date()) throw conflict("This time is no longer available. Choose another slot.");
}
async function answerSnapshot(client, slot, answers) {
    const { rows: [preferences] } = await client.query("select data from seller_appointment_preferences where seller_id=$1", [slot.seller_id]);
    const form = preferences?.data.forms?.find(f => f.id === slot.data.form_id);
    if (slot.data.form_id && !form) throw conflict("The appointment form has changed. Refresh and try again.");
    const result = [];
    for (const q of form?.questions || []) {
        const value = answers[q.id]?.trim();
        if (!value) throw badRequest(`Please answer: ${q.label}`);
        if (q.type === "multiple" && !q.options.split(/\r?\n/).map(v=>v.trim()).filter(Boolean).includes(value)) throw badRequest(`Choose a valid option for: ${q.label}`);
        result.push({ id: q.id, question: q.label, answer: value });
    }
    return result;
}
async function writeSlot(client, slot, data) {
    await client.query("update seller_appointments set data=$3, updated_at=now() where id=$1 and seller_id=$2", [slot.id, slot.seller_id, JSON.stringify(data)]);
}
function availableData(data) {
    const { buyer, buyer_id, booking_id, answers, proposed_starts_at, proposed_ends_at, reschedule_reason, cancellation_reason, rejection_reason, ...rest } = data;
    return { ...rest, status: "Available" };
}
async function buyerIdentity(client, buyerId) {
    const { rows: [buyer] } = await client.query("select username from users where id=$1", [buyerId]);
    if (!buyer) throw forbidden("Account not found");
    return `@${buyer.username}`;
}
async function ownedBooking(client, id, buyerId) {
    const { rows: [initial] } = await client.query("select * from appointment_bookings where id=$1 and buyer_id=$2", [id, buyerId]);
    if (!initial) throw notFound("Booking not found");
    // Same seller lock as slot creation/editing: availability cannot change mid-operation.
    await lockSeller(client, initial.seller_id, false);
    const { rows: [booking] } = await client.query("select * from appointment_bookings where id=$1 and buyer_id=$2 for update", [id, buyerId]);
    if (!activeBooking(booking.status)) throw conflict("This booking is already closed");
    if (new Date(booking.data.starts_at) <= new Date()) throw conflict("This appointment has already started");
    return booking;
}
export async function bookSlot(client, { id, buyerId, answers }) {
    const initial = await slotById(client, id);
    await lockSeller(client, initial.seller_id);
    const slot = await slotById(client, id);
    assertAvailable(slot, buyerId);
    const snapshot = { ...slot.data, buyer: await buyerIdentity(client, buyerId), answers: await answerSnapshot(client, slot, answers), status: "Scheduled" };
    const { rows: [booking] } = await client.query("insert into appointment_bookings (appointment_id,seller_id,buyer_id,status,data) values ($1,$2,$3,'Scheduled',$4) returning *", [slot.id, slot.seller_id, buyerId, JSON.stringify(snapshot)]);
    await writeSlot(client, slot, { ...snapshot, booking_id: booking.id, buyer_id: buyerId });
    return bookingRow(booking);
}
export async function cancelBooking(client, { id, buyerId, reason }) {
    const booking = await ownedBooking(client, id, buyerId);
    const slot = await slotById(client, booking.appointment_id);
    const data = { ...booking.data, status: "Cancelled", cancellation_reason: reason };
    const { rows: [saved] } = await client.query("update appointment_bookings set status='Cancelled', data=$3, updated_at=now() where id=$1 and buyer_id=$2 returning *", [id, buyerId, JSON.stringify(data)]);
    await writeSlot(client, slot, availableData(slot.data));
    return bookingRow(saved);
}
export async function rejectBooking(client, { id, sellerId, reason }) {
    await lockSeller(client, sellerId, false);
    const { rows: [booking] } = await client.query("select * from appointment_bookings where id=$1 and seller_id=$2 for update", [id, sellerId]);
    if (!booking) throw notFound("Booking not found");
    if (booking.status !== "Scheduled") throw conflict("Only pending bookings can be rejected");
    const slot = await slotById(client, booking.appointment_id);
    if (String(slot.data.booking_id) !== String(booking.id)) throw conflict("This booking has changed. Refresh and try again.");
    const data = { ...booking.data, status: "Rejected", rejection_reason: reason };
    const { rows: [saved] } = await client.query("update appointment_bookings set status='Rejected', data=$3, updated_at=now() where id=$1 and seller_id=$2 returning *", [id, sellerId, JSON.stringify(data)]);
    await writeSlot(client, slot, availableData(slot.data));
    return bookingRow(saved);
}
export async function cancelSellerBooking(client, { id, sellerId, reason }) {
    await lockSeller(client, sellerId, false);
    const { rows: [booking] } = await client.query("select * from appointment_bookings where id=$1 and seller_id=$2 for update", [id, sellerId]);
    if (!booking) throw notFound("Booking not found");
    if (!activeBooking(booking.status)) throw conflict("This booking is already closed");
    const slot = await slotById(client, booking.appointment_id);
    if (String(slot.data.booking_id) !== String(booking.id)) throw conflict("This booking has changed. Refresh and try again.");
    const data = { ...booking.data, status: "Cancelled", cancellation_reason: reason };
    const { rows: [saved] } = await client.query("update appointment_bookings set status='Cancelled', data=$3, updated_at=now() where id=$1 and seller_id=$2 returning *", [id, sellerId, JSON.stringify(data)]);
    await writeSlot(client, slot, availableData(slot.data));
    return bookingRow(saved);
}
export async function dismissRejectedBooking(client, { id, buyerId }) {
    const { rows: [booking] } = await client.query("select * from appointment_bookings where id=$1 and buyer_id=$2 for update", [id, buyerId]);
    if (!booking) throw notFound("Booking not found");
    if (booking.status !== "Rejected") throw conflict("Only rejected bookings can be removed");
    await client.query("delete from appointment_bookings where id=$1 and buyer_id=$2", [id, buyerId]);
}
export async function rescheduleBooking(client, { id, buyerId, appointmentId, answers, reason }) {
    const booking = await ownedBooking(client, id, buyerId);
    await lockSeller(client, booking.seller_id);
    if (String(booking.appointment_id) === String(appointmentId)) throw badRequest("Choose a different appointment time");
    const target = await slotById(client, appointmentId);
    if (target.seller_id !== booking.seller_id) throw badRequest("Choose a time from the same seller");
    assertAvailable(target, buyerId);
    const old = await slotById(client, booking.appointment_id);
    const data = { ...target.data, status: "Scheduled", buyer: await buyerIdentity(client, buyerId), answers: await answerSnapshot(client, target, answers), reschedule_reason: reason };
    const { rows: [saved] } = await client.query("update appointment_bookings set appointment_id=$3, status='Scheduled', data=$4, updated_at=now() where id=$1 and buyer_id=$2 returning *", [id, buyerId, target.id, JSON.stringify(data)]);
    await writeSlot(client, old, availableData(old.data));
    await writeSlot(client, target, { ...data, booking_id: booking.id, buyer_id: buyerId });
    return bookingRow(saved);
}
export async function respondToReschedule(client, { id, buyerId, accept }) {
    const booking = await ownedBooking(client, id, buyerId);
    if (booking.status !== "Reschedule Requested") throw conflict("There is no pending reschedule request");
    const slot = await slotById(client, booking.appointment_id);
    let data = { ...slot.data };
    if (accept) {
        const start = data.proposed_starts_at, end = data.proposed_ends_at;
        if (!start || !end || new Date(start) <= new Date() || new Date(end) <= new Date(start)) throw conflict("The proposed time is no longer available");
        const { rows } = await client.query("select id from seller_appointments where seller_id=$1 and id<>$2 and data->>'status' not in ('Cancelled','Unavailable') and (data->>'starts_at')::timestamptz < $4::timestamptz and (data->>'ends_at')::timestamptz > $3::timestamptz", [slot.seller_id, slot.id, start, end]);
        if (rows.length) throw conflict("The proposed time overlaps another appointment");
        data.starts_at = start; data.ends_at = end;
    }
    delete data.proposed_starts_at; delete data.proposed_ends_at;
    data.status = "Confirmed";
    await writeSlot(client, slot, data);
    const { rows: [saved] } = await client.query("update appointment_bookings set status='Confirmed', data=$3, updated_at=now() where id=$1 and buyer_id=$2 returning *", [id, buyerId, JSON.stringify(data)]);
    return bookingRow(saved);
}
