// Build saved slots from a weekly schedule. The schedule itself never opens slots.
export function datesForStartDate(
    dates,
    previousStart,
    nextStart,
    regularDays
) {
    const remaining = dates.filter(
        (date) => date !== previousStart && date >= nextStart
    );
    if (
        nextStart &&
        (!regularDays ||
            regularDays.includes(
                new Date(`${nextStart}T00:00:00`).getDay()
            ))
    ) {
        return [...new Set([nextStart, ...remaining])]
            .sort()
            .slice(0, 90);
    }
    return remaining;
}

export function timeMinutes(value) {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(
        value || ""
    );
    return match
        ? Number(match[1]) * 60 + Number(match[2])
        : NaN;
}

export function timeValue(minutes) {
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function maxSlotsForSchedule(schedule, duration) {
    const available =
        timeMinutes(schedule.end) - timeMinutes(schedule.start);
    const length = Number(duration);
    if (
        !Number.isFinite(available) ||
        !Number.isInteger(length) ||
        length < 1 ||
        available < length
    )
        return 0;
    return Math.floor(available / length);
}

export function suggestSlotStarts(schedule, duration, count) {
    if (
        !Number.isInteger(count) ||
        count < 1 ||
        count > maxSlotsForSchedule(schedule, duration)
    )
        return [];
    const opens = timeMinutes(schedule.start);
    const available = timeMinutes(schedule.end) - opens;
    const extra = available - count * duration;
    return Array.from({ length: count }, (_, index) =>
        timeValue(
            count === 1
                ? opens + Math.floor(extra / 2)
                : opens +
                      index * duration +
                      Math.floor((extra * index) / (count - 1))
        )
    );
}

export function validateSlotTimetable(
    schedule,
    duration,
    starts
) {
    if (!Array.isArray(starts) || !starts.length)
        return "Choose at least one slot time.";
    const opens = timeMinutes(schedule.start);
    const closes = timeMinutes(schedule.end);
    const times = starts.map(timeMinutes);
    if (
        times.some(
            (time) =>
                !Number.isFinite(time) ||
                time < opens ||
                time + duration > closes
        )
    ) {
        return "Keep every slot within your regular schedule hours.";
    }
    const ordered = [...times].sort((a, b) => a - b);
    if (
        ordered.some(
            (time, index) =>
                index > 0 &&
                time - ordered[index - 1] < duration
        )
    ) {
        return "Move slots apart so appointments do not overlap.";
    }
    return "";
}

export function nearestAvailableSlotStart(
    schedule,
    duration,
    starts,
    movingIndex,
    desiredMinutes
) {
    const first = timeMinutes(schedule.start);
    const last = timeMinutes(schedule.end) - duration;
    if (
        !Number.isFinite(first) ||
        !Number.isFinite(last) ||
        last < first
    )
        return null;
    const otherTimes = starts
        .filter((_, index) => index !== movingIndex)
        .map(timeMinutes);
    const target = Math.round(desiredMinutes / 5) * 5;
    let nearest = null;
    for (let minute = first; minute <= last; minute += 5) {
        if (
            otherTimes.some(
                (other) =>
                    minute < other + duration &&
                    minute + duration > other
            )
        )
            continue;
        if (
            nearest === null ||
            Math.abs(minute - target) <
                Math.abs(nearest - target)
        )
            nearest = minute;
    }
    return nearest === null ? null : timeValue(nearest);
}

export function parseAppointmentPrice(value) {
    const text = String(value ?? "").trim();
    if (!/^(?:\d+|\d*\.\d{1,2})$/.test(text)) {
        throw new Error(
            "Enter a price in dollars with up to two decimal places."
        );
    }
    const cents = Math.round(Number(text) * 100);
    if (!Number.isSafeInteger(cents)) {
        throw new Error("Enter a valid appointment price.");
    }
    return cents / 100;
}

export function createIndividualSlots(
    options,
    existing,
    now = new Date()
) {
    if (
        !Array.isArray(options.dates) ||
        !options.dates.length ||
        options.dates.length > 90 ||
        new Set(options.dates).size !== options.dates.length ||
        !options.form_id ||
        !["in_person", "in_app"].includes(
            options.payment_method
        )
    ) {
        throw new Error(
            "Select up to 90 days, an appointment form, and a payment method."
        );
    }
    const starts = timeMinutes(options.start);
    const ends = timeMinutes(options.end);
    if (
        !Number.isFinite(starts) ||
        !Number.isFinite(ends) ||
        ends <= starts
    )
        throw new Error(
            "Choose an end time after the start time."
        );
    const price = parseAppointmentPrice(options.price);
    const slots = [];
    let skipped = 0;
    for (const day of options.dates) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day))
            throw new Error("Select valid calendar days.");
        const begins = new Date(`${day}T${options.start}:00`);
        const endsAt = new Date(`${day}T${options.end}:00`);
        if (
            !Number.isFinite(begins.getTime()) ||
            !Number.isFinite(endsAt.getTime()) ||
            `${begins.getFullYear()}-${String(begins.getMonth() + 1).padStart(2, "0")}-${String(begins.getDate()).padStart(2, "0")}` !==
                day
        )
            throw new Error("Select valid calendar days.");
        if (
            begins <= now ||
            existing.some((item) => {
                if (
                    item.status === "Cancelled" ||
                    item.status === "Unavailable"
                )
                    return false;
                const existingStart = new Date(
                    item.starts_at
                ).getTime();
                const existingEnd =
                    new Date(item.ends_at).getTime() ||
                    existingStart + 3600000;
                return (
                    existingStart < endsAt.getTime() &&
                    existingEnd > begins.getTime()
                );
            })
        ) {
            skipped += 1;
            continue;
        }
        slots.push({
            title: options.title.trim(),
            starts_at: begins.toISOString(),
            ends_at: endsAt.toISOString(),
            location: options.location.trim(),
            description: options.description.trim(),
            form_id: options.form_id,
            payment_method: options.payment_method,
            price,
            status: "Available",
            time_zone: options.time_zone
        });
    }
    return { slots, skipped };
}

export function createScheduleSlots(
    schedule,
    options,
    existing,
    now = new Date()
) {
    const selectedDates = options.dates || [];
    const startDate = new Date(`${options.from}T00:00:00`);
    const endDate = new Date(`${options.through}T00:00:00`);
    const daysInRange =
        Math.round((endDate - startDate) / 86400000) + 1;
    const usesSelectedDates = Array.isArray(options.dates);
    const validSelectedDates =
        usesSelectedDates &&
        selectedDates.length > 0 &&
        selectedDates.length <= 90 &&
        new Set(selectedDates).size === selectedDates.length &&
        selectedDates.every((key) => {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
            const date = new Date(`${key}T00:00:00`);
            return (
                Number.isFinite(date.getTime()) &&
                `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}` ===
                    key
            );
        });
    const duration = Number(options.duration);
    const maxPerDay = Number(options.maxPerDay);
    if (
        (usesSelectedDates
            ? !validSelectedDates
            : !Number.isFinite(startDate.getTime()) ||
              !Number.isFinite(endDate.getTime()) ||
              daysInRange < 1 ||
              daysInRange > 90) ||
        !Number.isInteger(duration) ||
        duration < 1 ||
        !Number.isInteger(maxPerDay) ||
        maxPerDay < 0 ||
        !schedule.days?.length ||
        !options.form_id ||
        !["in_person", "in_app"].includes(
            options.payment_method
        )
    ) {
        throw new Error(
            "Choose up to 90 valid days, a form, and valid slot settings."
        );
    }
    const price = parseAppointmentPrice(options.price);

    const dailyStarts = maxPerDay
        ? options.slotStarts ||
          suggestSlotStarts(schedule, duration, maxPerDay)
        : suggestSlotStarts(
              schedule,
              duration,
              maxSlotsForSchedule(schedule, duration)
          );
    if (maxPerDay && dailyStarts.length !== maxPerDay) {
        throw new Error(
            "Choose a start time for every slot in the daily timetable."
        );
    }
    const timetableError = validateSlotTimetable(
        schedule,
        duration,
        dailyStarts
    );
    if (timetableError) throw new Error(timetableError);

    const slots = [];
    let skipped = 0;
    const dates = usesSelectedDates
        ? selectedDates.map(
              (key) => new Date(`${key}T00:00:00`)
          )
        : Array.from({ length: daysInRange }, (_, index) => {
              const date = new Date(startDate);
              date.setDate(date.getDate() + index);
              return date;
          });
    for (const date of dates) {
        if (!schedule.days.includes(date.getDay())) continue;
        const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
        const opens = new Date(`${day}T${schedule.start}:00`);
        const closes = new Date(`${day}T${schedule.end}:00`);
        if (
            !Number.isFinite(opens.getTime()) ||
            !Number.isFinite(closes.getTime()) ||
            closes <= opens
        ) {
            throw new Error(
                "The regular schedule needs a valid start and end time."
            );
        }
        const existingToday = existing.filter(
            (item) =>
                item.status !== "Cancelled" &&
                item.status !== "Unavailable" &&
                new Date(item.starts_at).toDateString() ===
                    date.toDateString()
        ).length;
        const remaining = maxPerDay
            ? Math.max(0, maxPerDay - existingToday)
            : Infinity;
        let addedToday = 0;
        for (const startTime of dailyStarts) {
            if (addedToday >= remaining) {
                skipped += 1;
                continue;
            }
            const begins = new Date(
                `${day}T${startTime}:00`
            ).getTime();
            const ends = begins + duration * 60000;
            if (
                begins <= now.getTime() ||
                existing.some((item) => {
                    if (
                        item.status === "Cancelled" ||
                        item.status === "Unavailable"
                    )
                        return false;
                    const itemStart = new Date(
                        item.starts_at
                    ).getTime();
                    const itemEnd =
                        new Date(item.ends_at).getTime() ||
                        itemStart + 3600000;
                    return itemStart < ends && itemEnd > begins;
                })
            ) {
                skipped += 1;
                continue;
            }
            slots.push({
                title: options.title.trim(),
                starts_at: new Date(begins).toISOString(),
                ends_at: new Date(ends).toISOString(),
                location: options.location.trim(),
                description: options.description.trim(),
                form_id: options.form_id,
                payment_method: options.payment_method,
                price,
                status: "Available",
                time_zone: options.time_zone
            });
            if (slots.length > 1000) {
                throw new Error(
                    "This range would create over 1,000 slots. Choose fewer days or a longer appointment length."
                );
            }
            addedToday += 1;
        }
    }
    return { slots, skipped };
}
