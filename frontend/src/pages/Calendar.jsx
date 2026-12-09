import { replaceNavigationRoute } from "../services/navigation";
import { calendarEventDays } from "../services/calendarEventDays";
import CalendarFilter from "../components/CalendarFilter";
import { matchesCalendarFilter, appointmentTone } from "../services/calendarFilters";
import { api } from "../services/api";
import { useEffect, useMemo, useState } from "react";

import {
    cancelEventRsvp,
    dateKey,
    hashParam,
    isEventHost,
    listEvents,
    rsvpToEvent
} from "../services/eventsApi";
import { requestLogin } from "../services/loginFlow";
import "./Calendar.css";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MAX_MONTHS_AHEAD = 6;
const VISIBLE_PER_DAY = 3;
const TONES = ["peach", "blue", "lavender", "yellow", "mint", "green"];

function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// Same host, same colour, so a maker's events are easy to spot.
function toneFor(event) {
    if (event.appointment) return appointmentTone(event);
    const seed = String(event.host || event.id);
    let hash = 0;
    for (let index = 0; index < seed.length; index += 1) {
        hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
    }
    return TONES[hash % TONES.length];
}

function formatClock(date) {
    return date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    });
}

function buildMonthCells(month) {
    const firstWeekday = month.getDay();
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();

    const cells = Array.from({ length: firstWeekday }, () => null);
    for (let day = 1; day <= daysInMonth; day += 1) {
        cells.push(new Date(month.getFullYear(), month.getMonth(), day));
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
}

function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// #calendar?date=YYYY-MM-DD (e.g. from the map) opens that day.
function linkedDay(today) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(hashParam("date") || "");
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (Number.isNaN(date.getTime()) || date < today) return null;
    const offset =
        (date.getFullYear() - today.getFullYear()) * 12 +
        date.getMonth() -
        today.getMonth();
    if (offset < 0 || offset > MAX_MONTHS_AHEAD) return null;
    return { offset, key: dateKey(date) };
}

function CalendarPage({ user }) {
    const [filter, setFilter] = useState(() => (hashParam("filter") === "customers" ? "seller" : hashParam("filter")) || "all");
    const [hiddenSlots, setHiddenSlots] = useState(() => {
        try { const value = JSON.parse(localStorage.getItem(`calendar-hidden:${user?.id}`) || "[]"); return Array.isArray(value) ? value : []; } catch { return []; }
    });
    const saveHiddenSlots = (value) => {
        setHiddenSlots(value);
        try { localStorage.setItem(`calendar-hidden:${user?.id}`, JSON.stringify(value)); } catch { /* Keep working when storage is unavailable. */ }
    };
    const [today] = useState(() => startOfDay(new Date()));
    const [monthOffset, setMonthOffset] = useState(() => linkedDay(today)?.offset ?? 0);
    const [selectedKey, setSelectedKey] = useState(
        () => linkedDay(today)?.key ?? dateKey(today)
    );
    const [reloadKey, setReloadKey] = useState(0);
    const [result, setResult] = useState({ key: null, status: "loading", events: [], error: "" });
    const [pendingId, setPendingId] = useState(null);
    const [actionError, setActionError] = useState("");

    useEffect(() => {
        const onHashChange = () => {
            const linked = linkedDay(today);
            if (!linked) return;
            setMonthOffset(linked.offset);
            setSelectedKey(linked.key);
            setFilter((hashParam("filter") === "customers" ? "seller" : hashParam("filter")) || "all");
        };
        window.addEventListener("hashchange", onHashChange);
        return () => window.removeEventListener("hashchange", onHashChange);
    }, [today]);

    useEffect(() => {
        const refresh = () => setReloadKey(key => key + 1);
        const timer = window.setInterval(refresh, 30000);
        window.addEventListener("focus", refresh);
        return () => { clearInterval(timer); window.removeEventListener("focus", refresh); };
    }, []);

    const viewMonth = useMemo(
        () => new Date(today.getFullYear(), today.getMonth() + monthOffset, 1),
        [today, monthOffset]
    );
    const cells = useMemo(() => buildMonthCells(viewMonth), [viewMonth]);

    // Load the visible month's events. RSVP state depends on who is signed in.
    const fetchKey = `${dateKey(viewMonth)}|${user?.id ?? "guest"}|${reloadKey}`;
    const loading = result.key !== fetchKey;
    useEffect(() => {
        const controller = new AbortController();
        const from = monthOffset === 0 ? today : viewMonth;
        const to = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1);
        Promise.allSettled([
            listEvents({ when: "all", from, to, signal: controller.signal }),
            user?.id ? api("/appointments/calendar", { signal: controller.signal }) : Promise.resolve([])
        ]).then(([eventResult, appointmentResult]) => {
            if (controller.signal.aborted) return;
            if (eventResult.status === "rejected") throw eventResult.reason;
            const appointments = appointmentResult.status === "fulfilled" ? appointmentResult.value : [];
            const events = [...eventResult.value, ...appointments.map(a => ({
                id: a.id, title: a.title || "Appointment", startsAt: new Date(a.starts_at),
                endsAt: a.ends_at ? new Date(a.ends_at) : null, host: `@${a.username}`,
                locationName: a.location || "Location to be arranged", goingCount: 0,
                appointment: true, booked: a.booked, username: a.username, owned: a.owned, customerBooked: a.customerBooked, buyer: a.buyer, status: a.status
            }))];
            setResult({ key: fetchKey, status: "ready", events, error: "", appointmentError: appointmentResult.status === "rejected" ? "Appointments could not be loaded. Events are still available." : "" });
        })
            .catch((error) => {
                if (controller.signal.aborted) return;
                setResult({
                    key: fetchKey,
                    status: "error",
                    events: [],
                    error: error.message || "Events could not be loaded."
                });
            });
        return () => controller.abort();
    }, [fetchKey, monthOffset, today, viewMonth, user?.id]);

    const eventsByDay = useMemo(() => {
        const byDay = {};
        cells.forEach((date) => {
            if (date && date >= today) byDay[dateKey(date)] = [];
        });
        if (loading) return byDay;

        result.events.filter(event => matchesCalendarFilter(event, filter)).forEach((event) => {
            if (!event.startsAt || (event.appointment && !event.booked && !event.owned && hiddenSlots.includes(event.id))) return;
            calendarEventDays(event, cells.filter(Boolean), today).forEach(key => {
                byDay[key].push({ ...event, tone: toneFor(event), time: formatClock(event.startsAt) });
            });
        });

        Object.values(byDay).forEach((list) =>
            list.sort((a, b) => a.startsAt - b.startsAt)
        );
        return byDay;
    }, [cells, today, result.events, loading, hiddenSlots, filter]);

    const eventLegend = Array.from(
        new Map(Object.values(eventsByDay).flat()
            .filter(event => !event.appointment)
            .map(event => [event.host || event.id, { tone: event.tone, label: event.host ? `Events by ${event.host}` : event.title }]))
            .values()
    );

    const selectedDate = cells.find((date) => date && dateKey(date) === selectedKey);
    const selectedEvents = selectedDate ? eventsByDay[selectedKey] || [] : [];

    const changeMonth = (step) => {
        const next = Math.min(MAX_MONTHS_AHEAD, Math.max(0, monthOffset + step));
        setMonthOffset(next);
        const key = dateKey(next === 0 ? today : new Date(today.getFullYear(), today.getMonth() + next, 1));
        setSelectedKey(key);
        replaceNavigationRoute(`calendar?date=${key}&filter=${encodeURIComponent(filter)}`);
        setActionError("");
    };

    const selectDay = (date) => {
        setSelectedKey(dateKey(date));
        replaceNavigationRoute(`calendar?date=${dateKey(date)}&filter=${encodeURIComponent(filter)}`);
        setActionError("");
        requestAnimationFrame(() => {
            document.getElementById("calendar-day-panel")?.scrollIntoView({
                behavior: prefersReducedMotion() ? "auto" : "smooth",
                block: "nearest"
            });
        });
    };

    const updateEvent = (id, change) =>
        setResult((current) => ({
            ...current,
            events: current.events.map((event) =>
                event.id === id ? { ...event, ...change(event) } : event
            )
        }));

    const toggleRsvp = async (event) => {
        if (!user?.id) {
            requestLogin("join this event");
            return;
        }
        const going = event.myRsvp === "going";
        const previous = {
            myRsvp: event.myRsvp,
            goingCount: event.goingCount,
            interestedCount: event.interestedCount
        };
        setPendingId(event.id);
        setActionError("");
        // Show the change straight away; undo it if the request fails.
        updateEvent(event.id, (current) => ({
            myRsvp: going ? null : "going",
            goingCount: current.goingCount + (going ? -1 : 1),
            interestedCount:
                current.interestedCount - (current.myRsvp === "interested" ? 1 : 0)
        }));
        try {
            if (going) await cancelEventRsvp(event.id);
            else await rsvpToEvent(event.id, "going");
        } catch (error) {
            updateEvent(event.id, () => previous);
            setActionError(
                `${going ? "Leaving" : "Joining"} "${event.title}" failed: ${error.message}`
            );
        } finally {
            setPendingId(null);
        }
    };

    const monthLabel = viewMonth.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric"
    });

    return (
        <div className="calendar-page">
            {/* MONTH NAVIGATION */}
            <div className="calendar-month-bar">
                <button
                    type="button"
                    className="calendar-arrow"
                    aria-label="Previous month"
                    disabled={monthOffset === 0}
                    onClick={() => changeMonth(-1)}>
                    &#10094;
                </button>

                <h2 className="calendar-month-title" aria-live="polite">
                    {monthLabel}
                </h2>

                <button
                    type="button"
                    className="calendar-arrow"
                    aria-label="Next month"
                    disabled={monthOffset === MAX_MONTHS_AHEAD}
                    onClick={() => changeMonth(1)}>
                    &#10095;
                </button>
            </div>

            <div className="calendar-toolbar">
                <CalendarFilter seller={Boolean(user?.sellerVerified)} value={filter} onChange={value => { setFilter(value); setActionError(""); replaceNavigationRoute(`calendar?date=${selectedKey || dateKey(viewMonth)}&filter=${encodeURIComponent(value)}`); }} />
                {user && hiddenSlots.length > 0 && <button type="button" className="calendar-event-view" onClick={() => saveHiddenSlots([])}>Restore hidden ({hiddenSlots.length})</button>}
            </div>
                        {!loading && result.appointmentError && <p role="alert">{result.appointmentError}</p>}
            {/* MONTH GRID */}
            <div className="calendar-grid-panel" aria-busy={loading}>
                <div className="calendar-weekdays" aria-hidden="true">
                    {WEEKDAYS.map((weekday) => (
                        <span key={weekday}>{weekday}</span>
                    ))}
                </div>

                <div className="calendar-grid" role="group" aria-label={monthLabel}>
                    {cells.map((date, index) => {
                        if (!date) {
                            return (
                                <span
                                    className="calendar-day calendar-day-empty"
                                    key={`empty-${index}`}
                                    aria-hidden="true"
                                />
                            );
                        }

                        const key = dateKey(date);
                        const isPast = date < today;
                        const isToday = key === dateKey(today);
                        const events = eventsByDay[key] || [];
                        const extra = events.length - VISIBLE_PER_DAY;
                        const fullLabel = date.toLocaleDateString("en-US", {
                            weekday: "long",
                            month: "long",
                            day: "numeric"
                        });

                        return (
                            <button
                                type="button"
                                key={key}
                                className={`calendar-day${isToday ? " calendar-day-today" : ""}`}
                                disabled={isPast}
                                aria-pressed={selectedKey === key}
                                aria-label={
                                    isPast || loading
                                        ? fullLabel
                                        : `${fullLabel}, ${events.length} ${events.length === 1 ? "item" : "items"}`
                                }
                                onClick={() => selectDay(date)}>
                                <span className="calendar-day-number">{date.getDate()}</span>

                                {!isPast && (
                                    <span className="calendar-day-events" aria-hidden="true">
                                        {events.slice(0, VISIBLE_PER_DAY).map((event) => (
                                            <span
                                                className={`calendar-chip ${event.tone}`}
                                                key={event.id}>
                                                {event.title}
                                            </span>
                                        ))}
                                        {extra > 0 && (
                                            <span className="calendar-more">+{extra} more</span>
                                        )}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            <details className="calendar-key" open>
                <summary>Color key</summary>
                <div className="calendar-legend" aria-label="Calendar colors">
                    {user?.sellerVerified && <>
                        <span className="seller-available">Your availability</span>
                        <span className="seller-booked">Booked by customers</span>
                    </>}
                    <span className="personal-booking">Appointments you booked</span>
                    <span className="followed-availability">Followed creators’ availability</span>
                    {eventLegend.map(({ tone, label }) => (
                        <span className={tone} key={label}>{label}</span>
                    ))}
                </div>
            </details>

            {/* SELECTED DAY EVENTS */}
            <section className="calendar-day-panel" id="calendar-day-panel" aria-live="polite">
                {result.status === "error" && !loading ? (
                    <div className="calendar-empty calendar-error" role="alert">
                        <p>Events could not be loaded. {result.error}</p>
                        <button
                            type="button"
                            className="calendar-retry"
                            onClick={() => setReloadKey((key) => key + 1)}>
                            Try again
                        </button>
                    </div>
                ) : selectedDate ? (
                    <>
                        <div className="calendar-panel-heading">
                            <h3>
                                {selectedDate.toLocaleDateString("en-US", {
                                    weekday: "long",
                                    month: "long",
                                    day: "numeric"
                                })}
                            </h3>

                            {!loading && (
                                <span className="calendar-count">
                                    {selectedEvents.length}{" "}
                                    {selectedEvents.length === 1 ? "item" : "items"}
                                </span>
                            )}
                        </div>

                        {actionError && (
                            <p className="calendar-action-error" role="alert">
                                {actionError}
                            </p>
                        )}

                        {loading ? (
                            <p className="calendar-empty">Loading calendar…</p>
                        ) : selectedEvents.length ? (
                            <div
                                className="calendar-project-list"
                                key={selectedKey}
                                tabIndex="0"
                                aria-label="Activity on this day">
                                {selectedEvents.map((event) => {
                                    const [clock, period] = event.time.split(" ");
                                    const hosting = isEventHost(event, user);
                                    const going = event.myRsvp === "going";
                                    return (
                                        <article className="calendar-project-card" key={event.id}>
                                            <div className={`calendar-project-time ${event.tone}`}>
                                                <strong>{clock}</strong>
                                                <span>{period}</span>
                                            </div>

                                            <div className="calendar-project-info">
                                                <h4>{event.appointment && event.booked ? <a className="calendar-appointment-title" href={`#booking/${String(event.id).replace(/^booking-/, "")}`}>{event.title}</a> : event.title}</h4>
                                                <p className="calendar-project-creator">{event.host}</p>
                                                <p className="calendar-project-location">
                                                    <svg
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="2"
                                                        aria-hidden="true">
                                                        <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
                                                        <circle cx="12" cy="10" r="2.5" />
                                                    </svg>
                                                    {event.locationName}
                                                </p>

                                                <p className="calendar-project-items">
                                                    {event.endsAt
                                                        ? `Until ${formatClock(event.endsAt)} · `
                                                        : ""}
                                                    {event.appointment ? (event.owned ? (event.customerBooked ? `Booked by ${event.buyer || "a customer"} · ${event.status}` : "Your available appointment") : event.booked ? "Booked by you" : "Available to book") : `${event.goingCount} going`}
                                                    {event.interestedCount
                                                        ? ` · ${event.interestedCount} interested`
                                                        : ""}
                                                </p>

                                                <div className="calendar-event-actions">
                                                    {event.postId && <a className="calendar-event-view" href={`#explore/post-${event.postId}?from=calendar`}>View in Explore</a>}
                                                    {event.hasCoordinates && (
                                                        <button
                                                            type="button"
                                                            className="calendar-event-view"
                                                            onClick={() => {
                                                                window.location.hash = `map?event=${event.id}`;
                                                            }}>
                                                            View on map
                                                        </button>
                                                    )}

                                                    {event.appointment ? (
                                                        <>
                                                            <a className="calendar-event-view" href={event.owned ? `#seller-appointment/${String(event.id).replace(/^owned-/, "")}?date=${dateKey(event.startsAt)}` : event.booked ? `#booking/${String(event.id).replace(/^booking-/, "")}` : `#seller-availability/${encodeURIComponent(event.username)}?appointment=${encodeURIComponent(String(event.id).replace(/^slot-/, ""))}&date=${dateKey(event.startsAt)}`}>
                                                                {event.owned ? "Manage appointment" : event.booked ? "View appointment details" : "View availability & book"}
                                                            </a>
                                                            {!event.booked && !event.owned && <button type="button" className="calendar-event-view" onClick={() => saveHiddenSlots([...hiddenSlots, event.id])}>Hide from my calendar</button>}
                                                        </>
                                                    ) : hosting ? (
                                                        <span className="calendar-event-host-label">
                                                            Hosted by you
                                                        </span>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            className="calendar-event-join"
                                                            disabled={pendingId === event.id}
                                                            aria-pressed={going}
                                                            onClick={() => toggleRsvp(event)}>
                                                            {going ? "Leave event" : "Join event"}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        ) : (
                            <p className="calendar-empty">No activity matches this filter on this day.</p>
                        )}
                    </>
                ) : (
                    <p className="calendar-empty">Tap a day to see its activity.</p>
                )}
            </section>
        </div>
    );
}

export default CalendarPage;
