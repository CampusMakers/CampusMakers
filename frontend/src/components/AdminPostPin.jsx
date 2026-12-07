import { useEffect, useState } from "react";
import { api } from "../services/api";
import { usePreviewUser } from "../services/usePreviewUser";
import "./AdminPostPin.css";

export default function AdminPostPin({ post }) {
    const { user } = usePreviewUser();
    const [pinned, setPinned] = useState(Boolean(post.pinned));
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    useEffect(
        () => setPinned(Boolean(post.pinned)),
        [post.id, post.pinned]
    );
    const id = String(post.id).replace(/^post-/, "");
    if (
        user?.role !== "admin" ||
        post.type === "listing" ||
        post.demo ||
        post.moderationStatus !== "approved" ||
        !/^\d+$/.test(id)
    )
        return null;
    const label = pinned
        ? "Unpin post for everyone"
        : "Pin post for everyone";
    return (
        <span
            className="admin-post-pin"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}>
            <button
                type="button"
                title={label}
                aria-label={label}
                aria-pressed={pinned}
                disabled={busy}
                aria-busy={busy}
                onClick={async () => {
                    setBusy(true);
                    setError("");
                    try {
                        const updated = await api(
                            `/admin/posts/${id}/pin`,
                            {
                                method: "PATCH",
                                body: JSON.stringify({
                                    pinned: !pinned
                                })
                            }
                        );
                        setPinned(updated.pinned);
                        window.dispatchEvent(
                            new window.Event("campus-makers-preview")
                        );
                    } catch (e) {
                        setError(e.message);
                    } finally {
                        setBusy(false);
                    }
                }}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path
                        d="M8 3h8l-1 6 3 3v2H6v-2l3-3-1-6Z"
                        fill={pinned ? "currentColor" : "none"}
                    />
                    <path d="M12 14v7" />
                </svg>
            </button>
            {error && <small role="alert">{error}</small>}
        </span>
    );
}
