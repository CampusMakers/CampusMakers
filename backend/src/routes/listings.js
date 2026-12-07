import { Router } from "express";
import { z } from "zod";
import { many, one, transaction } from "../db/pool.js";
import {
    badRequest,
    forbidden,
    notFound
} from "../lib/httpError.js";
import {
    id,
    idParam,
    money,
    pagination
} from "../lib/schemas.js";
import {
    activeListing,
    listingSelect
} from "../lib/selects.js";
import {
    Params,
    escapeLike,
    paginated,
    whereClause,
    withoutTotal
} from "../lib/sql.js";
import { requireSeller } from "../middleware/session.js";
import validate from "../middleware/validate.js";

const router = Router();

const listingTypes = [
    "product",
    "commission",
    "service",
    "digital"
];

const draftDetailsSchema = z
    .object({
        condition: z
            .enum(["New", "Like New", "Good", "Fair"])
            .optional(),
        color: z.string().trim().max(100).optional(),
        pickupLocation: z.string().trim().max(150).optional(),
        maxPerOrder: z
            .number()
            .int()
            .min(0)
            .max(1000)
            .optional()
    })
    .strict();

const sorts = {
    recent: "l.created_at desc, l.id desc",
    price_asc: "coalesce(l.sale_price,l.price) asc, l.id desc",
    price_desc: "coalesce(l.sale_price,l.price) desc, l.id desc"
};

export const getListing = async (listingId, viewerId) => {
    const params = new Params();
    const select = listingSelect(params, viewerId);
    return withoutTotal(
        await one(
            `${select} where l.id = ${params.add(listingId)}`,
            params.values
        )
    );
};

const assertCategory = async (categoryId) => {
    if (
        categoryId &&
        !(await one("select id from categories where id = $1", [
            categoryId
        ]))
    ) {
        throw badRequest("Unknown category");
    }
};

const assertOwnership = async (listingId, storeId) => {
    const listing = await one(
        "select store_id from listings where id = $1",
        [listingId]
    );
    if (!listing) throw notFound("Listing not found");
    if (listing.store_id !== storeId)
        throw forbidden("You do not own this listing");
};

router.get(
    "/",
    validate({
        query: z.object({
            q: z.string().trim().max(100).optional(),
            categoryId: id.optional(),
            storeId: id.optional(),
            campusId: id.optional(),
            type: z.enum(listingTypes).optional(),
            minPrice: money.optional(),
            maxPrice: money.optional(),
            status: z.enum(["active", "all"]).default("active"),
            sort: z.enum(Object.keys(sorts)).default("recent"),
            ...pagination
        })
    }),
    async (req, res) => {
        const query = req.data.query;
        const params = new Params();
        const select = listingSelect(params, req.user?.id);
        const conditions = [];

        const ownsStore =
            query.storeId &&
            req.user &&
            (await one(
                "select 1 from stores where id = $1 and owner_id = $2",
                [query.storeId, req.user.id]
            ));
        if (query.status === "active" || !ownsStore)
            conditions.push(activeListing);

        if (query.q) {
            const like = params.add(`%${escapeLike(query.q)}%`);
            conditions.push(
                `(l.title ilike ${like} or l.description ilike ${like} or s.name ilike ${like})`
            );
        }
        if (query.categoryId)
            conditions.push(
                `l.category_id = ${params.add(query.categoryId)}`
            );
        if (query.storeId)
            conditions.push(
                `l.store_id = ${params.add(query.storeId)}`
            );
        if (query.campusId)
            conditions.push(
                `s.campus_id = ${params.add(query.campusId)}`
            );
        if (query.type)
            conditions.push(
                `l.type = ${params.add(query.type)}`
            );
        if (query.minPrice !== undefined)
            conditions.push(
                `coalesce(l.sale_price,l.price) >= ${params.add(query.minPrice)}`
            );
        if (query.maxPrice !== undefined)
            conditions.push(
                `coalesce(l.sale_price,l.price) <= ${params.add(query.maxPrice)}`
            );

        const rows = await many(
            `${select} ${whereClause(conditions)}
             order by ${sorts[query.sort]}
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
        const listing = await getListing(
            req.data.params.id,
            req.user?.id
        );
        if (!listing) throw notFound("Listing not found");
        if (
            listing.isDraft &&
            listing.store.owner.id !== req.user?.id
        ) {
            throw notFound("Listing not found");
        }
        if (
            listing.moderationStatus !== "approved" &&
            listing.store.owner.id !== req.user?.id &&
            req.user?.role !== "admin"
        )
            throw notFound("Listing not found");
        if (
            listing.status === "inactive" &&
            listing.store.owner.id !== req.user?.id
        )
            throw notFound("Listing not found");
        res.json({ data: listing });
    }
);

router.post(
    "/",
    requireSeller,
    validate({
        body: z.object({
            title: z.string().trim().max(120).default(""),
            description: z
                .string()
                .trim()
                .max(4000)
                .nullable()
                .optional(),
            categoryId: id.nullable().optional(),
            type: z.enum(listingTypes).default("product"),
            quantity: z
                .number()
                .int()
                .min(0)
                .max(100000)
                .default(1),
            price: money.default(0),
            salePrice: money.nullable().optional(),
            color: z
                .string()
                .trim()
                .max(100)
                .nullable()
                .optional(),
            imageUrls: z.array(z.url()).max(8).default([]),
            isDraft: z.boolean().default(false),
            draftDetails: draftDetailsSchema.optional(),
            tags: z
                .array(z.string().trim().min(1).max(40))
                .max(5)
                .default([])
        })
    }),
    async (req, res) => {
        const body = req.data.body;
        const title =
            body.title ||
            (body.isDraft ? "Untitled draft" : "");
        if (
            !body.isDraft &&
            (title.length < 2 ||
                title.toLowerCase() === "untitled draft")
        ) {
            throw badRequest(
                "Give your listing a product name before publishing"
            );
        }
        if (
            !body.isDraft &&
            body.type === "product" &&
            (!body.categoryId ||
                !body.description?.trim() ||
                body.price <= 0 ||
                !body.imageUrls.length)
        ) {
            throw badRequest(
                "Published products need a category, description, price, and photo"
            );
        }
        if (
            body.salePrice != null &&
            body.salePrice >= body.price
        )
            throw badRequest(
                "Sale price must be lower than the regular price"
            );
        if (req.store.inactiveSince)
            throw badRequest(
                "Reactivate your store before adding listings"
            );
        await assertCategory(body.categoryId);

        const listingId = await transaction(async (client) => {
            const created = await client.query(
                `insert into listings (store_id, category_id, type, title, description, quantity, price, sale_price, is_draft, draft_details, color)
                 values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11)
                 returning id`,
                [
                    req.store.id,
                    body.categoryId ?? null,
                    body.type,
                    title,
                    body.description ?? null,
                    body.quantity,
                    body.price,
                    body.salePrice ?? null,
                    body.isDraft,
                    JSON.stringify(
                        body.isDraft
                            ? (body.draftDetails ?? {})
                            : {}
                    ),
                    body.color || null
                ]
            );
            const newId = created.rows[0].id;
            // Save listing tags using the shared tags table.
            const tags = [...new Set(body.tags)];

            if (tags.length) {
                await client.query(
                    `insert into tags (name)
         select unnest($1::text[])
         on conflict (name) do nothing`,
                    [tags]
                );

                await client.query(
                    `insert into listing_tags (listing_id, tag_id)
         select $1, id
         from tags
         where name = any($2::text[])`,
                    [newId, tags]
                );
            }
            if (body.imageUrls.length) {
                await client.query(
                    `insert into listing_images (listing_id, url, position)
                     select $1, url, (ordinality - 1)::smallint
                     from unnest($2::text[]) with ordinality as images (url, ordinality)`,
                    [newId, body.imageUrls]
                );
            }
            return newId;
        });

        res.status(201)
            .location(`/api/listings/${listingId}`)
            .json({
                data: await getListing(listingId, req.user.id)
            });
    }
);

router.patch(
    "/:id",
    requireSeller,
    validate({
        params: idParam,
        body: z
            .object({
                title: z.string().trim().max(120).optional(),
                description: z
                    .string()
                    .trim()
                    .max(4000)
                    .nullable()
                    .optional(),
                categoryId: id.nullable().optional(),
                type: z.enum(listingTypes).optional(),
                quantity: z
                    .number()
                    .int()
                    .min(0)
                    .max(100000)
                    .optional(),
                price: money.optional(),
                salePrice: money.nullable().optional(),
                color: z
                    .string()
                    .trim()
                    .max(100)
                    .nullable()
                    .optional(),
                active: z.boolean().optional(),
                isDraft: z.boolean().optional(),
                draftDetails: draftDetailsSchema.optional(),
                imageUrls: z.array(z.url()).max(8).optional(),
                tags: z
                    .array(z.string().trim().min(1).max(40))
                    .max(5)
                    .optional()
            })
            .refine(
                (body) => Object.keys(body).length > 0,
                "Provide at least one field to update"
            )
    }),
    async (req, res) => {
        const listingId = req.data.params.id;
        const body = req.data.body;
        await assertOwnership(listingId, req.store.id);
        await assertCategory(body.categoryId);

        // A transaction keeps listing details, tags and photo order in sync.
        await transaction(async (client) => {
            const { rows: currentRows } = await client.query(
                `select l.title, l.description, l.category_id, l.quantity,
                        l.price, l.sale_price, l.rejection_count, l.is_draft,
                        l.draft_details,
                        l.moderation_status,
                        (select count(*)::int from listing_images i
                         where i.listing_id = l.id) as image_count
                 from listings l where l.id = $1 and l.store_id = $2
                 for update of l`,
                [listingId, req.store.id]
            );
            const current = currentRows[0];
            if (!current) throw notFound("Listing not found");
            if (current.rejection_count >= 2) {
                throw badRequest(
                    "This listing has been rejected twice and cannot be resubmitted"
                );
            }

            const isDraft = body.isDraft ?? current.is_draft;
            if (
                !isDraft &&
                body.title !== undefined &&
                (body.title.length < 2 ||
                    body.title.toLowerCase() ===
                        "untitled draft")
            ) {
                throw badRequest(
                    "Give your listing a valid product name"
                );
            }
            const finalPrice = Number(
                body.price ?? current.price
            );
            const finalSale =
                "salePrice" in body
                    ? body.salePrice
                    : current.sale_price;
            if (
                finalSale != null &&
                Number(finalSale) >= finalPrice
            ) {
                throw badRequest(
                    "Sale price must be lower than the regular price"
                );
            }

            // Publishing a draft requires all necessary marketplace fields.
            if (current.is_draft && !isDraft) {
                const title = body.title ?? current.title;
                const description =
                    "description" in body
                        ? body.description
                        : current.description;
                const categoryId =
                    "categoryId" in body
                        ? body.categoryId
                        : current.category_id;
                const quantity =
                    body.quantity ?? current.quantity;
                const photoCount =
                    body.imageUrls?.length ??
                    current.image_count;
                if (
                    title.trim().length < 2 ||
                    title.toLowerCase() === "untitled draft" ||
                    !description?.trim() ||
                    !categoryId ||
                    finalPrice <= 0 ||
                    quantity < 1 ||
                    photoCount < 1
                ) {
                    throw badRequest(
                        "Complete the title, description, category, price, stock, and photos before publishing"
                    );
                }
            }

            const { rows: updated } = await client.query(
                `update listings set
                     moderation_status = case
                         when moderation_status='rejected' then 'rejected'
                         else 'pending' end,
                     review_round = review_round + case
                         when $13::boolean then 0
                         when moderation_status='rejected' then 0
                         else 1 end,
                     title = coalesce($2, title),
                     description = case when $3::boolean then $4 else description end,
                     category_id = case when $5::boolean then $6::bigint else category_id end,
                     type = coalesce($7::listing_type, type),
                     quantity = coalesce($8, quantity),
                     price = coalesce($9, price),
                     sale_price = case when $11 then $12::numeric else sale_price end,
                     inactive_since = case
                         when $10::boolean is null then inactive_since
                         when $10 then null
                         else coalesce(inactive_since, now()) end,
                     is_draft = $13::boolean,
                     draft_details = case when $13::boolean then $15::jsonb else '{}'::jsonb end,
                     color = case when $16::boolean then $17::text else color end,
                     updated_at = now()
                 where id = $1 and store_id = $14 returning id`,
                [
                    listingId,
                    body.title ?? null,
                    "description" in body,
                    body.description ?? null,
                    "categoryId" in body,
                    body.categoryId ?? null,
                    body.type ?? null,
                    body.quantity ?? null,
                    body.price ?? null,
                    body.active ?? null,
                    "salePrice" in body,
                    body.salePrice ?? null,
                    isDraft,
                    req.store.id,
                    JSON.stringify(
                        body.draftDetails ??
                            current.draft_details ??
                            {}
                    ),
                    "color" in body,
                    body.color || null
                ]
            );
            if (!updated.length)
                throw notFound("Listing not found");

            if (body.tags !== undefined) {
                const tags = [...new Set(body.tags)];
                await client.query(
                    "delete from listing_tags where listing_id = $1",
                    [listingId]
                );
                if (tags.length) {
                    await client.query(
                        `insert into tags (name)
                         select unnest($1::text[])
                         on conflict (name) do nothing`,
                        [tags]
                    );
                    await client.query(
                        `insert into listing_tags (listing_id, tag_id)
                         select $1, id from tags where name = any($2::text[])`,
                        [listingId, tags]
                    );
                }
            }

            if (body.imageUrls !== undefined) {
                await client.query(
                    "delete from listing_images where listing_id = $1",
                    [listingId]
                );
                if (body.imageUrls.length) {
                    await client.query(
                        `insert into listing_images (listing_id, url, position)
                         select $1, url, (ordinality - 1)::smallint
                         from unnest($2::text[]) with ordinality as images (url, ordinality)`,
                        [listingId, body.imageUrls]
                    );
                }
            }
        });

        res.json({
            data: await getListing(listingId, req.user.id)
        });
    }
);

router.delete(
    "/:id",
    requireSeller,
    validate({ params: idParam }),
    async (req, res) => {
        const listingId = req.data.params.id;
        await assertOwnership(listingId, req.store.id);
        const ordered = await one(
            "select 1 from order_items where listing_id = $1 limit 1",
            [listingId]
        );
        if (ordered) {
            await one(
                "update listings set inactive_since = coalesce(inactive_since, now()), updated_at = now() where id = $1",
                [listingId]
            );
        } else {
            await one("delete from listings where id = $1", [
                listingId
            ]);
        }
        res.status(204).end();
    }
);

router.post(
    "/:id/resubmit",
    requireSeller,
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
            `update listings set moderation_status='pending', review_round=review_round+1, appeal_explanation=$3 where id=$1 and store_id=$2 and moderation_status='rejected' and rejection_count < 2 returning id`,
            [
                req.data.params.id,
                req.store.id,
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
