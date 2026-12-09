import { useEffect, useId, useRef, useState } from "react";
import {
    calendarFilters,
    appointmentFilters,
    sellerAppointmentFilters
} from "../services/calendarFilters";

const options = [
    ["all", "All activity"],
    ...calendarFilters,
    ...appointmentFilters.filter(
        ([key]) => key !== "appointments"
    )
];

export default function CalendarFilter({
    value,
    onChange,
    options: customOptions,
    label = "calendar",
    seller = false
}) {
    const nestedOptions = [
        ...appointmentFilters,
        ...(seller ? sellerAppointmentFilters : [])
    ];
    const displayedOptions = customOptions || [
        ...options,
        ...(seller ? sellerAppointmentFilters : [])
    ];
    const dropdown = useRef(null);
    const submenuId = useId();
    const [appointmentsOpen, setAppointmentsOpen] = useState(
        () =>
            [
                ...appointmentFilters,
                ...sellerAppointmentFilters
            ].some(([key]) => key === value)
    );
    const choose = (key) => {
        onChange(key);
        dropdown.current.removeAttribute("open");
        dropdown.current.querySelector("summary").focus();
    };
    const option = ([key, label]) => (
        <button
            type="button"
            key={key}
            aria-pressed={value === key}
            onClick={() => choose(key)}>
            <span>{label}</span>
            <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true">
                <path d="m5 12 4 4L19 6" />
            </svg>
        </button>
    );
    useEffect(() => {
        const closeOutside = (event) => {
            if (!dropdown.current?.contains(event.target))
                dropdown.current?.removeAttribute("open");
        };
        const closeOnEscape = (event) => {
            if (
                event.key === "Escape" &&
                dropdown.current?.open
            ) {
                dropdown.current.removeAttribute("open");
                dropdown.current
                    .querySelector("summary")
                    .focus();
            }
        };
        document.addEventListener("pointerdown", closeOutside);
        document.addEventListener("keydown", closeOnEscape);
        return () => {
            document.removeEventListener(
                "pointerdown",
                closeOutside
            );
            document.removeEventListener(
                "keydown",
                closeOnEscape
            );
        };
    }, []);
    return (
        <details className="calendar-filter" ref={dropdown}>
            <summary
                aria-label={`Filter ${label}: ${displayedOptions.find(([key]) => key === value)?.[1]}`}>
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    aria-hidden="true">
                    <path d="M4 7h16M7 12h10M10 17h4" />
                </svg>
                <span className="calendar-filter-label">
                    Filter
                </span>
                <span className="calendar-filter-value">
                    {
                        displayedOptions.find(
                            ([key]) => key === value
                        )?.[1]
                    }
                </span>
                <svg
                    className="calendar-filter-chevron"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    aria-hidden="true">
                    <path d="m7 10 5 5 5-5" />
                </svg>
            </summary>
            <div
                className="calendar-filter-menu"
                role="group"
                aria-label={`${label} filters`}>
                {customOptions ? (
                    customOptions.map(option)
                ) : (
                    <>
                        {option(["all", "All activity"])}
                        {option(["events", "Events"])}
                        <button
                            type="button"
                            className="calendar-filter-parent"
                            aria-expanded={appointmentsOpen}
                            aria-controls={submenuId}
                            onClick={() =>
                                setAppointmentsOpen(
                                    (open) => !open
                                )
                            }>
                            <span>Appointments</span>
                            <svg
                                className="calendar-submenu-chevron"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                aria-hidden="true">
                                <path d="m7 10 5 5 5-5" />
                            </svg>
                        </button>
                        <div
                            id={submenuId}
                            className="calendar-filter-submenu"
                            role="group"
                            aria-label="Appointment filters"
                            hidden={!appointmentsOpen}>
                            {nestedOptions.map(option)}
                        </div>
                    </>
                )}
            </div>
        </details>
    );
}
