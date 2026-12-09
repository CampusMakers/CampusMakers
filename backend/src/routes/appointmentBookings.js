import { Router } from "express";
import { z } from "zod";
import { many, transaction } from "../db/pool.js";
import { requireAuth, requireSeller } from "../middleware/session.js";
import validate from "../middleware/validate.js";
import { id, idParam, username } from "../lib/schemas.js";
import { bookSlot, cancelBooking, cancelSellerBooking, rescheduleBooking, respondToReschedule, rejectBooking, dismissRejectedBooking, bookingRow } from "../lib/appointmentBookings.js";
const router = Router();
const answers = z.record(z.string().max(120), z.string().trim().max(4000)).default({});
const reason = z.string().trim().min(1).max(2000);
// Followed availability is public. Buyer and seller booking details are scoped to the session.
router.get("/calendar", requireAuth, async (req, res) => {
    const rows = await many(`
        select 'slot-' || a.id as id, a.data->>'title' as title,
            a.data->>'starts_at' as starts_at, a.data->>'ends_at' as ends_at,
            a.data->>'location' as location, u.username, false as booked, false as owned, false as "customerBooked",
            null::text as buyer, a.data->>'status' as status
        from seller_appointments a join users u on u.id=a.seller_id
        join stores s on s.owner_id=a.seller_id
        where a.seller_id<>$1 and exists (select 1 from follows f where f.follower_id=$1 and f.followee_id=a.seller_id)
        and s.verified_at is not null and s.inactive_since is null
        and a.data->>'status'='Available' and coalesce(a.data->>'buyer','')=''
        and (a.data->>'starts_at')::timestamptz > now()
        union all
        select 'booking-' || b.id, b.data->>'title', b.data->>'starts_at',
            b.data->>'ends_at', b.data->>'location', u.username, true, false, false, null::text, b.status
        from appointment_bookings b join users u on u.id=b.seller_id
        where b.buyer_id=$1 and b.status in ('Scheduled','Confirmed','Reschedule Requested')
        and (b.data->>'starts_at')::timestamptz > now()
        union all
        select 'owned-' || a.id, a.data->>'title', a.data->>'starts_at',
            a.data->>'ends_at', a.data->>'location', u.username, false, true,
            a.data->>'status' in ('Scheduled','Confirmed','Reschedule Requested'),
            a.data->>'buyer', a.data->>'status'
        from seller_appointments a join users u on u.id=a.seller_id
        where a.seller_id=$1 and a.data->>'status' in ('Available','Scheduled','Confirmed','Reschedule Requested')
        and (a.data->>'starts_at')::timestamptz > now()
    `, [req.user.id]);
    res.json({ data: rows });
});
router.get("/bookings/mine", requireAuth, validate({ query: z.object({ seller: username.optional() }) }), async(req,res) => {
    const rows = await many(`select b.*, json_build_object('username',u.username,'name',s.name) as seller
        from appointment_bookings b join users u on u.id=b.seller_id join stores s on s.owner_id=b.seller_id
        where b.buyer_id=$1 and ($2::text is null or u.username=$2)
        order by (b.status='Cancelled'), (b.data->>'starts_at')::timestamptz`, [req.user.id, req.data.query.seller ?? null]);
    res.json({ data: rows.map(bookingRow) });
});
router.get("/bookings/seller/cancelled", requireSeller, async (req, res) => {
    const rows = await many(`select * from appointment_bookings
        where seller_id=$1 and status='Cancelled'
        order by updated_at desc limit 100`, [req.user.id]);
    res.json({ data: rows.map(bookingRow) });
});
router.post("/:id/book", requireAuth, validate({ params: idParam, body: z.object({ answers }) }), async(req,res) => {
    const data = await transaction(client => bookSlot(client, { id: req.data.params.id, buyerId: req.user.id, ...req.data.body }));
    res.status(201).json({ data });
});
router.post("/bookings/:id/reject", requireSeller, validate({ params: idParam, body: z.object({ reason }) }), async(req,res) => {
    res.json({ data: await transaction(client => rejectBooking(client, { id: req.data.params.id, sellerId: req.user.id, reason: req.data.body.reason })) });
});
router.post("/bookings/:id/seller-cancel", requireSeller, validate({ params: idParam, body: z.object({ reason }) }), async(req,res) => {
    res.json({ data: await transaction(client => cancelSellerBooking(client, { id: req.data.params.id, sellerId: req.user.id, reason: req.data.body.reason })) });
});
router.delete("/bookings/:id", requireAuth, validate({ params: idParam }), async(req,res) => {
    await transaction(client => dismissRejectedBooking(client, { id: req.data.params.id, buyerId: req.user.id }));
    res.status(204).end();
});
router.post("/bookings/:id/cancel", requireAuth, validate({ params: idParam, body: z.object({ reason }) }), async(req,res) => {
    res.json({ data: await transaction(client => cancelBooking(client, { id: req.data.params.id, buyerId: req.user.id, ...req.data.body })) });
});
router.post("/bookings/:id/reschedule", requireAuth, validate({ params: idParam, body: z.object({ appointmentId: id, answers, reason }) }), async(req,res) => {
    res.json({ data: await transaction(client => rescheduleBooking(client, { id: req.data.params.id, buyerId: req.user.id, ...req.data.body })) });
});
router.post("/bookings/:id/respond", requireAuth, validate({ params: idParam, body: z.object({ accept: z.boolean() }) }), async(req,res) => {
    res.json({ data: await transaction(client => respondToReschedule(client, { id: req.data.params.id, buyerId: req.user.id, ...req.data.body })) });
});
export default router;
