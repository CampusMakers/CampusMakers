import { useEffect, useState } from "react";
import { api } from "../services/api";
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
        <section className="buyer-saved-page">
            <h3>Saved posts and listings</h3>
            {loading && <p>Loading saved items…</p>}
            {error && <p role="alert">{error}</p>}
            {!loading && !items.length && (
                <p>
                    Save posts and listings from a creator’s
                    profile to find them here.
                </p>
            )}
            <div className="profile-listings-grid">
                {items.map((item) => (
                    <article
                        className="profile-listing-card"
                        key={`${item.kind}-${item.id}`}>
                        {(item.mediaUrl ||
                            item.images?.[0]?.url) && (
                            <img
                                src={
                                    item.mediaUrl ||
                                    item.images[0].url
                                }
                                alt=""
                                style={{ width: "100%" }}
                            />
                        )}
                        <h4>{item.title || item.caption}</h4>
                        {item.price != null && (
                            <p>
                                ${Number(item.price).toFixed(2)}
                            </p>
                        )}
                        <button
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
                            Remove from saved
                        </button>
                    </article>
                ))}
            </div>
        </section>
    );
}
