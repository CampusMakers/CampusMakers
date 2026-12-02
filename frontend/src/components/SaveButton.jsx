import { useEffect, useState } from "react";
import { api } from "../services/api";
import { requestLogin } from "../services/loginFlow";
import BookmarkIcon from "./BookmarkIcon";
import "./SaveButton.css";

export default function SaveButton({ item, viewerId }) {
    const [saved, setSaved] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const kind = item.type === "listing" ? "listings" : "posts";
    const id = String(item.id).replace(/^(post|listing)-/, "");
    useEffect(() => {
        let live = true;
        if (viewerId)
            api(`/${kind}/${id}`)
                .then((entry) => {
                    if (live) setSaved(entry.isSaved);
                })
                .catch((e) => {
                    if (live) setError(e.message);
                });
        return () => {
            live = false;
        };
    }, [viewerId, kind, id]);
    return (
        <span
            className="save-control"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}>
            <button
                type="button"
                disabled={busy || !/^\d+$/.test(id)}
                className="bookmark-button"
                aria-label={
                    saved
                        ? "Remove from saved"
                        : "Save to collection"
                }
                title={
                    saved
                        ? "Remove from saved"
                        : "Save to collection"
                }
                aria-busy={busy}
                aria-pressed={saved}
                onClick={async () => {
                    if (!viewerId)
                        return requestLogin(
                            "save posts and listings"
                        );
                    setBusy(true);
                    setError("");
                    try {
                        await api(`/saved-${kind}/${id}`, {
                            method: saved ? "DELETE" : "PUT"
                        });
                        setSaved(!saved);
                    } catch (e) {
                        setError(e.message);
                    } finally {
                        setBusy(false);
                    }
                }}>
                <BookmarkIcon filled={saved} />
            </button>
            {error && (
                <small role="alert">
                    {error}
                </small>
            )}
        </span>
    );
}
