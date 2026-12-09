import SalePrice from "../components/SalePrice";
import { usePreviewUser } from "../services/usePreviewUser";
import { api } from "../services/api";
import { useEffect, useState } from "react";
import { PostCard } from "./Explore Page/Explore";
import "./Home.css";

function ProductCard({ product, onOpen }) {
    const [imageFailed, setImageFailed] = useState(false);
    return (
        <article
            className="home-product-card"
            role="link"
            tabIndex="0"
            onClick={onOpen}
            onKeyDown={(event) => {
                if (
                    event.key === "Enter" ||
                    event.key === " "
                ) {
                    event.preventDefault();
                    onOpen();
                }
            }}>
            {imageFailed || !product.image ? (
                <div className="home-product-placeholder">
                    Product image
                </div>
            ) : (
                <img
                    src={product.image}
                    alt={product.name}
                    loading="lazy"
                    onError={() => setImageFailed(true)}
                />
            )}
            <div className="home-product-info">
                <p>{product.creator}</p>
                <h3>{product.name}</h3>
                <span>${product.price.toFixed(2)}</span>
                <SalePrice item={product} />
            </div>
        </article>
    );
}

export default function Home({
    hasUnseenNotifications = false,
    posts,
    listings = [],
    listingsLoading = false,
    listingsError = "",
    onOpenPost,
    onOpenSeller
}) {
    const { user } = usePreviewUser();
    const [followedCreators, setFollowedCreators] = useState([]);
    const [followedLoading, setFollowedLoading] = useState(false);
    const [followedError, setFollowedError] = useState("");
    const [showAllProducts, setShowAllProducts] =
        useState(false);
    const [showAllPosts, setShowAllPosts] = useState(false);
    const visibleProducts = showAllProducts
        ? listings
        : listings.slice(0, 2);
    const visiblePosts = showAllPosts
        ? posts
        : posts.slice(0, 4);
    useEffect(() => {
        if (!user?.id) {
            setFollowedCreators([]);
            setFollowedError("");
            setFollowedLoading(false);
            return undefined;
        }
        let active = true;
        setFollowedCreators([]);
        setFollowedLoading(true);
        setFollowedError("");
        api("/follows?direction=following&limit=100")
            .then((result) => {
                if (!active) return;
                setFollowedCreators(
                    Array.isArray(result)
                        ? result
                        : result?.data || []
                );
            })
            .catch(() => {
                if (!active) return;
                setFollowedError(
                    "Followed creators could not be loaded."
                );
            })
            .finally(() => {
                if (active) setFollowedLoading(false);
            });
        return () => {
            active = false;
        };
    }, [user?.id]);
    return (
        <div className="home-page">
            <section
                className="home-intro"
                aria-labelledby="home-title">
                <a href="#notifications" className="notification-bell" aria-label={hasUnseenNotifications ? "Notifications, new updates" : "Notifications"}>{hasUnseenNotifications && <span className="notification-unread-dot" aria-hidden="true" />}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg></a>
                <h2 id="home-title">
                    {user ? (
                        <>
                            Welcome back,{" "}
                            <span>
                                @
                                {user.username ||
                                    user.email.split("@")[0]}
                            </span>
                        </>
                    ) : (
                        "Welcome"
                    )}
                </h2>
                <p>
                    Find your next favorite creation and the
                    makers behind it.
                </p>
            </section>
            <section
                className="home-panel"
                aria-labelledby="home-products-heading">
                <div className="home-panel-heading">
                    <h2 id="home-products-heading">
                        Product listings
                    </h2>
                    <span className="home-count">
                        {listings.length} items
                    </span>
                </div>

                {listingsLoading && (
                    <p role="status">Loading listings...</p>
                )}

                {listingsError && (
                    <p role="alert">{listingsError}</p>
                )}

                {!listingsLoading &&
                    !listingsError &&
                    listings.length === 0 && (
                        <p>No published listings yet.</p>
                    )}

                <div
                    className="home-product-grid"
                    id="home-products">
                    {visibleProducts.map((product) => (
                        <ProductCard
                            key={product.id}
                            product={product}
                            onOpen={() =>
                                onOpenPost(product.id)
                            }
                        />
                    ))}
                </div>
                <button
                    className="home-more"
                    type="button"
                    aria-expanded={showAllProducts}
                    aria-controls="home-products"
                    onClick={() =>
                        setShowAllProducts(!showAllProducts)
                    }>
                    {showAllProducts
                        ? "Show fewer listings"
                        : "See all listings"}
                    <span aria-hidden="true">
                        {showAllProducts ? "−" : "+"}
                    </span>
                </button>
            </section>
            <section
                className="home-panel"
                aria-labelledby="home-creators-heading">
                <div className="home-panel-heading">
                    <h2 id="home-creators-heading">
                        Suggested creators
                    </h2>
                    <span className="home-count">
                        {
                            new Set(
                                posts.map(
                                    (post) => post.creator
                                )
                            ).size
                        }{" "}
                        makers
                    </span>
                </div>
                <p className="home-section-note">
                    A peek at what your campus is making. Open a
                    post to see more.
                </p>
                <div
                    className="home-suggestions"
                    id="home-posts">
                    {visiblePosts.map((post) => (
                        <PostCard
                            key={post.id}
                            post={post}
                            onOpenPost={onOpenPost}
                            onOpenSeller={onOpenSeller}
                        />
                    ))}
                </div>
                <button
                    className="home-more"
                    type="button"
                    aria-expanded={showAllPosts}
                    aria-controls="home-posts"
                    onClick={() =>
                        setShowAllPosts(!showAllPosts)
                    }>
                    {showAllPosts
                        ? "Show fewer creators"
                        : "See all creators"}
                    <span aria-hidden="true">
                        {showAllPosts ? "−" : "+"}
                    </span>
                </button>
            </section>
            <section
                className="home-panel home-login-prompt"
                aria-labelledby="home-updates-heading">
                <div className="home-panel-heading">
                    <h2 id="home-updates-heading">
                        Followed creators
                    </h2>
                </div>
                {followedLoading && (
                    <p role="status">Loading followed creators...</p>
                )}
                {followedError && <p role="alert">{followedError}</p>}
                {!followedLoading && !followedError && user &&
                    followedCreators.length === 0 && (
                        <p>Follow a creator to see them here.</p>
                    )}
                {!user && (
                    <>
                        <p>
                            Log in or create an account to see the creators you follow.
                        </p>
                        <a className="home-login-link" href="#login">
                            Log in / Create an account{" "}
                            <span aria-hidden="true">→</span>
                        </a>
                    </>
                )}
                {followedCreators.length > 0 && (
                    <div className="home-followed-creators">
                        {followedCreators.map((creator) => (
                            <button
                                className="explore-creator-result"
                                key={creator.id}
                                type="button"
                                onClick={() =>
                                    onOpenSeller(`@${creator.username}`)
                                }>
                                <span
                                    className="explore-creator-result-avatar"
                                    aria-hidden="true">
                                    {creator.image ? (
                                        <img src={creator.image} alt="" />
                                    ) : (
                                        creator.username.slice(0, 2).toUpperCase()
                                    )}
                                </span>
                                <span>
                                    <strong>@{creator.username}</strong>
                                    {creator.name && <small>{creator.name}</small>}
                                </span>
                            </button>
                        ))}
                    </div>
                )}
                <a className="home-login-link" href="#explore">
                    Explore More Creators{" "}
                    <span aria-hidden="true">→</span>
                </a>
            </section>
        </div>
    );
}
