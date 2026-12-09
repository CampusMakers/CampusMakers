import { useEffect, useState } from "react";
import { previewStore } from "../services/previewStore";
import {
    eventStatusAt,
    isMultiDayEvent
} from "../services/eventStatus";
import SellerAppointmentManager from "./SellerAppointmentManager";

const postKey = (id) => String(id).replace(/^post-/, "");

function postAuthorIds(post) {
    return [
        post.seller_id,
        ...(post.collaborator_profiles || []).map(
            (profile) => profile.id
        )
    ].filter(Boolean).map(String);
}

export default function EventManager({
    post,
    user,
    onUpdated,
    listings = [],
    posts = [],
    activeTab = "status"
}) {
    const [now, setNow] = useState(() => Date.now());
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [pickerOpen, setPickerOpen] = useState(false);
    const [selectedPosts, setSelectedPosts] = useState(
        (post.event_posts || []).map(postKey)
    );
    const [selectedListings, setSelectedListings] = useState(
        (post.event_listings || []).map((item) => String(item.id))
    );
    const [listingAvailability, setListingAvailability] = useState(
        Object.fromEntries(
            (post.event_listings || []).map((item) => [
                String(item.id),
                item.availability || ""
            ])
        )
    );
    const [statusChoice, setStatusChoice] = useState("");

    useEffect(() => {
        const timer = window.setInterval(
            () => setNow(Date.now()),
            15000
        );
        return () => window.clearInterval(timer);
    }, []);

    const status = eventStatusAt(post, now);
    const username = `@${user?.username || user?.email?.split("@")[0] || ""}`.toLowerCase();
    const canManage = Boolean(
        post.seller_id &&
        user?.sellerVerified &&
        (String(post.seller_id) === String(user.id) ||
            (post.collaborator_profiles || []).some(
                (profile) => String(profile.id) === String(user.id)
            ) ||
            (post.collaborators || []).some(
                (name) => name.toLowerCase() === username
            ))
    );
    const linkedPosts = (post.event_posts || []).map(postKey);
    const linkedListings = post.event_listings || [];
    const linkedPostSet = new Set(linkedPosts);
    const availablePosts = posts.filter(
        (item) =>
            !item.is_event &&
            item.type !== "listing" &&
            item.moderationStatus === "approved" &&
            !linkedPostSet.has(postKey(item.id)) &&
            postAuthorIds(item).includes(String(user?.id))
    );
    const availableListings = listings.filter(
        (item) =>
            !linkedListings.some(
                (linked) => String(linked.id) === String(item.id)
            )
    );

    async function save(changes, confirmFinished = false) {
        if (busy) return false;
        setBusy(true);
        setError("");
        try {
            const { data, error: failure } =
                await previewStore.rpc("update_maker_event", {
                    p_id: Number(postKey(post.id)),
                    p_changes: changes,
                    p_confirm_finished: confirmFinished
                });
            if (failure) throw failure;
            const updated = Array.isArray(data) ? data[0] : data;
            if (!updated?.id)
                throw new Error(
                    "The event update could not be confirmed. Refresh and try again."
                );
            onUpdated(updated);
            return true;
        } catch (failure) {
            setError(
                failure.message || "Could not update this event."
            );
            return false;
        } finally {
            setBusy(false);
        }
    }

    async function savePosts() {
        const next = [...new Set([...linkedPosts, ...selectedPosts])];
        if (await save({ event_posts: next })) {
            setPickerOpen(false);
        }
    }

    async function saveListings() {
        const newItems = availableListings
            .filter((item) => selectedListings.includes(String(item.id)))
            .map((item) => ({
                id: String(item.id),
                name: item.name,
                price: Number(item.price) || 0,
                image: item.images?.[0] || item.image || null,
                creator: username,
                quantity: item.quantity,
                maxPerOrder: item.maxPerOrder,
                availability: listingAvailability[String(item.id)]
            }));
        if (newItems.some((item) => !item.availability)) {
            setError("Choose availability for each selected listing.");
            return;
        }
        if (
            await save({
                event_listings: [...linkedListings, ...newItems],
                event_include_listings: true
            })
        ) {
            setPickerOpen(false);
        }
    }

    async function saveStatus(value) {
        setStatusChoice("");
        if (!value) return;
        const confirmingEnd = value === "Event Ended";
        if (
            confirmingEnd &&
            !window.confirm(
                "Mark this event as finished? It can no longer be edited or have content added."
            )
        )
            return;
        await save(
            {
                event_status: value,
                event_status_mode: "manual"
            },
            confirmingEnd
        );
    }

    async function addAppointmentSlots(created) {
        const combined = [
            ...(post.event_appointment_slots || []),
            ...created
        ];
        if (
            await save({
                event_appointment_slots: combined,
                event_include_appointments: true,
                event_slots: combined.map((slot) =>
                    new Date(slot.starts_at).toLocaleString("en-US", { hour12: true })
                )
            })
        )
            setPickerOpen(false);
    }

    if (!canManage) return null;

    if (activeTab === "status") {
        return status === "Event Ended" ? null : (
            <div className="event-status-management">
                <label>
                    Change status
                    <select
                        disabled={busy}
                        value={statusChoice}
                        onChange={(event) =>
                            saveStatus(event.target.value)
                        }>
                        <option value="">Choose status</option>
                        <option value="Upcoming">Upcoming</option>
                        <option value="In Progress">In Progress</option>
                        {isMultiDayEvent(post) && (
                            <option value="Coming Back Soon">
                                Coming Back Soon
                            </option>
                        )}
                        <option value="Event Ended">Event Ended</option>
                    </select>
                </label>
                {error && <p role="alert">{error}</p>}
            </div>
        );
    }

    if (status === "Event Ended") return null;

    if (activeTab === "posts") {
        return (
            <div className="event-tab-manager">
                <button
                    type="button"
                    className="event-add-content-button"
                    disabled={busy}
                    aria-expanded={pickerOpen}
                    onClick={() => {
                        setError("");
                        setPickerOpen((open) => !open);
                    }}>
                    {pickerOpen ? "Close" : "+ Link posts"}
                </button>
                {pickerOpen && (
                    <div className="event-add-picker">
                        <h4>Link published posts</h4>
                        {!availablePosts.length ? (
                            <p>No additional published posts to link.</p>
                        ) : (
                            <div className="event-add-grid">
                                {availablePosts.map((item) => (
                                    <label
                                        className="event-add-card"
                                        key={item.id}>
                                        {item.image && (
                                            <img
                                                src={item.image}
                                                alt=""
                                            />
                                        )}
                                        <span>
                                            <input
                                                type="checkbox"
                                                checked={selectedPosts.includes(
                                                    postKey(item.id)
                                                )}
                                                onChange={() =>
                                                    setSelectedPosts((current) =>
                                                        current.includes(postKey(item.id))
                                                            ? current.filter((id) => id !== postKey(item.id))
                                                            : [...current, postKey(item.id)]
                                                    )
                                                }
                                            />
                                            {item.caption || "Published post"}
                                        </span>
                                    </label>
                                ))}
                            </div>
                        )}
                        <button
                            type="button"
                            disabled={busy || !selectedPosts.length}
                            onClick={savePosts}>
                            Save linked posts
                        </button>
                    </div>
                )}
                {error && <p role="alert">{error}</p>}
            </div>
        );
    }

    if (activeTab === "listings") {
        return (
            <div className="event-tab-manager">
                <button
                    type="button"
                    className="event-add-content-button"
                    disabled={busy}
                    aria-expanded={pickerOpen}
                    onClick={() => {
                        setError("");
                        setPickerOpen((open) => !open);
                    }}>
                    {pickerOpen ? "Close" : "+ Link listings"}
                </button>
                {pickerOpen && (
                    <div className="event-add-picker">
                        <h4>Link your listings</h4>
                        {!availableListings.length ? (
                            <p>No additional listings to link.</p>
                        ) : (
                            <div className="event-add-grid">
                                {availableListings.map((item) => {
                                    const id = String(item.id);
                                    const checked = selectedListings.includes(id);
                                    return (
                                        <div className="event-add-card" key={id}>
                                            {(item.images?.[0] || item.image) && (
                                                <img src={item.images?.[0] || item.image} alt="" />
                                            )}
                                            <label>
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() =>
                                                        setSelectedListings((current) =>
                                                            checked
                                                                ? current.filter((value) => value !== id)
                                                                : [...current, id]
                                                        )
                                                    }
                                                />
                                                <span>{item.name} · ${Number(item.price || 0).toFixed(2)}</span>
                                            </label>
                                            {checked && (
                                                <select
                                                    aria-label={`Availability for ${item.name}`}
                                                    value={listingAvailability[id] || ""}
                                                    onChange={(event) =>
                                                        setListingAvailability((current) => ({
                                                            ...current,
                                                            [id]: event.target.value
                                                        }))
                                                    }>
                                                    <option value="">Choose availability</option>
                                                    <option value="event">At the event</option>
                                                    <option value="preorder">Preorder</option>
                                                    <option value="both">At event and preorder</option>
                                                </select>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                        <button
                            type="button"
                            disabled={busy || !selectedListings.length}
                            onClick={saveListings}>
                            Save linked listings
                        </button>
                    </div>
                )}
                {error && <p role="alert">{error}</p>}
            </div>
        );
    }

    if (activeTab === "appointments") {
        const hasEventWindow = Boolean(
            post.event_starts_at &&
            post.event_ends_at &&
            new Date(post.event_ends_at) >
                new Date(post.event_starts_at)
        );
        return (
            <div className="event-tab-manager">
                <button
                    type="button"
                    className="event-add-content-button"
                    disabled={busy}
                    aria-expanded={pickerOpen}
                    onClick={() => {
                        setError("");
                        setPickerOpen((open) => !open);
                    }}>
                    {pickerOpen ? "Close" : "+ time slot"}
                </button>
                {pickerOpen && (
                    <div className="event-add-picker">
                        <h4>Add appointment time slots</h4>
                        {hasEventWindow ? (
                            <SellerAppointmentManager
                                user={user}
                                eventContext={{
                                    startsAt: post.event_starts_at,
                                    endsAt: post.event_ends_at,
                                    hours: post.event_hours || [],
                                    location: post.event_location
                                }}
                                onSlotsCreated={addAppointmentSlots}
                            />
                        ) : (
                            <p>
                                Add an event end date and time in the post editor before creating appointment slots.
                            </p>
                        )}
                    </div>
                )}
                {error && <p role="alert">{error}</p>}
            </div>
        );
    }

    return null;
}
