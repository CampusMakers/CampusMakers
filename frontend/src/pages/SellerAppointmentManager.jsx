import ActionIcon from "../components/ActionIcon";
import AppointmentAnswers from "../components/AppointmentAnswers";
import DismissItem, { DismissNotice } from "../components/DismissItem";
import { useDismissedItems } from "../services/useDismissedItems";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
    loadAppointments,
    loadAppointmentPreferences,
    saveAppointmentPreferences,
    createAppointments,
    updateAppointment,
    rejectAppointmentBooking,
    cancelSellerAppointmentBooking,
    loadSellerCancelledBookings
} from "../services/appointmentsApi";
import {
    deviceTimeZone,
    formatScheduledTime
} from "../services/dateTime";
import {
    createIndividualSlots,
    datesForStartDate,
    createScheduleSlots,
    maxSlotsForSchedule,
    nearestAvailableSlotStart,
    parseAppointmentPrice,
    suggestSlotStarts,
    timeMinutes,
    timeValue,
    validateSlotTimetable
} from "./appointmentSlotGeneration";
import "./SellerAppointmentManager.css";

const WEEKDAYS = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday"
];
const DEFAULT_PREFERENCES = {
    days: [],
    start: "09:00",
    end: "17:00",
    location: "",
    forms: [],
    activeFormId: ""
};
const PRICE_FORMATTER = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
});

function priceLabel(value) {
    return value == null
        ? "Not set"
        : PRICE_FORMATTER.format(value);
}

function dateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function localDate(key, time = "00:00") {
    return new Date(`${key}T${time}:00`);
}

function timeLabel(date) {
    return date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    });
}

function AppointmentDatePicker({
    selected,
    startDate,
    onToggle,
    onClose,
    regularDays,
    allowedDates = null,
    items
}) {
    const [month, setMonth] = useState(() => {
        const first = new Date();
        return new Date(
            first.getFullYear(),
            first.getMonth(),
            1
        );
    });
    const offset = month.getDay();
    const length = new Date(
        month.getFullYear(),
        month.getMonth() + 1,
        0
    ).getDate();
    const today = dateKey(new Date());
    const firstMonth = new Date(
        new Date().getFullYear(),
        new Date().getMonth(),
        1
    );

    function shift(amount) {
        setMonth(
            new Date(
                month.getFullYear(),
                month.getMonth() + amount,
                1
            )
        );
    }

    return (
        <div
            className="appointment-date-picker-backdrop"
            onClick={onClose}>
            <div
                className="appointment-date-picker appointment-month-view"
                role="dialog"
                aria-modal="true"
                aria-label="Select appointment days"
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => {
                    if (event.key === "Escape") onClose();
                }}>
                <div className="appointment-date-picker-intro">
                    <h2>Select days</h2>
                    <p>
                        Choose the days that should get these
                        time slots. You can select up to 90
                        days.
                    </p>
                </div>
                <div className="appointment-month-heading">
                    <button
                        type="button"
                        aria-label="Previous month"
                        disabled={month <= firstMonth}
                        onClick={() => shift(-1)}>
                        ←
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
                        onClick={() => shift(1)}>
                        →
                    </button>
                </div>
                <div className="appointment-month-grid">
                    {WEEKDAYS.map((name) => (
                        <strong key={name}>
                            {name.slice(0, 3)}
                        </strong>
                    ))}
                    {Array.from(
                        { length: offset },
                        (_, index) => (
                            <span key={`blank-${index}`} />
                        )
                    )}
                    {Array.from({ length }, (_, index) => {
                        const date = new Date(
                            month.getFullYear(),
                            month.getMonth(),
                            index + 1
                        );
                        const key = dateKey(date);
                        const isSelected =
                            selected.includes(key);
                        const unavailable =
                            key < today ||
                            key < startDate ||
                            (allowedDates &&
                                !allowedDates.includes(key)) ||
                            (regularDays &&
                                !regularDays.includes(
                                    date.getDay()
                                )) ||
                            (!isSelected &&
                                selected.length >= 90);
                        const count = slotsForDay(key, items);
                        return (
                            <button
                                type="button"
                                key={key}
                                className={
                                    isSelected
                                        ? "appointment-month-selected"
                                        : ""
                                }
                                aria-pressed={isSelected}
                                aria-label={`${key}${isSelected ? ", selected" : ""}${unavailable ? ", unavailable" : ""}`}
                                disabled={unavailable}
                                onClick={() => onToggle(key)}>
                                <strong>{index + 1}</strong>
                                {count.filter(
                                    (slot) => slot.buyer
                                ).length > 0 && (
                                    <small>
                                        {
                                            count.filter(
                                                (slot) =>
                                                    slot.buyer
                                            ).length
                                        }{" "}
                                        booked
                                    </small>
                                )}
                                {count.filter(
                                    (slot) => !slot.buyer
                                ).length > 0 && (
                                    <small>
                                        {
                                            count.filter(
                                                (slot) =>
                                                    !slot.buyer
                                            ).length
                                        }{" "}
                                        open
                                    </small>
                                )}
                            </button>
                        );
                    })}
                </div>
                <div className="appointment-date-picker-footer">
                    <span>
                        {selected.length}{" "}
                        {selected.length === 1 ? "day" : "days"}{" "}
                        selected
                    </span>
                    <button
                        type="button"
                        className="profile-action-button profile-action-primary"
                        onClick={onClose}>
                        Done
                    </button>
                </div>
            </div>
        </div>
    );
}

function DailySlotTimeline({
    schedule,
    duration,
    starts,
    onMove,
    error,
    day
}) {
    const drag = useRef(null);
    const opens = timeMinutes(schedule.start);
    const closes = timeMinutes(schedule.end);
    const span = closes - opens;
    const pixelsPerMinute = 1.2;
    const tickMinutes = [];
    for (let minute = opens; minute <= closes; minute += 60)
        tickMinutes.push(minute);
    if (tickMinutes.at(-1) !== closes) tickMinutes.push(closes);

    function move(index, desired) {
        const next = nearestAvailableSlotStart(
            schedule,
            duration,
            starts,
            index,
            desired
        );
        if (next) onMove(index, next);
    }

    return (
        <section
            className="appointment-timetable"
            aria-label="Daily appointment timetable">
            <div className="appointment-timetable-heading">
                <strong>Daily timetable</strong>
                <p>
                    Drag the appointment blocks to leave the
                    breaks you want. These times repeat on your
                    selected schedule days.
                </p>
            </div>
            <div
                className="appointment-day-grid"
                style={{ height: span * pixelsPerMinute }}>
                {tickMinutes.map((minute) => (
                    <div
                        className="appointment-day-hour"
                        key={minute}
                        style={{
                            top:
                                (minute - opens) *
                                pixelsPerMinute
                        }}>
                        <span>
                            {timeLabel(
                                localDate(
                                    day,
                                    timeValue(minute)
                                )
                            )}
                        </span>
                    </div>
                ))}
                {starts.map((start, index) => {
                    const startMinute = timeMinutes(start);
                    return (
                        <button
                            type="button"
                            key={index}
                            className={`appointment-day-block${duration <= 15 ? " appointment-day-block-compact" : ""}`}
                            style={{
                                top:
                                    (startMinute - opens) *
                                    pixelsPerMinute,
                                height:
                                    duration * pixelsPerMinute
                            }}
                            aria-label={`Slot ${index + 1}, ${timeLabel(localDate(day, start))} to ${timeLabel(new Date(localDate(day, start).getTime() + duration * 60000))}. Drag or use arrow keys to move.`}
                            onPointerDown={(event) => {
                                event.preventDefault();
                                event.currentTarget.setPointerCapture(
                                    event.pointerId
                                );
                                drag.current = {
                                    index,
                                    y: event.clientY,
                                    start: startMinute
                                };
                            }}
                            onPointerMove={(event) => {
                                if (
                                    drag.current?.index !==
                                    index
                                )
                                    return;
                                move(
                                    index,
                                    drag.current.start +
                                        (event.clientY -
                                            drag.current.y) /
                                            pixelsPerMinute
                                );
                            }}
                            onPointerUp={() => {
                                drag.current = null;
                            }}
                            onPointerCancel={() => {
                                drag.current = null;
                            }}
                            onKeyDown={(event) => {
                                if (
                                    event.key !== "ArrowUp" &&
                                    event.key !== "ArrowDown"
                                )
                                    return;
                                event.preventDefault();
                                move(
                                    index,
                                    startMinute +
                                        (event.key ===
                                        "ArrowDown"
                                            ? 5
                                            : -5)
                                );
                            }}>
                            <strong>Slot {index + 1}</strong>
                            <span>
                                {timeLabel(
                                    localDate(day, start)
                                )}{" "}
                                –{" "}
                                {timeLabel(
                                    new Date(
                                        localDate(
                                            day,
                                            start
                                        ).getTime() +
                                            duration * 60000
                                    )
                                )}
                            </span>
                        </button>
                    );
                })}
            </div>
            <div className="appointment-timetable-times">
                {starts.map((start, index) => (
                    <label key={index}>
                        Slot {index + 1} start
                        <input
                            type="time"
                            lang="en-US"
                            value={start}
                            onChange={(event) =>
                                onMove(
                                    index,
                                    event.target.value
                                )
                            }
                        />
                        {start && <span>{timeLabel(localDate(day, start))}</span>}
                    </label>
                ))}
            </div>
            {error && (
                <p
                    className="appointment-timetable-error"
                    role="alert">
                    {error}
                </p>
            )}
        </section>
    );
}

function slotsForDay(day, items, now = Date.now()) {
    return items
        .filter(
            (item) =>
                item.starts_at &&
                new Date(item.starts_at).getTime() > now &&
                dateKey(new Date(item.starts_at)) === day &&
                item.status !== "Cancelled" &&
                item.status !== "Unavailable"
        )
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

function emptyQuestion() {
    return {
        id: crypto.randomUUID(),
        label: "",
        type: "short",
        options: ""
    };
}

function SlotActionMenu({ item, busy, onEdit, onStatus }) {
    return (
        <details className="appointment-form-menu appointment-slot-menu">
            <summary
                aria-label={`Options for ${item.title}`}
                title="Appointment options">
                •••
            </summary>
            <div className="appointment-form-menu-options">
                <button
                    type="button"
                    disabled={
                        busy || item.status === "Completed"
                    }
                    onClick={(event) => {
                        event.currentTarget
                            .closest("details")
                            .removeAttribute("open");
                        onEdit(item);
                    }}>
                    {item.buyer ? "Reschedule" : "Edit"}
                </button>
                <button
                    type="button"
                    disabled={
                        busy || item.status === "Completed"
                    }
                    onClick={(event) => {
                        event.currentTarget
                            .closest("details")
                            .removeAttribute("open");
                        onStatus(
                            item,
                            item.buyer
                                ? "Cancelled"
                                : "Unavailable"
                        );
                    }}>
                    {item.buyer ? "Cancel" : "Delete"}
                </button>
            </div>
        </details>
    );
}

function PaymentMethodFields({
    value,
    onChange,
    price,
    onPriceChange
}) {
    return (
        <fieldset className="appointment-payment-methods">
            <legend>Payment method</legend>
            <label>
                <input
                    type="radio"
                    name="payment-method"
                    value="in_person"
                    checked={value === "in_person"}
                    onChange={() => onChange("in_person")}
                />{" "}
                In-person payment
            </label>
            <label>
                <input
                    type="radio"
                    name="payment-method"
                    value="in_app"
                    checked={value === "in_app"}
                    onChange={() => onChange("in_app")}
                />{" "}
                Through the app
            </label>
            <label className="appointment-price-field">
                Price ($)
                <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={price}
                    onChange={(event) =>
                        onPriceChange(event.target.value)
                    }
                />
            </label>
        </fieldset>
    );
}

function AppointmentQuestionEditor({
    question,
    index,
    onChange,
    onRemove
}) {
    const options = String(question.options || "").split(
        /\r?\n/
    );
    const updateOption = (optionIndex, value) => {
        const next = [...options];
        next[optionIndex] = value.replace(/\r?\n/g, " ");
        onChange({ options: next.join("\n") });
    };
    const removeOption = (optionIndex) => {
        const next = options.filter(
            (_, currentIndex) => currentIndex !== optionIndex
        );
        onChange({
            options: next.length ? next.join("\n") : ""
        });
    };

    return (
        <div className="appointment-question">
            <div className="appointment-question-heading">
                <strong>Question {index + 1}</strong>
                <button
                    type="button"
                    className="appointment-question-remove"
                    aria-label={`Remove question ${index + 1}`}
                    title="Remove question"
                    onClick={onRemove}>
                    −
                </button>
            </div>
            <input
                required
                aria-label={`Question ${index + 1} text`}
                placeholder="Question"
                value={question.label}
                onChange={(event) =>
                    onChange({ label: event.target.value })
                }
            />
            <label>
                Answer type
                <select
                    value={question.type}
                    onChange={(event) =>
                        onChange({ type: event.target.value })
                    }>
                    <option value="short">
                        Short response
                    </option>
                    <option value="multiple">
                        Multiple choice
                    </option>
                </select>
            </label>
            {question.type === "multiple" && (
                <div
                    className="appointment-options"
                    role="group"
                    aria-label={`Options for question ${index + 1}`}>
                    {options.map((option, optionIndex) => (
                        <div
                            className="appointment-option-row"
                            key={`${question.id}-${optionIndex}`}>
                            <span
                                className="appointment-choice-bubble"
                                aria-hidden="true"
                            />
                            <input
                                aria-label={`Option ${optionIndex + 1} for question ${index + 1}`}
                                placeholder={`Option ${optionIndex + 1}`}
                                value={option}
                                onChange={(event) =>
                                    updateOption(
                                        optionIndex,
                                        event.target.value
                                    )
                                }
                            />
                            <button
                                type="button"
                                className="appointment-option-remove"
                                aria-label={`Remove option ${optionIndex + 1} from question ${index + 1}`}
                                title="Remove option"
                                onClick={() =>
                                    removeOption(optionIndex)
                                }>
                                ×
                            </button>
                        </div>
                    ))}
                    <button
                        type="button"
                        className="appointment-add-option"
                        onClick={() =>
                            onChange({
                                options: `${question.options || ""}\n`
                            })
                        }>
                        + Add option
                    </button>
                </div>
            )}
        </div>
    );
}

export default function SellerAppointmentManager({
    user,
    eventContext = null,
    onSlotsCreated,
    initialDay,
    initialAppointmentId
}) {
    const [day, setDay] = useState(() => /^\d{4}-\d{2}-\d{2}$/.test(initialDay || "") ? initialDay : dateKey(new Date()));
    const [storedPreferences, setPreferences] = useState(
        DEFAULT_PREFERENCES
    );
    const eventDates = [];
    if (eventContext) {
        const first = new Date(eventContext.startsAt);
        const last = new Date(eventContext.endsAt);
        const date = new Date(
            first.getFullYear(),
            first.getMonth(),
            first.getDate()
        );
        while (date <= last && eventDates.length < 90) {
            eventDates.push(dateKey(date));
            date.setDate(date.getDate() + 1);
        }
    }
    function toEventTime(value) {
        const date = new Date(value);
        return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
    }
    const eventStartTime = eventContext
        ? toEventTime(eventContext.startsAt)
        : "";
    const eventEndTime = eventContext
        ? toEventTime(eventContext.endsAt)
        : "";
    const preferences = eventContext
        ? {
              ...storedPreferences,
              days: [
                  ...new Set(
                      eventDates.map((date) =>
                          localDate(date).getDay()
                      )
                  )
              ],
              start:
                  eventEndTime > eventStartTime
                      ? eventStartTime
                      : "00:00",
              end:
                  eventEndTime > eventStartTime
                      ? eventEndTime
                      : "23:59",
              location: eventContext.location
          }
        : storedPreferences;
    async function persistSlots(slots) {
        if (
            eventContext?.hours?.length &&
            slots.some((slot) => {
                const hours = eventContext.hours.find(
                    (item) =>
                        item.date ===
                        dateKey(new Date(slot.starts_at))
                );
                return (
                    !hours ||
                    new Date(slot.starts_at) <
                        localDate(hours.date, hours.start) ||
                    new Date(slot.ends_at) >
                        localDate(hours.date, hours.end)
                );
            })
        )
            throw new Error(
                "Keep appointments within the event hours for their selected day."
            );
        if (
            eventContext &&
            slots.some(
                (slot) =>
                    new Date(slot.starts_at) <
                        new Date(eventContext.startsAt) ||
                    new Date(slot.ends_at) >
                        new Date(eventContext.endsAt)
            )
        ) {
            throw new Error(
                "Keep every appointment within the event start and end times."
            );
        }
        const saved = await createAppointments(slots);
        onSlotsCreated?.(saved);
        return saved;
    }
    const [items, setItems] = useState([]);
    const [now, setNow] = useState(() => Date.now());
    const [cancelledBookings, setCancelledBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [editor, setEditor] = useState(null);
    const [scheduleFromChoice, setScheduleFromChoice] = useState(false);
    const [draft, setDraft] = useState(null);
    const [formReturn, setFormReturn] = useState(null);
    const [details, setDetails] = useState(initialAppointmentId || null);
    const [rejecting, setRejecting] = useState(null);
    const [rejectionReason, setRejectionReason] = useState("");
    const [canceling, setCanceling] = useState(null);
    const [cancellationReason, setCancellationReason] = useState("");
    const [rescheduling, setRescheduling] = useState(null);
    const [rescheduleDraft, setRescheduleDraft] = useState({ date: "", start: "", end: "", reason: "" });
    const [showCalendar, setShowCalendar] = useState(false);
    const [showDatePicker, setShowDatePicker] = useState(false);

    useEffect(() => {
        if (!editor) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [editor]);

    useEffect(() => {
        let active = true;
        async function load() {
            try {
                const [appointments, settings, cancelled] =
                    await Promise.all([
                        loadAppointments(),
                        loadAppointmentPreferences(),
                        loadSellerCancelledBookings()
                    ]);
                if (active) {
                    setItems(appointments || []);
                    const target = appointments?.find(item => String(item.id) === initialAppointmentId);
                    if (target?.starts_at) setDay(dateKey(new Date(target.starts_at)));
                    setCancelledBookings(cancelled || []);
                    setPreferences({
                        ...DEFAULT_PREFERENCES,
                        ...settings
                    });
                }
            } catch (failure) {
                if (active)
                    setError(
                        `Could not load appointments. ${failure.message}`
                    );
            } finally {
                if (active) setLoading(false);
            }
        }
        load();
        const timer = window.setInterval(() => {
            setNow(Date.now());
            loadAppointments()
                .then((appointments) => { if (active) setItems(appointments || []); })
                .catch(() => {});
            loadSellerCancelledBookings()
                .then((rows) => { if (active) setCancelledBookings(rows || []); })
                .catch(() => {});
        }, 30000);
        return () => {
            active = false;
            window.clearInterval(timer);
        };
    }, [user.id, initialAppointmentId]);

    const visibleSlots = useMemo(
        () => slotsForDay(day, items, now),
        [day, items, now]
    );
    const calendarDays = useMemo(() => {
        const selected = localDate(day);
        const first = new Date(
            selected.getFullYear(),
            selected.getMonth(),
            1
        );
        const length = new Date(
            selected.getFullYear(),
            selected.getMonth() + 1,
            0
        ).getDate();
        return {
            offset: first.getDay(),
            dates: Array.from({ length }, (_, index) => {
                const date = new Date(
                    selected.getFullYear(),
                    selected.getMonth(),
                    index + 1
                );
                const key = dateKey(date);
                const slots = slotsForDay(key, items, now);
                return {
                    key,
                    number: index + 1,
                    available: slots.filter(
                        (slot) => !slot.buyer
                    ).length,
                    booked: slots.filter((slot) => slot.buyer)
                        .length
                };
            })
        };
    }, [day, items, now]);

    const dismissed = useDismissedItems(user?.id, "seller-appointments");
    const dismissedCancelled = useDismissedItems(user?.id, "seller-cancelled-appointments");
    const visibleCancelledBookings = cancelledBookings.filter((booking) => !dismissedCancelled.isHidden(booking));
    const booked = visibleSlots.filter((item) => item.buyer && (String(item.id) === initialAppointmentId || !dismissed.isHidden(item)));
    const available = visibleSlots.filter(
        (item) => !item.buyer && (String(item.id) === initialAppointmentId || !dismissed.isHidden(item))
    );
    const focusedAppointment = useRef(null);
    useEffect(() => {
        if (!initialAppointmentId || focusedAppointment.current === initialAppointmentId) return;
        const item = document.getElementById(`seller-appointment-${initialAppointmentId}`);
        item?.scrollIntoView({ block: "center" });
        item?.focus({ preventScroll: true });
        if (item) focusedAppointment.current = initialAppointmentId;
    }, [items, day, initialAppointmentId]);
    const savedForms = preferences.forms.filter(
        (form) => form.savedForLater !== false
    );
    const pickerForms = preferences.forms.filter(
        (form) =>
            form.savedForLater !== false ||
            form.id === draft?.form_id
    );
    const scheduleSlotCapacity =
        editor === "scheduleSlots" && draft
            ? maxSlotsForSchedule(preferences, draft.duration)
            : 0;
    const timetableError =
        editor === "scheduleSlots" && draft?.maxPerDay
            ? validateSlotTimetable(
                  preferences,
                  draft.duration,
                  draft.slotStarts
              )
            : "";

    async function savePreferences(next, message, onSaved) {
        setBusy(true);
        setError("");
        try {
            const data = await saveAppointmentPreferences(
                eventContext
                    ? {
                          ...next,
                          days: storedPreferences.days,
                          start: storedPreferences.start,
                          end: storedPreferences.end,
                          location: storedPreferences.location
                      }
                    : next
            );
            setPreferences({ ...DEFAULT_PREFERENCES, ...data });
            setNotice(message);
            if (onSaved) onSaved();
            else setEditor(null);
        } catch (failure) {
            setError(
                `Could not save your settings. ${failure.message}`
            );
        } finally {
            setBusy(false);
        }
    }

    function openSchedule(fromChoice = false) {
        setScheduleFromChoice(fromChoice === true);
        setDraft({
            ...preferences,
            days: [...preferences.days]
        });
        setEditor("schedule");
        setError("");
    }

    function openForm(form = null, returnTo = null) {
        setFormReturn(
            returnTo ? { editor: returnTo, draft } : null
        );
        setDraft(
            form
                ? {
                      ...form,
                      questions: form.questions.map(
                          (question) => ({ ...question })
                      )
                  }
                : {
                      id: crypto.randomUUID(),
                      name: "",
                      description: "",
                      savedForLater: !returnTo,
                      questions: [emptyQuestion()]
                  }
        );
        setEditor("form");
        setError("");
    }

    function openAddSlot() {
        setEditor("slotChoice");
        setError("");
    }

    function closeEditor() {
        setShowDatePicker(false);
        if (editor === "form" && formReturn) {
            setDraft(formReturn.draft);
            setEditor(formReturn.editor);
            setFormReturn(null);
        } else if (
            editor === "scheduleSlots" ||
            (editor === "schedule" && scheduleFromChoice) ||
            (editor === "slot" && !draft?.id)
        ) {
            setEditor("slotChoice");
        } else {
            setEditor(null);
        }
        setError("");
    }

    function openScheduleSlots() {
        if (!preferences.days.length) {
            openSchedule(true);
            return;
        }
        const first = new Date();
        for (
            let offset = 0;
            offset < 7 &&
            !preferences.days.includes(first.getDay());
            offset += 1
        )
            first.setDate(first.getDate() + 1);
        const startDate = eventContext
            ? eventDates[0]
            : dateKey(first);
        setDraft({
            startDate,
            dates: eventContext ? eventDates : [startDate],
            title: "Appointment",
            duration: 60,
            maxPerDay: 0,
            slotStarts: [],
            location: preferences.location,
            description: "",
            form_id: preferences.activeFormId,
            payment_method: "in_person",
            price: ""
        });
        setEditor("scheduleSlots");
        setError("");
    }

    function updateScheduleSlotSettings(changes) {
        const next = { ...draft, ...changes };
        const capacity = maxSlotsForSchedule(
            preferences,
            next.duration
        );
        if (next.maxPerDay > capacity)
            next.maxPerDay = capacity;
        next.slotStarts = next.maxPerDay
            ? suggestSlotStarts(
                  preferences,
                  next.duration,
                  next.maxPerDay
              )
            : [];
        setDraft(next);
    }

    function changeBatchStartDate(startDate) {
        setDraft((current) => ({
            ...current,
            startDate,
            dates: datesForStartDate(
                current.dates,
                current.startDate,
                startDate,
                editor === "scheduleSlots"
                    ? preferences.days
                    : null
            )
        }));
    }

    function moveTimetableSlot(index, value) {
        setDraft((current) => ({
            ...current,
            slotStarts: current.slotStarts.map(
                (start, slotIndex) =>
                    slotIndex === index ? value : start
            )
        }));
    }

    function openSlot(item = null) {
        const start = item
            ? new Date(item.starts_at)
            : localDate(
                  eventContext
                      ? eventDates[0]
                      : day < dateKey(new Date())
                        ? dateKey(new Date())
                        : day,
                  preferences.days.length
                      ? preferences.start
                      : "09:00"
              );
        const end = item?.ends_at
            ? new Date(item.ends_at)
            : new Date(start.getTime() + 60 * 60000);
        setDraft({
            id: item?.id || null,
            regular_start: item?.regular_start || null,
            title: item?.title || "Appointment",
            date: dateKey(start),
            startDate: dateKey(start),
            dates: item ? [] : [dateKey(start)],
            start: `${String(start.getHours()).padStart(2, "0")}:${String(start.getMinutes()).padStart(2, "0")}`,
            end: `${String(end.getHours()).padStart(2, "0")}:${String(end.getMinutes()).padStart(2, "0")}`,
            location: item?.location || preferences.location,
            description: item?.description || "",
            form_id: item?.form_id || preferences.activeFormId,
            payment_method: item?.payment_method || "in_person",
            price:
                item?.price == null ? "" : String(item.price),
            buyer: item?.buyer || "",
            status: item?.status || "Available",
            reschedule_reason: ""
        });
        setEditor("slot");
        setError("");
    }

    async function saveScheduleSlots(event) {
        event.preventDefault();
        if (busy) return;
        let generated;
        try {
            generated = eventContext?.hours?.length
                ? { slots: [], skipped: 0 }
                : createScheduleSlots(
                      preferences,
                      { ...draft, time_zone: deviceTimeZone() },
                      items
                  );
            if (eventContext?.hours?.length) {
                generated = { slots: [], skipped: 0 };
                for (const date of draft.dates) {
                    const hours = eventContext.hours.find(
                        (item) => item.date === date
                    );
                    if (!hours)
                        throw new Error(
                            "Select a day within the event."
                        );
                    const daily = createScheduleSlots(
                        {
                            ...preferences,
                            start: hours.start,
                            end: hours.end
                        },
                        {
                            ...draft,
                            dates: [date],
                            time_zone: deviceTimeZone()
                        },
                        items
                    );
                    generated.slots.push(...daily.slots);
                    generated.skipped += daily.skipped;
                }
            }
            if (eventContext) {
                const withinEvent = generated.slots.filter(
                    (slot) =>
                        new Date(slot.starts_at) >=
                            new Date(eventContext.startsAt) &&
                        new Date(slot.ends_at) <=
                            new Date(eventContext.endsAt)
                );
                generated.skipped +=
                    generated.slots.length - withinEvent.length;
                generated.slots = withinEvent;
            }
        } catch (failure) {
            setError(failure.message);
            return;
        }
        if (!generated.slots.length) {
            setError(
                "No new time slots fit those dates and settings. Check the range and existing appointments."
            );
            return;
        }
        setBusy(true);
        setError("");
        try {
            const data = await persistSlots(generated.slots);
            setItems((current) => [
                ...current,
                ...(data || [])
            ]);
            if (data?.[0])
                setDay(dateKey(new Date(data[0].starts_at)));
            setEditor(null);
            const count = data?.length || 0;
            setNotice(
                `${count} time ${count === 1 ? "slot" : "slots"} created${generated.skipped ? `; ${generated.skipped} skipped because they were past, occupied, or over the daily limit` : ""}.`
            );
        } catch (failure) {
            setError(
                `Could not create time slots. ${failure.message}`
            );
        } finally {
            setBusy(false);
        }
    }

    async function saveSlot(event) {
        event.preventDefault();
        if (!draft.form_id && !draft.buyer) {
            setError(
                "Create and select an appointment form before saving a time slot."
            );
            return;
        }
        if (draft.buyer && !draft.reschedule_reason.trim()) {
            setError(
                "Provide a reason when requesting to reschedule a booked appointment."
            );
            return;
        }
        let price;
        try {
            price = parseAppointmentPrice(draft.price);
        } catch (failure) {
            setError(failure.message);
            return;
        }
        if (!draft.id) {
            let generated;
            try {
                generated = createIndividualSlots(
                    { ...draft, time_zone: deviceTimeZone() },
                    items
                );
            } catch (failure) {
                setError(failure.message);
                return;
            }
            if (!generated.slots.length) {
                setError(
                    "No new time slots fit the selected days. Check for past times or existing appointments."
                );
                return;
            }
            setBusy(true);
            setError("");
            try {
                const data = await persistSlots(
                    generated.slots
                );
                setItems((current) => [
                    ...current,
                    ...(data || [])
                ]);
                if (data?.[0])
                    setDay(
                        dateKey(new Date(data[0].starts_at))
                    );
                setEditor(null);
                const count = data?.length || 0;
                setNotice(
                    `${count} time ${count === 1 ? "slot" : "slots"} created${generated.skipped ? `; ${generated.skipped} skipped because they were past or occupied` : ""}.`
                );
            } catch (failure) {
                setError(
                    `Could not create time slots. ${failure.message}`
                );
            } finally {
                setBusy(false);
            }
            return;
        }
        const start = localDate(draft.date, draft.start);
        const end = localDate(draft.date, draft.end);
        if (start <= new Date() || end <= start) {
            setError(
                "Choose a future time slot with an end after its start."
            );
            return;
        }
        const collision = items.some(
            (item) =>
                item.id !== draft.id &&
                item.status !== "Cancelled" &&
                item.status !== "Unavailable" &&
                new Date(item.starts_at) < end &&
                new Date(
                    item.ends_at ||
                        new Date(
                            new Date(item.starts_at).getTime() +
                                3600000
                        )
                ) > start
        );
        if (collision) {
            setError("This time overlaps another appointment.");
            return;
        }
        setBusy(true);
        setError("");
        try {
            const values = {
                seller_id: user.id,
                title: draft.title.trim(),
                starts_at: draft.buyer
                    ? items.find((item) => item.id === draft.id)
                          .starts_at
                    : start.toISOString(),
                ends_at: draft.buyer
                    ? items.find((item) => item.id === draft.id)
                          .ends_at
                    : end.toISOString(),
                location: draft.location.trim(),
                description: draft.description.trim(),
                form_id: draft.form_id || null,
                payment_method: draft.payment_method,
                price,
                time_zone: deviceTimeZone(),
                status: draft.buyer
                    ? "Reschedule Requested"
                    : "Available",
                ...(draft.buyer
                    ? {
                          buyer: draft.buyer,
                          proposed_starts_at:
                              start.toISOString(),
                          proposed_ends_at: end.toISOString(),
                          reschedule_reason:
                              draft.reschedule_reason.trim()
                      }
                    : {}),
                ...(draft.regular_start
                    ? { regular_start: draft.regular_start }
                    : {})
            };
            const data = await updateAppointment(
                draft.id,
                values
            );
            setItems((current) =>
                draft.id
                    ? current.map((item) =>
                          item.id === draft.id ? data : item
                      )
                    : [...current, data]
            );
            setDay(draft.date);
            setEditor(null);
            setNotice(
                draft.buyer
                    ? "Reschedule request saved."
                    : "Time slot saved."
            );
        } catch (failure) {
            setError(
                `Could not save the time slot. ${failure.message}`
            );
        } finally {
            setBusy(false);
        }
    }

    async function changeStatus(item, status) {
        setBusy(true);
        setError("");
        try {
            if (status === "Cancelled" && item.booking_id) {
                await cancelSellerAppointmentBooking(item.booking_id, cancellationReason.trim());
                setItems(await loadAppointments());
                setCancelledBookings(await loadSellerCancelledBookings());
                setNotice("Appointment cancelled. The buyer can see your reason.");
                setDetails(null);
                setCanceling(null);
                setCancellationReason("");
                return;
            }
            const values = {
                status,
                ...(status === "Cancelled" ? { cancellation_reason: cancellationReason.trim() } : {})
            };
            const data = await updateAppointment(
                item.id,
                values
            );
            setItems((current) =>
                current.map((row) =>
                    row.id === item.id ? data : row
                )
            );
            setNotice(
                status === "Cancelled"
                    ? "Appointment cancelled."
                    : status === "Unavailable"
                      ? "Time slot removed."
                      : "Appointment confirmed."
            );
            setDetails(null);
            if (status === "Cancelled") { setCanceling(null); setCancellationReason(""); }
        } catch (failure) {
            setError(
                `Could not update the appointment. ${failure.message}`
            );
        } finally {
            setBusy(false);
        }
    }
    function openReschedule(item) {
        const start = new Date(item.starts_at);
        const end = new Date(item.ends_at);
        setRescheduling(item);
        setRescheduleDraft({
            date: dateKey(start),
            start: timeValue(start.getHours() * 60 + start.getMinutes()),
            end: timeValue(end.getHours() * 60 + end.getMinutes()),
            reason: ""
        });
        setError("");
    }
    async function submitReschedule(event) {
        event.preventDefault();
        const start = localDate(rescheduleDraft.date, rescheduleDraft.start);
        const end = localDate(rescheduleDraft.date, rescheduleDraft.end);
        if (start <= new Date() || end <= start || !rescheduleDraft.reason.trim()) {
            setError("Choose a future time, an end after the start, and a reason.");
            return;
        }
        if (items.some((item) => item.id !== rescheduling.id && !["Cancelled", "Unavailable"].includes(item.status) && new Date(item.starts_at) < end && new Date(item.ends_at) > start)) {
            setError("This time overlaps another appointment.");
            return;
        }
        setBusy(true);
        setError("");
        try {
            const data = await updateAppointment(rescheduling.id, {
                status: "Reschedule Requested",
                proposed_starts_at: start.toISOString(),
                proposed_ends_at: end.toISOString(),
                reschedule_reason: rescheduleDraft.reason.trim()
            });
            setItems((current) => current.map((item) => item.id === data.id ? data : item));
            setRescheduling(null);
            setNotice("Reschedule request sent to the buyer for approval.");
        } catch (failure) {
            setError(`Could not request a reschedule. ${failure.message}`);
        } finally { setBusy(false); }
    }
    async function submitRejection(event) {
        event.preventDefault();
        if (!rejecting || !rejectionReason.trim()) return;
        setBusy(true);
        setError("");
        try {
            await rejectAppointmentBooking(rejecting.booking_id, rejectionReason.trim());
            setItems(await loadAppointments());
            setRejecting(null);
            setRejectionReason("");
            setNotice("Booking rejected. The buyer can see your reason.");
        } catch (failure) {
            setError(`Could not reject the booking. ${failure.message}`);
        } finally {
            setBusy(false);
        }
    }

    function shiftDay(amount) {
        const next = localDate(day);
        next.setDate(next.getDate() + amount);
        setDay(dateKey(next));
    }

    function shiftMonth(amount) {
        const selected = localDate(day);
        setDay(
            dateKey(
                new Date(
                    selected.getFullYear(),
                    selected.getMonth() + amount,
                    1
                )
            )
        );
    }

    return (
        <section className="appointment-manager">
            {eventContext && (
                <>
                    <button
                        type="button"
                        className="profile-action-button"
                        disabled={loading || busy}
                        onClick={openAddSlot}>
                        + Time slot
                    </button>
                    {error && (
                        <p
                            role="alert"
                            className="appointment-feedback">
                            {error}
                        </p>
                    )}
                    {notice && (
                        <p
                            role="status"
                            className="appointment-feedback">
                            {notice}
                        </p>
                    )}
                </>
            )}
            {!eventContext && (
                <>
                    <div className="appointment-overview">
                        <span className="profile-count">
                            {loading ? "—" : booked.length}{" "}
                            booked this day
                        </span>
                    </div>
                    {error && (
                        <p
                            role="alert"
                            className="appointment-feedback">
                            {error}
                        </p>
                    )}
                    {notice && (
                        <p
                            role="status"
                            className="appointment-feedback">
                            {notice}
                        </p>
                    )}
                    {loading ? (
                        <p role="status">
                            Loading appointments…
                        </p>
                    ) : (
                        <>
                            <div className="appointment-schedule-card">
                                <div>
                                    <h4>Regular schedule</h4>
                                    {preferences.days.length ? (
                                        <>
                                            <p>
                                                <strong>
                                                    Available:
                                                </strong>{" "}
                                                {preferences.days
                                                    .map(
                                                        (
                                                            index
                                                        ) =>
                                                            WEEKDAYS[
                                                                index
                                                            ]
                                                    )
                                                    .join(
                                                        ", "
                                                    )}{" "}
                                                ·{" "}
                                                {timeLabel(
                                                    localDate(
                                                        day,
                                                        preferences.start
                                                    )
                                                )}
                                                –
                                                {timeLabel(
                                                    localDate(
                                                        day,
                                                        preferences.end
                                                    )
                                                )}
                                            </p>
                                            {preferences.location && (
                                                <p>
                                                    <strong>
                                                        Location:
                                                    </strong>{" "}
                                                    {
                                                        preferences.location
                                                    }
                                                </p>
                                            )}
                                            <p>
                                                Use + Time slot
                                                to create slots
                                                from this
                                                schedule.
                                            </p>
                                        </>
                                    ) : (
                                        <p>
                                            Choose the days and
                                            hours when buyers
                                            can meet with you.
                                        </p>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    className="profile-action-button"
                                    onClick={openSchedule}>
                                    {preferences.days.length
                                        ? "Edit schedule"
                                        : "Make regular schedule"}
                                </button>
                            </div>

                            <div className="appointment-forms-card">
                                <div className="appointment-forms-header">
                                    <div>
                                        <h4>
                                            Appointment forms
                                        </h4>
                                        {preferences.forms
                                            .length === 0 && (
                                            <p>
                                                Create the
                                                questions a
                                                buyer will
                                                answer when
                                                booking. Short
                                                response and
                                                multiple choice
                                                questions are
                                                supported.
                                            </p>
                                        )}
                                    </div>
                                </div>
                                {savedForms.length > 0 && (
                                    <div className="appointment-form-list">
                                        {savedForms.map(
                                            (form) => (
                                                <article
                                                    key={
                                                        form.id
                                                    }
                                                    className="appointment-form-bubble">
                                                    <strong>
                                                        {
                                                            form.name
                                                        }
                                                    </strong>
                                                    <span>
                                                        {
                                                            form
                                                                .questions
                                                                .length
                                                        }{" "}
                                                        questions{" "}
                                                        {preferences.activeFormId ===
                                                        form.id
                                                            ? "· Default"
                                                            : ""}
                                                    </span>
                                                    <details className="appointment-form-menu">
                                                        <summary
                                                            aria-label={`Options for ${form.name}`}
                                                            title="Form options">
                                                            •••
                                                        </summary>
                                                        <div className="appointment-form-menu-options">
                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    busy
                                                                }
                                                                onClick={() =>
                                                                    openForm(
                                                                        form
                                                                    )
                                                                }>
                                                                Edit
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    busy
                                                                }
                                                                onClick={() => {
                                                                    const forms =
                                                                        preferences.forms.flatMap(
                                                                            (
                                                                                saved
                                                                            ) => {
                                                                                if (
                                                                                    saved.id !==
                                                                                    form.id
                                                                                )
                                                                                    return [
                                                                                        saved
                                                                                    ];
                                                                                return items.some(
                                                                                    (
                                                                                        item
                                                                                    ) =>
                                                                                        item.form_id ===
                                                                                        form.id
                                                                                )
                                                                                    ? [
                                                                                          {
                                                                                              ...saved,
                                                                                              savedForLater: false
                                                                                          }
                                                                                      ]
                                                                                    : [];
                                                                            }
                                                                        );
                                                                    savePreferences(
                                                                        {
                                                                            ...preferences,
                                                                            forms,
                                                                            activeFormId:
                                                                                preferences.activeFormId ===
                                                                                form.id
                                                                                    ? forms.find(
                                                                                          (
                                                                                              saved
                                                                                          ) =>
                                                                                              saved.savedForLater !==
                                                                                              false
                                                                                      )
                                                                                          ?.id ||
                                                                                      ""
                                                                                    : preferences.activeFormId
                                                                        },
                                                                        "Saved form deleted."
                                                                    );
                                                                }}>
                                                                Delete
                                                            </button>
                                                        </div>
                                                    </details>
                                                    {preferences.activeFormId !==
                                                        form.id && (
                                                        <button
                                                            type="button"
                                                            disabled={
                                                                busy
                                                            }
                                                            onClick={() =>
                                                                savePreferences(
                                                                    {
                                                                        ...preferences,
                                                                        activeFormId:
                                                                            form.id
                                                                    },
                                                                    "Default form updated."
                                                                )
                                                            }>
                                                            Set
                                                            as
                                                            default
                                                        </button>
                                                    )}
                                                </article>
                                            )
                                        )}
                                    </div>
                                )}
                                <button
                                    type="button"
                                    className="profile-action-button appointment-new-form-button"
                                    onClick={() => openForm()}>
                                    + New form
                                </button>
                            </div>
                            <div className="appointment-calendar-bar">
                                <button
                                    type="button"
                                    aria-label="Previous day"
                                    onClick={() =>
                                        shiftDay(-1)
                                    }>
                                    ←
                                </button>
                                <strong>
                                    {localDate(
                                        day
                                    ).toLocaleDateString([], {
                                        weekday: "long",
                                        month: "short",
                                        day: "numeric",
                                        year: "numeric"
                                    })}
                                </strong>
                                <button
                                    type="button"
                                    aria-label="Next day"
                                    onClick={() => shiftDay(1)}>
                                    →
                                </button>
                                <button
                                    type="button"
                                    className="appointment-calendar-toggle"
                                    aria-expanded={showCalendar}
                                    onClick={() =>
                                        setShowCalendar(
                                            (current) =>
                                                !current
                                        )
                                    }>
                                    Calendar
                                </button>
                            </div>
                            {showCalendar && (
                                <div className="appointment-month-view">
                                    <div className="appointment-month-heading">
                                        <button
                                            type="button"
                                            aria-label="Previous month"
                                            onClick={() =>
                                                shiftMonth(-1)
                                            }>
                                            ←
                                        </button>
                                        <strong>
                                            {localDate(
                                                day
                                            ).toLocaleDateString(
                                                [],
                                                {
                                                    month: "long",
                                                    year: "numeric"
                                                }
                                            )}
                                        </strong>
                                        <button
                                            type="button"
                                            aria-label="Next month"
                                            onClick={() =>
                                                shiftMonth(1)
                                            }>
                                            →
                                        </button>
                                    </div>
                                    <div className="appointment-month-grid">
                                        {WEEKDAYS.map(
                                            (name) => (
                                                <strong
                                                    key={name}>
                                                    {name.slice(
                                                        0,
                                                        3
                                                    )}
                                                </strong>
                                            )
                                        )}
                                        {Array.from(
                                            {
                                                length: calendarDays.offset
                                            },
                                            (_, index) => (
                                                <span
                                                    key={`blank-${index}`}
                                                />
                                            )
                                        )}
                                        {calendarDays.dates.map(
                                            (date) => (
                                                <button
                                                    type="button"
                                                    key={
                                                        date.key
                                                    }
                                                    className={
                                                        date.key ===
                                                        day
                                                            ? "appointment-month-selected"
                                                            : ""
                                                    }
                                                    aria-label={`${date.key}, ${date.available} available, ${date.booked} booked`}
                                                    onClick={() => {
                                                        setDay(
                                                            date.key
                                                        );
                                                        setShowCalendar(
                                                            false
                                                        );
                                                    }}>
                                                    <strong>
                                                        {
                                                            date.number
                                                        }
                                                    </strong>
                                                    {date.booked >
                                                        0 && (
                                                        <small>
                                                            {
                                                                date.booked
                                                            }{" "}
                                                            booked
                                                        </small>
                                                    )}
                                                    {date.available >
                                                        0 && (
                                                        <small>
                                                            {
                                                                date.available
                                                            }{" "}
                                                            open
                                                        </small>
                                                    )}
                                                </button>
                                            )
                                        )}
                                    </div>
                                </div>
                            )}
                            <button
                                type="button"
                                className="profile-action-button appointment-add-slot"
                                onClick={openAddSlot}>
                                + Time slot
                            </button>

                            <h4 className="appointment-group-title">
                                Available
                            </h4>
                            {available.length ? (
                                <div className="appointment-slot-list appointment-slot-list-available">
                                    {available.map((item) => (
                                        <article
                                            className="appointment-slot"
                                            key={item.id}
                                            id={`seller-appointment-${item.id}`}
                                            tabIndex={-1}>
                                            <DismissItem item={item} onDismiss={dismissed.dismiss} label={`appointment ${item.title}`} />
                                            <div className="appointment-slot-time">
                                                <strong>
                                                    {timeLabel(
                                                        new Date(
                                                            item.starts_at
                                                        )
                                                    )}
                                                </strong>
                                                <span>
                                                    {timeLabel(
                                                        new Date(
                                                            item.ends_at ||
                                                                new Date(
                                                                    new Date(
                                                                        item.starts_at
                                                                    ).getTime() +
                                                                        3600000
                                                                )
                                                        )
                                                    )}
                                                </span>
                                            </div>
                                            <div className="appointment-slot-content">
                                                <SlotActionMenu
                                                    item={item}
                                                    busy={busy}
                                                    onEdit={
                                                        openSlot
                                                    }
                                                    onStatus={
                                                        changeStatus
                                                    }
                                                />
                                                <strong>
                                                    {item.title}
                                                </strong>
                                                <button
                                                    type="button"
                                                    className="appointment-details-button"
                                                    onClick={() =>
                                                        setDetails(
                                                            details ===
                                                                item.id
                                                                ? null
                                                                : item.id
                                                        )
                                                    }>
                                                    Appointment
                                                    details{" "}
                                                    {details ===
                                                    item.id
                                                        ? "⌃"
                                                        : "⌄"}
                                                </button>
                                            </div>

                                            {details ===
                                                item.id && (
                                                <div className="appointment-slot-details">
                                                    <p>
                                                        Description:{" "}
                                                        {item.description ||
                                                            "No description added."}
                                                    </p>
                                                    {item.location && (
                                                        <p>
                                                            Location:{" "}
                                                            {
                                                                item.location
                                                            }
                                                        </p>
                                                    )}
                                                    <p>
                                                        Payment:{" "}
                                                        {item.payment_method ===
                                                        "in_app"
                                                            ? "Through the app"
                                                            : item.payment_method ===
                                                                "in_person"
                                                              ? "In-person payment"
                                                              : "Not specified"}
                                                    </p>
                                                    <p>
                                                        Price:{" "}
                                                        {priceLabel(
                                                            item.price
                                                        )}
                                                    </p>
                                                </div>
                                            )}
                                        </article>
                                    ))}
                                </div>
                            ) : (
                                <p className="seller-empty-state">
                                    No available time slots for
                                    this day.
                                </p>
                            )}

                            <DismissNotice state={dismissed} />
                            <h4 className="appointment-group-title">
                                Booked
                            </h4>
                            {booked.length ? (
                                <div className="appointment-slot-list appointment-slot-list-booked">
                                    {booked.map((item) => (
                                        <article
                                            className="appointment-slot"
                                            key={item.id}
                                            id={`seller-appointment-${item.id}`}
                                            tabIndex={-1}>
                                            <DismissItem item={item} onDismiss={dismissed.dismiss} label={`appointment ${item.title}`} />
                                            <div className="appointment-slot-time">
                                                <strong>
                                                    {timeLabel(
                                                        new Date(
                                                            item.starts_at
                                                        )
                                                    )}
                                                </strong>
                                                <span>
                                                    {timeLabel(
                                                        new Date(
                                                            item.ends_at ||
                                                                new Date(
                                                                    new Date(
                                                                        item.starts_at
                                                                    ).getTime() +
                                                                        3600000
                                                                )
                                                        )
                                                    )}
                                                </span>
                                            </div>
                                            <div className="appointment-slot-content">
                                                <strong>{item.title}</strong>
                                                <span>{item.status === "Confirmed" ? `Booked by ${item.buyer}` : "Awaiting approval"}</span>
                                                {item.reschedule_reason && item.status === "Scheduled" && <span className="appointment-request-reason">Reschedule requested: {item.reschedule_reason}</span>}
                                                <button
                                                    type="button"
                                                    className="appointment-details-button"
                                                    onClick={() => setDetails(details === item.id ? null : item.id)}>
                                                    Appointment details {details === item.id ? "⌃" : "⌄"}
                                                </button>
                                                <div className={`appointment-booked-actions${item.status === "Scheduled" ? " appointment-booked-actions-pending" : ""}`}>
                                                    {item.status === "Scheduled" && <button type="button" disabled={busy}
                                                        onClick={() => changeStatus(item, "Confirmed")}>Approve</button>}
                                                    {item.status === "Scheduled" && <button type="button" disabled={busy}
                                                        onClick={() => { setRejecting(item); setRejectionReason(""); }}>Reject</button>}
                                                    {item.status === "Confirmed" && item.buyer?.startsWith("@") && <button type="button" className="appointment-booked-message"
                                                        aria-label={`Message ${item.buyer}`}
                                                        onClick={() => { window.location.hash = `profile/messages/${encodeURIComponent(item.buyer.slice(1))}`; }}><ActionIcon name="message" /></button>}
                                                    {item.status === "Confirmed" && <SlotActionMenu item={item} busy={busy} onEdit={openReschedule} onStatus={(slot, status) => {
                                                        if (status === "Cancelled") { setCanceling(slot); setCancellationReason(""); setError(""); }
                                                    }} />}
                                                </div>
                                            </div>
                                            <span className="profile-status">
                                                {item.status}
                                            </span>
                                            {details ===
                                                item.id && (
                                                <div className="appointment-slot-details">
                                                    <p>
                                                        Description:{" "}
                                                        {item.description ||
                                                            "No description added."}
                                                    </p>
                                                    {item.location && (
                                                        <p>
                                                            Location:{" "}
                                                            {
                                                                item.location
                                                            }
                                                        </p>
                                                    )}
                                                    <p>
                                                        Payment:{" "}
                                                        {item.payment_method ===
                                                        "in_app"
                                                            ? "Through the app"
                                                            : item.payment_method ===
                                                                "in_person"
                                                              ? "In-person payment"
                                                              : "Not specified"}
                                                    </p>
                                                    <p>
                                                        Price:{" "}
                                                        {priceLabel(
                                                            item.price
                                                        )}
                                                    </p>
                                                    {item.proposed_starts_at && (
                                                        <p>
                                                            Proposed
                                                            new
                                                            time:{" "}
                                                            {formatScheduledTime(
                                                                item.proposed_starts_at,
                                                                item.time_zone
                                                            )}{" "}
                                                            ·
                                                            Reason:{" "}
                                                            {
                                                                item.reschedule_reason
                                                            }
                                                        </p>
                                                    )}
                                                    {!item.proposed_starts_at && item.reschedule_reason && <p className="appointment-request-reason"><strong>Reason for rescheduling:</strong> {item.reschedule_reason}</p>}
                                                    <AppointmentAnswers answers={item.answers} />
                                                </div>
                                            )}
                                        </article>
                                    ))}
                                </div>
                            ) : (
                                <p className="seller-empty-state">
                                    No bookings for this day.
                                </p>
                            )}
                            <DismissNotice state={dismissedCancelled} />
                            {visibleCancelledBookings.length > 0 && <section className="appointment-cancelled-history" aria-label="Cancelled appointments">
                                <h4>Cancelled appointments</h4>
                                {visibleCancelledBookings.map((booking) => <article key={booking.id}>
                                    <DismissItem item={booking} onDismiss={dismissedCancelled.dismiss} label={`cancelled appointment ${booking.title}`} />
                                    <strong>{booking.title}</strong>
                                    <span>{formatScheduledTime(booking.starts_at, booking.time_zone)} · {booking.buyer}</span>
                                    {booking.cancellation_reason && <p><strong>Reason for cancellation:</strong> {booking.cancellation_reason}</p>}
                                    <AppointmentAnswers answers={booking.answers} />
                                </article>)}
                            </section>}
                        </>
                    )}
                </>
            )}
            {editor &&
                createPortal(
                    <div className="appointment-editor-page">
                        <section
                            className="appointment-editor-content"
                            aria-labelledby="appointment-editor-title">
                            <div className="appointment-editor-header">
                                <button
                                    type="button"
                                    onClick={closeEditor}>
                                    ← Back
                                </button>
                                <h1 id="appointment-editor-title">
                                    {editor === "schedule"
                                        ? "Regular schedule"
                                        : editor ===
                                            "slotChoice"
                                          ? "Add time slots"
                                          : editor ===
                                              "scheduleSlots"
                                            ? eventContext
                                                ? "Slots for this event"
                                                : "Slots from regular schedule"
                                            : editor === "form"
                                              ? "Appointment form"
                                              : "Time slot"}
                                </h1>
                            </div>
                            {error && (
                                <p
                                    role="alert"
                                    className="appointment-feedback">
                                    {error}
                                </p>
                            )}
                            {editor === "slotChoice" && (
                                <div className="appointment-slot-choice">
                                    <button
                                        type="button"
                                        onClick={
                                            openScheduleSlots
                                        }>
                                        <strong>
                                            {eventContext
                                                ? "Use event hours and dates"
                                                : "Use regular schedule"}
                                        </strong>
                                        <span>
                                            {eventContext
                                                ? "Create slots using this event's dates and hours."
                                                : "Choose the appointment length and days from your regular schedule."}
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            openSlot()
                                        }>
                                        <strong>
                                            Individual time slot
                                        </strong>
                                        <span>
                                            {eventContext
                                                ? "Choose specific times within the event."
                                                : "Choose specific dates and times within or outside your regular hours."}
                                        </span>
                                    </button>
                                </div>
                            )}
                            {editor === "schedule" && (
                                <form
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        if (
                                            draft.end <=
                                            draft.start
                                        ) {
                                            setError(
                                                "End time must be after start time."
                                            );
                                            return;
                                        }
                                        if (scheduleFromChoice && !draft.days.length) {
                                            setError("Choose at least one day for your regular schedule.");
                                            return;
                                        }
                                        savePreferences(
                                            draft,
                                            "Regular schedule saved.",
                                            scheduleFromChoice
                                                ? () => setEditor("slotChoice")
                                                : undefined
                                        );
                                    }}>
                                    <fieldset>
                                        <legend>
                                            Days available
                                        </legend>
                                        <div className="appointment-weekdays">
                                            {WEEKDAYS.map(
                                                (
                                                    name,
                                                    index
                                                ) => (
                                                    <label
                                                        key={
                                                            name
                                                        }>
                                                        <input
                                                            type="checkbox"
                                                            checked={draft.days.includes(
                                                                index
                                                            )}
                                                            onChange={(
                                                                event
                                                            ) =>
                                                                setDraft(
                                                                    {
                                                                        ...draft,
                                                                        days: event
                                                                            .target
                                                                            .checked
                                                                            ? [
                                                                                  ...draft.days,
                                                                                  index
                                                                              ].sort()
                                                                            : draft.days.filter(
                                                                                  (
                                                                                      day
                                                                                  ) =>
                                                                                      day !==
                                                                                      index
                                                                              )
                                                                    }
                                                                )
                                                            }
                                                        />
                                                        {name}
                                                    </label>
                                                )
                                            )}
                                        </div>
                                    </fieldset>
                                    <div className="appointment-form-grid">
                                        <label>
                                            Start time
                                            <input
                                                type="time"
                                                lang="en-US"
                                                required
                                                value={
                                                    draft.start
                                                }
                                                onChange={(
                                                    event
                                                ) =>
                                                    setDraft({
                                                        ...draft,
                                                        start: event
                                                            .target
                                                            .value
                                                    })
                                                }
                                            />
                                            {draft.start && <span>{timeLabel(localDate(day, draft.start))}</span>}
                                        </label>
                                        <label>
                                            End time
                                            <input
                                                type="time"
                                                lang="en-US"
                                                required
                                                value={
                                                    draft.end
                                                }
                                                onChange={(
                                                    event
                                                ) =>
                                                    setDraft({
                                                        ...draft,
                                                        end: event
                                                            .target
                                                            .value
                                                    })
                                                }
                                            />
                                            {draft.end && <span>{timeLabel(localDate(day, draft.end))}</span>}
                                        </label>
                                    </div>
                                    <label>
                                        Default location
                                        (optional)
                                        <input
                                            maxLength={200}
                                            value={
                                                draft.location
                                            }
                                            onChange={(event) =>
                                                setDraft({
                                                    ...draft,
                                                    location:
                                                        event
                                                            .target
                                                            .value
                                                })
                                            }
                                        />
                                    </label>
                                    <button
                                        className="profile-action-button profile-action-primary"
                                        disabled={busy}>
                                        Save schedule
                                    </button>
                                </form>
                            )}
                            {editor === "scheduleSlots" && (
                                <form
                                    onSubmit={
                                        saveScheduleSlots
                                    }>
                                    <p>
                                        {eventContext
                                            ? "Slots will be created on your selected event days, between "
                                            : "Slots will be created on your selected regular schedule days, between "}
                                        {timeLabel(
                                            localDate(
                                                day,
                                                preferences.start
                                            )
                                        )}{" "}
                                        and{" "}
                                        {timeLabel(
                                            localDate(
                                                day,
                                                preferences.end
                                            )
                                        )}
                                        .
                                    </p>
                                    <div className="appointment-day-selection">
                                        <label>
                                            Start date
                                            <input
                                                type="date"
                                                required
                                                min={dateKey(
                                                    new Date()
                                                )}
                                                value={
                                                    draft.startDate
                                                }
                                                onChange={(
                                                    event
                                                ) =>
                                                    changeBatchStartDate(
                                                        event
                                                            .target
                                                            .value
                                                    )
                                                }
                                            />
                                        </label>
                                        <strong>
                                            Days for these time
                                            slots
                                        </strong>
                                        <span>
                                            {draft.dates.length
                                                ? `${draft.dates.length} ${draft.dates.length === 1 ? "day" : "days"} selected`
                                                : "No days selected"}
                                        </span>
                                        <button
                                            type="button"
                                            className="profile-action-button"
                                            onClick={() =>
                                                setShowDatePicker(
                                                    true
                                                )
                                            }>
                                            Calendar
                                        </button>
                                    </div>
                                    <label>
                                        Appointment name
                                        <input
                                            required
                                            maxLength={120}
                                            value={draft.title}
                                            onChange={(event) =>
                                                setDraft({
                                                    ...draft,
                                                    title: event
                                                        .target
                                                        .value
                                                })
                                            }
                                        />
                                    </label>
                                    <div className="appointment-form-grid">
                                        <label>
                                            Appointment length
                                            <select
                                                value={
                                                    draft.duration
                                                }
                                                onChange={(
                                                    event
                                                ) =>
                                                    updateScheduleSlotSettings(
                                                        {
                                                            duration:
                                                                Number(
                                                                    event
                                                                        .target
                                                                        .value
                                                                )
                                                        }
                                                    )
                                                }>
                                                {[
                                                    15, 30, 45,
                                                    60, 90, 120
                                                ].map(
                                                    (
                                                        minutes
                                                    ) => (
                                                        <option
                                                            value={
                                                                minutes
                                                            }
                                                            key={
                                                                minutes
                                                            }>
                                                            {
                                                                minutes
                                                            }{" "}
                                                            minutes
                                                        </option>
                                                    )
                                                )}
                                            </select>
                                        </label>
                                    </div>
                                    <label>
                                        Maximum slots per day
                                        <select
                                            value={
                                                draft.maxPerDay
                                            }
                                            onChange={(event) =>
                                                updateScheduleSlotSettings(
                                                    {
                                                        maxPerDay:
                                                            Number(
                                                                event
                                                                    .target
                                                                    .value
                                                            )
                                                    }
                                                )
                                            }>
                                            <option value={0}>
                                                N/A — split the
                                                hours evenly
                                            </option>
                                            {Array.from(
                                                {
                                                    length: scheduleSlotCapacity
                                                },
                                                (_, index) => (
                                                    <option
                                                        key={
                                                            index +
                                                            1
                                                        }
                                                        value={
                                                            index +
                                                            1
                                                        }>
                                                        {index +
                                                            1}
                                                    </option>
                                                )
                                            )}
                                        </select>
                                    </label>
                                    {scheduleSlotCapacity ===
                                        0 && (
                                        <p
                                            className="appointment-timetable-error"
                                            role="alert">
                                            The appointment
                                            length does not fit
                                            within your regular
                                            hours.
                                        </p>
                                    )}
                                    {draft.maxPerDay > 0 && (
                                        <DailySlotTimeline
                                            schedule={
                                                preferences
                                            }
                                            duration={
                                                draft.duration
                                            }
                                            starts={
                                                draft.slotStarts
                                            }
                                            onMove={
                                                moveTimetableSlot
                                            }
                                            error={
                                                timetableError
                                            }
                                            day={day}
                                        />
                                    )}{" "}
                                    <label>
                                        Description (optional)
                                        <textarea
                                            rows="3"
                                            maxLength={1000}
                                            value={
                                                draft.description
                                            }
                                            onChange={(event) =>
                                                setDraft({
                                                    ...draft,
                                                    description:
                                                        event
                                                            .target
                                                            .value
                                                })
                                            }
                                        />
                                    </label>
                                    <label>
                                        Location (optional)
                                        <input
                                            maxLength={200}
                                            value={
                                                draft.location
                                            }
                                            onChange={(event) =>
                                                setDraft({
                                                    ...draft,
                                                    location:
                                                        event
                                                            .target
                                                            .value
                                                })
                                            }
                                        />
                                    </label>
                                    <PaymentMethodFields
                                        value={
                                            draft.payment_method
                                        }
                                        onChange={(
                                            payment_method
                                        ) =>
                                            setDraft({
                                                ...draft,
                                                payment_method
                                            })
                                        }
                                        price={draft.price}
                                        onPriceChange={(
                                            price
                                        ) =>
                                            setDraft({
                                                ...draft,
                                                price
                                            })
                                        }
                                    />
                                    <label>
                                        Appointment form
                                        <select
                                            required
                                            value={
                                                draft.form_id ||
                                                ""
                                            }
                                            onChange={(event) =>
                                                setDraft({
                                                    ...draft,
                                                    form_id:
                                                        event
                                                            .target
                                                            .value
                                                })
                                            }>
                                            <option value="">
                                                Select a form
                                            </option>
                                            {pickerForms.map(
                                                (form) => (
                                                    <option
                                                        key={
                                                            form.id
                                                        }
                                                        value={
                                                            form.id
                                                        }>
                                                        {
                                                            form.name
                                                        }
                                                    </option>
                                                )
                                            )}
                                        </select>
                                    </label>
                                    <button
                                        type="button"
                                        className="profile-action-button"
                                        onClick={() =>
                                            openForm(
                                                null,
                                                "scheduleSlots"
                                            )
                                        }>
                                        + New appointment form
                                    </button>
                                    {error && (
                                        <p
                                            role="alert"
                                            className="appointment-feedback">
                                            {error}
                                        </p>
                                    )}
                                    <button
                                        className="profile-action-button profile-action-primary"
                                        disabled={busy}>
                                        Create time slots
                                    </button>
                                </form>
                            )}
                            {editor === "slot" && (
                                <form onSubmit={saveSlot}>
                                    {!draft.id && (
                                        <div className="appointment-day-selection">
                                            <label>
                                                Start date
                                                <input
                                                    type="date"
                                                    required
                                                    min={dateKey(
                                                        new Date()
                                                    )}
                                                    value={
                                                        draft.startDate
                                                    }
                                                    onChange={(
                                                        event
                                                    ) =>
                                                        changeBatchStartDate(
                                                            event
                                                                .target
                                                                .value
                                                        )
                                                    }
                                                />
                                            </label>
                                            <div className="appointment-calendar-selection-row">
                                                <strong>
                                                    Select
                                                    Multiple
                                                    Days for
                                                    this Time
                                                    Slot:
                                                </strong>
                                                <button
                                                    type="button"
                                                    className="profile-action-button"
                                                    onClick={() =>
                                                        setShowDatePicker(
                                                            true
                                                        )
                                                    }>
                                                    Calendar
                                                </button>
                                            </div>
                                            <span>
                                                {draft.dates
                                                    .length
                                                    ? `${draft.dates.length} ${draft.dates.length === 1 ? "day" : "days"} selected`
                                                    : "No days selected"}
                                            </span>
                                        </div>
                                    )}
                                    <label>
                                        Appointment name
                                        <input
                                            required
                                            maxLength={120}
                                            value={draft.title}
                                            onChange={(event) =>
                                                setDraft({
                                                    ...draft,
                                                    title: event
                                                        .target
                                                        .value
                                                })
                                            }
                                        />
                                    </label>
                                    <div className="appointment-form-grid">
                                        {draft.id && (
                                            <label>
                                                Date
                                                <input
                                                    required
                                                    type="date"
                                                    value={
                                                        draft.date
                                                    }
                                                    onChange={(
                                                        event
                                                    ) =>
                                                        setDraft(
                                                            {
                                                                ...draft,
                                                                date: event
                                                                    .target
                                                                    .value
                                                            }
                                                        )
                                                    }
                                                />
                                            </label>
                                        )}
                                        <label>
                                            Starts
                                            <input
                                                required
                                                type="time"
                                                lang="en-US"
                                                value={
                                                    draft.start
                                                }
                                                onChange={(
                                                    event
                                                ) =>
                                                    setDraft({
                                                        ...draft,
                                                        start: event
                                                            .target
                                                            .value
                                                    })
                                                }
                                            />
                                            {draft.start && <span>{timeLabel(localDate(day, draft.start))}</span>}
                                        </label>
                                        <label>
                                            Ends
                                            <input
                                                required
                                                type="time"
                                                lang="en-US"
                                                value={
                                                    draft.end
                                                }
                                                onChange={(
                                                    event
                                                ) =>
                                                    setDraft({
                                                        ...draft,
                                                        end: event
                                                            .target
                                                            .value
                                                    })
                                                }
                                            />
                                            {draft.end && <span>{timeLabel(localDate(day, draft.end))}</span>}
                                        </label>
                                    </div>
                                    <label>
                                        Description
                                        <textarea
                                            rows="3"
                                            maxLength={1000}
                                            value={
                                                draft.description
                                            }
                                            onChange={(event) =>
                                                setDraft({
                                                    ...draft,
                                                    description:
                                                        event
                                                            .target
                                                            .value
                                                })
                                            }
                                        />
                                    </label>
                                    <label>
                                        Location (optional)
                                        <input
                                            maxLength={200}
                                            value={
                                                draft.location
                                            }
                                            onChange={(event) =>
                                                setDraft({
                                                    ...draft,
                                                    location:
                                                        event
                                                            .target
                                                            .value
                                                })
                                            }
                                        />
                                    </label>
                                    <PaymentMethodFields
                                        value={
                                            draft.payment_method
                                        }
                                        onChange={(
                                            payment_method
                                        ) =>
                                            setDraft({
                                                ...draft,
                                                payment_method
                                            })
                                        }
                                        price={draft.price}
                                        onPriceChange={(
                                            price
                                        ) =>
                                            setDraft({
                                                ...draft,
                                                price
                                            })
                                        }
                                    />
                                    <label>
                                        Appointment form
                                        <select
                                            value={
                                                draft.form_id ||
                                                ""
                                            }
                                            onChange={(event) =>
                                                setDraft({
                                                    ...draft,
                                                    form_id:
                                                        event
                                                            .target
                                                            .value
                                                })
                                            }>
                                            <option value="">
                                                Select a form
                                            </option>
                                            {pickerForms.map(
                                                (form) => (
                                                    <option
                                                        key={
                                                            form.id
                                                        }
                                                        value={
                                                            form.id
                                                        }>
                                                        {
                                                            form.name
                                                        }
                                                    </option>
                                                )
                                            )}
                                        </select>
                                    </label>
                                    {draft.buyer && (
                                        <label>
                                            Reason for
                                            reschedule request
                                            <textarea
                                                required
                                                rows="2"
                                                value={
                                                    draft.reschedule_reason
                                                }
                                                onChange={(
                                                    event
                                                ) =>
                                                    setDraft({
                                                        ...draft,
                                                        reschedule_reason:
                                                            event
                                                                .target
                                                                .value
                                                    })
                                                }
                                            />
                                        </label>
                                    )}
                                    <button
                                        type="button"
                                        className="profile-action-button"
                                        onClick={() =>
                                            openForm(
                                                null,
                                                "slot"
                                            )
                                        }>
                                        + New appointment form
                                    </button>
                                    {error && (
                                        <p
                                            role="alert"
                                            className="appointment-feedback">
                                            {error}
                                        </p>
                                    )}
                                    <button
                                        className="profile-action-button profile-action-primary"
                                        disabled={busy}>
                                        {draft.buyer
                                            ? "Request reschedule"
                                            : "Save time slot"}
                                    </button>
                                </form>
                            )}
                            {editor === "form" && (
                                <form
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        const questions =
                                            draft.questions
                                                .filter(
                                                    (
                                                        question
                                                    ) =>
                                                        question.label.trim()
                                                )
                                                .map(
                                                    (
                                                        question
                                                    ) => ({
                                                        ...question,
                                                        label: question.label.trim(),
                                                        options:
                                                            question.type ===
                                                            "multiple"
                                                                ? String(
                                                                      question.options ||
                                                                          ""
                                                                  )
                                                                      .split(
                                                                          /\r?\n/
                                                                      )
                                                                      .map(
                                                                          (
                                                                              option
                                                                          ) =>
                                                                              option.trim()
                                                                      )
                                                                      .filter(
                                                                          Boolean
                                                                      )
                                                                      .join(
                                                                          "\n"
                                                                      )
                                                                : ""
                                                    })
                                                );
                                        if (!questions.length) {
                                            setError(
                                                "Add at least one buyer question."
                                            );
                                            return;
                                        }
                                        if (
                                            questions.some(
                                                (question) =>
                                                    question.type ===
                                                        "multiple" &&
                                                    question.options
                                                        .split(
                                                            "\n"
                                                        )
                                                        .filter(
                                                            (
                                                                option
                                                            ) =>
                                                                option.trim()
                                                        )
                                                        .length <
                                                        2
                                            )
                                        ) {
                                            setError(
                                                "Multiple choice questions need at least two choices."
                                            );
                                            return;
                                        }
                                        const form = {
                                            ...draft,
                                            name: draft.name.trim(),
                                            description:
                                                draft.description.trim(),
                                            savedForLater:
                                                !formReturn ||
                                                draft.savedForLater,
                                            questions
                                        };
                                        const forms =
                                            preferences.forms.some(
                                                (item) =>
                                                    item.id ===
                                                    form.id
                                            )
                                                ? preferences.forms.map(
                                                      (item) =>
                                                          item.id ===
                                                          form.id
                                                              ? form
                                                              : item
                                                  )
                                                : [
                                                      ...preferences.forms,
                                                      form
                                                  ];
                                        savePreferences(
                                            {
                                                ...preferences,
                                                forms,
                                                activeFormId:
                                                    preferences.activeFormId ||
                                                    (form.savedForLater
                                                        ? form.id
                                                        : "")
                                            },
                                            "Appointment form saved.",
                                            () => {
                                                if (
                                                    formReturn
                                                ) {
                                                    setDraft({
                                                        ...formReturn.draft,
                                                        form_id:
                                                            form.id
                                                    });
                                                    setEditor(
                                                        formReturn.editor
                                                    );
                                                    setFormReturn(
                                                        null
                                                    );
                                                } else {
                                                    setEditor(
                                                        null
                                                    );
                                                }
                                            }
                                        );
                                    }}>
                                    <label>
                                        Form name
                                        <input
                                            required
                                            maxLength={120}
                                            value={draft.name}
                                            onChange={(event) =>
                                                setDraft({
                                                    ...draft,
                                                    name: event
                                                        .target
                                                        .value
                                                })
                                            }
                                        />
                                    </label>
                                    <label>
                                        Appointment description
                                        <textarea
                                            rows="3"
                                            maxLength={1000}
                                            value={
                                                draft.description
                                            }
                                            onChange={(event) =>
                                                setDraft({
                                                    ...draft,
                                                    description:
                                                        event
                                                            .target
                                                            .value
                                                })
                                            }
                                        />
                                    </label>
                                    <fieldset>
                                        <legend>
                                            Buyer questions
                                        </legend>
                                        {draft.questions.map(
                                            (
                                                question,
                                                index
                                            ) => (
                                                <AppointmentQuestionEditor
                                                    key={
                                                        question.id
                                                    }
                                                    question={
                                                        question
                                                    }
                                                    index={
                                                        index
                                                    }
                                                    onChange={(
                                                        changes
                                                    ) =>
                                                        setDraft(
                                                            (
                                                                current
                                                            ) => ({
                                                                ...current,
                                                                questions:
                                                                    current.questions.map(
                                                                        (
                                                                            item
                                                                        ) =>
                                                                            item.id ===
                                                                            question.id
                                                                                ? {
                                                                                      ...item,
                                                                                      ...changes
                                                                                  }
                                                                                : item
                                                                    )
                                                            })
                                                        )
                                                    }
                                                    onRemove={() =>
                                                        setDraft(
                                                            (
                                                                current
                                                            ) => ({
                                                                ...current,
                                                                questions:
                                                                    current.questions.filter(
                                                                        (
                                                                            item
                                                                        ) =>
                                                                            item.id !==
                                                                            question.id
                                                                    )
                                                            })
                                                        )
                                                    }
                                                />
                                            )
                                        )}
                                        <button
                                            type="button"
                                            className="profile-action-button"
                                            onClick={() =>
                                                setDraft({
                                                    ...draft,
                                                    questions: [
                                                        ...draft.questions,
                                                        emptyQuestion()
                                                    ]
                                                })
                                            }>
                                            + Add question
                                        </button>
                                    </fieldset>
                                    {formReturn && (
                                        <label className="appointment-save-form-option">
                                            <input
                                                type="checkbox"
                                                checked={Boolean(
                                                    draft.savedForLater
                                                )}
                                                onChange={(
                                                    event
                                                ) =>
                                                    setDraft({
                                                        ...draft,
                                                        savedForLater:
                                                            event
                                                                .target
                                                                .checked
                                                    })
                                                }
                                            />
                                            Save this form for
                                            later use
                                        </label>
                                    )}
                                    <button
                                        className="profile-action-button profile-action-primary"
                                        disabled={busy}>
                                        {formReturn
                                            ? draft.savedForLater
                                                ? "Save and use form"
                                                : "Use form"
                                            : "Save form"}
                                    </button>
                                </form>
                            )}
                            {showDatePicker &&
                                (editor === "scheduleSlots" ||
                                    (editor === "slot" &&
                                        !draft.id)) && (
                                    <AppointmentDatePicker
                                        allowedDates={
                                            eventContext
                                                ? eventDates
                                                : null
                                        }
                                        startDate={
                                            draft.startDate
                                        }
                                        selected={draft.dates}
                                        regularDays={
                                            editor ===
                                            "scheduleSlots"
                                                ? preferences.days
                                                : null
                                        }
                                        items={items}
                                        onToggle={(key) =>
                                            setDraft(
                                                (current) => ({
                                                    ...current,
                                                    dates: current.dates.includes(
                                                        key
                                                    )
                                                        ? current.dates.filter(
                                                              (
                                                                  date
                                                              ) =>
                                                                  date !==
                                                                  key
                                                          )
                                                        : [
                                                              ...current.dates,
                                                              key
                                                          ].sort()
                                                })
                                            )
                                        }
                                        onClose={() =>
                                            setShowDatePicker(
                                                false
                                            )
                                        }
                                    />
                                )}
                        </section>
                    </div>,
                    document.body
                )}
            {rejecting && createPortal(
                <div className="appointment-reject-backdrop" onClick={() => !busy && setRejecting(null)}>
                    <section className="appointment-reject-dialog" role="dialog" aria-modal="true" aria-label="Reject booking" onClick={(event) => event.stopPropagation()}>
                        <button type="button" className="appointment-dialog-close" aria-label="Close rejection form" disabled={busy} onClick={() => setRejecting(null)}>×</button>
                        <h3>Reject appointment request</h3>
                        <p>Tell the buyer why you cannot accept this appointment.</p>
                        <form onSubmit={submitRejection}>
                            <label htmlFor="appointment-rejection-reason">Reason for rejection</label>
                            <textarea id="appointment-rejection-reason" autoFocus required maxLength={2000} value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} />
                            {error && <p role="alert">{error}</p>}
                            <div className="appointment-reject-actions">
                                <button type="submit" disabled={busy || !rejectionReason.trim()}>{busy ? "Rejecting…" : "Reject booking"}</button>
                            </div>
                        </form>
                    </section>
                </div>, document.body
            )}
            {canceling && createPortal(
                <div className="appointment-reject-backdrop" onClick={() => !busy && setCanceling(null)}>
                    <section className="appointment-reject-dialog" role="dialog" aria-modal="true" aria-label="Cancel appointment" onClick={(event) => event.stopPropagation()}>
                        <button type="button" className="appointment-dialog-close" aria-label="Close cancellation form" disabled={busy} onClick={() => setCanceling(null)}>×</button>
                        <h3>Cancel appointment</h3>
                        <p>Tell the buyer why this appointment is being canceled.</p>
                        <form onSubmit={(event) => { event.preventDefault(); if (cancellationReason.trim()) changeStatus(canceling, "Cancelled"); }}>
                            <label htmlFor="appointment-cancellation-reason">Reason for cancellation</label>
                            <textarea id="appointment-cancellation-reason" autoFocus required maxLength={2000} value={cancellationReason} onChange={(event) => setCancellationReason(event.target.value)} />
                            {error && <p role="alert">{error}</p>}
                            <div className="appointment-reject-actions"><button type="submit" disabled={busy || !cancellationReason.trim()}>{busy ? "Canceling…" : "Cancel appointment"}</button></div>
                        </form>
                    </section>
                </div>, document.body
            )}
            {rescheduling && createPortal(
                <div className="appointment-reject-backdrop" onClick={() => !busy && setRescheduling(null)}>
                    <section className="appointment-reject-dialog" role="dialog" aria-modal="true" aria-label="Reschedule appointment" onClick={(event) => event.stopPropagation()}>
                        <button type="button" className="appointment-dialog-close" aria-label="Close reschedule form" disabled={busy} onClick={() => setRescheduling(null)}>×</button>
                        <h3>Request a new appointment time</h3>
                        <form onSubmit={submitReschedule}>
                            <label>Date<input type="date" required min={dateKey(new Date())} value={rescheduleDraft.date} onChange={(event) => setRescheduleDraft({ ...rescheduleDraft, date: event.target.value })} /></label>
                            <div className="appointment-form-grid">
                                <label>Starts<input type="time" lang="en-US" required value={rescheduleDraft.start} onChange={(event) => setRescheduleDraft({ ...rescheduleDraft, start: event.target.value })} /><span>{rescheduleDraft.start && timeLabel(localDate(rescheduleDraft.date, rescheduleDraft.start))}</span></label>
                                <label>Ends<input type="time" lang="en-US" required value={rescheduleDraft.end} onChange={(event) => setRescheduleDraft({ ...rescheduleDraft, end: event.target.value })} /><span>{rescheduleDraft.end && timeLabel(localDate(rescheduleDraft.date, rescheduleDraft.end))}</span></label>
                            </div>
                            <label>Reason for rescheduling<textarea required maxLength={2000} value={rescheduleDraft.reason} onChange={(event) => setRescheduleDraft({ ...rescheduleDraft, reason: event.target.value })} /></label>
                            {error && <p role="alert">{error}</p>}
                            <div className="appointment-reject-actions"><button type="submit" disabled={busy || !rescheduleDraft.reason.trim()}>{busy ? "Sending…" : "Send to buyer"}</button></div>
                        </form>
                    </section>
                </div>, document.body
            )}
        </section>
    );
}
