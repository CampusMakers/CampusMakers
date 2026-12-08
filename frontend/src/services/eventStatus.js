export function eventStatusAt(post, now = Date.now()) {
    if (post.event_status === "Event Ended") return "Event Ended";
    if (post.event_status_mode !== "automatic") return post.event_status || "Upcoming";
    const sessions = (Array.isArray(post.event_hours)
        ? post.event_hours
        : []
    )
        .map((item) => ({
            start: new Date(
                `${item.date}T${item.start}`
            ).getTime(),
            end: new Date(`${item.date}T${item.end}`).getTime()
        }))
        .filter(
            (item) =>
                Number.isFinite(item.start) &&
                Number.isFinite(item.end) &&
                item.end > item.start
        )
        .sort((a, b) => a.start - b.start);
    if (sessions.length > 1) {
        if (now < sessions[0].start) return "Upcoming";
        if (
            sessions.some(
                (session) =>
                    now >= session.start && now < session.end
            )
        )
            return "In Progress";
        if (now < sessions.at(-1).end)
            return "Coming Back Soon";
        return "Event Ended";
    }
    if (post.event_ends_at && now >= new Date(post.event_ends_at).getTime()) return "Event Ended";
    if (post.event_starts_at && now >= new Date(post.event_starts_at).getTime()) return "In Progress";
    return "Upcoming";
}
