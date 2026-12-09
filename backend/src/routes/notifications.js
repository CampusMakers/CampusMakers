import { Router } from "express";
import { many } from "../db/pool.js";
import { requireAuth } from "../middleware/session.js";
const router = Router();
router.get("/", requireAuth, async (req, res) => {
    const rows = await many(
        `
        select * from (
            select 'like-' || l.post_id || '-' || l.user_id as id, 'Likes' as category,
                u.username || ' liked your post' as title, l.created_at as "createdAt",
                '#explore/post-' || l.post_id as href
            from post_likes l join posts p on p.id=l.post_id join users u on u.id=l.user_id
            where p.author_id=$1 and l.user_id<>$1
            union all
            select 'comment-' || c.id, 'Comments', u.username || ' commented: ' || c.content,
                c.created_at, '#explore/post-' || c.post_id
            from post_comments c join posts p on p.id=c.post_id join users u on u.id=c.author_id
            where p.author_id=$1 and c.author_id<>$1
            union all
            select 'message-' || m.id, 'Messages', u.username || ' sent you a message',
                m.created_at, '#profile/messages/' || u.username
            from messages m join users u on u.id=m.sender_id where m.receiver_id=$1
            union all
            select 'order-' || o.id || '-' || o.status, 'Orders', 'Order #' || o.id || ': ' || o.status,
                o.updated_at, '#profile'
            from orders o join stores s on s.id=o.store_id where o.buyer_id=$1 or s.owner_id=$1
            union all
            select 'booking-' || b.id || '-' || b.status, 'Appointments',
                coalesce(b.data->>'title', 'Appointment') || ': ' || b.status, b.updated_at, '#calendar'
            from appointment_bookings b where b.buyer_id=$1 or b.seller_id=$1
            union all
            select 'report-' || r.id || '-' || r.status, 'Reports',
                r.subject || ': ' || replace(r.status, '_', ' '), r.updated_at, '#notifications'
            from user_reports r where r.reporter_id=$1
        ) activity order by "createdAt" desc, id desc limit 200`,
        [req.user.id]
    );
    res.json({ data: rows });
});
export default router;
