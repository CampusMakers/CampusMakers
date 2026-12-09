export const calendarFilters = [
    ["events", "Events"],
    ["appointments", "Appointments"]
];
export const appointmentFilters = [
    ["appointments", "All appointments"],
    ["mine", "Appointments I booked"],
    ["following", "Followed creators’ timings"]
];
export const sellerAppointmentFilters = [
    ["seller", "My seller appointments"]
];
export function appointmentTone(item) {
    if (item.owned)
        return item.customerBooked
            ? "seller-booked"
            : "seller-available";
    return item.booked
        ? "personal-booking"
        : "followed-availability";
}
export function matchesCalendarFilter(item, filter) {
    if (filter === "all") return true;
    if (filter === "events") return !item.appointment;
    if (filter === "appointments")
        return Boolean(item.appointment);
    if (filter === "mine")
        return Boolean(item.appointment && item.booked);
    if (filter === "seller" || filter === "customers")
        return Boolean(item.appointment && item.owned);
    if (filter === "following")
        return Boolean(
            item.appointment && !item.booked && !item.owned
        );
    return false;
}
