import { api } from "./api.js";
export const loadAppointments = () => api("/appointments");
export const loadAppointmentPreferences = () =>
    api("/appointments/preferences");
export const saveAppointmentPreferences = (preferences) =>
    api("/appointments/preferences", {
        method: "PUT",
        body: JSON.stringify(preferences)
    });
export const createAppointments = (slots) =>
    api("/appointments", {
        method: "POST",
        body: JSON.stringify({ slots })
    });
export const updateAppointment = (id, changes) =>
    api(`/appointments/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(changes)
    });

export const loadSellerAppointments = (username) =>
    api(
        `/appointments/seller/${encodeURIComponent(username.replace(/^@/, ""))}`
    );
export const loadSellerAppointmentOverview = (username) =>
    api(`/appointments/seller/${encodeURIComponent(username.replace(/^@/, ""))}/overview`);
export const bookAppointment = (id, answers) =>
    api(`/appointments/${encodeURIComponent(id)}/book`, {
        method: "POST",
        body: JSON.stringify({ answers })
    });
export const loadMyAppointmentBookings = () => api("/appointments/bookings/mine");
export const loadSellerCancelledBookings = () => api("/appointments/bookings/seller/cancelled");
export const rejectAppointmentBooking = (id, reason) =>
    api(`/appointments/bookings/${encodeURIComponent(id)}/reject`, {
        method: "POST",
        body: JSON.stringify({ reason })
    });
export const dismissRejectedBooking = (id) =>
    api(`/appointments/bookings/${encodeURIComponent(id)}`, { method: "DELETE" });
export const respondToAppointmentReschedule = (id, accept) =>
    api(`/appointments/bookings/${encodeURIComponent(id)}/respond`, {
        method: "POST", body: JSON.stringify({ accept })
    });
export const cancelAppointmentBooking = (id, reason) =>
    api(`/appointments/bookings/${encodeURIComponent(id)}/cancel`, {
        method: "POST", body: JSON.stringify({ reason })
    });
export const cancelSellerAppointmentBooking = (id, reason) =>
    api(`/appointments/bookings/${encodeURIComponent(id)}/seller-cancel`, {
        method: "POST", body: JSON.stringify({ reason })
    });
export const rescheduleAppointmentBooking = (id, appointmentId, answers, reason) =>
    api(`/appointments/bookings/${encodeURIComponent(id)}/reschedule`, {
        method: "POST", body: JSON.stringify({ appointmentId, answers, reason })
    });
