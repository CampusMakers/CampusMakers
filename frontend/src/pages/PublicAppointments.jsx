import { useEffect, useState } from "react";
import { loadSellerAppointments } from "../services/appointmentsApi";
import "./PublicAppointments.css";
export default function PublicAppointments({ username }) {
    const [slots, setSlots] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        let active = true;
        setLoading(true);
        setError("");
        setSlots([]);
        const load = async () => {
            try {
                const rows =
                    await loadSellerAppointments(username);
                if (active) {
                    setSlots(rows);
                    setError("");
                }
            } catch (e) {
                if (active) setError(e.message);
            } finally {
                if (active) setLoading(false);
            }
        };
        load();
        const timer = setInterval(load, 30000);
        return () => {
            active = false;
            clearInterval(timer);
        };
    }, [username, attempt]);
    const format = (value) =>
        new Date(value).toLocaleString([], {
            dateStyle: "medium",
            timeStyle: "short"
        });
    if (loading)
        return <p role="status">Loading appointments…</p>;
    if (error)
        return (
            <div role="alert">
                <p>Could not load appointments. {error}</p>
                <button
                    type="button"
                    onClick={() => setAttempt(attempt + 1)}>
                    Try again
                </button>
            </div>
        );
    if (!slots.length)
        return (
            <p className="explore-empty">
                This seller has no upcoming available
                appointments.
            </p>
        );
    return (
        <section
            className="public-appointments"
            aria-label="Available appointments">
            <p>
                Available times · shown in your local time zone
                (
                {
                    Intl.DateTimeFormat().resolvedOptions()
                        .timeZone
                }
                )
            </p>
            {slots.map((slot) => (
                <article
                    className="public-appointment"
                    key={slot.id}>
                    <h3>{slot.title}</h3>
                    <p>
                        <time dateTime={slot.starts_at}>
                            {format(slot.starts_at)}
                        </time>{" "}
                        –{" "}
                        <time dateTime={slot.ends_at}>
                            {format(slot.ends_at)}
                        </time>
                    </p>
                    {slot.location && <p>{slot.location}</p>}
                    {slot.description && (
                        <p>{slot.description}</p>
                    )}
                    {slot.price != null && (
                        <strong>
                            {new Intl.NumberFormat("en-US", {
                                style: "currency",
                                currency: "USD"
                            }).format(Number(slot.price))}
                        </strong>
                    )}
                </article>
            ))}
        </section>
    );
}
