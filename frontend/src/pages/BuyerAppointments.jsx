import ActionIcon from "../components/ActionIcon";
import AppointmentAnswers from "../components/AppointmentAnswers";
import DismissItem, { DismissNotice } from "../components/DismissItem";
import { useDismissedItems } from "../services/useDismissedItems";
import { usePreviewUser } from "../services/usePreviewUser";
import { useEffect, useState } from "react";
import { cancelAppointmentBooking, dismissRejectedBooking, loadMyAppointmentBookings, loadSellerAppointmentOverview, rescheduleAppointmentBooking, respondToAppointmentReschedule } from "../services/appointmentsApi";
import "./BuyerPurchases.css";
import "./SellerAppointmentManager.css";

export default function BuyerAppointments({ bookingId, onBack } = {}) {
    const { user } = usePreviewUser();
    const dismissed = useDismissedItems(user?.id, "buyer-appointments");
    const [bookings, setBookings] = useState([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [deleting, setDeleting] = useState(null);
    const [busy, setBusy] = useState(false);
    const [editing, setEditing] = useState(null);
    const [reason, setReason] = useState("");
    const [available, setAvailable] = useState([]);
    const [selectedSlot, setSelectedSlot] = useState("");
    const [answers, setAnswers] = useState({});
    const [expandedBookingId, setExpandedBookingId] = useState(null);
    async function respond(booking, accept) {
        setBusy(true); setError("");
        try {
            const saved = await respondToAppointmentReschedule(booking.id, accept);
            setBookings((current) => current.map((row) => row.id === saved.id ? { ...row, ...saved } : row));
        } catch (failure) { setError(failure.message); }
        finally { setBusy(false); }
    }
    async function openEdit(booking, action) {
        setEditing({ booking, action }); setReason(""); setSelectedSlot(""); setAnswers({}); setError("");
        if (action === "reschedule") {
            try {
                const overview = await loadSellerAppointmentOverview(booking.seller.username);
                setAvailable(overview.slots.filter((slot) => slot.status === "Available" && slot.id !== booking.appointment_id));
            } catch (failure) { setError(failure.message); }
        }
    }
    async function submitEdit(event) {
        event.preventDefault();
        if (!editing || !reason.trim()) return;
        setBusy(true); setError("");
        try {
            const saved = editing.action === "cancel"
                ? await cancelAppointmentBooking(editing.booking.id, reason.trim())
                : await rescheduleAppointmentBooking(editing.booking.id, selectedSlot, answers, reason.trim());
            setBookings((current) => current.map((row) => row.id === saved.id ? { ...row, ...saved } : row));
            setEditing(null);
        } catch (failure) { setError(failure.message); }
        finally { setBusy(false); }
    }
    async function removeRejected(id) {
        setDeleting(id);
        setError("");
        try {
            await dismissRejectedBooking(id);
            setBookings((current) => current.filter((booking) => booking.id !== id));
        } catch (failure) {
            setError(`Could not remove the appointment. ${failure.message}`);
        } finally {
            setDeleting(null);
        }
    }
    useEffect(() => {
        let active = true;
        const refresh = () => loadMyAppointmentBookings()
            .then((rows) => { if (active) { setBookings(rows); setError(""); setLoading(false); } })
            .catch((failure) => { if (active) { setError(failure.message); setLoading(false); } });
        refresh();
        const timer = window.setInterval(refresh, 30000);
        return () => { active = false; window.clearInterval(timer); };
    }, []);
    const visibleBookings = bookings.filter(booking => bookingId ? String(booking.id) === String(bookingId) : !dismissed.isHidden(booking));
    return <section className="buyer-purchases-page profile-order-panel buyer-appointments-panel" aria-label="My appointment bookings">
        {onBack && <button type="button" className="profile-section-button" onClick={onBack}>← Back</button>}
        <div className="profile-section-heading">
            <h3>{bookingId ? "Appointment details" : "My appointments"}</h3>
            <span className="profile-count">{loading ? "…" : visibleBookings.length} appointments</span>
        </div>
        <p className="profile-section-description">Track your appointment requests and confirmed bookings.</p>
        <DismissNotice state={dismissed} />
        {loading && <p role="status">Loading appointments…</p>}
        {error && <p role="alert">Could not load appointments. {error}</p>}
        {!loading && !error && !visibleBookings.length && <p>{bookingId ? "This booking could not be found for your account." : "No appointments booked yet."}</p>}
        {visibleBookings.map((booking) => <article className="buyer-purchase-card buyer-appointment-card" key={booking.id}>
            <DismissItem item={booking} onDismiss={item => item.status === "Rejected" ? removeRejected(item.id) : dismissed.dismiss(item)} disabled={deleting === booking.id} label={`appointment ${booking.title}`} />
            <div className="buyer-appointment-content"><h4>{bookingId ? booking.title : <a className="booking-title-link" href={`#booking/${booking.id}`}>{booking.title}</a>}<span className="profile-order-status">{booking.status === "Scheduled" ? "Awaiting approval" : booking.status}</span></h4>
                <p>{new Date(booking.starts_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", hour12: true })}</p>
                <p>{booking.seller?.name || booking.seller?.username}</p>
                {booking.location && <p>{booking.location}</p>}
                {!bookingId && <button type="button" className="buyer-appointment-details-toggle" aria-expanded={expandedBookingId === booking.id} onClick={() => setExpandedBookingId((current) => current === booking.id ? null : booking.id)}>Appointment details {expandedBookingId === booking.id ? "⌃" : "⌄"}</button>}
                {(bookingId || expandedBookingId === booking.id) && <div className="booking-details-extra">
                    {booking.ends_at && <p><strong>Until:</strong> {new Date(booking.ends_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</p>}
                    {booking.description && <p>{booking.description}</p>}
                    {booking.price != null && <p><strong>Price:</strong> ${Number(booking.price).toFixed(2)}</p>}
                    {booking.payment_method && <p><strong>Payment:</strong> {booking.payment_method.replaceAll("_", " ")}</p>}
                    <AppointmentAnswers answers={booking.answers} />
                </div>}
                {booking.reschedule_reason && booking.status !== "Reschedule Requested" && <p className="buyer-appointment-reason"><strong>Reason for rescheduling:</strong> {booking.reschedule_reason}</p>}
                {booking.status === "Rejected" && <p className="buyer-appointment-reason"><strong>Reason for rejection:</strong> {booking.rejection_reason}</p>}
                {booking.status === "Cancelled" && booking.cancellation_reason && <p><strong>Reason for cancellation:</strong> {booking.cancellation_reason}</p>}
                {booking.status === "Reschedule Requested" && <div className="buyer-appointment-proposal">
                    <p><strong>Proposed time:</strong> {new Date(booking.proposed_starts_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", hour12: true })}</p>
                    <p><strong>Reason:</strong> {booking.reschedule_reason}</p>
                    <button type="button" disabled={busy} onClick={() => respond(booking, true)}>Approve new time</button>
                    <button type="button" disabled={busy} onClick={() => respond(booking, false)}>Reject new time</button>
                </div>}
            </div>
            {booking.status === "Confirmed" && <div className="buyer-appointment-actions">
                <button type="button" aria-label={`Message ${booking.seller?.name || booking.seller?.username}`} onClick={() => { window.location.hash = `profile/messages/${encodeURIComponent(booking.seller.username)}`; }}><ActionIcon name="message" /></button>
                <details><summary aria-label={`Options for ${booking.title}`}>•••</summary><div>
                    <button type="button" onClick={(event) => { event.currentTarget.closest("details").removeAttribute("open"); openEdit(booking, "reschedule"); }}>Reschedule</button>
                    <button type="button" onClick={(event) => { event.currentTarget.closest("details").removeAttribute("open"); openEdit(booking, "cancel"); }}>Cancel</button>
                </div></details>
            </div>}
        </article>)}
        {editing && <div className="appointment-reject-backdrop" onClick={() => !busy && setEditing(null)}><section className="appointment-reject-dialog" role="dialog" aria-modal="true" aria-label={editing.action === "cancel" ? "Cancel appointment" : "Reschedule appointment"} onClick={(event) => event.stopPropagation()}>
            <button type="button" className="appointment-dialog-close" aria-label="Close appointment form" disabled={busy} onClick={() => setEditing(null)}>×</button>
            <h3>{editing.action === "cancel" ? "Cancel appointment" : "Choose a new appointment time"}</h3>
            <form onSubmit={submitEdit}>
                {editing.action === "reschedule" && <><label>Available date and time<select required value={selectedSlot} onChange={(event) => { setSelectedSlot(event.target.value); setAnswers({}); }}><option value="">Choose a time</option>{available.map((slot) => <option key={slot.id} value={slot.id}>{new Date(slot.starts_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", hour12: true })} · {slot.title}</option>)}</select></label>
                    {available.find((slot) => String(slot.id) === String(selectedSlot))?.form?.questions?.map((question) => <label key={question.id}>{question.label}{question.type === "multiple" ? <select required value={answers[question.id] || ""} onChange={(event) => setAnswers({ ...answers, [question.id]: event.target.value })}><option value="">Choose an option</option>{String(question.options || "").split(/\r?\n/).map((option) => option.trim()).filter(Boolean).map((option) => <option key={option}>{option}</option>)}</select> : <input required value={answers[question.id] || ""} onChange={(event) => setAnswers({ ...answers, [question.id]: event.target.value })} />}</label>)}
                </>}
                <label>Reason for {editing.action === "cancel" ? "cancellation" : "rescheduling"}<textarea required maxLength={2000} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
                {error && <p role="alert">{error}</p>}
                <button type="submit" disabled={busy || !reason.trim() || (editing.action === "reschedule" && !selectedSlot)}>{busy ? "Saving…" : editing.action === "cancel" ? "Cancel appointment" : "Request reschedule"}</button>
            </form>
        </section></div>}
    </section>;
}
