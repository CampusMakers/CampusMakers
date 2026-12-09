import {
    notificationKey,
    readSeenNotifications,
    hasUnseenNotifications
} from "./notificationReadState";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { notifyNewItems } from "./deviceNotifications";
export function useNotifications(userId) {
    const [seen, setSeen] = useState(() => ({
        owner: userId,
        keys: readSeenNotifications(userId)
    }));
    const [state, setState] = useState({
        owner: null,
        items: [],
        unreadMessages: 0,
        loading: true,
        error: ""
    });
    useEffect(() => {
        if (!userId) return;
        let live = true;
        let previousKeys = null;
        const refresh = async () => {
            const results = await Promise.allSettled([
                api("/notifications"),
                api("/conversations/unread-count")
            ]);
            if (!live) return;
            if (results[0].status === "fulfilled") {
                const nextKeys = results[0].value.map(notificationKey);
                if (previousKeys) notifyNewItems(results[0].value, previousKeys);
                previousKeys = nextKeys;
            }
            setState((previous) => ({
                owner: userId,
                items:
                    results[0].status === "fulfilled"
                        ? results[0].value
                        : previous.owner === userId
                          ? previous.items
                          : [],
                unreadMessages:
                    results[1].status === "fulfilled"
                        ? results[1].value.unreadCount
                        : previous.owner === userId
                          ? previous.unreadMessages
                          : 0,
                loading: false,
                error:
                    results[0].status === "rejected"
                        ? "Notifications could not be loaded. Please try again."
                        : ""
            }));
        };
        refresh();
        const timer = window.setInterval(refresh, 15000);
        window.addEventListener("focus", refresh);
        window.addEventListener("hashchange", refresh);
        window.addEventListener(
            "campus-makers-messages",
            refresh
        );
        return () => {
            live = false;
            clearInterval(timer);
            window.removeEventListener("focus", refresh);
            window.removeEventListener("hashchange", refresh);
            window.removeEventListener(
                "campus-makers-messages",
                refresh
            );
        };
    }, [userId]);
    const markSeen = useCallback(() => {
        if (
            !userId ||
            state.owner !== userId ||
            state.loading ||
            state.error
        )
            return;
        const keys = state.items.map(notificationKey);
        try {
            localStorage.setItem(
                `notifications-seen:${userId}`,
                JSON.stringify(keys)
            );
        } catch {
            /* Keep read state in memory. */
        }
        setSeen({ owner: userId, keys });
    }, [
        userId,
        state.owner,
        state.items,
        state.loading,
        state.error
    ]);
    const current =
        userId && state.owner === userId
            ? state
            : {
                  items: [],
                  unreadMessages: 0,
                  loading: Boolean(userId),
                  error: ""
              };
    return {
        ...current,
        markSeen,
        hasUnseenNotifications: hasUnseenNotifications(
            current.items,
            seen.owner === userId
                ? seen.keys
                : readSeenNotifications(userId)
        )
    };
}
