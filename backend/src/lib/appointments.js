import { z } from "zod";
import { badRequest, conflict } from "./httpError.js";
const text = (max) => z.string().trim().max(max);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const stamp = z.iso.datetime({ offset: true });
export const preferencesSchema = z
    .object({
        days: z.array(z.number().int().min(0).max(6)).max(7),
        start: time,
        end: time,
        location: text(500),
        activeFormId: text(120),
        forms: z
            .array(
                z.object({
                    id: text(120).min(1),
                    name: text(120).min(1),
                    description: text(1000),
                    savedForLater: z.boolean().optional(),
                    questions: z
                        .array(
                            z.object({
                                id: text(120).min(1),
                                label: text(1000).min(1),
                                type: z.enum([
                                    "short",
                                    "multiple"
                                ]),
                                options: text(10000).default("")
                            })
                        )
                        .max(100)
                })
            )
            .max(100)
    })
    .refine(
        (v) => v.end > v.start,
        "Schedule end must be after start"
    )
    .refine(
        (v) =>
            !v.activeFormId ||
            v.forms.some((f) => f.id === v.activeFormId),
        "Select an existing appointment form"
    )
    .refine(
        (v) =>
            new Set(v.forms.map((f) => f.id)).size ===
            v.forms.length,
        "Form IDs must be unique"
    );
export const slotSchema = z.object({
    title: text(120).min(1),
    starts_at: stamp,
    ends_at: stamp,
    location: text(500).default(""),
    description: text(2000).default(""),
    form_id: text(120).nullable().optional(),
    payment_method: z.enum(["in_person", "in_app"]),
    price: z
        .number()
        .min(0)
        .max(1000000)
        .multipleOf(0.01)
        .nullable(),
    time_zone: text(100).refine((v) => {
        try {
            new Intl.DateTimeFormat("en", { timeZone: v });
            return true;
        } catch {
            return false;
        }
    }, "Invalid time zone"),
    status: z
        .enum([
            "Available",
            "Scheduled",
            "Confirmed",
            "Reschedule Requested",
            "Completed",
            "Cancelled",
            "Unavailable"
        ])
        .default("Available"),
    buyer: text(200).optional(),
    regular_start: text(100).optional(),
    proposed_starts_at: stamp.optional(),
    proposed_ends_at: stamp.optional(),
    reschedule_reason: text(2000).optional(),
    cancellation_reason: text(2000).optional()
});
export const slotPatchSchema = slotSchema
    .partial()
    .refine(
        (v) => Object.keys(v).length > 0,
        "Provide changes"
    );
export const inactive = (slot) =>
    ["Cancelled", "Unavailable"].includes(slot.status);
export function validateSlot(
    slot,
    existing,
    preferences,
    { allowPast = false } = {}
) {
    const start = Date.parse(slot.starts_at),
        end = Date.parse(slot.ends_at);
    if (end <= start)
        throw badRequest(
            "Appointment end must be after its start"
        );
    if (!allowPast && start <= Date.now())
        throw badRequest("Choose a future appointment time");
    if (
        !inactive(slot) &&
        existing.some(
            (row) =>
                !inactive(row) &&
                Date.parse(row.starts_at) < end &&
                Date.parse(row.ends_at) > start
        )
    )
        throw conflict(
            "This time overlaps another appointment. Refresh your appointments and try again."
        );
    if (
        slot.form_id &&
        !preferences?.forms?.some((f) => f.id === slot.form_id)
    )
        throw badRequest("Select a saved appointment form");
    if (!slot.buyer && !slot.form_id && !inactive(slot))
        throw badRequest("Select an appointment form");
    if (
        slot.status === "Cancelled" &&
        !slot.cancellation_reason?.trim()
    )
        throw badRequest("Provide a cancellation reason");
    if (slot.status === "Reschedule Requested") {
        if (
            !slot.buyer ||
            !slot.reschedule_reason?.trim() ||
            !slot.proposed_starts_at ||
            !slot.proposed_ends_at
        )
            throw badRequest(
                "Provide a buyer, proposed times, and a rescheduling reason"
            );
        const proposed = {
            ...slot,
            starts_at: slot.proposed_starts_at,
            ends_at: slot.proposed_ends_at,
            status: "Scheduled"
        };
        validateSlot(proposed, existing, preferences);
    }
}
export const slotRow = (row) => ({
    ...row.data,
    id: row.id,
    seller_id: row.seller_id
});
