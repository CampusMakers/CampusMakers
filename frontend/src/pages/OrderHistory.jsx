import DismissItem, { DismissNotice } from "../components/DismissItem";
import { useDismissedItems } from "../services/useDismissedItems";
import { usePreviewUser } from "../services/usePreviewUser";
import { useEffect, useState } from "react";
import { api } from "../services/api";
import "./BuyerPurchases.css";
import "./OrderHistory.css";

const cancellationReasons = [
    { value: "changed_mind", label: "Changed my mind" },
    { value: "ordered_by_mistake", label: "Ordered by mistake" },
    { value: "no_longer_needed", label: "No longer need the item" },
    { value: "pickup_conflict", label: "Pickup time doesn't work" },
    { value: "other", label: "Other reason" }
];

export default function OrderHistory({
    active = false,
    role = "buyer",
    targetOrderId
}) {
    const { user } = usePreviewUser();
    const dismissed = useDismissedItems(user?.id, `orders:${role}`);
    const [orders, setOrders] = useState([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(null);
    const [cancellingId, setCancellingId] = useState(null);
    const [sellerOrderToCancel, setSellerOrderToCancel] = useState(null);
    const [cancelReason, setCancelReason] = useState("");
    const [cancelDetails, setCancelDetails] = useState("");

    useEffect(() => {
        let live = true;
        setLoading(true);
        setError("");
        api(
            targetOrderId ? `/orders/${encodeURIComponent(targetOrderId)}` : `/orders?role=${role}&state=${active ? "active" : "all"}&limit=100`
        )
            .then((data) => {
                if (live) setOrders(targetOrderId ? [data] : data);
            })
            .catch((e) => {
                if (live) setError(e.message);
            })
            .finally(() => {
                if (live) setLoading(false);
            });
        return () => {
            live = false;
        };
    }, [active, role, targetOrderId]);

    useEffect(() => {
        if (loading || !targetOrderId) return;
        const item = document.getElementById(`order-${targetOrderId}`);
        item?.scrollIntoView({ block: "center" });
        item?.focus({ preventScroll: true });
    }, [loading, targetOrderId]);

    function closeCancellation() {
        setCancellingId(null);
        setCancelReason("");
        setCancelDetails("");
    }

    async function cancelBuyerOrder(event, orderId) {
        event.preventDefault();
        if (busy !== null || !cancelReason) return;
        if (cancelReason === "other" && !cancelDetails.trim()) return;
        setBusy(orderId);
        setError("");
        try {
            const updated = await api(`/orders/${orderId}/cancel`, {
                method: "POST",
                body: JSON.stringify({
                    reason: cancelReason,
                    details: cancelDetails.trim() || undefined
                })
            });
            setOrders((current) =>
                active
                    ? current.filter((order) => order.id !== orderId)
                    : current.map((order) =>
                          order.id === updated.id ? updated : order
                      )
            );
            closeCancellation();
        } catch (e) {
            setError(e.message || "Unable to cancel this order.");
        } finally {
            setBusy(null);
        }
    }

    async function updateSellerOrder(order, status) {
        if (busy !== null) return;
        setBusy(order.id);
        setError("");
        try {
            const updated = await api(`/orders/${order.id}`, {
                method: "PATCH",
                body: JSON.stringify({ status })
            });
            setOrders((current) => current.map((item) =>
                item.id === updated.id ? updated : item
            ));
            if (status === "cancelled") setSellerOrderToCancel(null);
        } catch (e) {
            setError(e.message || "Unable to update this order.");
        } finally {
            setBusy(null);
        }
    }

    const visibleOrders = orders.filter(order => String(order.id) === targetOrderId || !dismissed.isHidden(order));
    return (
        <section className="buyer-purchases-page profile-order-panel">
            <div className="profile-section-heading">
                <h3>
                    {active
                        ? "Active orders and pickups"
                        : "Your orders"}
                </h3>
                <span className="profile-count">
                    {loading ? "…" : visibleOrders.length} orders
                </span>
            </div>
            <p className="profile-section-description">
                {active
                    ? "Keep track of your upcoming pickups and connect with your maker."
                    : "Your campus finds, order details, and makers in one place."}
            </p>
            <DismissNotice state={dismissed} />
            {loading && <p role="status">Loading orders…</p>}
            {error && <p role="alert">{error}</p>}
            {!loading && !error && !visibleOrders.length && (
                <p>No orders yet.</p>
            )}
            {[...visibleOrders].sort((a, b) => Number(a.status === "cancelled") - Number(b.status === "cancelled")).map((order) => (
                <article
                    className="buyer-purchase-card"
                    key={order.id}
                    id={`order-${order.id}`}
                    tabIndex={-1}>
                    <DismissItem item={order} onDismiss={dismissed.dismiss} label={`order ${order.orderNumber || order.id}`} />
                    <div className={role === "seller" ? "seller-order-layout" : undefined}>
                    <div className="seller-order-details">
                    <h4>
                        {order.orderNumber}
                        <span className="profile-order-status">
                            {order.status === "scheduled" && !order.pickupAt
                                ? "confirmed"
                                : order.status.replaceAll("_", " ")}
                        </span>
                    </h4>
                    <p>
                        {order.store?.name} · $
                        {Number(order.total).toFixed(2)}
                    </p>
                    {order.items.map((item) => (
                        <p key={item.id}>
                            {item.quantity} × {item.title}
                        </p>
                    ))}
                    {order.pickupAt && (
                        <p>
                            Pickup:{" "}
                            {new Date(
                                order.pickupAt
                            ).toLocaleString("en-US", { hour12: true })}
                        </p>
                    )}
                    {order.pickupLocation && (
                        <p>{order.pickupLocation.name}</p>
                    )}
                    {order.pickupPin && (
                        <p>
                            Pickup PIN:{" "}
                            <strong>{order.pickupPin}</strong>
                        </p>
                    )}
                    </div>
                    {role === "seller" &&
                        !["completed", "cancelled"].includes(
                            order.status
                        ) && (
                            <div className="seller-order-actions">
                                {order.status === "pending" && <button type="button" disabled={busy !== null} onClick={() => updateSellerOrder(order, "scheduled")}>Confirm</button>}
                                <button type="button" disabled={busy !== null} onClick={() => { setError(""); setSellerOrderToCancel(order); }}>Cancel</button>
                            </div>
                        )}
                    </div>
                    {role === "buyer" &&
                        ["pending", "scheduled"].includes(order.status) &&
                        !order.paidAt &&
                        (cancellingId === order.id ? (
                            <form
                                className="buyer-order-cancel-form"
                                onSubmit={(event) =>
                                    cancelBuyerOrder(event, order.id)
                                }>
                                <h5>Cancel this order</h5>
                                <label htmlFor={`cancel-reason-${order.id}`}>
                                    Why are you cancelling?
                                </label>
                                <select
                                    id={`cancel-reason-${order.id}`}
                                    value={cancelReason}
                                    required
                                    disabled={busy !== null}
                                    onChange={(event) =>
                                        setCancelReason(event.target.value)
                                    }>
                                    <option value="">Select a reason</option>
                                    {cancellationReasons.map((reason) => (
                                        <option
                                            key={reason.value}
                                            value={reason.value}>
                                            {reason.label}
                                        </option>
                                    ))}
                                </select>
                                <label htmlFor={`cancel-details-${order.id}`}>
                                    {cancelReason === "other"
                                        ? "Please explain your reason"
                                        : "Additional details (optional)"}
                                </label>
                                <textarea
                                    id={`cancel-details-${order.id}`}
                                    rows={3}
                                    maxLength={500}
                                    required={cancelReason === "other"}
                                    disabled={busy !== null}
                                    value={cancelDetails}
                                    onChange={(event) =>
                                        setCancelDetails(event.target.value)
                                    }
                                    placeholder="Tell us more..."
                                />
                                <div className="buyer-order-cancel-actions">
                                    <button
                                        type="submit"
                                        className="buyer-order-cancel-confirm"
                                        disabled={busy !== null || !cancelReason}>
                                        {busy === order.id
                                            ? "Cancelling…"
                                            : "Confirm cancellation"}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={busy !== null}
                                        onClick={closeCancellation}>
                                        Keep order
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <button
                                type="button"
                                className="profile-section-button"
                                disabled={busy !== null}
                                onClick={() => {
                                    setCancellingId(order.id);
                                    setCancelReason("");
                                    setCancelDetails("");
                                    setError("");
                                }}>
                                Cancel order
                            </button>
                        ))}
                    {role === "buyer" &&
                        order.store?.owner?.username && (
                            <button
                                type="button"
                                className="profile-section-button"
                                onClick={() => {
                                    window.location.hash = `profile/messages/${encodeURIComponent(order.store.owner.username)}`;
                                }}>
                                Message maker
                            </button>
                        )}
                </article>
            ))}
            {sellerOrderToCancel && (
                <div className="seller-order-cancel-backdrop" onClick={() => { if (busy === null) setSellerOrderToCancel(null); }}>
                    <section className="seller-order-cancel-dialog" role="dialog" aria-modal="true" aria-labelledby="seller-order-cancel-title" aria-describedby="seller-order-cancel-description" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => { if (event.key === "Escape" && busy === null) setSellerOrderToCancel(null); }}>
                        <h3 id="seller-order-cancel-title">Cancel order?</h3>
                        <p id="seller-order-cancel-description">This will cancel order {sellerOrderToCancel.orderNumber} and return its items to inventory.</p>
                        {error && <p role="alert">{error}</p>}
                        <div className="seller-order-cancel-dialog-actions">
                            <button type="button" autoFocus disabled={busy !== null} onClick={() => setSellerOrderToCancel(null)}>Keep order</button>
                            <button type="button" className="seller-order-cancel-confirm" disabled={busy !== null} onClick={() => updateSellerOrder(sellerOrderToCancel, "cancelled")}>{busy === sellerOrderToCancel.id ? "Cancelling…" : "Cancel order"}</button>
                        </div>
                    </section>
                </div>
            )}
        </section>
    );
}
