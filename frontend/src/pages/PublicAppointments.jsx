import { useEffect, useRef, useState } from "react";
import { bookAppointment, loadSellerAppointmentOverview } from "../services/appointmentsApi";
import { usePreviewUser } from "../services/usePreviewUser";
import { requestLogin } from "../services/loginFlow";
import "./PublicAppointments.css";
import "./SellerAppointmentManager.css";

const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const dayKey = (value) => {
    const day = new Date(value);
    return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
};
const timeLabel = (value) => new Date(value).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
const scheduleTimeLabel = (value) => value ? timeLabel(`2000-01-01T${value}`) : "";

export default function PublicAppointments({ username, initialAppointmentId, initialDay }) {
    const { user } = usePreviewUser();
    const [overview, setOverview] = useState({ schedule: {}, slots: [] });
    const [selectedDay, setSelectedDay] = useState(() => /^\d{4}-\d{2}-\d{2}$/.test(initialDay || "") ? initialDay : "");
    const [showCalendar, setShowCalendar] = useState(false);
    const [details, setDetails] = useState(null);
    const [booking, setBooking] = useState(null);
    const [answers, setAnswers] = useState({});
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [attempt, setAttempt] = useState(0);
    const focusedSlot = useRef(null);
    useEffect(() => {
        let active = true;
        const load = () => loadSellerAppointmentOverview(username)
            .then((data) => {
                if (!active) return;
                setOverview(data);
                const target = data.slots.find(slot => String(slot.id) === initialAppointmentId);
                setSelectedDay((current) => current || dayKey(target?.starts_at || data.slots[0]?.starts_at || new Date()));
                if (!focusedSlot.current && target) {
                    setSelectedDay(dayKey(target.starts_at));
                    setDetails(target.id);
                }
                setError("");
            })
            .catch((failure) => { if (active) setError(failure.message); })
            .finally(() => { if (active) setLoading(false); });
        load();
        const timer = window.setInterval(load, 30000);
        window.addEventListener("focus", load);
        return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", load); };
    }, [username, attempt, initialAppointmentId]);
    useEffect(() => {
        if (loading || !initialAppointmentId || focusedSlot.current) return;
        const target = document.getElementById(`public-appointment-${initialAppointmentId}`);
        if (!target) return;
        target.scrollIntoView({ block: "center" });
        target.focus({ preventScroll: true });
        focusedSlot.current = initialAppointmentId;
    }, [loading, overview, selectedDay, initialAppointmentId]);
    const refresh = () => setAttempt((current) => current + 1);
    const daySlots = overview.slots.filter((slot) => dayKey(slot.starts_at) === selectedDay);
    const schedule = overview.schedule || {};
    const questions = booking?.form?.questions || [];
    const selectedDate = new Date(`${selectedDay || dayKey(new Date())}T12:00:00`);
    const monthStart = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
    const monthLength = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 0).getDate();
    const moveDay = (amount) => {
        const next = new Date(selectedDate);
        next.setDate(next.getDate() + amount);
        setSelectedDay(dayKey(next));
    };
    const moveMonth = (amount) => {
        const next = new Date(selectedDate);
        next.setMonth(next.getMonth() + amount, 1);
        setSelectedDay(dayKey(next));
    };
    const renderSlots = (slots, available) => <div className="appointment-slot-list">
        {slots.length ? slots.map((slot) => <article className="appointment-slot" key={slot.id} id={`public-appointment-${slot.id}`} tabIndex={-1}>
            <div className="appointment-slot-time"><strong>{timeLabel(slot.starts_at)}</strong><span>{timeLabel(slot.ends_at)}</span></div>
            <div className="appointment-slot-content"><strong>{slot.title}</strong>
                <button type="button" className="appointment-details-button"
                    aria-expanded={details === slot.id}
                    aria-controls={`public-appointment-details-${slot.id}`}
                    onClick={() => setDetails((current) => current === slot.id ? null : slot.id)}>
                    Appointment details {details === slot.id ? "⌃" : "⌄"}
                </button>
            </div>
            {available ? <button type="button" className="public-appointment-book" disabled={busy} onClick={() => {
                if (!user) return requestLogin("book an appointment");
                setAnswers({}); setBooking(slot);
            }}>Book</button> : <span className="profile-status">Booked</span>}
            {details === slot.id && <div className="appointment-slot-details" id={`public-appointment-details-${slot.id}`}>
                <p>Description: {slot.description || "No description added."}</p>
                {slot.location && <p>Location: {slot.location}</p>}
                <p>Payment: {slot.payment_method === "in_app" ? "Through the app" : slot.payment_method === "in_person" ? "In-person payment" : "Not specified"}</p>
                <p>Price: {slot.price == null ? "Not specified" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(slot.price))}</p>
            </div>}
        </article>) : <p className="seller-empty-state">{available ? "No available time slots for this day." : "No bookings for this day."}</p>}
    </div>;
    async function submitBooking(event) {
        event.preventDefault();
        if (!booking || busy) return;
        const slotId = booking.id;
        const submittedAnswers = { ...answers };
        setBooking(null);
        setBusy(true);
        setError("");
        setNotice("Requesting booking…");
        try {
            await bookAppointment(slotId, submittedAnswers);
            setAnswers({});
            setNotice("Booking requested. The seller must approve it before it is confirmed.");
            refresh();
        } catch (failure) {
            setNotice("");
            setError(failure.message);
        } finally {
            setBusy(false);
        }
    }
    return <section className="public-appointments appointment-manager" aria-label="Seller appointments">
        {schedule.days?.length > 0 && <div className="appointment-schedule-card">
            <div><h4>Regular schedule</h4>
                <p><strong>Available:</strong> {schedule.days.map((day) => daysOfWeek[day]).join(", ")} · {scheduleTimeLabel(schedule.start)}–{scheduleTimeLabel(schedule.end)}</p>
                {schedule.location && <p><strong>Location:</strong> {schedule.location}</p>}
            </div>
        </div>}
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert">{error}</p>}
        {error && !booking && <button type="button" onClick={refresh}>Try again</button>}
        {loading ? <p role="status">Loading appointments…</p> : <>
            <div className="appointment-overview"><span className="profile-count">{daySlots.filter((slot) => slot.status !== "Available").length} booked this day</span></div>
            <div className="appointment-calendar-bar">
                <button type="button" aria-label="Previous day" onClick={() => moveDay(-1)}>←</button>
                <strong>{selectedDate.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric", year: "numeric" })}</strong>
                <button type="button" aria-label="Next day" onClick={() => moveDay(1)}>→</button>
                <button type="button" className="appointment-calendar-toggle" aria-expanded={showCalendar} onClick={() => setShowCalendar((current) => !current)}>Calendar</button>
            </div>
            {showCalendar && <div className="appointment-month-view">
                <div className="appointment-month-heading"><button type="button" aria-label="Previous month" onClick={() => moveMonth(-1)}>←</button>
                    <strong>{selectedDate.toLocaleDateString([], { month: "long", year: "numeric" })}</strong>
                    <button type="button" aria-label="Next month" onClick={() => moveMonth(1)}>→</button></div>
                <div className="appointment-month-grid">
                    {daysOfWeek.map((name) => <strong key={name}>{name.slice(0, 3)}</strong>)}
                    {Array.from({ length: monthStart.getDay() }, (_, index) => <span key={`blank-${index}`} />)}
                    {Array.from({ length: monthLength }, (_, index) => {
                        const date = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), index + 1);
                        const key = dayKey(date);
                        const slots = overview.slots.filter((slot) => dayKey(slot.starts_at) === key);
                        const open = slots.filter((slot) => slot.status === "Available").length;
                        const booked = slots.length - open;
                        return <button type="button" key={key} className={key === selectedDay ? "appointment-month-selected" : ""}
                            aria-label={`${key}, ${open} available, ${booked} booked`} onClick={() => { setSelectedDay(key); setShowCalendar(false); }}>
                            <strong>{index + 1}</strong>{booked > 0 && <small>{booked} booked</small>}{open > 0 && <small>{open} open</small>}
                        </button>;
                    })}
                </div>
            </div>}
            <h4 className="appointment-group-title">Available</h4>
            {renderSlots(daySlots.filter((slot) => slot.status === "Available"), true)}
            <h4 className="appointment-group-title">Booked</h4>
            {renderSlots(daySlots.filter((slot) => slot.status !== "Available"), false)}
        </>}
        {booking && <div className="public-appointment-backdrop" onClick={() => !busy && setBooking(null)}>
            <section className="public-appointment-dialog" role="dialog" aria-modal="true" aria-label="Book appointment" onClick={(event) => event.stopPropagation()}>
                <div className="public-appointment-dialog-header"><h3>Book {booking.title}</h3>
                    <button type="button" aria-label="Close booking form" disabled={busy} onClick={() => setBooking(null)}>×</button></div>
                <p>{new Date(booking.starts_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", hour12: true })}</p>
                {booking.form?.description && <p>{booking.form.description}</p>}
                {error && <p role="alert">{error}</p>}
                <form onSubmit={submitBooking}>
                    {questions.map((question) => <label key={question.id}>
                        <span>{question.label}</span>
                        {question.type === "multiple" ? <select required value={answers[question.id] || ""}
                            onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))}>
                            <option value="">Choose an option</option>
                            {String(question.options || "").split(/\r?\n/).map((option) => option.trim()).filter(Boolean).map((option) => <option key={option}>{option}</option>)}
                        </select> : <input required value={answers[question.id] || ""}
                            onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))} />}
                    </label>)}
                    <button type="submit" disabled={busy}>{busy ? "Booking…" : "Request booking"}</button>
                </form>
            </section>
        </div>}
    </section>;
}
