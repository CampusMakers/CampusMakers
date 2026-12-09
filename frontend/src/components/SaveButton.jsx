import SaveToFolderDialog from "./SaveToFolderDialog";
import { useEffect, useState } from "react";
import { api } from "../services/api";
import { requestLogin } from "../services/loginFlow";
import BookmarkIcon from "./BookmarkIcon";
import "./SaveButton.css";

export default function SaveButton({ item, viewerId }) {
    const [choosingFolder, setChoosingFolder] = useState(false);
    const [saved, setSaved] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const kind = item.type === "listing" ? "listings" : "posts";
    const id = String(item.id).replace(/^(post|listing)-/, "");
    useEffect(() => {
        let live = true;
        setSaved(false);
        setError("");
        if (viewerId && /^\d+$/.test(id))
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
    useEffect(() => {
        let live = true;
        const refresh = (event) => {
            if (event.detail) {
                if (
                    event.detail.kind === kind &&
                    String(event.detail.id) === id
                )
                    setSaved(Boolean(event.detail.saved));
                return;
            }
            if (!viewerId || !/^\d+$/.test(id)) return;
            api(`/${kind}/${id}`)
                .then((entry) => {
                    if (live) setSaved(Boolean(entry.isSaved));
                })
                .catch(() => {});
        };
        window.addEventListener(
            "campus-makers-saved-change",
            refresh
        );
        return () => {
            live = false;
            window.removeEventListener(
                "campus-makers-saved-change",
                refresh
            );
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
                    if (!saved) {
                        setChoosingFolder(true);
                        return;
                    }
                    setBusy(true);
                    setError("");
                    try {
                        await api(`/saved-${kind}/${id}`, {
                            method: saved ? "DELETE" : "PUT"
                        });
                        setSaved(!saved);
                        window.dispatchEvent(
                            new window.CustomEvent(
                                "campus-makers-saved-change",
                                {
                                    detail: {
                                        kind,
                                        id,
                                        saved: !saved
                                    }
                                }
                            )
                        );
                    } catch (e) {
                        setError(e.message);
                    } finally {
                        setBusy(false);
                    }
                }}>
                <BookmarkIcon filled={saved} />
            </button>
            {error && <small role="alert">{error}</small>}
            {choosingFolder && (
                <SaveToFolderDialog
                    key={`${kind}-${id}`}
                    kind={kind}
                    itemId={id}
                    onSaved={() => setSaved(true)}
                    onClose={() => setChoosingFolder(false)}
                />
            )}
        </span>
    );
}
