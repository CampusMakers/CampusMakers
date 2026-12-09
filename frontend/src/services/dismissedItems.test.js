import { test } from "node:test";
import assert from "node:assert/strict";
import {
    canDismissItem,
    dismissalStorageKey,
    isItemDismissed,
    readDismissedItems
} from "./dismissedItems.js";
test("only closed items can be dismissed; active items reappear if their status changes", () => {
    for (const status of [
        "Cancelled",
        "cancelled",
        "Canceled",
        "completed",
        "Rejected"
    ])
        assert.equal(canDismissItem({ status }), true);
    for (const status of [
        "Confirmed",
        "Scheduled",
        "Available",
        "ready",
        "pending"
    ])
        assert.equal(canDismissItem({ status }), false);
    assert.equal(
        isItemDismissed({ id: 12, status: "Cancelled" }, [
            "12"
        ]),
        true
    );
    assert.equal(
        isItemDismissed({ id: 12, status: "Confirmed" }, [
            "12"
        ]),
        false
    );
    assert.equal(
        isItemDismissed({ id: 13, status: "Cancelled" }, [
            "12"
        ]),
        false
    );
});
test("ended events can be removed while upcoming automatic events stay visible", () => {
    assert.equal(
        canDismissItem({
            is_event: true,
            event_status_mode: "automatic",
            event_ends_at: "2000-01-01T00:00:00Z"
        }),
        true
    );
    assert.equal(
        canDismissItem({
            is_event: true,
            event_status_mode: "automatic",
            event_starts_at: "2999-01-01T00:00:00Z"
        }),
        false
    );
});
test("dismissals stay separated by account and list", () => {
    assert.notEqual(
        dismissalStorageKey("alice", "orders"),
        dismissalStorageKey("bob", "orders")
    );
    assert.notEqual(
        dismissalStorageKey("alice", "orders"),
        dismissalStorageKey("alice", "appointments")
    );
    const descriptor = Object.getOwnPropertyDescriptor(
        globalThis,
        "localStorage"
    );
    Object.defineProperty(globalThis, "localStorage", {
        configurable: true,
        value: { getItem: () => '["12",4]' }
    });
    try {
        assert.deepEqual(readDismissedItems("key"), ["12"]);
        globalThis.localStorage.getItem = () => "invalid";
        assert.deepEqual(readDismissedItems("key"), []);
    } finally {
        if (descriptor)
            Object.defineProperty(
                globalThis,
                "localStorage",
                descriptor
            );
        else delete globalThis.localStorage;
    }
});
