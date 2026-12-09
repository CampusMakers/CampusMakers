import { needsNotificationAction } from "../services/notificationReadState";
import { useEffect, useState } from "react";
import "./Notifications.css";
import { getNotificationPermission, requestNotificationPermission } from "../services/deviceNotifications";
const filters = [
    "All",
    "Orders",
    "Appointments",
    "Approvals",
    "Comments",
    "Likes",
    "Messages",
    "Reports"
];
const symbols = {
    Orders: "✓",
    Approvals: "✓",
    Appointments: "◷",
    Comments: "☏",
    Likes: "♡",
    Messages: "✉",
    Reports: "⚑"
};
export default function Notifications({
    user,
    items,
    loading,
    error,
    markSeen
}) {
    useEffect(() => {
        markSeen?.();
    }, [markSeen]);
    const [now] = useState(() => Date.now());
    const [filter, setFilter] = useState("All");
    const [permission, setPermission] = useState("checking");
    useEffect(() => {
        let active = true;
        const refresh = () => getNotificationPermission().then((status) => {
            if (active) setPermission(status);
        });
        refresh();
        window.addEventListener("focus", refresh);
        return () => {
            active = false;
            window.removeEventListener("focus", refresh);
        };
    }, []);
    if (!user)
        return (
            <section className="notifications-page">
                <a className="notifications-back" href="#home">
                    ← Back to home
                </a>
                <h2>Notifications</h2>
                <p>
                    <a href="#login">Sign in</a> to see your
                    updates.
                </p>
            </section>
        );
    const visible = items.filter(
        (item) => filter === "All" || item.category === filter
    );
    const groups = new Map();
    visible.forEach((item) => {
        const days =
            (now - new Date(item.createdAt)) / 86400000;
        const label =
            days < 1
                ? "Today"
                : days < 7
                  ? "This week"
                  : "Earlier";
        groups.set(label, [...(groups.get(label) || []), item]);
    });
    return (
        <section className="notifications-page">
            <a className="notifications-back" href="#home">
                ← Back to home
            </a>
            <h2>Notifications</h2>
            <p>
                Your bookings, conversations, and campus
                activity.
            </p>
            {permission === "default" && <button type="button" className="notification-permission" onClick={async () => setPermission(await requestNotificationPermission())}>Enable device notifications</button>}
            {user.role === "admin" && <p><a href="#admin-approvals">Review pending posts, listings, and events</a></p>}
            {permission === "granted" && <p>Device notification permission is enabled.</p>}
            {permission === "denied" && <p>Notifications are blocked. You can enable them in your device or browser settings.</p>}
            <div
                className="notification-filters"
                aria-label="Notification filters">
                {filters.map((label) => (
                    <button
                        key={label}
                        aria-pressed={filter === label}
                        onClick={() => setFilter(label)}>
                        {label}
                        {items.some(item => needsNotificationAction(item) && (label === "All" || item.category === label)) && (
                            <span className="notification-action-dot" role="img" aria-label="Action required" />
                        )}
                    </button>
                ))}
            </div>
            {loading && <p role="status">Loading updates…</p>}
            {error && <p role="alert">{error}</p>}
            {!loading && !error && !visible.length && (
                <p>
                    You’re all caught up. New updates will
                    appear here.
                </p>
            )}
            {[...groups].map(([label, rows]) => (
                <section key={label}>
                    <h3>{label}</h3>
                    {rows.map((item) => (
                        <a
                            className="notification-row"
                            href={item.href}
                            key={item.id}>
                            <span
                                className="notification-symbol"
                                aria-hidden="true">
                                {symbols[item.category]}
                            </span>
                            <span>
                                <strong>{item.title}</strong>
                                {needsNotificationAction(item) && <span className="notification-action-label"><span className="notification-action-dot" aria-hidden="true" />Action required</span>}
                                <small>
                                    {new Date(
                                        item.createdAt
                                    ).toLocaleString()}
                                </small>
                            </span>
                        </a>
                    ))}
                </section>
            ))}
        </section>
    );
}
