import { test } from "node:test";
import assert from "node:assert/strict";
import {
    notificationKey,
    hasUnseenNotifications,
    readSeenNotifications
} from "./notificationReadState.js";
test("new activity and updated statuses light the bell; reading all updates clears it", () => {
    const original = {
        id: "booking-1",
        createdAt: "2027-01-01"
    };
    const updated = { ...original, createdAt: "2027-01-02" };
    assert.equal(hasUnseenNotifications([], []), false);
    assert.equal(hasUnseenNotifications([original], []), true);
    assert.equal(
        hasUnseenNotifications(
            [original],
            [notificationKey(original)]
        ),
        false
    );
    assert.equal(
        hasUnseenNotifications(
            [updated],
            [notificationKey(original)]
        ),
        true
    );
});
test("saved notification reads are account scoped and invalid storage is tolerated", () => {
    const previous = globalThis.localStorage;
    globalThis.localStorage = {
        getItem: (key) =>
            key === "notifications-seen:alice"
                ? '["read"]'
                : "invalid"
    };
    try {
        assert.deepEqual(readSeenNotifications("alice"), [
            "read"
        ]);
        assert.deepEqual(readSeenNotifications("bob"), []);
        globalThis.localStorage.getItem = () => {
            throw new Error("Unavailable");
        };
        assert.deepEqual(readSeenNotifications("alice"), []);
    } finally {
        globalThis.localStorage = previous;
    }
});
