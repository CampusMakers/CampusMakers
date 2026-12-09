import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { localDay, eventDays } from "./eventSchedule";

const DAY_NAMES = [
    "Sun",
    "Mon",
    "Tue",
    "Wed",
    "Thu",
    "Fri",
    "Sat"
];
const minutes = (time) =>
    Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const timeLabel = (time) =>
    time ? new Date(`2000-01-01T${time}`).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    }) : "";

function DateTimePicker({
    label,
    value,
    minimum,
    onSave,
    onClose
}) {
    const [date, setDate] = useState(
        value?.slice(0, 10) || minimum.slice(0, 10)
    );
    const [time, setTime] = useState(
        value?.slice(11, 16) || "09:00"
    );
    const [month, setMonth] = useState(
        () => new Date(`${date.slice(0, 7)}-01T00:00:00`)
    );
    const dialog = useRef(null);
    useEffect(() => {
        const previous = document.activeElement;
        const overflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        dialog.current?.querySelector("button")?.focus();
        return () => {
            document.body.style.overflow = overflow;
            previous?.focus();
        };
    }, []);
    const count = new Date(
        month.getFullYear(),
        month.getMonth() + 1,
        0
    ).getDate();
    const selected = `${date}T${time}`;
    return createPortal(
        <div
            className="appointment-date-picker-backdrop event-date-backdrop"
            onClick={onClose}>
            <section
                ref={dialog}
                className="appointment-date-picker appointment-month-view"
                role="dialog"
                aria-modal="true"
                aria-label={label}
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => {
                    if (event.key === "Escape") onClose();
                    if (event.key === "Tab") {
                        const controls = [
                            ...dialog.current.querySelectorAll(
                                "button:not(:disabled), input"
                            )
                        ];
                        const first = controls[0],
                            last = controls.at(-1);
                        if (
                            event.shiftKey &&
                            document.activeElement === first
                        ) {
                            event.preventDefault();
                            last.focus();
                        } else if (
                            !event.shiftKey &&
                            document.activeElement === last
                        ) {
                            event.preventDefault();
                            first.focus();
                        }
                    }
                }}>
                <h2>{label}</h2>
                <div className="appointment-month-heading">
                    <button
                        type="button"
                        aria-label="Previous month"
                        disabled={
                            localDay(month).slice(0, 7) <=
                            minimum.slice(0, 7)
                        }
                        onClick={() =>
                            setMonth(
                                new Date(
                                    month.getFullYear(),
                                    month.getMonth() - 1,
                                    1
                                )
                            )
                        }>
                        &larr;
                    </button>
                    <strong>
                        {month.toLocaleDateString("en-US", {
                            month: "long",
                            year: "numeric"
                        })}
                    </strong>
                    <button
                        type="button"
                        aria-label="Next month"
                        onClick={() =>
                            setMonth(
                                new Date(
                                    month.getFullYear(),
                                    month.getMonth() + 1,
                                    1
                                )
                            )
                        }>
                        &rarr;
                    </button>
                </div>
                <div className="appointment-month-grid">
                    {DAY_NAMES.map((name) => (
                        <strong key={name}>{name}</strong>
                    ))}
                    {Array.from(
                        { length: month.getDay() },
                        (_, index) => (
                            <span key={`blank-${index}`} />
                        )
                    )}
                    {Array.from(
                        { length: count },
                        (_, index) => {
                            const key = localDay(
                                new Date(
                                    month.getFullYear(),
                                    month.getMonth(),
                                    index + 1
                                )
                            );
                            return (
                                <button
                                    type="button"
                                    key={key}
                                    disabled={
                                        key <
                                        minimum.slice(0, 10)
                                    }
                                    className={
                                        key === date
                                            ? "appointment-month-selected"
                                            : ""
                                    }
                                    aria-label={key}
                                    aria-pressed={key === date}
                                    onClick={() =>
                                        setDate(key)
                                    }>
                                    {index + 1}
                                </button>
                            );
                        }
                    )}
                </div>
                <label className="event-picker-time">
                    Time
                    <input
                        type="time"
                        lang="en-US"
                        value={time}
                        onChange={(event) =>
                            setTime(event.target.value)
                        }
                    />
                    {time && <span>{timeLabel(time)}</span>}
                </label>
                <div className="appointment-date-picker-footer">
                    <button
                        type="button"
                        className="profile-action-button"
                        onClick={onClose}>
                        Cancel
                    </button>
                    <button
                        type="button"
                        className="profile-action-button"
                        disabled={
                            !date || !time || selected < minimum
                        }
                        onClick={() => {
                            onSave(selected);
                            onClose();
                        }}>
                        Done
                    </button>
                </div>
            </section>
        </div>,
        document.body
    );
}

export default function EventScheduleFields({
    start,
    end,
    onStart,
    onEnd,
    hours,
    onHours,
    onRemoveDay,
    onAddDay,
    error
}) {
    const [picker, setPicker] = useState(null);
    const [weekOffset, setWeekOffset] = useState(0);
    const dates = eventDays(start, end);
    const first = new Date(
        `${dates[0] || localDay(new Date())}T00:00:00`
    );
    first.setDate(
        first.getDate() -
            first.getDay() +
            (dates.length > 1 ? weekOffset : 0) * 7
    );
    const week = Array.from({ length: 7 }, (_, index) => {
        const date = new Date(first);
        date.setDate(date.getDate() + index);
        return localDay(date);
    });
    const display = (value) =>
        value
            ? new Date(value).toLocaleString("en-US", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  hour12: true
              })
            : "Choose date & time";
    return (
        <>
            <div className="event-time-fields">
                <div>
                    <strong>Start date &amp; time</strong>
                    <button
                        type="button"
                        className="event-date-trigger"
                        onClick={() => setPicker("start")}>
                        {display(start)}
                    </button>
                </div>
                <div>
                    <strong>End date &amp; time</strong>
                    <button
                        type="button"
                        className="event-date-trigger"
                        onClick={() => setPicker("end")}>
                        {display(end)}
                    </button>
                </div>
            </div>
            {picker && (
                <DateTimePicker
                    label={
                        picker === "start"
                            ? "Event starts"
                            : "Event ends"
                    }
                    value={picker === "start" ? start : end}
                    minimum={
                        picker === "end" && start
                            ? start
                            : `${localDay(new Date())}T00:00`
                    }
                    onSave={(value) => {
                        if (picker === "start") {
                            onStart(value);
                            setWeekOffset(0);
                        } else onEnd(value);
                    }}
                    onClose={() => setPicker(null)}
                />
            )}
            {dates.length > 1 && dates.length <= 7 && (
                <section
                    className="event-week-schedule"
                    aria-label="Event week view">
                    <div className="appointment-month-heading">
                        <button
                            type="button"
                            aria-label="Previous week"
                            disabled={weekOffset === 0}
                            onClick={() => setWeekOffset(0)}>
                            &larr;
                        </button>
                        <strong>
                            {new Date(
                                `${week[0]}T00:00`
                            ).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric"
                            })}{" "}
                            –{" "}
                            {new Date(
                                `${week[6]}T00:00`
                            ).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric"
                            })}
                        </strong>
                        <button
                            type="button"
                            aria-label="Next week"
                            disabled={
                                weekOffset === 1 ||
                                dates.at(-1) <= week[6]
                            }
                            onClick={() => setWeekOffset(1)}>
                            &rarr;
                        </button>
                    </div>
                    <p>
                        Adjust each day's hours below. Swipe
                        sideways to see the week.
                    </p>
                    <div className="event-week-scroll">
                        <div className="event-week-grid">
                            <div className="event-week-hour-labels">
                                {Array.from(
                                    { length: 24 },
                                    (_, hour) => (
                                        <span
                                            key={hour}
                                            style={{
                                                top:
                                                    32 +
                                                    hour * 15
                                            }}>
                                            {hour % 12 || 12}
                                            {hour < 12
                                                ? "am"
                                                : "pm"}
                                        </span>
                                    )
                                )}
                            </div>
                            {week.map((date) => {
                                const block = hours.find(
                                    (item) => item.date === date
                                );
                                return (
                                    <div
                                        className="event-week-day"
                                        key={date}>
                                        <strong>
                                            {
                                                DAY_NAMES[
                                                    new Date(
                                                        `${date}T00:00`
                                                    ).getDay()
                                                ]
                                            }{" "}
                                            {Number(
                                                date.slice(-2)
                                            )}
                                        </strong>
                                        <div className="event-week-track">
                                            {block &&
                                                block.end >
                                                    block.start && (
                                                    <div
                                                        className="event-week-block"
                                                        style={{
                                                            top:
                                                                minutes(
                                                                    block.start
                                                                ) *
                                                                0.25,
                                                            height:
                                                                (minutes(
                                                                    block.end
                                                                ) -
                                                                    minutes(
                                                                        block.start
                                                                    )) *
                                                                0.25
                                                        }}>
                                                        <span>
                                                            {timeLabel(
                                                                block.start
                                                            )}
                                                            <br />
                                                            {timeLabel(
                                                                block.end
                                                            )}
                                                        </span>
                                                    </div>
                                                )}
                                            {!block &&
                                                dates.includes(
                                                    date
                                                ) && (
                                                    <button
                                                        type="button"
                                                        className="event-week-add-day"
                                                        onClick={() =>
                                                            onAddDay(
                                                                date
                                                            )
                                                        }>
                                                        + Add
                                                        day
                                                    </button>
                                                )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                    <div className="event-daily-hours">
                        {hours.map((item) => (
                            <div key={item.date}>
                                <strong>
                                    {new Date(
                                        `${item.date}T00:00`
                                    ).toLocaleDateString(
                                        "en-US",
                                        {
                                            weekday: "short",
                                            month: "short",
                                            day: "numeric"
                                        }
                                    )}
                                </strong>
                                <button
                                    type="button"
                                    className="event-remove-day"
                                    aria-label={`Remove ${item.date} from event schedule`}
                                    onClick={() =>
                                        onRemoveDay(item.date)
                                    }>
                                    &minus; Remove day
                                </button>
                                <label>
                                    Starts
                                    <input
                                        type="time"
                                        lang="en-US"
                                        value={item.start}
                                        onChange={(event) =>
                                            onHours(
                                                hours.map(
                                                    (row) =>
                                                        row.date ===
                                                        item.date
                                                            ? {
                                                                  ...row,
                                                                  start: event
                                                                      .target
                                                                      .value
                                                              }
                                                            : row
                                                )
                                            )
                                        }
                                    />
                                    <span>{timeLabel(item.start)}</span>
                                </label>
                                <label>
                                    Ends
                                    <input
                                        type="time"
                                        lang="en-US"
                                        value={item.end}
                                        onChange={(event) =>
                                            onHours(
                                                hours.map(
                                                    (row) =>
                                                        row.date ===
                                                        item.date
                                                            ? {
                                                                  ...row,
                                                                  end: event
                                                                      .target
                                                                      .value
                                                              }
                                                            : row
                                                )
                                            )
                                        }
                                    />
                                    <span>{timeLabel(item.end)}</span>
                                </label>
                            </div>
                        ))}
                    </div>
                </section>
            )}
            {error && <p role="alert">{error}</p>}
        </>
    );
}
