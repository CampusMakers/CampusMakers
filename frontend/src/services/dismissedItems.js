import { eventStatusAt } from "./eventStatus.js";
export function canDismissItem(item) {
    return [
        "cancelled",
        "canceled",
        "completed",
        "event ended",
        "rejected"
    ].includes(
        String(
            item.status ||
                (item.is_event
                    ? eventStatusAt(item)
                    : item.event_status) ||
                ""
        ).toLowerCase()
    );
}
export const dismissalStorageKey = (userId, scope) =>
    `campus-makers-dismissed:${userId}:${scope}`;
export function readDismissedItems(key) {
    try {
        const value = JSON.parse(
            localStorage.getItem(key) || "[]"
        );
        return Array.isArray(value)
            ? value.filter((id) => typeof id === "string")
            : [];
    } catch {
        return [];
    }
}
export function isItemDismissed(item, ids) {
    return (
        canDismissItem(item) && ids.includes(String(item.id))
    );
}
