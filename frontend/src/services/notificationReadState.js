export const notificationKey = (item) =>
    `${item.id}:${item.createdAt}`;
export function readSeenNotifications(userId) {
    try {
        const value = JSON.parse(
            localStorage.getItem(
                `notifications-seen:${userId}`
            ) || "[]"
        );
        return Array.isArray(value) ? value : [];
    } catch {
        return [];
    }
}
export function hasUnseenNotifications(items, seen) {
    const keys = new Set(seen);
    return items.some(
        (item) => !keys.has(notificationKey(item))
    );
}
