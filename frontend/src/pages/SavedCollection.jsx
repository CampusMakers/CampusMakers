import { useEffect, useState } from "react";
import { api } from "../services/api";
import BookmarkIcon from "../components/BookmarkIcon";
import "../components/SaveButton.css";
import "./SavedCollection.css";

export default function SavedCollection() {
    const [items, setItems] = useState([]),
        [error, setError] = useState(""),
        [loading, setLoading] = useState(true),
        [busy, setBusy] = useState(null);
    useEffect(() => {
        let live = true;
        Promise.all([
            api("/saved-posts"),
            api("/saved-listings?limit=100")
        ])
            .then(([posts, listings]) => {
                if (live)
                    setItems([
                        ...posts.map((p) => ({
                            ...p,
                            kind: "posts"
                        })),
                        ...listings.map((l) => ({
                            ...l,
                            kind: "listings"
                        }))
                    ]);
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
    }, []);
    return (
        <section
            className="seller-panel saved-collection"
            aria-busy={loading}>
            <div className="profile-panel-heading">
                <h3>Saved</h3>
                {!loading && (
                    <span className="profile-count">
                        {items.length} items
                    </span>
                )}
            </div>
            <p className="profile-section-description">
                Your favorite posts and listings, all in one
                place.
            </p>
            {loading && <p>Loading saved items…</p>}
            {error && <p role="alert">{error}</p>}
            {!loading && !error && !items.length && (
                <p className="profile-events-empty">
                    Save posts and listings from a creator’s
                    profile to find them here.
                </p>
            )}
            <div className="profile-listings-grid">
                {items.map((item) => (
                    <article
                        className="profile-listing-card saved-collection-card"
                        key={`${item.kind}-${item.id}`}>
                        {(item.mediaUrl ||
                            item.images?.[0]?.url) && (
                            <img
                                src={
                                    item.mediaUrl ||
                                    item.images[0].url
                                }
                                alt=""
                                className="saved-collection-image"
                            />
                        )}
                        {!item.mediaUrl &&
                            !item.images?.[0]?.url && (
                                <div className="saved-collection-placeholder">
                                    <BookmarkIcon />
                                </div>
                            )}
                        <div className="saved-collection-details">
                            <span className="saved-collection-kind">
                                {item.kind === "posts"
                                    ? "Post"
                                    : "Listing"}
                            </span>
                            <h4>
                                {item.title ||
                                    item.caption ||
                                    "Saved post"}
                            </h4>
                            {item.price != null && (
                                <p>
                                    $
                                    {Number(item.price).toFixed(
                                        2
                                    )}
                                </p>
                            )}
                        </div>
                        <button
                            type="button"
                            className="bookmark-button saved-collection-bookmark"
                            aria-label={`Remove ${item.title || item.caption || "post"} from saved`}
                            title="Remove from saved"
                            aria-pressed="true"
                            disabled={
                                busy ===
                                `${item.kind}-${item.id}`
                            }
                            onClick={async () => {
                                setBusy(
                                    `${item.kind}-${item.id}`
                                );
                                try {
                                    await api(
                                        `/saved-${item.kind}/${item.id}`,
                                        { method: "DELETE" }
                                    );
                                    setItems((current) =>
                                        current.filter(
                                            (p) =>
                                                p.id !==
                                                    item.id ||
                                                p.kind !==
                                                    item.kind
                                        )
                                    );
                                } catch (e) {
                                    setError(e.message);
                                } finally {
                                    setBusy(null);
                                }
                            }}>
                            <BookmarkIcon filled />
                        </button>
                    </article>
                ))}
            </div>
        </section>
    );
}
