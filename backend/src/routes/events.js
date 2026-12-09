import { Router } from "express";
import { z } from "zod";
import { many, one } from "../db/pool.js";
import {
    badRequest,
    forbidden,
    notFound
} from "../lib/httpError.js";
import {
    id,
    idParam,
    pagination,
    timestamp
} from "../lib/schemas.js";
import { withLocationCoordinates } from "../lib/locationCoordinates.js";
import { eventSelect } from "../lib/selects.js";
import {
    Params,
    paginated,
    whereClause,
    withoutTotal
} from "../lib/sql.js";
import { requireAuth } from "../middleware/session.js";
import validate from "../middleware/validate.js";

const router = Router();

const getEvent = async (eventId, viewerId) => {
    const params = new Params();
    const select = eventSelect(params, viewerId);
    const event = await one(
        `${select} where e.id = ${params.add(eventId)}`,
        params.values
    );
    const collaboratorAccess = viewerId
        ? await one(
              `select 1 from posts
               where metadata->>'event_id' = $1::text
                 and metadata->>'is_event' = 'true'
                 and metadata->'collaborator_profiles' @> $2::jsonb
               limit 1`,
              [
                  String(eventId),
                  JSON.stringify([{ id: viewerId }])
              ]
          )
        : null;
    if (
        !event ||
        (event.moderationStatus !== "approved" &&
            event.creator?.id !== viewerId &&
            event.host?.ownerId !== viewerId &&
            !collaboratorAccess)
    )
        throw notFound("Event not found");
    const [located] = await withLocationCoordinates([event]);
    return withoutTotal(located);
};

const assertLocation = async (locationId, campusId) => {
    if (!locationId) return;
    const location = await one(
        "select campus_id from locations where id = $1",
        [locationId]
    );
    if (!location) throw badRequest("Unknown location");
    if (location.campus_id !== campusId)
        throw badRequest(
            "Location must be on the event's campus"
        );
};

// Finds the campus location with this name, adding it if it is new, so events
// created from free-text locations still point at a row in locations.
const locationIdByName = async (name, campusId) => {
    const location = await one(
        `insert into locations (campus_id, name) values ($1, $2)
         on conflict (campus_id, name) do update set name = excluded.name
         returning id`,
        [campusId, name]
    );
    return location.id;
};

const canManage = async (
    eventId,
    user,
    { allowCollaborators = false } = {}
) => {
    const event = await one(
        `select e.rejection_count, e.campus_id, e.created_by,
                hs.owner_id as host_owner_id,
                maker_post.metadata->'collaborator_profiles' as collaborator_profiles
         from events e left join stores hs on hs.id = e.host_store_id
         left join posts maker_post
           on maker_post.metadata->>'event_id' = e.id::text
          and maker_post.metadata->>'is_event' = 'true'
         where e.id = $1`,
        [eventId]
    );
    if (!event) throw notFound("Event not found");
    const isCollaborator =
        allowCollaborators &&
        Array.isArray(event.collaborator_profiles) &&
        event.collaborator_profiles.some(
            (profile) =>
                String(profile.id) === String(user.id)
        );
    if (
        user.role !== "admin" &&
        event.created_by !== user.id &&
        event.host_owner_id !== user.id &&
        !isCollaborator
    ) {
        throw forbidden(
            "Only the event host can change this event"
        );
    }
    return event;
};

router.get(
    "/",
    validate({
        query: z
            .object({
                campusId: id.optional(),
                when: z
                    .enum(["upcoming", "past", "all"])
                    .default("upcoming"),
                rsvp: z
                    .enum(["going", "interested", "any"])
                    .optional(),
                mine: z
                    .enum(["hosting", "vending", "involved"])
                    .optional(),
                // Only events that overlap [from, to), e.g. one calendar month.
                from: timestamp.optional(),
                to: timestamp.optional(),
                ...pagination
            })
            .refine(
                (query) =>
                    !query.from ||
                    !query.to ||
                    new Date(query.to) > new Date(query.from),
                "to must be after from"
            )
    }),
    async (req, res) => {
        const query = req.data.query;
        if ((query.rsvp || query.mine) && !req.user)
            throw badRequest(
                "Sign in to filter by your events"
            );

        const params = new Params();
        const select = eventSelect(params, req.user?.id);
        const conditions = [
            req.user && query.mine
                ? `(e.moderation_status='approved' or e.created_by=${params.add(req.user.id)} or hs.owner_id=${params.add(req.user.id)})`
                : "e.moderation_status='approved'"
        ];
        if (query.campusId)
            conditions.push(
                `e.campus_id = ${params.add(query.campusId)}`
            );
        if (query.when === "upcoming")
            conditions.push(
                "coalesce(e.ends_at, e.starts_at) >= now()"
            );
        if (query.when === "past")
            conditions.push(
                "coalesce(e.ends_at, e.starts_at) < now()"
            );
        if (query.from)
            conditions.push(
                `coalesce(e.ends_at, e.starts_at) >= ${params.add(query.from)}`
            );
        if (query.to)
            conditions.push(
                `e.starts_at < ${params.add(query.to)}`
            );
        if (query.rsvp) {
            const viewer = params.add(req.user.id);
            const status =
                query.rsvp === "any"
                    ? ""
                    : `and r.status = ${params.add(query.rsvp)}`;
            conditions.push(
                `exists (select 1 from event_rsvps r where r.event_id = e.id and r.user_id = ${viewer} ${status})`
            );
        }
        if (query.mine) {
            const viewer = params.add(req.user.id);
            const hosting = `hs.owner_id = ${viewer}`;
            const vending = `exists (
                select 1 from event_vendors ev join stores vs on vs.id = ev.store_id
                where ev.event_id = e.id and vs.owner_id = ${viewer}
            )`;
            conditions.push(
                query.mine === "hosting"
                    ? hosting
                    : query.mine === "vending"
                      ? vending
                      : `(${hosting} or ${vending})`
            );
        }

        const order =
            query.when === "past"
                ? "e.starts_at desc"
                : "e.starts_at asc";
        const rows = await many(
            `${select} ${whereClause(conditions)}
             order by ${order}, e.id asc
             limit ${params.add(query.limit)} offset ${params.add(query.offset)}`,
            params.values
        );
        res.json(
            paginated(
                await withLocationCoordinates(rows),
                query
            )
        );
    }
);

router.get(
    "/:id",
    validate({ params: idParam }),
    async (req, res) => {
        res.json({
            data: await getEvent(
                req.data.params.id,
                req.user?.id
            )
        });
    }
);

const eventBody = {
    title: z.string().trim().min(2).max(120),
    description: z
        .string()
        .trim()
        .max(4000)
        .nullable()
        .optional(),
    locationId: id.nullable().optional(),
    locationName: z.string().trim().min(2).max(120).optional(),
    startsAt: timestamp,
    endsAt: timestamp.nullable().optional()
};

router.post(
    "/",
    requireAuth,
    validate({
        body: z
            .object({
                ...eventBody,
                campusId: id.optional(),
                hostAsStore: z.boolean().default(true)
            })
            .refine(
                (body) =>
                    !body.endsAt ||
                    new Date(body.endsAt) >
                        new Date(body.startsAt),
                "endsAt must be after startsAt"
            )
    }),
    async (req, res) => {
        const body = req.data.body;
        const store = await one(
            "select id, campus_id from stores where owner_id = $1",
            [req.user.id]
        );
        const campusId =
            body.campusId ??
            store?.campus_id ??
            req.user.campusId;
        if (!campusId) throw badRequest("Provide campusId");
        if (!store && req.user.role !== "admin")
            throw forbidden("Only sellers can create events");
        await assertLocation(body.locationId, campusId);
        const locationId =
            body.locationId ??
            (body.locationName
                ? await locationIdByName(
                      body.locationName,
                      campusId
                  )
                : null);

        const created = await one(
            `insert into events (campus_id, location_id, created_by, host_store_id, title, description, starts_at, ends_at)
             values ($1, $2, $3, $4, $5, $6, $7, $8)
             returning id`,
            [
                campusId,
                locationId,
                req.user.id,
                body.hostAsStore && store ? store.id : null,
                body.title,
                body.description ?? null,
                body.startsAt,
                body.endsAt ?? null
            ]
        );
        res.status(201)
            .location(`/api/events/${created.id}`)
            .json({
                data: await getEvent(created.id, req.user.id)
            });
    }
);

router.patch(
    "/:id",
    requireAuth,
    validate({
        params: idParam,
        body: z
            .object({
                title: eventBody.title.optional(),
                description: eventBody.description,
                locationId: eventBody.locationId,
                locationName: eventBody.locationName,
                startsAt: timestamp.optional(),
                endsAt: eventBody.endsAt
            })
            .refine(
                (body) => Object.keys(body).length > 0,
                "Provide at least one field to update"
            )
    }),
    async (req, res) => {
        const eventId = req.data.params.id;
        const body = req.data.body;
        const event = await canManage(eventId, req.user, {
            allowCollaborators: true
        });
        if (event.rejection_count >= 2)
            throw badRequest(
                "This event has been rejected twice and cannot be resubmitted"
            );
        await assertLocation(body.locationId, event.campus_id);
        if (!("locationId" in body) && body.locationName) {
            body.locationId = await locationIdByName(
                body.locationName,
                event.campus_id
            );
        }

        const updated = await one(
            `update events set moderation_status=case when moderation_status='rejected' then 'rejected' else 'pending' end, review_round=review_round+case when moderation_status='rejected' then 0 else 1 end,
                 title = coalesce($2, title),
                 description = case when $3::boolean then $4 else description end,
                 location_id = case when $5::boolean then $6::bigint else location_id end,
                 starts_at = coalesce($7, starts_at),
                 ends_at = case when $8::boolean then $9::timestamptz else ends_at end
             where id = $1 and rejection_count < 2 returning id`,
            [
                eventId,
                body.title ?? null,
                "description" in body,
                body.description ?? null,
                "locationId" in body,
                body.locationId ?? null,
                body.startsAt ?? null,
                "endsAt" in body,
                body.endsAt ?? null
            ]
        );
        if (!updated)
            throw badRequest(
                "This event cannot be resubmitted"
            );
        res.json({
            data: await getEvent(eventId, req.user.id)
        });
    }
);

router.delete(
    "/:id",
    requireAuth,
    validate({ params: idParam }),
    async (req, res) => {
        await canManage(req.data.params.id, req.user);
        await one("delete from events where id = $1", [
            req.data.params.id
        ]);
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
            `update events set moderation_status='pending', review_round=review_round+1, appeal_explanation=$3 where id=$1 and created_by=$2 and moderation_status='rejected' and rejection_count < 2 returning id`,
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
