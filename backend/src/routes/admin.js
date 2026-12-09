import adminMembers from "./adminMembers.js";
import { Router } from "express";
import { z } from "zod";
import { many, one, transaction } from "../db/pool.js";
import { requireAdmin } from "../middleware/session.js";
import validate from "../middleware/validate.js";
import { badRequest, notFound } from "../lib/httpError.js";
import { id } from "../lib/schemas.js";
import {
    reviewContent,
    rejectionReasonSchema
} from "../lib/moderation.js";
const router = Router();
router.use(requireAdmin);
router.use("/members", adminMembers);
// Hide resolved and dismissed tickets; retain their database records.
router.get("/reports", async (req, res) => {
    const reports = await many(
        `select
            r.id,
            r.type,
            r.subject,
            r.description,
            r.status,
            r.created_at as "createdAt",
            r.updated_at as "updatedAt",
            u.username as "reporterUsername"
         from user_reports r
         left join users u on u.id = r.reporter_id
         where r.status not in ('resolved', 'dismissed')
         order by r.created_at desc, r.id desc
         limit 100`
    );

    res.json({ data: reports });
});

// Allow admins to update a problem report's status.
router.patch(
    "/reports/:id",
    validate({
        params: z.object({ id }),
        body: z.object({
            status: z.enum([
                "open",
                "in_review",
                "resolved",
                "dismissed"
            ])
        })
    }),
    async (req, res) => {
        const { id: reportId } = req.data.params;
        const { status } = req.data.body;

        const report = await one(
            `update user_reports
             set status = $2,
                 updated_at = now()
             where id = $1
             returning
                 id,
                 type,
                 subject,
                 status,
                 updated_at as "updatedAt"`,
            [reportId, status]
        );

        if (!report) {
            throw notFound("Report not found");
        }

        res.json({ data: report });
    }
);
router.get("/queue", validate({ query: z.object({ targetId: id.optional() }) }), async (req, res) => {
    const targetId = req.data.query.targetId ?? null;
    const posts =
        await many(`select p.id, p.caption, p.media_url as "mediaUrl", p.type, p.metadata,
        p.moderation_status as status, p.rejection_count as "rejectionCount", p.rejection_reason as "rejectionReason", p.rejection_description as "rejectionDescription", p.appeal_explanation as "appealExplanation", p.pinned, p.announcement, u.username,
        (select count(*)::int from moderation_votes v where v.kind='posts' and v.content_id=p.id and v.review_round=p.review_round) as "approvalCount"
        from posts p join users u on u.id=p.author_id
        where p.moderation_status='pending' and p.metadata->>'is_draft' is distinct from 'true'
        order by (p.id=$1::bigint) desc nulls last, p.created_at desc limit 100`, [targetId]);
    const listings =
        await many(`select l.id, l.title, l.description, l.price,
        l.moderation_status as status, l.rejection_count as "rejectionCount", l.rejection_reason as "rejectionReason", l.rejection_description as "rejectionDescription", l.appeal_explanation as "appealExplanation", u.username,
        (select count(*)::int from moderation_votes v where v.kind='listings' and v.content_id=l.id and v.review_round=l.review_round) as "approvalCount",
        (select url from listing_images where listing_id=l.id order by position limit 1) as image
        from listings l join stores s on s.id=l.store_id join users u on u.id=s.owner_id
        where l.moderation_status='pending' and not l.is_draft order by (l.id=$1::bigint) desc nulls last, l.created_at limit 100`, [targetId]);
    const events =
        await many(`select e.id, e.title, e.description, e.moderation_status as status, e.rejection_count as "rejectionCount", e.rejection_reason as "rejectionReason", e.rejection_description as "rejectionDescription", e.appeal_explanation as "appealExplanation", u.username,
      (select count(*)::int from moderation_votes v where v.kind='events' and v.content_id=e.id and v.review_round=e.review_round) as "approvalCount"
      from events e left join users u on u.id=e.created_by where e.moderation_status='pending' and not exists (select 1 from posts p where p.metadata->>'event_id'=e.id::text and p.author_id=e.created_by and p.moderation_status='pending' and p.metadata->>'is_draft' is distinct from 'true') order by (e.id=$1::bigint) desc nulls last, e.created_at`, [targetId]);
    const counts = await one(
        `select (select count(*) from posts where moderation_status='pending' and metadata->>'is_draft' is distinct from 'true') + (select count(*) from listings where moderation_status='pending' and not is_draft) + (select count(*) from events e where moderation_status='pending' and not exists (select 1 from posts p where p.metadata->>'event_id'=e.id::text and p.author_id=e.created_by and p.moderation_status='pending' and p.metadata->>'is_draft' is distinct from 'true')) as total`
    );
    res.json({
        data: {
            posts,
            listings,
            events,
            pendingCount: Number(counts.total)
        }
    });
});
router.patch(
    "/posts/:id/pin",
    validate({
        params: z.object({ id }),
        body: z.object({ pinned: z.boolean() })
    }),
    async (req, res) => {
        const row = await one(
            "update posts set pinned=$2 where id=$1 and moderation_status='approved' and metadata->>'is_draft' is distinct from 'true' returning id, pinned",
            [req.data.params.id, req.data.body.pinned]
        );
        if (!row)
            throw badRequest(
                "Only approved posts or event posts can be pinned"
            );
        res.json({ data: row });
    }
);
router.patch(
    "/:kind/:id",
    validate({
        params: z.object({
            kind: z.enum(["posts", "listings", "events"]),
            id
        }),
        body: z
            .object({
                status: z.enum(["approved", "rejected"]),
                pinned: z.boolean().optional(),
                reason: rejectionReasonSchema.optional(),
                description: z
                    .string()
                    .trim()
                    .min(1)
                    .max(2000)
                    .optional()
            })
            .refine(
                (body) =>
                    body.status !== "rejected" ||
                    (body.reason && body.description),
                "Choose at least one rejection reason and provide an explanation"
            )
    }),
    async (req, res) => {
        const { kind, id } = req.data.params;
        const row = await transaction((client) =>
            reviewContent(client, {
                kind,
                id,
                adminId: req.user.id,
                ...req.data.body
            })
        );
        res.json({ data: row });
    }
);
router.post(
    "/announcements",
    validate({
        body: z.object({
            caption: z.string().trim().min(1).max(2200),
            pinned: z.boolean().default(true)
        })
    }),
    async (req, res) => {
        const row = await one(
            `insert into posts (author_id, type, caption, moderation_status, announcement, pinned)
        values ($1, 'text', $2, 'approved', true, $3) returning id`,
            [
                req.user.id,
                req.data.body.caption,
                req.data.body.pinned
            ]
        );
        res.status(201).json({ data: row });
    }
);
export default router;
