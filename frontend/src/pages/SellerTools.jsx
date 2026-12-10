import { useEffect, useRef, useState } from "react";
import { previewStore } from "../services/previewStore";
import { deviceTimeZone } from "../services/dateTime";
import { api } from "../services/api";
import "./PostComposer.css";
import MediaCarousel from "../components/MediaCarousel";
import EventScheduleFields from "./EventScheduleFields";
import { eventHours, eventHoursError } from "./eventSchedule";
import SellerAppointmentManager from "./SellerAppointmentManager";
import { PostCard } from "./Explore Page/Explore";
import { eventStatusAt } from "../services/eventStatus";
import { convertHeicFiles } from "../services/heicToJpeg";

function PostTypeMenu({
    value,
    onChange,
    allowAdmin,
    disabled
}) {
    const [open, setOpen] = useState(false);
    const root = useRef(null);
    const trigger = useRef(null);
    const options = [
        "post",
        "event",
        ...(allowAdmin ? ["admin"] : [])
    ];
    useEffect(() => {
        if (!open) return;
        root.current
            ?.querySelector('[aria-checked="true"]')
            ?.focus();
        function outside(event) {
            if (!root.current?.contains(event.target))
                setOpen(false);
        }
        document.addEventListener("pointerdown", outside);
        return () =>
            document.removeEventListener(
                "pointerdown",
                outside
            );
    }, [open]);
    return (
        <div
            className="post-folder-tab"
            ref={root}
            onBlur={(event) => {
                if (
                    !event.currentTarget.contains(
                        event.relatedTarget
                    )
                )
                    setOpen(false);
            }}
            onKeyDown={(event) => {
                if (event.key === "Escape") {
                    event.preventDefault();
                    setOpen(false);
                    trigger.current?.focus();
                }
                if (
                    !open &&
                    ["ArrowDown", "ArrowUp"].includes(event.key)
                ) {
                    event.preventDefault();
                    setOpen(true);
                } else if (
                    open &&
                    [
                        "ArrowDown",
                        "ArrowUp",
                        "Home",
                        "End"
                    ].includes(event.key)
                ) {
                    event.preventDefault();
                    const buttons = [
                        ...root.current.querySelectorAll(
                            '[role="menuitemradio"]'
                        )
                    ];
                    const index = buttons.indexOf(
                        document.activeElement
                    );
                    const next =
                        event.key === "Home"
                            ? 0
                            : event.key === "End"
                              ? buttons.length - 1
                              : (index +
                                    (event.key === "ArrowDown"
                                        ? 1
                                        : -1) +
                                    buttons.length) %
                                buttons.length;
                    buttons[next]?.focus();
                }
            }}>
            <button
                ref={trigger}
                type="button"
                className="post-type-trigger"
                aria-label={`Post type: ${value}`}
                aria-haspopup="menu"
                aria-expanded={open}
                disabled={disabled}
                onClick={() => setOpen(!open)}>
                <span>
                    {value[0].toUpperCase() + value.slice(1)}
                </span>
                <svg
                    aria-hidden="true"
                    viewBox="0 0 16 16"
                    fill="none"
                    className={
                        open
                            ? "post-type-chevron open"
                            : "post-type-chevron"
                    }>
                    <path
                        d="M4 6 L8 10 L12 6"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            </button>
            {open && (
                <div
                    className="post-type-menu"
                    role="menu"
                    aria-label="Post type">
                    {options.map((option) => (
                        <button
                            type="button"
                            key={option}
                            role="menuitemradio"
                            aria-checked={value === option}
                            disabled={disabled}
                            // Keep Safari from blurring the focused option and closing
                            // the menu before the tapped option receives its click.
                            onPointerDown={(event) => event.preventDefault()}
                            onClick={() => {
                                onChange(option);
                                setOpen(false);
                                trigger.current?.focus();
                            }}>
                            <span>
                                {option[0].toUpperCase() +
                                    option.slice(1)}
                            </span>
                            <span aria-hidden="true">
                                {value === option ? "✓" : ""}
                            </span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

function toLocalDateTime(value) {
    if (!value) return "";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";

    return new Date(
        date.getTime() - date.getTimezoneOffset() * 60000
    )
        .toISOString()
        .slice(0, 16);
}

export function PostComposer({
    user,
    onPublished,
    onUpdated,
    onDraftSaved,
    onCancel,
    initialPost = null,
    listings = [],
    promotablePosts = [],
    hostedEvents = []
}) {
    const isEditing = Boolean(initialPost);
    const [linkPicker, setLinkPicker] = useState(null);
    const [eventToLinkId, setEventToLinkId] = useState("");
    useEffect(() => {
        if (!linkPicker) return;
        const previousFocus = document.activeElement;
        const overflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const dialog = document.querySelector(
            ".event-link-dialog"
        );
        dialog?.querySelector("button")?.focus();
        function handleKey(event) {
            if (event.key === "Escape") setLinkPicker(null);
            if (event.key !== "Tab" || !dialog) return;
            const controls = [
                ...dialog.querySelectorAll(
                    "button:not(:disabled), input:not(:disabled), select:not(:disabled)"
                )
            ];
            const first = controls[0];
            const last = controls.at(-1);
            if (
                event.shiftKey &&
                document.activeElement === first
            ) {
                event.preventDefault();
                last?.focus();
            } else if (
                !event.shiftKey &&
                document.activeElement === last
            ) {
                event.preventDefault();
                first?.focus();
            }
        }
        document.addEventListener("keydown", handleKey);
        return () => {
            document.body.style.overflow = overflow;
            document.removeEventListener("keydown", handleKey);
            previousFocus?.focus();
        };
    }, [linkPicker]);
    const publishedListings = listings.filter(
        (item) =>
            item.moderationStatus === "approved" &&
            item.status !== "Draft"
    );
    const publishedPosts = promotablePosts.filter(
        (post) => post.moderationStatus === "approved"
    );
    const activeHostedEvents = hostedEvents.filter(
        (event) => eventStatusAt(event) !== "Event Ended"
    );
    const isAdmin = user.role === "admin";
    const [hashtags, setHashtags] = useState(
        (initialPost?.tags || []).map((tag) =>
            String(tag).replace(/^#+/, "").toLowerCase()
        )
    );
    const [hashtagInput, setHashtagInput] = useState("");
    function addHashtags() {
        const next = [
            ...new Set([
                ...hashtags,
                ...hashtagInput
                    .split(/[\s,]+/)
                    .map((tag) =>
                        tag.replace(/^#+/, "").toLowerCase()
                    )
                    .filter(Boolean)
            ])
        ];
        if (
            next.length > 10 ||
            next.some((tag) => tag.length > 40)
        ) {
            setError(
                "Use up to 10 hashtags with at most 40 characters each."
            );
            return;
        }
        setHashtags(next);
        setHashtagInput("");
        setError("");
    }
    const creator =
        `@${user.username || user.email.split("@")[0]}`.toLowerCase();

    const existingListings = Array.isArray(
        initialPost?.event_listings
    )
        ? initialPost.event_listings
        : [];

    const [caption, setCaption] = useState(
        initialPost?.caption || ""
    );
    const [media, setMedia] = useState(
        () =>
            initialPost?.media ||
            (initialPost?.image
                ? [
                      {
                          url: initialPost.image,
                          type:
                              (initialPost.post_type ||
                                  initialPost.type) === "video"
                                  ? "video"
                                  : "image"
                      }
                  ]
                : [])
    );
    const mediaUrls = useRef(new Set());
    const photoInput = useRef(null);
    const videoInput = useRef(null);
    const postType = media[0]?.type || "text";
    useEffect(() => {
        const urls = mediaUrls.current;
        return () => {
            for (const url of urls) URL.revokeObjectURL(url);
        };
    }, []);
    async function selectMedia(event, type) {
        let selected = [...(event.target.files || [])];
        event.target.value = "";
        if (!selected.length) return;
        try {
            selected = await convertHeicFiles(selected);
        } catch {
            setError("Could not convert that HEIC photo. Try a JPG or PNG.");
            return;
        }
        if (media.length + selected.length > 10) {
            setError(
                "You can add up to 10 photos and videos total."
            );
            return;
        }
        if (
            selected.some(
                (file) => file.size > 10 * 1024 * 1024
            )
        ) {
            setError(
                "Each photo or video must be smaller than 10 MB."
            );
            return;
        }
        const added = selected.map((file) => {
            const url = URL.createObjectURL(file);
            mediaUrls.current.add(url);
            return { url, type, file };
        });
        setMedia((current) => [...current, ...added]);
        setError("");
    }
    const [postKind, setPostKind] = useState(
        initialPost?.is_event
            ? "event"
            : initialPost?.is_admin_post ||
                initialPost?.announcement
              ? "admin"
              : "post"
    );
    const [eventTitle, setEventTitle] = useState(
        initialPost?.event_title || ""
    );
    const [eventLocation, setEventLocation] = useState(
        initialPost?.event_location || ""
    );
    const [eventStartsAt, setEventStartsAt] = useState(
        toLocalDateTime(initialPost?.event_starts_at)
    );
    const [eventEndsAt, setEventEndsAt] = useState(
        toLocalDateTime(initialPost?.event_ends_at)
    );
    const [dailyHours, setDailyHours] = useState(
        initialPost?.event_hours || []
    );
    const [excludedEventDates, setExcludedEventDates] =
        useState(initialPost?.event_excluded_dates || []);
    const currentEventHours = eventHours(
        eventStartsAt,
        eventEndsAt,
        dailyHours
    ).filter((item) => !excludedEventDates.includes(item.date));
    const scheduleError = eventHoursError(
        eventStartsAt,
        eventEndsAt,
        currentEventHours
    );
    const [eventStatusMode, setEventStatusMode] = useState(
        initialPost?.event_status_mode || "manual"
    );
    const [eventAppointmentSlots, setEventAppointmentSlots] =
        useState(initialPost?.event_appointment_slots || []);
    const [eventDetailTab, setEventDetailTab] =
        useState("posts");
    const [includeListings, setIncludeListings] = useState(
        initialPost?.event_include_listings ??
            existingListings.length > 0
    );
    const [includeAppointments, setIncludeAppointments] =
        useState(
            initialPost?.event_include_appointments ??
                Boolean(
                    initialPost?.event_appointment_slots?.length
                )
        );
    const [eventListingIds, setEventListingIds] = useState(
        existingListings.map((item) => String(item.id))
    );
    const [
        eventListingAvailability,
        setEventListingAvailability
    ] = useState(
        Object.fromEntries(
            existingListings.map((item) => [
                String(item.id),
                item.availability
            ])
        )
    );
    const [eventPostIds, setEventPostIds] = useState(
        (initialPost?.event_posts || []).map(String)
    );

    const [collaborator, setCollaborator] = useState("");
    const [collaborators, setCollaborators] = useState(
        (initialPost?.collaborators || []).filter(
            (username) => username !== creator
        )
    );
    const [collaboratorProfiles, setCollaboratorProfiles] =
        useState(
            (initialPost?.collaborator_profiles || []).filter(
                (profile) => profile.username !== creator
            )
        );
    const [profiles, setProfiles] = useState([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        const query = collaborator.trim().replace(/^@/, "");
        const timer = setTimeout(async () => {
            if (!query) {
                if (active) setProfiles([]);
                return;
            }
            try {
                const rows = await api(
                    `/users?search=${encodeURIComponent(query)}&limit=30`
                );
                if (active)
                    setProfiles(
                        rows
                            .map((profile) => ({
                                ...profile,
                                username: `@${profile.username}`
                            }))
                            .filter(
                                (profile) =>
                                    profile.username !==
                                        creator &&
                                    !collaborators.includes(
                                        profile.username
                                    )
                            )
                    );
            } catch {
                if (active) {
                    setProfiles([]);
                    setError(
                        "Could not search registered users. Please try again."
                    );
                }
            }
        }, 250);
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [collaborator, collaborators, creator]);

    async function addCollaborator(selectedProfile = null) {
        const username = (
            selectedProfile?.username || collaborator
        )
            .trim()
            .replace(/^@?/, "@")
            .toLowerCase();
        if (username === "@" || busy) return;
        if (
            username === creator ||
            collaborators.includes(username)
        ) {
            setError(
                "Each collaborator can only be included once."
            );
            return;
        }
        if (collaborators.length >= 9) {
            setError(
                "A collaboration can include up to 10 accounts."
            );
            return;
        }
        setBusy(true);
        let verifiedProfile = selectedProfile;
        try {
            verifiedProfile ??= await api(
                `/users/${encodeURIComponent(username.slice(1))}`
            );
        } catch {
            setError(
                "Could not verify that account. Choose a registered Campus Makers username and try again."
            );
            return;
        } finally {
            setBusy(false);
        }
        setCollaborators((current) => [...current, username]);
        setCollaboratorProfiles((current) => [
            ...current.filter(
                (profile) =>
                    profile.username.toLowerCase() !== username
            ),
            {
                id: verifiedProfile.id,
                username,
                name: verifiedProfile.name,
                image: verifiedProfile.image
            }
        ]);
        setCollaborator("");
        setProfiles([]);
        setError("");
    }

    async function publish(event, asDraft = false) {
        event.preventDefault();
        if (busy || (!asDraft && !caption.trim())) return;
        if (
            !asDraft &&
            postKind === "event" &&
            eventAppointmentSlots.some(
                (slot) =>
                    new Date(slot.starts_at) <
                        new Date(eventStartsAt) ||
                    !eventEndsAt ||
                    new Date(slot.ends_at) >
                        new Date(eventEndsAt)
            )
        ) {
            setError(
                "The event dates must include its linked appointment slots."
            );
            return;
        }
        if (!asDraft && postKind === "event" && scheduleError) {
            setError(scheduleError);
            return;
        }
        if (
            !asDraft &&
            postKind === "event" &&
            currentEventHours.length &&
            eventAppointmentSlots.some((slot) => {
                const starts = new Date(slot.starts_at);
                const ends = new Date(slot.ends_at);
                return !currentEventHours.some(
                    (hours) =>
                        starts >=
                            new Date(
                                `${hours.date}T${hours.start}`
                            ) &&
                        ends <=
                            new Date(
                                `${hours.date}T${hours.end}`
                            )
                );
            })
        ) {
            setError(
                "The daily event hours must include all linked appointment slots."
            );
            return;
        }
        const tags = [
            ...new Set([
                ...hashtags,
                ...hashtagInput
                    .split(/[\s,]+/)
                    .map((tag) =>
                        tag.replace(/^#+/, "").toLowerCase()
                    )
                    .filter(Boolean)
            ])
        ];
        if (
            tags.length > 10 ||
            tags.some((tag) => tag.length > 40)
        ) {
            setError(
                "Use up to 10 hashtags, with no more than 40 characters each."
            );
            return;
        }
        const mentions = [
            ...caption.matchAll(/(?:^|\s)@([a-z0-9._-]+)/gi)
        ].map(([, username]) => `@${username}`.toLowerCase());
        if (
            !asDraft &&
            postKind === "event" &&
            (!eventTitle.trim() ||
                !eventLocation.trim() ||
                !eventStartsAt)
        ) {
            setError(
                "An event needs a name, location, and start time."
            );
            return;
        }
        if (
            !asDraft &&
            postKind === "event" &&
            eventEndsAt &&
            new Date(eventEndsAt) <= new Date(eventStartsAt)
        ) {
            setError(
                "The event end time must be after its start time."
            );
            return;
        }
        if (
            !asDraft &&
            postKind === "event" &&
            eventStatusMode === "automatic" &&
            (!eventEndsAt ||
                new Date(eventEndsAt) <= new Date())
        ) {
            setError(
                "Automatic status requires an event end time in the future."
            );
            return;
        }
        if (
            !asDraft &&
            postKind === "event" &&
            eventListingIds.some(
                (id) => !eventListingAvailability[id]
            )
        ) {
            setError(
                "Choose availability for each linked listing."
            );
            return;
        }
        setBusy(true);
        setError("");
        try {
            const accounts = [
                ...new Set([...mentions, ...collaborators])
            ];
            if (!asDraft) {
                await Promise.all(
                    accounts.map((name) =>
                        api(
                            `/users/${encodeURIComponent(name.slice(1))}`
                        )
                    )
                );
            }
            if (!previewStore)
                throw new Error(
                    "Please log in to publish a post."
                );
            const savedMedia = [];
            for (const item of media) {
                let url = item.url;
                if (item.file) {
                    const body = new FormData();
                    body.append("file", item.file);
                    url = (
                        await api("/uploads", {
                            method: "POST",
                            body
                        })
                    ).url;
                    setMedia((current) =>
                        current.map((entry) =>
                            entry.url === item.url
                                ? { ...entry, url, file: null }
                                : entry
                        )
                    );
                }
                savedMedia.push({
                    url,
                    type: item.type,
                    ...(item.width && item.height
                        ? {
                              width: item.width,
                              height: item.height
                          }
                        : {})
                });
            }
            const image = savedMedia[0]?.url || null;
            const selectedListings = listings
                .filter((item) =>
                    eventListingIds.includes(String(item.id))
                )
                .map((item) => ({
                    id: String(item.id),
                    name: item.name,
                    price: Number(item.price) || 0,
                    image:
                        item.images?.[0] || item.image || null,
                    quantity: item.quantity,
                    maxPerOrder: item.maxPerOrder,
                    creator,
                    availability:
                        eventListingAvailability[
                            String(item.id)
                        ]
                }));

            const postData = {
                isDraft: asDraft,
                creator,
                tags,
                event_hours:
                    postKind === "event"
                        ? currentEventHours
                        : [],
                event_excluded_dates:
                    postKind === "event"
                        ? excludedEventDates
                        : [],
                caption: caption.trim(),
                image,
                media: savedMedia,
                post_type: postType,
                collaborators: collaborators.length
                    ? [creator, ...collaborators]
                    : [],
                is_event: postKind === "event",
                is_admin_post:
                    isAdmin && postKind === "admin",
                event_title:
                    postKind === "event"
                        ? eventTitle.trim()
                        : null,
                event_location:
                    postKind === "event"
                        ? eventLocation.trim()
                        : null,
                event_starts_at:
                    postKind === "event" && eventStartsAt
                        ? new Date(eventStartsAt).toISOString()
                        : null,
                event_ends_at:
                    postKind === "event" && eventEndsAt
                        ? new Date(eventEndsAt).toISOString()
                        : null,
                event_time_zone:
                    postKind === "event"
                        ? initialPost?.event_time_zone ||
                          deviceTimeZone()
                        : null,
                event_status_mode:
                    postKind === "event"
                        ? eventStatusMode
                        : "manual",
                event_include_listings:
                    postKind === "event" && includeListings,
                event_include_appointments:
                    postKind === "event" && includeAppointments,
                event_listings:
                    postKind === "event"
                        ? selectedListings
                        : [],
                event_slots:
                    postKind === "event"
                        ? eventAppointmentSlots.map((slot) =>
                              new Date(
                                  slot.starts_at
                              ).toLocaleString("en-US", { hour12: true })
                          )
                        : [],
                event_appointment_slots:
                    postKind === "event"
                        ? eventAppointmentSlots
                        : [],
                event_posts:
                    postKind === "event" ? eventPostIds : []
            };

            let result;

            if (isEditing) {
                const postId = String(initialPost.id).replace(
                    /^post-/,
                    ""
                );

                result = await previewStore
                    .from("maker_posts")
                    .update(postData)
                    .eq("id", postId)
                    .eq("seller_id", user.id)
                    .select()
                    .single();
            } else {
                result = await previewStore
                    .from("maker_posts")
                    .insert({
                        ...postData,
                        seller_id: user.id
                    })
                    .select()
                    .single();
            }

            if (result.error) throw result.error;

            if (!asDraft && eventToLinkId && postKind !== "event") {
                const eventId = String(eventToLinkId).replace(
                    /^post-/,
                    ""
                );
                const event = hostedEvents.find(
                    (item) =>
                        String(item.id).replace(/^post-/, "") ===
                        eventId
                );
                const linkedPostId = String(result.data.id).replace(
                    /^post-/,
                    ""
                );
                const currentLinks = (event?.event_posts || []).map(
                    (id) => String(id).replace(/^post-/, "")
                );
                if (event && !currentLinks.includes(linkedPostId)) {
                    const linked = await previewStore.rpc(
                        "update_maker_event",
                        {
                            p_id: eventId,
                            p_changes: {
                                event_posts: [
                                    ...currentLinks,
                                    linkedPostId
                                ]
                            }
                        }
                    );
                    if (linked.error) throw linked.error;
                }
            }

            if (asDraft) {
                onDraftSaved?.(result.data);
            } else if (isEditing) {
                onUpdated?.(result.data);
            } else {
                onPublished?.(result.data);
            }
        } catch (failure) {
            setError(
                `Could not ${asDraft ? "save draft" : isEditing ? "update" : "publish"} your post. ${failure.message}`
            );
        } finally {
            setBusy(false);
        }
    }
    return (
        <section className="post-folder-composer">
            <div className="post-folder-toolbar">
                <button
                    type="button"
                    className="post-folder-back"
                    aria-label="Back"
                    onClick={onCancel}
                    disabled={busy}>
                    &larr;
                </button>
                <span>
                    {isEditing
                        ? "Edit your post"
                        : "Create something new"}
                </span>
                {(!isEditing || initialPost.isDraft) && (
                    <button
                        type="button"
                        className="post-folder-draft"
                        disabled={busy}
                        onClick={(event) => publish(event, true)}>
                        Save as Draft
                    </button>
                )}
                <button
                    type="submit"
                    form="post-composer-form"
                    className="post-folder-publish"
                    disabled={busy || !caption.trim()}>
                    {busy
                        ? "Saving..."
                        : isEditing && !initialPost.isDraft
                          ? "Save"
                          : "Publish"}
                </button>
            </div>
            <div className="post-folder-tabs">
                <PostTypeMenu
                    value={postKind}
                    onChange={(kind) => {
                        setPostKind(kind);
                        setError("");
                    }}
                    allowAdmin={isAdmin}
                    disabled={busy}
                />
            </div>
            <div className="post-folder-body">
                <form
                    id="post-composer-form"
                    className="seller-tool-form post-folder-paper"
                    onSubmit={(event) => publish(event)}>
                    <label className="post-writing-area">
                        <span className="post-visually-hidden">
                            Caption
                        </span>
                        <textarea
                            required
                            maxLength={2000}
                            rows={5}
                            value={caption}
                            onChange={(e) =>
                                setCaption(e.target.value)
                            }
                            placeholder="What will you share today?"
                        />
                    </label>
                    {["post", "event", "admin"].includes(
                        postKind
                    ) && (
                        <>
                            {media.length > 0 && (
                                <MediaCarousel
                                    items={media}
                                    caption={
                                        caption ||
                                        "Post preview"
                                    }
                                    onRemove={
                                        busy
                                            ? undefined
                                            : (index) =>
                                                  setMedia(
                                                      (
                                                          current
                                                      ) =>
                                                          current.filter(
                                                              (
                                                                  _,
                                                                  position
                                                              ) =>
                                                                  position !==
                                                                  index
                                                          )
                                                  )
                                    }
                                    onDimensions={(
                                        url,
                                        width,
                                        height
                                    ) =>
                                        setMedia((current) =>
                                            current.map(
                                                (item) =>
                                                    item.url ===
                                                        url &&
                                                    (item.width !==
                                                        width ||
                                                        item.height !==
                                                            height)
                                                        ? {
                                                              ...item,
                                                              width,
                                                              height
                                                          }
                                                        : item
                                            )
                                        )
                                    }
                                />
                            )}
                            <p className="post-media-count">
                                {media.length}/10 photos and
                                videos
                            </p>
                            <div className="post-media-buttons">
                                <button
                                    type="button"
                                    onClick={() =>
                                        photoInput.current?.click()
                                    }>
                                    + Photo
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        videoInput.current?.click()
                                    }>
                                    + Video
                                </button>
                            </div>
                            <input
                                className="post-native-picker"
                                ref={photoInput}
                                type="file"
                                multiple
                                disabled={
                                    busy || media.length >= 10
                                }
                                accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.heic,.heif"
                                aria-label="Choose a photo"
                                onChange={(event) =>
                                    selectMedia(event, "image")
                                }
                            />
                            <input
                                className="post-native-picker"
                                ref={videoInput}
                                type="file"
                                multiple
                                disabled={
                                    busy || media.length >= 10
                                }
                                accept="video/mp4,video/quicktime,video/webm"
                                aria-label="Choose a video"
                                onChange={(event) =>
                                    selectMedia(event, "video")
                                }
                            />
                        </>
                    )}
                    {isAdmin && postKind === "admin" && (
                        <span
                            className="post-admin-marker"
                            role="img"
                            aria-label="This post will be pinned to the top of Explore"
                            title="Pinned to Explore">
                            !
                        </span>
                    )}
                    {postKind === "event" && (
                        <div className="post-event-heading-fields">
                            <label>
                                Event name
                                <input
                                    required
                                    maxLength={120}
                                    value={eventTitle}
                                    onChange={(e) =>
                                        setEventTitle(
                                            e.target.value
                                        )
                                    }
                                    placeholder="Spring Makers Market"
                                />
                            </label>
                            <label>
                                Location
                                <input
                                    required
                                    maxLength={200}
                                    value={eventLocation}
                                    onChange={(e) =>
                                        setEventLocation(
                                            e.target.value
                                        )
                                    }
                                    placeholder="Campus Union courtyard"
                                />
                            </label>
                        </div>
                    )}
                    {postKind === "event" && (
                        <div className="post-event-details">
                            <EventScheduleFields
                                start={eventStartsAt}
                                end={eventEndsAt}
                                onStart={(value) => {
                                    setEventStartsAt(value);
                                    setDailyHours([]);
                                    setExcludedEventDates([]);
                                }}
                                onEnd={(value) => {
                                    setEventEndsAt(value);
                                    setDailyHours([]);
                                    setExcludedEventDates([]);
                                }}
                                hours={currentEventHours}
                                onHours={setDailyHours}
                                onRemoveDay={(date) => {
                                    setExcludedEventDates(
                                        (current) => [
                                            ...new Set([
                                                ...current,
                                                date
                                            ])
                                        ]
                                    );
                                    setDailyHours((current) =>
                                        current.filter(
                                            (item) =>
                                                item.date !==
                                                date
                                        )
                                    );
                                }}
                                onAddDay={(date) =>
                                    setExcludedEventDates(
                                        (current) =>
                                            current.filter(
                                                (item) =>
                                                    item !==
                                                    date
                                            )
                                    )
                                }
                                error={scheduleError}
                            />
                            <label>
                                Status updates
                                <select
                                    value={eventStatusMode}
                                    onChange={(e) =>
                                        setEventStatusMode(
                                            e.target.value
                                        )
                                    }>
                                    <option value="manual">
                                        Manual
                                    </option>
                                    <option value="automatic">
                                        Automatic using event
                                        times
                                    </option>
                                </select>
                            </label>
                            {eventStatusMode ===
                                "automatic" && (
                                <p>
                                    At the end time, the event
                                    will be marked Event Ended
                                    and can no longer be edited.
                                </p>
                            )}
                            <h3 className="event-details-divider">
                                Event Details
                            </h3>
                            <div className="event-nested-folder">
                                <div
                                    className="event-nested-tabs"
                                    role="group"
                                    aria-label="Event details">
                                    <button
                                        type="button"
                                        aria-pressed={
                                            eventDetailTab ===
                                            "posts"
                                        }
                                        onClick={() =>
                                            setEventDetailTab(
                                                "posts"
                                            )
                                        }>
                                        Posts
                                    </button>
                                    <div
                                        className={`event-tab-with-remove ${!includeListings ? "event-optional-tab" : ""}`}>
                                        <button
                                            type="button"
                                            aria-pressed={
                                                eventDetailTab ===
                                                "listings"
                                            }
                                            onClick={() => {
                                                setIncludeListings(
                                                    true
                                                );
                                                setEventDetailTab(
                                                    "listings"
                                                );
                                            }}>
                                            {includeListings
                                                ? "Listings"
                                                : "+ Listings"}
                                        </button>
                                        {includeListings && (
                                            <button
                                                type="button"
                                                className="event-remove-tab"
                                                aria-label="Remove listings from event"
                                                onClick={() => {
                                                    setIncludeListings(
                                                        false
                                                    );
                                                    setEventListingIds(
                                                        []
                                                    );
                                                    setEventListingAvailability(
                                                        {}
                                                    );
                                                    setEventDetailTab(
                                                        "posts"
                                                    );
                                                    setLinkPicker(
                                                        null
                                                    );
                                                }}>
                                                &minus;
                                            </button>
                                        )}
                                    </div>
                                    <div
                                        className={`event-tab-with-remove ${!includeAppointments ? "event-optional-tab" : ""}`}>
                                        <button
                                            type="button"
                                            aria-pressed={
                                                eventDetailTab ===
                                                "appointments"
                                            }
                                            onClick={() => {
                                                setIncludeAppointments(
                                                    true
                                                );
                                                setEventDetailTab(
                                                    "appointments"
                                                );
                                            }}>
                                            {includeAppointments
                                                ? "Appt."
                                                : "+ Appt."}
                                        </button>
                                        {includeAppointments && (
                                            <button
                                                type="button"
                                                className="event-remove-tab"
                                                aria-label="Remove appointments from event"
                                                onClick={() => {
                                                    setIncludeAppointments(
                                                        false
                                                    );
                                                    setEventAppointmentSlots(
                                                        []
                                                    );
                                                    setEventDetailTab(
                                                        "posts"
                                                    );
                                                }}>
                                                &minus;
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <div className="event-nested-paper">
                                    {eventDetailTab ===
                                        "posts" && (
                                        <>
                                            <button
                                                type="button"
                                                className="profile-action-button event-link-open"
                                                onClick={() =>
                                                    setLinkPicker(
                                                        "posts"
                                                    )
                                                }>
                                                + Link published
                                                posts
                                            </button>
                                            <p>
                                                {
                                                    eventPostIds.length
                                                }{" "}
                                                posts linked.
                                                You can link
                                                more posts after
                                                publishing by
                                                editing this
                                                event.
                                            </p>
                                        </>
                                    )}
                                    {eventDetailTab ===
                                        "listings" && (
                                        <>
                                            <button
                                                type="button"
                                                className="profile-action-button event-link-open"
                                                onClick={() =>
                                                    setLinkPicker(
                                                        "listings"
                                                    )
                                                }>
                                                + Link published
                                                listings
                                            </button>
                                            <p>
                                                {
                                                    eventListingIds.length
                                                }{" "}
                                                listings linked.
                                                You can link
                                                more listings
                                                after publishing
                                                by editing this
                                                event.
                                            </p>
                                        </>
                                    )}
                                    {linkPicker === "posts" && (
                                        <div
                                            className="event-link-picker event-link-dialog"
                                            role="dialog"
                                            aria-modal="true"
                                            aria-label={
                                                linkPicker ===
                                                "posts"
                                                    ? "Select published posts"
                                                    : "Select published listings"
                                            }>
                                            <div className="event-link-dialog-heading">
                                                <strong>
                                                    {linkPicker ===
                                                    "posts"
                                                        ? "Link posts"
                                                        : "Link listings"}
                                                </strong>
                                                <button
                                                    type="button"
                                                    className="profile-action-button"
                                                    onClick={() =>
                                                        setLinkPicker(
                                                            null
                                                        )
                                                    }>
                                                    Done
                                                </button>
                                            </div>
                                            <p>
                                                Link your
                                                published posts
                                                here. You can
                                                continue linking
                                                posts after the
                                                event is
                                                published by
                                                editing this
                                                event.
                                            </p>
                                            {!publishedPosts.length && (
                                                <p>
                                                    No published
                                                    posts to
                                                    link yet.
                                                </p>
                                            )}
                                            <div className="event-link-post-grid">
                                                {[0, 1].map((column) => (
                                                    <div className="event-link-post-column" key={column}>
                                                        {publishedPosts
                                                            .filter((_, index) => index % 2 === column)
                                                            .map((item) => {
                                                                const id = String(item.id);
                                                                const selected = eventPostIds.includes(id);
                                                                return (
                                                                    <div className="event-link-post-option" key={id}>
                                                                        <label>
                                                                            <input
                                                                                type="checkbox"
                                                                                checked={selected}
                                                                                onChange={() =>
                                                                                    setEventPostIds((current) =>
                                                                                        selected
                                                                                            ? current.filter((value) => value !== id)
                                                                                            : [...current, id]
                                                                                    )
                                                                                }
                                                                            />
                                                                            <span>{selected ? "Linked" : "Link post"}</span>
                                                                        </label>
                                                                        <PostCard
                                                                            post={item}
                                                                            onOpenPost={() => {}}
                                                                            onOpenSeller={() => {}}
                                                                        />
                                                                    </div>
                                                                );
                                                            })}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    {linkPicker ===
                                        "listings" && (
                                        <div
                                            className="event-link-picker event-link-dialog"
                                            role="dialog"
                                            aria-modal="true"
                                            aria-label={
                                                linkPicker ===
                                                "posts"
                                                    ? "Select published posts"
                                                    : "Select published listings"
                                            }>
                                            <div className="event-link-dialog-heading">
                                                <strong>
                                                    {linkPicker ===
                                                    "posts"
                                                        ? "Link posts"
                                                        : "Link listings"}
                                                </strong>
                                                <button
                                                    type="button"
                                                    className="profile-action-button"
                                                    onClick={() =>
                                                        setLinkPicker(
                                                            null
                                                        )
                                                    }>
                                                    Done
                                                </button>
                                            </div>
                                            <p>
                                                Link existing
                                                listings. You
                                                can add more
                                                after publishing
                                                by editing this
                                                event.
                                            </p>
                                            {!publishedListings.length && (
                                                <p>
                                                    No listings
                                                    to link yet.
                                                </p>
                                            )}
                                            <div className="event-link-listing-grid">
                                            {publishedListings.map(
                                                (item) => {
                                                    const id =
                                                        String(
                                                            item.id
                                                        );
                                                    const selected =
                                                        eventListingIds.includes(
                                                            id
                                                        );
                                                    return (
                                                        <div
                                                            className="event-listing-option"
                                                            key={
                                                                id
                                                            }>
                                                            <div className="event-listing-preview">
                                                                {(item.images?.[0] || item.image) && (
                                                                    <img
                                                                        src={item.images?.[0] || item.image}
                                                                        alt=""
                                                                    />
                                                                )}
                                                                <span>
                                                                    <strong>{item.name}</strong>
                                                                    <small>${Number(item.price || 0).toFixed(2)}</small>
                                                                </span>
                                                            </div>
                                                            <label>
                                                                <input
                                                                    type="checkbox"
                                                                    checked={
                                                                        selected
                                                                    }
                                                                    onChange={() =>
                                                                        setEventListingIds(
                                                                            (
                                                                                current
                                                                            ) =>
                                                                                selected
                                                                                    ? current.filter(
                                                                                          (
                                                                                              value
                                                                                          ) =>
                                                                                              value !==
                                                                                              id
                                                                                      )
                                                                                    : [
                                                                                          ...current,
                                                                                          id
                                                                                      ]
                                                                        )
                                                                    }
                                                                />{" "}
                                                                {
                                                                    item.name
                                                                }
                                                            </label>
                                                            {selected && (
                                                                <label className="event-listing-availability">
                                                                    Availability
                                                                    for{" "}
                                                                    {
                                                                        item.name
                                                                    }
                                                                    <select
                                                                        required
                                                                        value={
                                                                            eventListingAvailability[
                                                                                id
                                                                            ] ||
                                                                            ""
                                                                        }
                                                                        onChange={(
                                                                            e
                                                                        ) =>
                                                                            setEventListingAvailability(
                                                                                (
                                                                                    current
                                                                                ) => ({
                                                                                    ...current,
                                                                                    [id]: e
                                                                                        .target
                                                                                        .value
                                                                                })
                                                                            )
                                                                        }>
                                                                        <option value="">
                                                                            Choose
                                                                            availability
                                                                        </option>
                                                                        <option value="event">
                                                                            Available
                                                                            at
                                                                            the
                                                                            event
                                                                        </option>
                                                                        <option value="preorder">
                                                                            Available
                                                                            for
                                                                            preorder
                                                                        </option>
                                                                        <option value="both">
                                                                            Available
                                                                            at
                                                                            the
                                                                            event
                                                                            and
                                                                            for
                                                                            preorder
                                                                        </option>
                                                                    </select>
                                                                </label>
                                                            )}
                                                        </div>
                                                    );
                                                }
                                            )}
                                            </div>
                                        </div>
                                    )}
                                    {eventDetailTab ===
                                        "appointments" && (
                                        <>
                                            <p>
                                                Time slots save
                                                to your
                                                appointments
                                                immediately.
                                                Publishing this
                                                event links them
                                                here.
                                            </p>
                                            {eventStartsAt &&
                                            eventEndsAt &&
                                            new Date(
                                                eventEndsAt
                                            ) >
                                                new Date(
                                                    eventStartsAt
                                                ) ? (
                                                <SellerAppointmentManager
                                                    user={user}
                                                    eventContext={{
                                                        startsAt:
                                                            eventStartsAt,
                                                        endsAt: eventEndsAt,
                                                        hours: currentEventHours,
                                                        location:
                                                            eventLocation
                                                    }}
                                                    onSlotsCreated={(
                                                        slots
                                                    ) =>
                                                        setEventAppointmentSlots(
                                                            (
                                                                current
                                                            ) => [
                                                                ...current,
                                                                ...slots
                                                            ]
                                                        )
                                                    }
                                                />
                                            ) : (
                                                <p>
                                                    Choose the
                                                    event start
                                                    and end date
                                                    and time to
                                                    add
                                                    appointment
                                                    slots.
                                                </p>
                                            )}
                                            {eventAppointmentSlots.map(
                                                (slot) => (
                                                    <p
                                                        key={
                                                            slot.id
                                                        }>
                                                        {new Date(
                                                            slot.starts_at
                                                        ).toLocaleString(
                                                            [],
                                                            {
                                                                dateStyle:
                                                                    "medium",
                                                                timeStyle:
                                                                    "short",
                                                                hour12: true
                                                            }
                                                        )}
                                                    </p>
                                                )
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                    {["post", "event", "admin"].includes(
                        postKind
                    ) && (
                        <>
                            <fieldset className="post-collaborators">
                                <legend>
                                    Collaborators{" "}
                                    <span>
                                        (optional, up to 10
                                        accounts total)
                                    </span>
                                </legend>
                                <div className="post-collaborator-controls">
                                    <div className="post-collaborator-picker">
                                        <input
                                            value={collaborator}
                                            onChange={(e) =>
                                                setCollaborator(
                                                    e.target
                                                        .value
                                                )
                                            }
                                            onKeyDown={(
                                                event
                                            ) => {
                                                if (
                                                    event.key ===
                                                    "Enter"
                                                ) {
                                                    event.preventDefault();
                                                    void addCollaborator();
                                                }
                                            }}
                                            placeholder="Search registered users"
                                            autoComplete="off"
                                            aria-label="Search for a collaborator"
                                        />
                                        {collaborator.trim() &&
                                            profiles.length >
                                                0 && (
                                                <div
                                                    className="post-collaborator-results"
                                                    role="listbox"
                                                    aria-label="Matching Campus Makers users">
                                                    {profiles.map(
                                                        (
                                                            profile
                                                        ) => (
                                                            <button
                                                                type="button"
                                                                role="option"
                                                                aria-selected="false"
                                                                key={
                                                                    profile.id
                                                                }
                                                                onMouseDown={(
                                                                    event
                                                                ) =>
                                                                    event.preventDefault()
                                                                }
                                                                onClick={() =>
                                                                    void addCollaborator(
                                                                        profile
                                                                    )
                                                                }>
                                                                <span className="post-collaborator-avatar">
                                                                    {profile.image ? (
                                                                        <img
                                                                            src={
                                                                                profile.image
                                                                            }
                                                                            alt=""
                                                                        />
                                                                    ) : (
                                                                        profile.username
                                                                            .slice(
                                                                                1,
                                                                                3
                                                                            )
                                                                            .toUpperCase()
                                                                    )}
                                                                </span>
                                                                <span>
                                                                    <strong>
                                                                        {
                                                                            profile.username
                                                                        }
                                                                    </strong>
                                                                    {profile.name && (
                                                                        <small>
                                                                            {
                                                                                profile.name
                                                                            }
                                                                        </small>
                                                                    )}
                                                                </span>
                                                            </button>
                                                        )
                                                    )}
                                                </div>
                                            )}
                                    </div>
                                    <button
                                        className="profile-action-button post-collaborator-add"
                                        type="button"
                                        disabled={
                                            busy ||
                                            !collaborator.trim()
                                        }
                                        onClick={() =>
                                            void addCollaborator()
                                        }>
                                        Add
                                    </button>
                                </div>
                                {collaborators.length > 0 && (
                                    <ul>
                                        {[
                                            creator,
                                            ...collaborators
                                        ].map((username) => (
                                            <li key={username}>
                                                {(() => {
                                                    const profile =
                                                        username ===
                                                        creator
                                                            ? {
                                                                  image: user.image
                                                              }
                                                            : collaboratorProfiles.find(
                                                                  (
                                                                      item
                                                                  ) =>
                                                                      item.username.toLowerCase() ===
                                                                      username.toLowerCase()
                                                              );
                                                    return (
                                                        <span className="post-collaborator-chip-identity">
                                                            <span className="post-collaborator-avatar">
                                                                {profile?.image ? (
                                                                    <img
                                                                        src={
                                                                            profile.image
                                                                        }
                                                                        alt=""
                                                                    />
                                                                ) : (
                                                                    username
                                                                        .slice(
                                                                            1,
                                                                            3
                                                                        )
                                                                        .toUpperCase()
                                                                )}
                                                            </span>
                                                            {
                                                                username
                                                            }
                                                        </span>
                                                    );
                                                })()}
                                                {username !==
                                                    creator && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setCollaborators(
                                                                (
                                                                    current
                                                                ) =>
                                                                    current.filter(
                                                                        (
                                                                            item
                                                                        ) =>
                                                                            item !==
                                                                            username
                                                                    )
                                                            );
                                                            setCollaboratorProfiles(
                                                                (
                                                                    current
                                                                ) =>
                                                                    current.filter(
                                                                        (
                                                                            profile
                                                                        ) =>
                                                                            profile.username.toLowerCase() !==
                                                                            username.toLowerCase()
                                                                    )
                                                            );
                                                        }}
                                                        aria-label={`Remove ${username}`}>
                                                        ×
                                                    </button>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </fieldset>
                            <div className="post-hashtags">
                                <label htmlFor="post-hashtag-input">Hashtags</label>
                                <div className="post-hashtag-entry">
                                    <input
                                        id="post-hashtag-input"
                                        value={hashtagInput}
                                        onChange={(event) =>
                                            setHashtagInput(
                                                event.target
                                                    .value
                                            )
                                        }
                                        onKeyDown={(event) => {
                                            if (
                                                event.key ===
                                                    "Enter" &&
                                                !event
                                                    .nativeEvent
                                                    .isComposing
                                            ) {
                                                event.preventDefault();
                                                addHashtags();
                                            }
                                        }}
                                        placeholder="Type a hashtag"
                                        maxLength={400}
                                    />
                                    <button type="button" aria-label="Add hashtag" title="Add hashtag" onClick={addHashtags} disabled={!hashtagInput.trim()}>+</button>
                                </div>
                                <div className="post-hashtag-chips">
                                    {hashtags.map((tag) => (
                                        <span key={tag}>
                                            #{tag}
                                            <button
                                                type="button"
                                                aria-label={`Remove hashtag ${tag}`}
                                                onClick={() =>
                                                    setHashtags(
                                                        (
                                                            current
                                                        ) =>
                                                            current.filter(
                                                                (
                                                                    item
                                                                ) =>
                                                                    item !==
                                                                    tag
                                                            )
                                                    )
                                                }>
                                                &times;
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </>
                    )}
                    {!isEditing && postKind !== "event" && (
                        <label className="post-event-link-field">
                            Link this post to an event (optional)
                            <select
                                value={eventToLinkId}
                                disabled={busy}
                                onChange={(event) =>
                                    setEventToLinkId(event.target.value)
                                }>
                                <option value="">No event</option>
                                {activeHostedEvents.map((event) => (
                                        <option key={event.id} value={event.id}>
                                            {event.event_title || "Untitled event"}
                                            {event.moderationStatus === "pending" ? " (Pending approval)" : ""}
                                            {event.event_location
                                                ? ` · ${event.event_location}`
                                                : ""}
                                        </option>
                                    ))}
                            </select>
                            {!activeHostedEvents.length && (
                                <small>No active events available. Create an event first, or ask its host to add you as a collaborator.</small>
                            )}
                        </label>
                    )}
                    {error && <p role="alert">{error}</p>}
                </form>
            </div>
        </section>
    );
}
