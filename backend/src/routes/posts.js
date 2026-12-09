import { Router } from "express";
import { z } from "zod";
import { many, one, transaction } from "../db/pool.js";
import { badRequest, notFound } from "../lib/httpError.js";
import {
    idParam,
    pagination,
    username
} from "../lib/schemas.js";
import { metadataWithR2Urls, toR2MediaUrl } from "../lib/postMedia.js";
import { postSelect } from "../lib/selects.js";
import {
    Params,
    escapeLike,
    paginated,
    whereClause,
    withoutTotal
} from "../lib/sql.js";
import { requireAuth } from "../middleware/session.js";
import validate from "../middleware/validate.js";

const router = Router();

async function validateCollaborators(metadata) {
    const collaborators = metadata?.collaborators;
    if (collaborators === undefined) return;
    if (
        !Array.isArray(collaborators) ||
        collaborators.length > 10 ||
        collaborators.some(
            (name) =>
                typeof name !== "string" ||
                !/^@[a-z0-9._-]+$/i.test(name)
        )
    ) {
        throw badRequest(
            "Choose up to 10 registered collaborators."
        );
    }
    const names = [
        ...new Set(
            collaborators.map((name) =>
                name.slice(1).toLowerCase()
            )
        )
    ];
    if (!names.length) return [];
    const found = await many(
        "select id, username, name, image from users where lower(username) = any($1::text[])",
        [names]
    );
    if (found.length !== names.length)
        throw badRequest(
            "Every collaborator must be a registered Campus Makers user."
        );
    const profiles = new Map(
        found.map((profile) => [
            profile.username.toLowerCase(),
            profile
        ])
    );
    return collaborators.map((collaborator) => {
        const profile = profiles.get(
            collaborator.slice(1).toLowerCase()
        );
        return {
            id: profile.id,
            username: `@${profile.username}`,
            name: profile.name,
            image: profile.image
        };
    });
}

function validatePostMedia(metadata, mediaUrl) {
    const media = metadata?.media;
    if (media === undefined) return;
    if (
        !Array.isArray(media) ||
        media.length > 10 ||
        media.some(
            (item) =>
                !item ||
                !["image", "video"].includes(item.type) ||
                typeof item.url !== "string" ||
                !URL.canParse(item.url) ||
                (item.width !== undefined &&
                    (!Number.isInteger(item.width) ||
                        item.width < 1)) ||
                (item.height !== undefined &&
                    (!Number.isInteger(item.height) ||
                        item.height < 1))
        ) ||
        (media.length > 0 && media[0].url !== mediaUrl)
    ) {
        throw badRequest(
            "Choose up to 10 valid photos or videos."
        );
    }
}

const postTypes = ["image", "video", "text"];

const sorts = {
    recent: "po.created_at desc, po.id desc",
    popular: `"likeCount" desc, po.created_at desc`,
    random: "random()"
};

const getPost = async (postId, viewerId) => {
    const params = new Params();
    const select = postSelect(params, viewerId);
    const post = await one(
        `${select} where po.id = ${params.add(postId)}`,
        params.values
    );
    if (
        !post ||
        (post.isDraft && post.author.id !== viewerId) ||
        (!post.isDraft && post.moderationStatus !== "approved" &&
            post.author.id !== viewerId)
    )
        throw notFound("Post not found");
    return withoutTotal(post);
};

const tagName = z.string().trim().min(1).max(40);

router.get(
    "/",
    validate({
        query: z.object({
            q: z.string().trim().max(100).optional(),
            type: z.enum(postTypes).optional(),
            tag: tagName.optional(),
            author: username.optional(),
            includeOwn: z.stringbool().default(false),
            drafts: z.stringbool().default(false),
            following: z.stringbool().default(false),
            sort: z.enum(Object.keys(sorts)).default("recent"),
            ...pagination
        })
    }),
    async (req, res) => {
        const query = req.data.query;
        if (query.drafts && !req.user) throw badRequest("Sign in to see drafts");
        const params = new Params();
        const select = postSelect(params, req.user?.id);
        const participantId =
            query.drafts
                ? "true"
                : query.includeOwn && req.user
                ? params.add(
                      JSON.stringify([{ id: req.user.id }])
                  )
                : null;
        const conditions = [
            query.drafts
                ? `po.metadata->>'is_draft' = 'true' and po.author_id = ${params.add(req.user.id)}`
                : "po.metadata->>'is_draft' is distinct from 'true'",
            query.includeOwn && req.user
                ? `(po.moderation_status = 'approved'
                    or po.author_id = ${params.add(req.user.id)}
                    or po.metadata->'collaborator_profiles' @> ${participantId}::jsonb)`
                : "po.moderation_status = 'approved'"
        ];

        if (query.q) {
            const like = params.add(`%${escapeLike(query.q)}%`);
            conditions.push(`(
                po.caption ilike ${like}
                or a.username ilike ${like}
                or exists (
                    select 1 from post_tags pt join tags t on t.id = pt.tag_id
                    where pt.post_id = po.id and t.name ilike ${like}
                )
            )`);
        }
        if (query.type)
            conditions.push(
                `po.type = ${params.add(query.type)}`
            );
        if (query.tag) {
            conditions.push(`exists (
                select 1 from post_tags pt join tags t on t.id = pt.tag_id
                where pt.post_id = po.id and lower(t.name) = lower(${params.add(query.tag)})
            )`);
        }
        if (query.author)
            conditions.push(
                `a.username = ${params.add(query.author)}`
            );
        if (query.following) {
            if (!req.user)
                throw badRequest(
                    "Sign in to see posts from people you follow"
                );
            conditions.push(
                `exists (select 1 from follows f where f.followee_id = po.author_id and f.follower_id = ${params.add(req.user.id)})`
            );
        }

        const rows = await many(
            `${select} ${whereClause(conditions)}
             order by po.pinned desc, ${sorts[query.sort]}
             limit ${params.add(query.limit)} offset ${params.add(query.offset)}`,
            params.values
        );
        res.json(paginated(rows, query));
    }
);

router.get(
    "/:id",
    validate({ params: idParam }),
    async (req, res) => {
        res.json({
            data: await getPost(
                req.data.params.id,
                req.user?.id
            )
        });
    }
);

router.get(
    "/:id/suggestions",
    validate({
        params: idParam,
        query: z.object({
            limit: z.coerce
                .number()
                .int()
                .min(1)
                .max(20)
                .default(4)
        })
    }),
    async (req, res) => {
        const postId = req.data.params.id;
        const source = await one(
            "select id, type from posts where id = $1 and moderation_status='approved'",
            [postId]
        );
        if (!source) throw notFound("Post not found");

        const params = new Params();
        const select = postSelect(params, req.user?.id);
        const sourceId = params.add(postId);
        const rows = await many(
            `${select}
             cross join lateral (
                 select
                     (select count(*) from post_tags mine
                      join post_tags theirs on theirs.tag_id = mine.tag_id
                      where mine.post_id = ${sourceId} and theirs.post_id = po.id) * 2
                     + (po.type = ${params.add(source.type)}::post_type)::int as score
             ) relevance
             where po.moderation_status = 'approved' and po.id <> ${sourceId}
             order by relevance.score desc, po.created_at desc
             limit ${params.add(req.data.query.limit)}`,
            params.values
        );
        res.json({ data: rows.map(withoutTotal) });
    }
);

router.post(
    "/",
    requireAuth,
    validate({
        body: z
            .object({
                type: z.enum(postTypes),
                caption: z
                    .string()
                    .trim()
                    .max(2200)
                    .nullable()
                    .optional(),
                mediaUrl: z.url().nullable().optional(),
                metadata: z
                    .record(z.string(), z.unknown())
                    .default({}),
                tags: z.array(tagName).max(10).default([]),
                isDraft: z.boolean().default(false)
            })
            .refine(
                (body) => body.isDraft || body.type === "text" || body.mediaUrl,
                "Image and video posts need a mediaUrl"
            )
            .refine(
                (body) => body.isDraft || body.type !== "text" || body.caption,
                "Text posts need a caption"
            )
    }),
    async (req, res) => {
        const body = req.data.body;
        const collaboratorProfiles = body.isDraft
            ? undefined : await validateCollaborators(body.metadata);
        if (collaboratorProfiles !== undefined)
            body.metadata.collaborator_profiles =
                collaboratorProfiles;
        body.metadata.is_admin_post =
            req.user.role === "admin" &&
            body.metadata.is_admin_post === true &&
            body.metadata.is_event !== true;
        body.metadata.is_draft = body.isDraft;
        body.metadata = metadataWithR2Urls(body.metadata);
        body.mediaUrl = toR2MediaUrl(body.mediaUrl);
        validatePostMedia(body.metadata, body.mediaUrl);
        const tags = [
            ...new Set(body.tags.map((tag) => tag.trim()))
        ];

        const postId = await transaction(async (client) => {
            const created = await client.query(
                `insert into posts (author_id, type, caption, media_url, metadata, moderation_status, announcement, pinned)
                 values ($1, $2, $3, $4, $5, $6, $7, $8)
                 returning id`,
                [
                    req.user.id,
                    body.type,
                    body.caption ?? null,
                    body.type === "text" ? null : body.mediaUrl,
                    JSON.stringify(body.metadata),
                    body.isDraft ? "pending" : req.user.role === "admin"
                        ? "approved"
                        : "pending",
                    !body.isDraft && req.user.role === "admin" &&
                        body.metadata.is_admin_post,
                    !body.isDraft && req.user.role === "admin" &&
                        body.metadata.is_admin_post
                ]
            );
            const newId = created.rows[0].id;
            if (tags.length) {
                await client.query(
                    `insert into tags (name) select unnest($1::text[]) on conflict (name) do nothing`,
                    [tags]
                );
                await client.query(
                    `insert into post_tags (post_id, tag_id)
                     select $1, id from tags where name = any($2::text[])`,
                    [newId, tags]
                );
            }
            return newId;
        });

        res.status(201)
            .location(`/api/posts/${postId}`)
            .json({ data: await getPost(postId, req.user.id) });
    }
);

router.patch(
    "/:id",
    requireAuth,
    validate({
        params: idParam,
        body: z.object({
            type: z.enum(postTypes),
            caption: z.string().trim().max(2200),
            isDraft: z.boolean().default(false),
            mediaUrl: z.url().nullable().optional(),
            tags: z.array(tagName).max(10).optional(),
            metadata: z
                .record(z.string(), z.unknown())
                .default({})
        })
    }),
    async (req, res) => {
        const body = req.data.body;
        if (!body.isDraft && !body.caption)
            throw badRequest("A caption is required");
        const collaboratorProfiles = body.isDraft
            ? undefined : await validateCollaborators(body.metadata);
        if (collaboratorProfiles !== undefined)
            body.metadata.collaborator_profiles =
                collaboratorProfiles;
        body.metadata.is_admin_post =
            req.user.role === "admin" &&
            body.metadata.is_admin_post === true &&
            body.metadata.is_event !== true;
        body.metadata.is_draft = body.isDraft;
        body.metadata = metadataWithR2Urls(body.metadata);
        body.mediaUrl = toR2MediaUrl(body.mediaUrl);
        validatePostMedia(body.metadata, body.mediaUrl);
        if (!body.isDraft && body.type !== "text" && !body.mediaUrl)
            throw badRequest("Media is required");
        const row = await transaction(async (client) => {
            const currentResult = await client.query(
                `select author_id, metadata from posts
                 where id = $1 and (rejection_count < 2 or metadata->>'is_draft' = 'true') for update`,
                [req.data.params.id]
            );
            const currentPost = currentResult.rows[0];
            if (!currentPost) throw notFound("Post not found");
            const currentMetadata = currentPost.metadata || {};
            const isOwner = currentPost.author_id === req.user.id;
            const isEventCollaborator =
                currentMetadata.is_event === true &&
                Array.isArray(
                    currentMetadata.collaborator_profiles
                ) &&
                currentMetadata.collaborator_profiles.some(
                    (profile) =>
                        String(profile.id) ===
                        String(req.user.id)
                );
            if (!isOwner && !isEventCollaborator)
                throw notFound("Post not found");
            if (currentMetadata.is_draft === true && !isOwner)
                throw notFound("Post not found");
            if (!isOwner) {
                body.metadata.collaborators =
                    currentMetadata.collaborators || [];
                body.metadata.collaborator_profiles =
                    currentMetadata.collaborator_profiles || [];
            }
            const result = await client.query(
                `update posts set type=$3, caption=$4, media_url=$5, metadata=$6,
        moderation_status=case when $10 then 'pending' when $8 then 'approved' when $9 then moderation_status when moderation_status='rejected' then 'rejected' else 'pending' end, review_round=review_round+case when $10 or $8 or $9 or moderation_status='rejected' then 0 else 1 end, pinned=case when $10 or $9 then false else $7 end, announcement=case when $10 or $9 then false else $7 end
        where id=$1 and author_id=$2 and (rejection_count < 2 or metadata->>'is_draft' = 'true') returning id`,
                [
                    req.data.params.id,
                    currentPost.author_id,
                    body.type,
                    body.caption,
                    body.mediaUrl ?? null,
                    JSON.stringify(body.metadata),
                    req.user.role === "admin" &&
                        body.metadata.is_admin_post,
                    req.user.role === "admin",
                    body.metadata.is_event === true,
                    body.isDraft
                ]
            );
            const row = result.rows[0];
            if (!row) throw notFound("Post not found");
            if (body.tags) {
                const tags = [...new Set(body.tags)];
                await client.query(
                    "delete from post_tags where post_id=$1",
                    [row.id]
                );
                if (tags.length) {
                    await client.query(
                        "insert into tags (name) select unnest($1::text[]) on conflict (name) do nothing",
                        [tags]
                    );
                    await client.query(
                        "insert into post_tags (post_id, tag_id) select $1, id from tags where name = any($2::text[])",
                        [row.id, tags]
                    );
                }
            }
            return row;
        });
        res.json({ data: await getPost(row.id, req.user.id) });
    }
);

router.delete(
    "/:id",
    requireAuth,
    validate({ params: idParam }),
    async (req, res) => {
        const deleted = await one(
            "delete from posts where id = $1 and author_id = $2 returning id",
            [req.data.params.id, req.user.id]
        );
        if (!deleted) throw notFound("Post not found");
        res.status(204).end();
    }
);

router.post(
    "/:id/resubmit",
    requireAuth,
    validate({
        params: idParam,
        body: z.object({
            explanation: z
                .string()
                .trim()
                .min(
                    1,
                    "Explain why this content should be approved"
                )
                .max(2000)
        })
    }),
    async (req, res) => {
        const row = await one(
            `update posts set moderation_status='pending', review_round=review_round+1, appeal_explanation=$3 where id=$1 and author_id=$2 and moderation_status='rejected' and rejection_count < 2 returning id`,
            [
                req.data.params.id,
                req.user.id,
                req.data.body.explanation
            ]
        );
        if (!row)
            throw badRequest(
                "Only your rejected content with fewer than two rejections can be resubmitted"
            );
        res.json({ data: row });
    }
);

export default router;
