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
            select 'status-' || n.id, n.category, n.title,
                n.created_at, n.href
            from status_notifications n where n.buyer_id=$1 or n.seller_id=$1
            union all
            select 'action-order-' || o.id || '-' || o.updated_at::text, 'Orders',
                'Confirmation needed: Order #' || o.id, o.updated_at,
                '#seller-orders/' || o.id
            from orders o join stores s on s.id=o.store_id
            where s.owner_id=$1 and o.status='pending'
            union all
            select 'action-booking-' || b.id || '-' || b.updated_at::text, 'Approvals',
                'Approval needed: ' || coalesce(b.data->>'title', 'Appointment'), b.updated_at,
                '#seller-appointment/' || b.appointment_id || '?date=' || left(b.data->>'starts_at', 10)
            from appointment_bookings b where b.seller_id=$1 and b.status='Scheduled'
            union all
            select 'action-reschedule-' || b.id || '-' || b.updated_at::text, 'Approvals',
                'Confirm reschedule: ' || coalesce(b.data->>'title', 'Appointment'), b.updated_at,
                '#booking/' || b.id
            from appointment_bookings b where b.buyer_id=$1 and b.status='Reschedule Requested'
            union all
            select 'approval-post-' || p.id || '-' || p.review_round, 'Approvals',
                case when p.metadata->>'event_id' is not null then 'Event post' else 'Post' end || ' needs approval: ' || left(coalesce(p.caption, 'New post'), 100),
                p.created_at, '#admin-approvals/posts/' || p.id
            from posts p
            where p.moderation_status='pending' and p.metadata->>'is_draft' is distinct from 'true'
                and exists (select 1 from users where id=$1 and role='admin')
                and not exists (select 1 from moderation_votes v where v.kind='posts' and v.content_id=p.id and v.review_round=p.review_round and v.admin_id=$1)
            union all
            select 'approval-listing-' || l.id || '-' || l.review_round, 'Approvals',
                'Listing needs approval: ' || l.title, l.updated_at, '#admin-approvals/listings/' || l.id
            from listings l
            where l.moderation_status='pending' and not l.is_draft
                and exists (select 1 from users where id=$1 and role='admin')
                and not exists (select 1 from moderation_votes v where v.kind='listings' and v.content_id=l.id and v.review_round=l.review_round and v.admin_id=$1)
            union all
            select 'approval-event-' || e.id || '-' || e.review_round, 'Approvals',
                'Event needs approval: ' || e.title, e.created_at, '#admin-approvals/events/' || e.id
            from events e
            where e.moderation_status='pending'
                and not exists (select 1 from posts p where p.metadata->>'event_id'=e.id::text and p.author_id=e.created_by and p.moderation_status='pending' and p.metadata->>'is_draft' is distinct from 'true')
                and exists (select 1 from users where id=$1 and role='admin')
                and not exists (select 1 from moderation_votes v where v.kind='events' and v.content_id=e.id and v.review_round=e.review_round and v.admin_id=$1)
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
