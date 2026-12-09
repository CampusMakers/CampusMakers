import { dateKey } from "../services/eventsApi";
import "./EventLinks.css";
export default function EventLinks({ events = [] }) {
    return events.map((event) => {
        const date = event.event_starts_at
            ? new Date(event.event_starts_at)
            : null;
        return (
            <section
                className="event-navigation"
                key={event.id}
                aria-label={`Explore ${event.event_title || "event"}`}>
                <span className="event-navigation-title">
                    {event.event_title || "Event details"}
                </span>
                <div className="event-navigation-actions">
                    {event.event_id && (
                        <a
                            href={`#map?event=${encodeURIComponent(event.event_id)}`}>
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                aria-hidden="true">
                                <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
                                <circle
                                    cx="12"
                                    cy="10"
                                    r="2.5"
                                />
                            </svg>
                            View on map
                        </a>
                    )}
                    {date && !Number.isNaN(date.getTime()) && (
                        <a
                            href={`#calendar?date=${dateKey(date)}`}>
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                aria-hidden="true">
                                <rect
                                    x="3"
                                    y="5"
                                    width="18"
                                    height="16"
                                    rx="3"
                                />
                                <path d="M7 3v4m10-4v4M3 11h18" />
                            </svg>
                            View in calendar
                        </a>
                    )}
                </div>
            </section>
        );
    });
}
