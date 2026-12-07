import AdminMembers from "./AdminMembers";
import { useEffect, useState } from "react";
import { api } from "../services/api";
import "./AdminPanel.css";
const reasons = [
    "Privacy",
    "Safety concerns",
    "Prohibited content",
    "Misleading information",
    "Other"
];
export default function AdminPanel() {
    const [queue, setQueue] = useState({
        posts: [],
        listings: [],
        events: [],
        pendingCount: 0
    });
    const [caption, setCaption] = useState(""),
        [pinned, setPinned] = useState(true),
        [busy, setBusy] = useState(false),
        [error, setError] = useState("");
    const [rejection, setRejection] = useState(null),
        [reason, setReason] = useState([]),
        [description, setDescription] = useState("");
    useEffect(() => {
        let live = true;
        const refresh = () =>
            api("/admin/queue")
                .then((data) => {
                    if (live) setQueue(data);
                })
                .catch((e) => {
                    if (live) setError(e.message);
                });
        refresh();
        const timer = setInterval(refresh, 30000);
        return () => {
            live = false;
            clearInterval(timer);
        };
    }, []);
    async function act(path, method, body) {
        setBusy(true);
        setError("");
        try {
            await api(path, {
                method,
                body: JSON.stringify(body)
            });
            setQueue(await api("/admin/queue"));
            window.dispatchEvent(
                new Event("campus-makers-preview")
            );
            return true;
        } catch (e) {
            setError(e.message);
            return false;
        } finally {
            setBusy(false);
        }
    }
    return (
        <section className="admin-panel">
            <div className="admin-heading">
                <h2>Community administration</h2>
                {queue.pendingCount > 0 && (
                    <span
                        className="admin-notification"
                        role="status"
                        aria-label={`${queue.pendingCount} items awaiting approval`}>
                        {queue.pendingCount}
                    </span>
                )}
            </div>
            <p>
                New content needs one admin approval.
                Reevaluation needs two distinct admin approvals
                (a majority of three). Rejections require an
                explanation. Creators may request reevaluation
                once; a second rejection is final.
            </p>
            {error && <p role="alert">{error}</p>}
            {["posts", "listings", "events"].map((kind) => (
                <section key={kind}>
                    <h3>
                        {kind === "posts"
                            ? "Posts awaiting approval"
                            : kind === "events"
                              ? "Events awaiting approval"
                              : "Listings awaiting approval"}
                    </h3>
                    {!queue[kind]?.length && (
                        <p>No content waiting for review.</p>
                    )}
                    {queue[kind]?.map((item) => (
                        <article key={item.id}>
                            <h4>
                                {item.title ||
                                    `Post by @${item.username}`}
                            </h4>
                            <p>
                                @{item.username} · {item.status}
                                {item.pinned ? " · Pinned" : ""}
                                {item.status === "pending"
                                    ? ` · ${item.approvalCount || 0}/${item.rejectionCount > 0 ? 2 : 1} approvals`
                                    : ""}
                            </p>
                            <p>
                                {item.caption ||
                                    item.description}
                            </p>
                            {item.appealExplanation && (
                                <aside className="admin-appeal">
                                    <strong>
                                        Reevaluation request
                                    </strong>
                                    <p>
                                        Previous rejection:{" "}
                                        {item.rejectionReason} —{" "}
                                        {
                                            item.rejectionDescription
                                        }
                                    </p>
                                    <p>
                                        {item.appealExplanation}
                                    </p>
                                </aside>
                            )}
                            {(item.image ||
                                (item.type === "image" &&
                                    item.mediaUrl)) && (
                                <img
                                    src={
                                        item.image ||
                                        item.mediaUrl
                                    }
                                    alt="Submitted for review"
                                />
                            )}
                            {item.type === "video" && (
                                <a
                                    href={item.mediaUrl}
                                    target="_blank"
                                    rel="noreferrer">
                                    Review video
                                </a>
                            )}
                            <div className="admin-actions">
                                {item.status === "pending" && (
                                    <>
                                        <button
                                            disabled={busy}
                                            onClick={() =>
                                                act(
                                                    `/admin/${kind}/${item.id}`,
                                                    "PATCH",
                                                    {
                                                        status: "approved"
                                                    }
                                                )
                                            }>
                                            Approve
                                        </button>
                                        <button
                                            disabled={busy}
                                            onClick={() => {
                                                setRejection({
                                                    kind,
                                                    id: item.id
                                                });
                                                setReason([]);
                                                setDescription(
                                                    ""
                                                );
                                            }}>
                                            Reject
                                        </button>
                                    </>
                                )}
                            </div>
                            {rejection?.kind === kind &&
                                rejection.id === item.id && (
                                    <form
                                        onSubmit={async (e) => {
                                            e.preventDefault();
                                            if (
                                                await act(
                                                    `/admin/${kind}/${item.id}`,
                                                    "PATCH",
                                                    {
                                                        status: "rejected",
                                                        reason,
                                                        description
                                                    }
                                                )
                                            )
                                                setRejection(
                                                    null
                                                );
                                        }}>
                                        <fieldset>
                                            <legend>
                                                Why is this
                                                being rejected?
                                            </legend>
                                            <p>
                                                Select all
                                                reasons that
                                                apply. Click a
                                                selected reason
                                                to remove it.
                                            </p>
                                            <div className="admin-actions">
                                                {reasons.map(
                                                    (value) => (
                                                        <button
                                                            type="button"
                                                            key={
                                                                value
                                                            }
                                                            className="admin-rejection-reason"
                                                            aria-pressed={reason.includes(
                                                                value
                                                            )}
                                                            onClick={() =>
                                                                setReason(
                                                                    (
                                                                        selected
                                                                    ) =>
                                                                        selected.includes(
                                                                            value
                                                                        )
                                                                            ? selected.filter(
                                                                                  (
                                                                                      entry
                                                                                  ) =>
                                                                                      entry !==
                                                                                      value
                                                                              )
                                                                            : [
                                                                                  ...selected,
                                                                                  value
                                                                              ]
                                                                )
                                                            }>
                                                            <span
                                                                className="admin-reason-indicator"
                                                                aria-hidden="true">
                                                                {reason.includes(
                                                                    value
                                                                )
                                                                    ? "✓"
                                                                    : ""}
                                                            </span>
                                                            {
                                                                value
                                                            }
                                                        </button>
                                                    )
                                                )}
                                            </div>
                                            <label>
                                                Explanation for
                                                the creator
                                                <textarea
                                                    value={
                                                        description
                                                    }
                                                    onChange={(
                                                        e
                                                    ) =>
                                                        setDescription(
                                                            e
                                                                .target
                                                                .value
                                                        )
                                                    }
                                                    required
                                                    maxLength={
                                                        2000
                                                    }
                                                    rows={3}
                                                />
                                            </label>
                                            <button
                                                disabled={
                                                    busy ||
                                                    !reason.length ||
                                                    !description.trim()
                                                }>
                                                Confirm
                                                rejection
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setRejection(
                                                        null
                                                    )
                                                }>
                                                Cancel
                                            </button>
                                        </fieldset>
                                    </form>
                                )}
                        </article>
                    ))}
                </section>
            ))}
            <form
                onSubmit={async (e) => {
                    e.preventDefault();
                    if (
                        await act(
                            "/admin/announcements",
                            "POST",
                            { caption, pinned }
                        )
                    )
                        setCaption("");
                }}>
                <h3>Create an admin post</h3>
                <label>
                    Message
                    <textarea
                        value={caption}
                        onChange={(e) =>
                            setCaption(e.target.value)
                        }
                        required
                        maxLength={2200}
                        rows={4}
                    />
                </label>
                <label>
                    <input
                        type="checkbox"
                        checked={pinned}
                        onChange={(e) =>
                            setPinned(e.target.checked)
                        }
                    />{" "}
                    Pin at the top of Explore
                </label>
                <button disabled={busy}>
                    Publish announcement
                </button>
            </form>
            <AdminMembers />
        </section>
    );
}
