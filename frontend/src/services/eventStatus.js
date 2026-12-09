export function isMultiDayEvent(post) {
    const eventDates = new Set(
        (Array.isArray(post.event_hours) ? post.event_hours : [])
            .map((item) => item?.date)
            .filter(Boolean)
    );
    if (eventDates.size > 1) return true;

    if (!post.event_starts_at || !post.event_ends_at) return false;
    const starts = new Date(post.event_starts_at);
    const ends = new Date(post.event_ends_at);
    if (
        !Number.isFinite(starts.getTime()) ||
        !Number.isFinite(ends.getTime())
    )
        return false;
    try {
        const formatter = new Intl.DateTimeFormat("en-CA", {
            timeZone: post.event_time_zone || "UTC",
            year: "numeric",
            month: "2-digit",
            day: "2-digit"
        });
        return formatter.format(starts) !== formatter.format(ends);
    } catch {
        return starts.toISOString().slice(0, 10) !== ends.toISOString().slice(0, 10);
    }
}

export function eventStatusAt(post, now = Date.now()) {
    if (post.event_status === "Event Ended")
        return "Event Ended";
    const automatic = post.event_status_mode === "automatic";
    const multiDay = isMultiDayEvent(post);
    const sessions = (
        Array.isArray(post.event_hours) ? post.event_hours : []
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
        if (now < sessions[0].start)
            return automatic
                ? "Upcoming"
                : post.event_status === "Coming Back Soon" && !multiDay
                  ? "Upcoming"
                  : post.event_status || "Upcoming";
        if (
            sessions.some(
                (session) =>
                    now >= session.start && now < session.end
            )
        )
            return automatic
                ? "In Progress"
                : post.event_status || "In Progress";
        if (now < sessions.at(-1).end)
            return multiDay
                ? "Coming Back Soon"
                : automatic
                  ? "In Progress"
                  : post.event_status === "Coming Back Soon"
                    ? "In Progress"
                    : post.event_status || "In Progress";
        if (automatic) return "Event Ended";
    }
    if (!automatic)
        return post.event_status === "Coming Back Soon" && !multiDay
            ? "In Progress"
            : post.event_status || "Upcoming";
    if (
        post.event_ends_at &&
        now >= new Date(post.event_ends_at).getTime()
    )
        return "Event Ended";
    if (
        post.event_starts_at &&
        now >= new Date(post.event_starts_at).getTime()
    )
        return "In Progress";
    return "Upcoming";
}
