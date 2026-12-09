import { z } from "zod";
const rejectionReason = z.enum([
    "Privacy",
    "Safety concerns",
    "Prohibited content",
    "Misleading information",
    "Other"
]);
// Keep existing single-reason clients and stored feedback compatible.
export const rejectionReasonSchema = z
    .union([
        rejectionReason,
        z.array(rejectionReason).min(1).max(5)
    ])
    .transform((value) =>
        Array.isArray(value)
            ? [...new Set(value)].join("; ")
            : value
    );

import { conflict, notFound } from "./httpError.js";

export const reviewKinds = ["posts", "listings", "events"];
export async function reviewContent(
    client,
    { kind, id, adminId, status, reason, description, pinned }
) {
    if (!reviewKinds.includes(kind))
        throw notFound("Content not found");
    const {
        rows: [item]
    } = await client.query(
        `select * from ${kind} where id=$1 for update`,
        [id]
    );
    if (!item) throw notFound("Content not found");
    if (kind === "posts" && item.metadata?.is_draft === true)
        throw conflict("Publish this draft before review");
    if (kind === "events") {
        const linked = await client.query(
            "select id from posts where metadata->>'event_id'=$1::text and author_id=$2 and moderation_status='pending' and metadata->>'is_draft' is distinct from 'true' limit 1",
            [id, item.created_by]
        );
        if (linked.rows.length)
            throw conflict(
                "Review this event through its linked post"
            );
    }
    if (
        item.moderation_status === "approved" &&
        kind === "posts" &&
        pinned !== undefined &&
        status === "approved"
    ) {
        await client.query(
            "update posts set pinned=$2 where id=$1",
            [id, pinned]
        );
        return { id, status: "approved" };
    }
    if (item.moderation_status !== "pending")
        throw conflict(
            "This content is no longer awaiting review"
        );
    const syncEvent = async (nextStatus) => {
        const eventId = item.metadata?.event_id;
        if (kind !== "posts" || !/^\d+$/.test(String(eventId)))
            return;
        await client.query(
            `update events set moderation_status=$3,
            rejection_count=case when $3='rejected' then rejection_count+1 else rejection_count end,
            rejection_reason=case when $3='rejected' then $4 else rejection_reason end,
            rejection_description=case when $3='rejected' then $5 else rejection_description end
            where id=$1 and created_by=$2 and rejection_count < 2`,
            [
                eventId,
                item.author_id,
                nextStatus,
                reason ?? null,
                description ?? null
            ]
        );
    };
    if (status === "rejected") {
        await client.query(
            `update ${kind} set moderation_status='rejected', rejection_count=rejection_count+1, rejection_reason=$2, rejection_description=$3${kind === "posts" ? ", pinned=false" : ""} where id=$1`,
            [id, reason, description]
        );
        await syncEvent("rejected");
        return { id, status: "rejected" };
    }
    await client.query(
        "insert into moderation_votes (kind,content_id,review_round,admin_id) values ($1,$2,$3,$4) on conflict do nothing",
        [kind, id, item.review_round, adminId]
    );
    const {
        rows: [votes]
    } = await client.query(
        "select count(*)::int as count from moderation_votes where kind=$1 and content_id=$2 and review_round=$3",
        [kind, id, item.review_round]
    );
    const requiredApprovals = item.rejection_count > 0 ? 2 : 1;
    const approved = votes.count >= requiredApprovals;
    await client.query(
        `update ${kind} set moderation_status=$2${kind === "posts" ? ", pinned=case when $2='approved' then coalesce($3,pinned) else false end" : ""} where id=$1`,
        kind === "posts"
            ? [
                  id,
                  approved ? "approved" : "pending",
                  pinned ?? null
              ]
            : [id, approved ? "approved" : "pending"]
    );
    await syncEvent(approved ? "approved" : "pending");
    return {
        id,
        status: approved ? "approved" : "pending",
        approvalCount: votes.count,
        requiredApprovals
    };
}
