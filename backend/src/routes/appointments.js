import appointmentBookings from "./appointmentBookings.js";
import { Router } from "express";
import { z } from "zod";
import { many, one, transaction } from "../db/pool.js";
import { requireSeller } from "../middleware/session.js";
import validate from "../middleware/validate.js";
import { idParam, username } from "../lib/schemas.js";
import { badRequest, notFound } from "../lib/httpError.js";
import {
    preferencesSchema,
    slotSchema,
    slotPatchSchema,
    validateSlot,
    slotRow
} from "../lib/appointments.js";
const router = Router();
router.get(
    "/seller/:username/overview",
    validate({ params: z.object({ username }) }),
    async (req, res) => {
        const seller = await one(
            `select u.id, pref.data from users u
             join stores s on s.owner_id=u.id
             left join seller_appointment_preferences pref on pref.seller_id=u.id
             where u.username=$1 and s.verified_at is not null and s.inactive_since is null`,
            [req.data.params.username]
        );
        if (!seller) throw notFound("Seller not found");
        const slots = await many(
            `select a.id, a.data->>'title' as title,
                a.data->>'starts_at' as starts_at, a.data->>'ends_at' as ends_at,
                a.data->>'location' as location, a.data->>'description' as description,
                (a.data->>'price')::numeric as price,
                a.data->>'payment_method' as payment_method,
                a.data->>'status' as status,
                case when a.data->>'status'='Available' then
                    (select jsonb_build_object('id',f->>'id','name',f->>'name',
                        'description',f->>'description','questions',f->'questions')
                     from seller_appointment_preferences pref,
                          jsonb_array_elements(pref.data->'forms') f
                     where pref.seller_id=a.seller_id and f->>'id'=a.data->>'form_id'
                     limit 1) end as form
             from seller_appointments a where a.seller_id=$1
             and a.data->>'status' in ('Available','Scheduled','Confirmed','Reschedule Requested')
             and (a.data->>'starts_at')::timestamptz > now()
             order by (a.data->>'starts_at')::timestamptz, a.id`,
            [seller.id]
        );
        const { days = [], start = "", end = "", location = "" } = seller.data || {};
        res.json({ data: { schedule: { days, start, end, location }, slots } });
    }
);
// Public availability exposes only unbooked future slots, never buyer data.
router.get(
    "/seller/:username",
    validate({ params: z.object({ username }) }),
    async (req, res) => {
        const rows = await many(
            `select a.id,
        a.data->>'title' as title, a.data->>'starts_at' as starts_at,
        a.data->>'ends_at' as ends_at, a.data->>'time_zone' as time_zone,
        a.data->>'location' as location, a.data->>'description' as description,
        (a.data->>'price')::numeric as price,
        a.data->>'form_id' as form_id, a.data->>'payment_method' as payment_method,
        (select jsonb_build_object('id',f->>'id','name',f->>'name','description',f->>'description','questions',f->'questions')
         from seller_appointment_preferences pref, jsonb_array_elements(pref.data->'forms') f
         where pref.seller_id=a.seller_id and f->>'id'=a.data->>'form_id' limit 1) as form
        from seller_appointments a
        join stores s on s.owner_id=a.seller_id
        join users u on u.id=a.seller_id
        where u.username=$1 and s.verified_at is not null and s.inactive_since is null
        and a.data->>'status'='Available' and coalesce(a.data->>'buyer','')=''
        and (a.data->>'starts_at')::timestamptz > now()
        order by (a.data->>'starts_at')::timestamptz, a.id`,
            [req.data.params.username]
        );
        res.json({ data: rows });
    }
);
router.use(appointmentBookings);
router.use(requireSeller);
// All appointment writes lock the seller's store, serializing overlap checks.
async function context(client, req) {
    await client.query(
        "select id from stores where id=$1 for update",
        [req.store.id]
    );
    const { rows } = await client.query(
        "select * from seller_appointments where seller_id=$1",
        [req.user.id]
    );
    const settings = await client.query(
        "select data from seller_appointment_preferences where seller_id=$1",
        [req.user.id]
    );
    return {
        slots: rows.map(slotRow),
        preferences: settings.rows[0]?.data
    };
}
router.get("/", async (req, res) => {
    const rows = await many(
        "select * from seller_appointments where seller_id=$1 and (data->>'starts_at')::timestamptz > now() order by data->>'starts_at', id",
        [req.user.id]
    );
    res.json({ data: rows.map(slotRow) });
});
router.get("/preferences", async (req, res) => {
    const row = await one(
        "select data from seller_appointment_preferences where seller_id=$1",
        [req.user.id]
    );
    res.json({ data: row?.data ?? null });
});
router.put(
    "/preferences",
    validate({ body: preferencesSchema }),
    async (req, res) => {
        const saved = await transaction(async (client) => {
            const { slots } = await context(client, req);
            if (
                slots.some(
                    (s) =>
                        ![
                            "Cancelled",
                            "Unavailable",
                            "Completed"
                        ].includes(s.status) &&
                        new Date(s.ends_at) > new Date() &&
                        s.form_id &&
                        !req.data.body.forms.some(
                            (f) => f.id === s.form_id
                        )
                )
            )
                throw badRequest(
                    "This form is used by an active appointment. Remove those time slots before deleting the form."
                );
            const { rows } = await client.query(
                `insert into seller_appointment_preferences (seller_id,data) values ($1,$2) on conflict (seller_id) do update set data=excluded.data, updated_at=now() returning data`,
                [req.user.id, JSON.stringify(req.data.body)]
            );
            return rows[0].data;
        });
        res.json({ data: saved });
    }
);
router.post(
    "/",
    validate({
        body: z.object({
            slots: z.array(slotSchema).min(1).max(1000)
        })
    }),
    async (req, res) => {
        const saved = await transaction(async (client) => {
            const { slots, preferences } = await context(
                client,
                req
            );
            const result = [];
            for (const slot of req.data.body.slots) {
                if (slot.status !== "Available" || slot.buyer)
                    throw badRequest(
                        "New time slots must be available"
                    );
                validateSlot(slot, slots, preferences);
                const { rows } = await client.query(
                    "insert into seller_appointments (seller_id,data) values ($1,$2) returning *",
                    [req.user.id, JSON.stringify(slot)]
                );
                const row = slotRow(rows[0]);
                slots.push(row);
                result.push(row);
            }
            return result;
        });
        res.status(201).json({ data: saved });
    }
);
router.patch(
    "/:id",
    validate({ params: idParam, body: slotPatchSchema }),
    async (req, res) => {
        const saved = await transaction(async (client) => {
            const { slots, preferences } = await context(
                client,
                req
            );
            const current = slots.find(
                (s) =>
                    String(s.id) === String(req.data.params.id)
            );
            if (!current)
                throw notFound("Appointment not found");
            if (
                [
                    "Completed",
                    "Cancelled",
                    "Unavailable"
                ].includes(current.status)
            )
                throw badRequest("This appointment is closed");
            const next = { ...current, ...slotSchema.parse({
                ...current,
                ...req.data.body
            }) };
            if ((next.buyer || "") !== (current.buyer || ""))
                throw badRequest(
                    "Booking ownership cannot be changed here"
                );
            if (
                !current.buyer &&
                !["Available", "Unavailable"].includes(
                    next.status
                )
            )
                throw badRequest(
                    "This time slot has no booking"
                );
            if (
                current.buyer &&
                (next.starts_at !== current.starts_at ||
                    next.ends_at !== current.ends_at)
            )
                throw badRequest(
                    "Request a reschedule for booked appointments"
                );
            const timeChanged =
                next.starts_at !== current.starts_at ||
                next.ends_at !== current.ends_at;
            validateSlot(
                next,
                slots.filter((s) => s.id !== current.id),
                preferences,
                { allowPast: !timeChanged }
            );
            if (current.booking_id) {
                if (!["Scheduled", "Confirmed", "Reschedule Requested", "Cancelled", "Completed"].includes(next.status)) throw badRequest("Cancel the booking before removing the slot");
                await client.query("update appointment_bookings set status=$3, data=$4, updated_at=now() where id=$1 and seller_id=$2", [current.booking_id, req.user.id, next.status, JSON.stringify(next)]);
            }
            const { rows } = await client.query(
                "update seller_appointments set data=$3, updated_at=now() where id=$1 and seller_id=$2 returning *",
                [current.id, req.user.id, JSON.stringify(next)]
            );
            return slotRow(rows[0]);
        });
        res.json({ data: saved });
    }
);
export default router;
