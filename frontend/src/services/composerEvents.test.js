import { test } from "node:test";
import assert from "node:assert/strict";
import { composerEvents } from "./composerEvents.js";
test("composer includes a creator's pending events and approved collaborations", () => {
    const base = {
        is_event: true,
        event_status: "Upcoming",
        moderationStatus: "approved"
    };
    const posts = [
        {
            ...base,
            id: "pending",
            seller_id: "12",
            moderationStatus: "pending"
        },
        {
            ...base,
            id: "collaboration",
            seller_id: "other",
            collaborator_profiles: [{ id: "12" }]
        },
        { ...base, id: "other", seller_id: "other" },
        {
            ...base,
            id: "draft",
            seller_id: "12",
            isDraft: true
        },
        {
            ...base,
            id: "rejected",
            seller_id: "12",
            moderationStatus: "rejected"
        },
        {
            ...base,
            id: "ended",
            seller_id: "12",
            event_status: "Event Ended"
        }
    ];
    assert.deepEqual(
        composerEvents(posts, { id: 12 }).map(
            (post) => post.id
        ),
        ["pending", "collaboration"]
    );
    assert.deepEqual(composerEvents(posts, null), []);
});
