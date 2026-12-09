export function localDay(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function eventDays(start, end) {
    if (!start || !end || new Date(end) <= new Date(start))
        return [];
    const last = end.slice(0, 10);
    const date = new Date(`${start.slice(0, 10)}T00:00:00`);
    const days = [];
    while (localDay(date) <= last && days.length < 8) {
        days.push(localDay(date));
        date.setDate(date.getDate() + 1);
    }
    return days;
}
export function eventHours(start, end, overrides = []) {
    const days = eventDays(start, end);
    const from = start.slice(11, 16);
    const through = end.slice(11, 16);
    return days.map((date, index) => {
        const existing = overrides.find(
            (item) => item.date === date
        );
        return (
            existing || {
                date,
                start:
                    through > from || index === 0
                        ? from
                        : "00:00",
                end:
                    through > from || index === days.length - 1
                        ? through
                        : "23:59"
            }
        );
    });
}
export function eventHoursError(start, end, hours) {
    if (!start || !end) return "";
    if (new Date(end) <= new Date(start))
        return "Choose an end after the event starts.";
    if (eventDays(start, end).length > 7)
        return "An event can span up to seven calendar days.";
    if (eventDays(start, end).length > 0 && hours.length === 0)
        return "Keep at least one day in the event schedule.";
    if (
        hours.some(
            (item) =>
                !item.start ||
                !item.end ||
                item.end <= item.start ||
                new Date(`${item.date}T${item.start}`) <
                    new Date(start) ||
                new Date(`${item.date}T${item.end}`) >
                    new Date(end)
        )
    )
        return "Keep each day's hours within the event dates, with an end after its start.";
    return "";
}
