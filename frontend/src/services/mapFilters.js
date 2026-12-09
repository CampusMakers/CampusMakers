export const mapFilters = [
    ["all", "All upcoming events"],
    ["today", "Today"],
    ["week", "Next 7 days"],
    ["month", "Next 30 days"],
    ["going", "Events I joined"]
];
export function nearbyEvent(event, center) {
    if (!event.hasCoordinates) return false;
    const radians = (value) => (value * Math.PI) / 180;
    const lat = radians(event.lat - center.lat),
        lng = radians(event.lng - center.lng);
    const a =
        Math.sin(lat / 2) ** 2 +
        Math.cos(radians(center.lat)) *
            Math.cos(radians(event.lat)) *
            Math.sin(lng / 2) ** 2;
    return (
        6371 *
            2 *
            Math.atan2(
                Math.sqrt(a),
                Math.sqrt(Math.max(0, 1 - a))
            ) <=
        5
    );
}
export function filterMapEvents(events, filter, center, now) {
    const start = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate()
    );
    const end = new Date(start);
    end.setDate(
        end.getDate() +
            (filter === "week"
                ? 7
                : filter === "month"
                  ? 30
                  : 1)
    );
    return events.filter((event) => {
        if (center && !nearbyEvent(event, center)) return false;
        if (filter === "going") return event.myRsvp === "going";
        if (filter === "all") return true;
        return (
            event.startsAt &&
            event.startsAt < end &&
            (event.endsAt ||
                new Date(event.startsAt.getTime() + 7200000)) >=
                start
        );
    });
}
