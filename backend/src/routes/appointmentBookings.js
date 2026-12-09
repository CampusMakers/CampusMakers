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
router.get("/bookings/mine", requireAuth, validate({ query: z.object({ seller: username.optional() }) }), async(req,res) => {
    const rows = await many(`select b.*, json_build_object('username',u.username,'name',s.name) as seller
        from appointment_bookings b join users u on u.id=b.seller_id join stores s on s.owner_id=b.seller_id
        where b.buyer_id=$1 and ($2::text is null or u.username=$2)
        order by (b.status='Cancelled'), (b.data->>'starts_at')::timestamptz`, [req.user.id, req.data.query.seller ?? null]);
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
