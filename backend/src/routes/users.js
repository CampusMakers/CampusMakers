import { Router } from "express";
import { z } from "zod";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../auth.js";
import { many, one, transaction } from "../db/pool.js";
import { badRequest, notFound } from "../lib/httpError.js";
import { id, username, pagination } from "../lib/schemas.js";
import { paginated } from "../lib/sql.js";
import { requireAuth } from "../middleware/session.js";
import validate from "../middleware/validate.js";

const router = Router();

// Submit a problem report from the Settings page.
router.post(
    "/me/reports",
    requireAuth,
    validate({
        body: z.object({
            type: z.enum(["product", "user", "app", "other"]),
            subject: z.string().trim().min(1).max(120),
            description: z.string().trim().min(1).max(2000)
        })
    }),
    async (req, res) => {
        const { type, subject, description } = req.data.body;

        const report = await one(
            `insert into user_reports
                (reporter_id, type, subject, description)
             values ($1, $2, $3, $4)
             returning
                id,
                type,
                subject,
                status,
                created_at as "createdAt"`,
            [req.user.id, type, subject, description]
        );

        res.status(201).json({ data: report });
    }
);

// Save Contact Us requests in the existing admin reports inbox.
router.post(
    "/me/contact",
    requireAuth,
    validate({
        body: z.object({
            topic: z.enum([
                "question",
                "feedback",
                "suggestion",
                "other"
            ]),
            subject: z.string().trim().min(1).max(90),
            message: z.string().trim().min(1).max(2000)
        })
    }),
    async (req, res) => {
        const { topic, subject, message } = req.data.body;
        const contact = await one(
            `insert into user_reports
                (reporter_id, type, subject, description)
             values ($1, 'contact', $2, $3)
             returning
                id,
                type,
                subject,
                status,
                created_at as "createdAt"`,
            [
                req.user.id,
                `Contact (${topic}): ${subject}`,
                message
            ]
        );

        res.status(201).json({ data: contact });
    }
);

const profileSql = (whereColumn, includePrivate) => `
    select
        u.id,
        u.username,
        coalesce(u.display_username, u.username) as "displayUsername",
        u.name,
        u.image,
        u.bio,
        ${includePrivate ? `u.email, u.email_verified as "emailVerified", u.role,` : ""}
        u.created_at as "createdAt",
        case when c.id is null then null
            else json_build_object('id', c.id, 'name', c.name, 'emailDomain', c.email_domain, 'state', c.state) end as campus,
        case when s.id is null then null
            else json_build_object(
                'id', s.id,
                'name', s.name,
                'description', s.description,
                'verified', s.verified_at is not null,
                'active', s.inactive_since is null
                ${includePrivate ? `, 'schoolEmail', s.school_email` : ""}
            ) end as store,
        (select count(*) from follows f where f.followee_id = u.id)::int as "followerCount",
        (select count(*) from follows f where f.follower_id = u.id)::int as "followingCount",
        (select count(*) from posts p where p.author_id = u.id)::int as "postCount",
        ${includePrivate ? "false" : "exists (select 1 from follows f where f.followee_id = u.id and f.follower_id = $2)"} as "isFollowing"
    from users u
    left join campuses c on c.id = u.campus_id
    left join stores s on s.owner_id = u.id
    where ${whereColumn} = $1`;

router.get(
    "/",
    requireAuth,
    validate({
        query: z.object({
            search: z.string().trim().min(1).max(100),
            limit: z.coerce
                .number()
                .int()
                .min(1)
                .max(30)
                .default(8)
        })
    }),
    async (req, res) => {
        const term = req.data.query.search.replace(
            /[\\%_]/g,
            "\\$&"
        );
        const rows = await many(
            `select id, username, name, image from users
        where id <> $1 and username is not null
        and (username ilike $2 or name ilike $2)
        order by username limit $3`,
            [req.user.id, `%${term}%`, req.data.query.limit]
        );
        res.json({ data: rows });
    }
);

router.get(
    "/by-id/:userId/connections",
    validate({
        params: z.object({ userId: z.string().min(1).max(128) })
    }),
    async (req, res) => {
        const userId = req.data.params.userId;
        const profile = await one(
            "select username from users where id=$1",
            [userId]
        );
        if (!profile) throw notFound("User not found");
        const viewingOwnConnections = req.user?.id === userId;
        const following = viewingOwnConnections ? await many(
            `select u.id,u.username,u.name,u.image from follows f join users u on u.id=f.followee_id where f.follower_id=$1 order by f.created_at desc limit 100`,
            [userId]
        ) : [];
        const followers = viewingOwnConnections ? await many(
            `select u.id,u.username,u.name,u.image from follows f join users u on u.id=f.follower_id where f.followee_id=$1 order by f.created_at desc limit 100`,
            [userId]
        ) : [];
        const counts = await one(
            `select (select count(*)::int from follows where follower_id=$1) as "followingCount",
        (select count(*)::int from follows where followee_id=$1) as "followerCount",
        exists(select 1 from follows where follower_id=$2 and followee_id=$1) as "isFollowing"`,
            [userId, req.user?.id ?? null]
        );
        res.json({
            data: {
                profileId: userId,
                username: profile.username,
                following,
                followers,
                ...counts
            }
        });
    }
);

router.get("/me/access", requireAuth, async (req, res) => {
    const access = await one(
        `select u.role,
            case when s.id is null then null else json_build_object(
                'id', s.id,
                'name', s.name,
                'verified', s.verified_at is not null,
                'active', s.inactive_since is null
            ) end as store
         from users u left join stores s on s.owner_id = u.id
         where u.id = $1`,
        [req.user.id]
    );
    res.json({ data: access });
});

router.get("/me", requireAuth, async (req, res) => {
    res.json({
        data: await one(profileSql("u.id", true), [req.user.id])
    });
});

// Get the signed-in user's post and listing comments.
router.get(
    "/me/comments",
    requireAuth,
    validate({
        query: z.object(pagination)
    }),
    async (req, res) => {
        const { limit, offset } = req.data.query;

        const rows = await many(
            `select comments.*,
                count(*) over ()::int as "totalCount"
             from (
                select
                    c.id,
                    c.post_id as "postId",
                    null::bigint as "listingId",
                    c.parent_id as "parentId",
                    c.content,
                    c.created_at as "createdAt",
                    'post'::text as type
                from post_comments c
                where c.author_id = $1

                union all

                select
                    c.id,
                    null::bigint as "postId",
                    c.listing_id as "listingId",
                    c.parent_id as "parentId",
                    c.content,
                    c.created_at as "createdAt",
                    'listing'::text as type
                from listing_comments c
                where c.author_id = $1
             ) comments
             order by
                comments."createdAt" desc,
                comments.id desc,
                comments.type
             limit $2 offset $3`,
            [req.user.id, limit, offset]
        );

        res.json(paginated(rows, { limit, offset }));
    }
);

// Get comments and replies on posts owned by the signed-in user.
router.get(
    "/me/seller-comments",
    requireAuth,
    validate({
        query: z.object(pagination)
    }),
    async (req, res) => {
        const { limit, offset } = req.data.query;

        const rows = await many(
            `select
                c.id,
                c.post_id as "postId",
                c.parent_id as "parentId",
                c.author_id as "authorId",
                c.content,
                c.created_at as "createdAt",
                json_build_object(
                    'id', u.id,
                    'username', u.username,
                    'name', u.name,
                    'image', u.image
                ) as author,
                count(*) over ()::int as "totalCount"
             from post_comments c
             join posts p on p.id = c.post_id
             join users u on u.id = c.author_id
             where p.author_id = $1
               and p.moderation_status = 'approved'
             order by c.created_at desc, c.id desc
             limit $2 offset $3`,
            [req.user.id, limit, offset]
        );

        res.json(paginated(rows, { limit, offset }));
    }
);

// Get approved community posts and product listings liked by the user.
router.get(
    "/me/liked-posts",
    requireAuth,
    validate({ query: z.object(pagination) }),
    async (req, res) => {
        const { limit, offset } = req.data.query;

        const rows = await many(
            `with liked_content as (
                select
                    'post'::text as kind,
                    p.id as "postId",
                    null::bigint as "listingId",
                    p.caption,
                    p.type::text as type,
                    p.media_url as "mediaUrl",
                    p.created_at as "createdAt",
                    u.username as "authorUsername",
                    coalesce((
                        select json_agg(t.name order by t.name)
                        from post_tags pt
                        join tags t on t.id = pt.tag_id
                        where pt.post_id = p.id
                    ), '[]'::json) as tags
                from post_likes pl
                join posts p on p.id = pl.post_id
                join users u on u.id = p.author_id
                where pl.user_id = $1
                  and p.moderation_status = 'approved'

                union all

                select
                    'listing'::text as kind,
                    null::bigint as "postId",
                    l.id as "listingId",
                    l.title as caption,
                    'image'::text as type,
                    (
                        select i.url
                        from listing_images i
                        where i.listing_id = l.id
                        order by i.position, i.id
                        limit 1
                    ) as "mediaUrl",
                    l.created_at as "createdAt",
                    u.username as "authorUsername",
                    coalesce((
                        select json_agg(t.name order by t.name)
                        from listing_tags lt
                        join tags t on t.id = lt.tag_id
                        where lt.listing_id = l.id
                    ), '[]'::json) as tags
                from listing_likes ll
                join listings l on l.id = ll.listing_id
                join stores s on s.id = l.store_id
                join users u on u.id = s.owner_id
                where ll.user_id = $1
                  and l.moderation_status = 'approved'
             )
             select liked_content.*, count(*) over ()::int as "totalCount"
             from liked_content
             order by "createdAt" desc, kind, coalesce("postId", "listingId") desc
             limit $2 offset $3`,
            [req.user.id, limit, offset]
        );

        res.json(paginated(rows, { limit, offset }));
    }
);

// Get product ratings submitted by the signed-in user.
router.get(
    "/me/ratings",
    requireAuth,
    validate({
        query: z.object(pagination)
    }),
    async (req, res) => {
        const { limit, offset } = req.data.query;

        const rows = await many(
            `select
                r.listing_id as "listingId",
                l.title as "listingTitle",
                r.rating,
                count(*) over ()::int as "totalCount"
             from listing_ratings r
             join listings l on l.id = r.listing_id
             where r.user_id = $1
             order by r.listing_id desc
             limit $2 offset $3`,
            [req.user.id, limit, offset]
        );

        res.json(paginated(rows, { limit, offset }));
    }
);

// Get tags followed by the signed-in user.
router.get(
    "/me/followed-tags",
    requireAuth,
    async (req, res) => {
        const rows = await many(
            `select
                t.id,
                t.name
             from user_tag_follows f
             join tags t on t.id = f.tag_id
             where f.user_id = $1
             order by t.name`,
            [req.user.id]
        );

        res.json({ data: rows });
    }
);

// Follow an existing tag using the signed-in account.
router.post(
    "/me/followed-tags",
    requireAuth,
    validate({
        body: z.object({
            name: z.string().trim().min(1).max(40)
        })
    }),
    async (req, res) => {
        const name = req.data.body.name
            .replace(/^#/, "")
            .trim();

        if (!name) {
            throw badRequest("Enter a tag to follow.");
        }

        // Find the tag already used on Campus Makers.
        const tag = await one(
            `select id, name
             from tags
             where lower(name) = lower($1)
             limit 1`,
            [name]
        );

        if (!tag) {
            throw badRequest(
                "Tag not found. Choose an existing Campus Makers tag."
            );
        }

        // Save the follow without creating duplicates.
        await one(
            `insert into user_tag_follows (user_id, tag_id)
             values ($1, $2)
             on conflict (user_id, tag_id) do nothing
             returning tag_id`,
            [req.user.id, tag.id]
        );

        res.json({ data: tag });
    }
);

// Unfollow a tag for the signed-in user.
router.delete(
    "/me/followed-tags/:tagId",
    requireAuth,
    validate({
        params: z.object({
            tagId: id
        })
    }),
    async (req, res) => {
        await one(
            `delete from user_tag_follows
             where user_id = $1
               and tag_id = $2
             returning tag_id`,
            [req.user.id, req.data.params.tagId]
        );

        res.status(204).end();
    }
);

router.patch(
    "/me",
    requireAuth,
    validate({
        body: z
            .object({
                name: z
                    .string()
                    .trim()
                    .min(1)
                    .max(80)
                    .optional(),
                username: username.optional(),
                image: z.url().nullable().optional(),
                bio: z
                    .string()
                    .trim()
                    .max(500)
                    .nullable()
                    .optional(),
                campusId: id.nullable().optional()
            })
            .refine(
                (body) => Object.keys(body).length > 0,
                "Provide at least one field to update"
            )
    }),
    async (req, res) => {
        const body = { ...req.data.body };
        if (body.campusId) {
            const campus = await one(
                "select id from campuses where id = $1",
                [body.campusId]
            );
            if (!campus) throw badRequest("Unknown campus");
        }
        if (body.username === req.user.username)
            delete body.username;
        else if (body.username)
            body.displayUsername = req.body.username
                .trim()
                .replace(/^@/, "");
        await auth.api.updateUser({
            headers: fromNodeHeaders(req.headers),
            body
        });
        res.json({
            data: await one(profileSql("u.id", true), [
                req.user.id
            ])
        });
    }
);

router.delete("/me", requireAuth, async (req, res) => {
    const userId = req.user.id;
    const account = await one(
        "select email from users where id = $1",
        [userId]
    );
    if (!account) throw notFound("User not found");

    await transaction(async (client) => {
        await client.query(
            `update orders set status = 'cancelled', updated_at = now()
                 where status in ('pending', 'scheduled', 'ready')
                 and (buyer_id = $1
                      or store_id in (select id from stores where owner_id = $1))`,
            [userId]
        );

        await client.query(
            "delete from sessions where user_id = $1",
            [userId]
        );
        await client.query(
            "delete from accounts where user_id = $1",
            [userId]
        );
        await client.query(
            "delete from verifications where identifier = $1",
            [account.email]
        );

        await client.query(
            "delete from follows where follower_id = $1 or followee_id = $1",
            [userId]
        );
        await client.query(
            "delete from messages where sender_id = $1 or receiver_id = $1",
            [userId]
        );
        await client.query(
            "delete from post_likes where user_id = $1",
            [userId]
        );
        await client.query(
            "delete from post_comments where author_id = $1",
            [userId]
        );
        await client.query(
            "delete from posts where author_id = $1",
            [userId]
        );
        await client.query(
            "delete from saved_listings where user_id = $1",
            [userId]
        );
        await client.query(
            "delete from listing_ratings where user_id = $1",
            [userId]
        );
        await client.query(
            "delete from listing_likes where user_id = $1",
            [userId]
        );
        await client.query(
            "delete from listing_comments where author_id = $1",
            [userId]
        );
        await client.query(
            "delete from event_rsvps where user_id = $1",
            [userId]
        );
        await client.query(
            "delete from stores where owner_id = $1",
            [userId]
        );
        await client.query("delete from users where id = $1", [
            userId
        ]);
    });

    res.status(204).end();
});

router.get(
    "/:username",
    validate({ params: z.object({ username }) }),
    async (req, res) => {
        const profile = await one(
            profileSql("u.username", false),
            [req.data.params.username, req.user?.id ?? null]
        );
        if (!profile) throw notFound("User not found");
        res.json({ data: profile });
    }
);

export default router;
