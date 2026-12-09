import { useEffect, useState } from "react";
import { loadMyAppointmentBookings } from "../services/appointmentsApi";
import "./BuyerPurchases.css";

export default function BuyerAppointments() {
    const [bookings, setBookings] = useState([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        let active = true;
        const refresh = () => loadMyAppointmentBookings()
            .then((rows) => { if (active) { setBookings(rows); setError(""); setLoading(false); } })
            .catch((failure) => { if (active) { setError(failure.message); setLoading(false); } });
        refresh();
        const timer = window.setInterval(refresh, 30000);
        return () => { active = false; window.clearInterval(timer); };
    }, []);
    return <section className="buyer-purchases-page profile-order-panel" aria-label="My appointment bookings">
        <div className="profile-section-heading">
            <h3>My appointments</h3>
            <span className="profile-count">{loading ? "…" : bookings.length} appointments</span>
        </div>
        <p className="profile-section-description">Track your appointment requests and confirmed bookings.</p>
        {loading && <p role="status">Loading appointments…</p>}
        {error && <p role="alert">Could not load appointments. {error}</p>}
        {!loading && !error && !bookings.length && <p>No appointments booked yet.</p>}
        {bookings.map((booking) => <article className="buyer-purchase-card" key={booking.id}>
            <h4>{booking.title}<span className="profile-order-status">{booking.status === "Scheduled" ? "Awaiting approval" : booking.status}</span></h4>
            <div>
                <p>{new Date(booking.starts_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</p>
                <p>{booking.seller?.name || booking.seller?.username}</p>
                {booking.location && <p>{booking.location}</p>}
            </div>
        </article>)}
    </section>;
}
