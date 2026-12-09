import { dateKey } from "./eventsApi.js";
// End times are exclusive: ending at midnight does not occupy the next day.
export function calendarEventDays(event, dates, today) {
    const start = event.startsAt?.getTime();
    if (!Number.isFinite(start)) return [];
    const end =
        event.endsAt?.getTime() ??
        start + (event.appointment ? 1 : 2 * 60 * 60 * 1000);
    return dates
        .filter((day) => {
            const next = new Date(
                day.getFullYear(),
                day.getMonth(),
                day.getDate() + 1
            );
            return (
                day >= today &&
                start < next.getTime() &&
                Math.max(start + 1, end) > day.getTime()
            );
        })
        .map(dateKey);
}
