import PublicAppointments from "./pages/PublicAppointments";
import AdminPanel from "./pages/AdminPanel";
import OrderHistory from "./pages/OrderHistory";
import { composerEvents } from "./services/composerEvents";
import SellerAppointmentManager from "./pages/SellerAppointmentManager";
import BuyerAppointments from "./pages/BuyerAppointments";
import Notifications from "./pages/Notifications";
import { useNotifications } from "./services/useNotifications";
import { usePullToRefresh } from "./services/usePullToRefresh";
import { goBack } from "./services/navigation";
import { requestLogin } from "./services/loginFlow";
import LoginPrompt from "./components/LoginPrompt";
import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState
} from "react";
import PasswordRecovery from "./pages/PasswordRecovery";
import "./App.css";
import "./pages/AccountDetails.css";
import VerifySeller from "./pages/VerifySeller";
import { previewStore } from "./services/previewStore";
import Profile from "./pages/Profile";
import Home from "./pages/Home";
import Login from "./pages/Login";
import { usePreviewUser } from "./services/usePreviewUser";
import calendarIcon from "./assets/nav-icons/Calendar.svg";
import exploreIcon from "./assets/nav-icons/Explore.svg";
import homeIcon from "./assets/nav-icons/Home.svg";
import mapIcon from "./assets/nav-icons/Map.svg";
import profileIcon from "./assets/nav-icons/Profile.svg";
import calendarIconDark from "./assets/nav-icons/Calendar-dark.svg";
import exploreIconDark from "./assets/nav-icons/Explore-dark.svg";
import homeIconDark from "./assets/nav-icons/Home-dark.svg";
import mapIconDark from "./assets/nav-icons/Map-dark.svg";
import profileIconDark from "./assets/nav-icons/Profile-dark.svg";
import { getTheme } from "./services/theme";
import { listingMedia } from "./services/listingApi";
import MapPage from "./pages/Map";
import CalendarPage from "./pages/Calendar";
import ProductDetail from "./pages/ProductDetail";
import { CartPage, CheckoutPage } from "./pages/Cart";
import { useCart } from "./services/useCart";
import { cartItemCount } from "./services/cartModel";
import {
    ExplorePage,
    PostDetail,
    SellerProfilePage,
    TagPage
} from "./pages/Explore Page/Explore";
import {
    isAdminPostPinned,
    currentProfileFeedUsername,
    currentExplorePostId,
    currentPostSource,
    currentSellerUsername,
    currentTagName
} from "./pages/Explore Page/exploreData";
import { getStoreListings } from "./services/listingApi";
import { getPublicListings } from "./services/listingApi";

const exploreOrderHash = (post, seed) => {
    const key = `${seed}:${post.type}:${post.id}`;
    let hash = 0x811c9dc5;
    for (let index = 0; index < key.length; index += 1) {
        hash = Math.imul(hash ^ key.charCodeAt(index), 0x01000193);
    }
    return hash >>> 0;
};

const asExplorePost = (post) => ({
    ...post,
    id: `post-${post.id}`,
    type: post.post_type || (post.image ? "image" : "text"),
    tags: post.tags?.length ? post.tags : ["Campus makers"],
    layout: "standard",
    tone: "peach"
});

// R04 frontend preview only: registrations are not sent to the backend.
// Keys are scoped by the signed-in user's ID, not shared across accounts.
const EVENT_JOINS_STORAGE_KEY =
    "campus-makers-r04-event-joins-preview";

function readPreviewEventJoins() {
    try {
        const saved = window.localStorage.getItem(
            EVENT_JOINS_STORAGE_KEY
        );
        const parsed = saved ? JSON.parse(saved) : {};
        return parsed &&
            typeof parsed === "object" &&
            !Array.isArray(parsed)
            ? parsed
            : {};
    } catch {
        return {};
    }
}

const eventPostId = (id) => {
    const value = String(id);
    return value.startsWith("post-") ? value : `post-${value}`;
};

const pages = ["Home", "Map", "Calendar", "Explore", "Profile"];
const currentPage = () => {
    const slug = window.location.hash
        .slice(1)
        .toLowerCase()
        .split(/[/?]/)[0];
    if (!slug) return "Home";
    if (slug === "seller-availability") return "SellerAvailability";
    if (slug === "seller-appointment") return "SellerAppointmentDetails";
    if (slug === "seller-orders") return "SellerOrderDetails";
    if (slug === "admin-approvals") return "AdminApprovals";
    if (slug === "booking") return "BookingDetails";
    if (slug === "notifications") return "Notifications";
    if (slug === "login") return "Login";
    if (slug === "cart") return "Cart";
    if (slug === "checkout") return "Checkout";
    if (slug === "verify-seller") return "VerifySeller";
    return slug === "seller"
        ? "Seller"
        : slug === "tag"
          ? "Tag"
          : pages.find((page) => page.toLowerCase() === slug) ||
            "Home";
};

const currentMessageRecipient = () => {
    const match = window.location.hash.match(
        /^#profile\/messages\/([^/?#]+)/i
    );

    if (!match) return null;

    try {
        return decodeURIComponent(match[1]);
    } catch {
        return null;
    }
};

function Icon({ name, theme }) {
    const icons = theme === "dark" ? {
        Home: homeIconDark,
        Map: mapIconDark,
        Calendar: calendarIconDark,
        Explore: exploreIconDark,
        Profile: profileIconDark
    } : {
        Home: homeIcon,
        Map: mapIcon,
        Calendar: calendarIcon,
        Explore: exploreIcon,
        Profile: profileIcon
    };

    return (
        <img
            className="nav-icon"
            src={icons[name]}
            alt=""
            aria-hidden="true"
        />
    );
}

function App() {
    const pullDistance = usePullToRefresh();
    const [theme, setCurrentTheme] = useState(getTheme);
    useEffect(() => {
        const syncTheme = (event) => setCurrentTheme(event.detail || getTheme());
        window.addEventListener("campus-makers-theme-change", syncTheme);
        return () => window.removeEventListener("campus-makers-theme-change", syncTheme);
    }, []);
    const { user, loading } = usePreviewUser();
    const activity = useNotifications(user?.id);
    useEffect(() => {
        const guardLoginLink = (event) => {
            const link = event.target.closest?.(
                'a[href="#login"]'
            );
            if (!user && link) {
                event.preventDefault();
                requestLogin("continue");
            }
        };
        document.addEventListener("click", guardLoginLink);
        return () =>
            document.removeEventListener(
                "click",
                guardLoginLink
            );
    }, [user]);
    useEffect(() => {
        const root = document.documentElement;
        const visualViewport = window.visualViewport;
        let fullHeight = window.innerHeight;
        const isTextEntry = (element) => {
            if (!(element instanceof HTMLElement)) return false;
            if (element.isContentEditable) return true;
            if (element instanceof HTMLTextAreaElement) return true;
            if (!(element instanceof HTMLInputElement)) return false;
            return ![
                "button",
                "checkbox",
                "color",
                "file",
                "hidden",
                "image",
                "radio",
                "range",
                "reset",
                "submit"
            ].includes(element.type);
        };
        const updateKeyboardOffset = () => {
            const textEntryFocused = isTextEntry(
                document.activeElement
            );
            const visibleHeight =
                visualViewport?.height ?? window.innerHeight;
            const viewportOffset =
                visualViewport?.offsetTop ?? 0;
            const keyboardHeight = Math.max(
                0,
                fullHeight - visibleHeight - viewportOffset
            );
            if (!textEntryFocused || keyboardHeight < 100) {
                if (!textEntryFocused)
                    fullHeight = window.innerHeight;
                root.style.setProperty(
                    "--nav-keyboard-offset",
                    "0px"
                );
                return;
            }
            root.style.setProperty(
                "--nav-keyboard-offset",
                `${-keyboardHeight}px`
            );
        };
        const onFocusOut = () =>
            window.setTimeout(updateKeyboardOffset, 0);
        window.addEventListener("resize", updateKeyboardOffset);
        document.addEventListener("focusin", updateKeyboardOffset);
        document.addEventListener("focusout", onFocusOut);
        visualViewport?.addEventListener(
            "resize",
            updateKeyboardOffset
        );
        visualViewport?.addEventListener(
            "scroll",
            updateKeyboardOffset
        );
        updateKeyboardOffset();
        return () => {
            window.removeEventListener(
                "resize",
                updateKeyboardOffset
            );
            document.removeEventListener(
                "focusin",
                updateKeyboardOffset
            );
            document.removeEventListener("focusout", onFocusOut);
            visualViewport?.removeEventListener(
                "resize",
                updateKeyboardOffset
            );
            visualViewport?.removeEventListener(
                "scroll",
                updateKeyboardOffset
            );
            root.style.removeProperty("--nav-keyboard-offset");
        };
    }, []);
    const {
        items: cartItems,
        add: addToCart,
        setQuantity: setCartQuantity,
        remove: removeFromCart
    } = useCart(user?.id ? `user:${user.id}` : "guest");
    const cartCount = cartItemCount(cartItems);
    let checkoutItemId = "";
    try {
        checkoutItemId = decodeURIComponent(
            window.location.hash.split("/")[1] || ""
        );
    } catch {
        // Invalid route encoding must not break the application.
    }
    const [page, setPage] = useState(currentPage),
        [selectedPostId, setSelectedPostId] = useState(
            currentExplorePostId
        ),
        [eventDetailsOpen, setEventDetailsOpen] = useState(() =>
            /\/event-details(?:\?|$)/i.test(
                window.location.hash
            )
        ),
        [postSource, setPostSource] = useState(
            currentPostSource
        ),
        [profileFeedUser, setProfileFeedUser] = useState(
            currentProfileFeedUsername
        ),
        [selectedSeller, setSelectedSeller] = useState(
            currentSellerUsername
        ),
        [selectedTag, setSelectedTag] =
            useState(currentTagName),
        [exploreShuffleSeed, setExploreShuffleSeed] =
            useState(() => Math.random());

    const [publishedPosts, setPublishedPosts] = useState([]);
    const [listingsByUser, setListingsByUser] = useState({});
    const listingOwner = user?.id || "guest";
    const myListings = listingsByUser[listingOwner] || [];
    const setMyListings = (value) =>
        setListingsByUser((current) => ({
            ...current,
            [listingOwner]:
                typeof value === "function"
                    ? value(current[listingOwner] || [])
                    : value
        }));

    // Shared marketplace listings for Home and Explore.
    const [publicListings, setPublicListings] = useState([]);
    // Loading shows until the first request finishes; later visits keep the
    // current listings on screen while they refresh.
    const [publicListingsLoaded, setPublicListingsLoaded] =
        useState(false);
    const publicListingsLoading = !publicListingsLoaded;
    const [publicListingsError, setPublicListingsError] =
        useState("");

    useEffect(() => {
        if (
            !["Home", "Explore", "Seller", "Tag"].includes(page)
        ) {
            return;
        }

        let cancelled = false;

        const refreshListings = () => getPublicListings()
            .then((listings) => {
                if (cancelled) return;
                setPublicListings(listings);
                setPublicListingsError("");
            })
            .catch(() => {
                if (cancelled) return;
                setPublicListingsError(
                    "Published listings could not be loaded."
                );
            })
            .finally(() => {
                if (!cancelled) setPublicListingsLoaded(true);
            });

        refreshListings();
        const timer = window.setInterval(refreshListings, 30000);

        return () => {
            cancelled = true;
            window.clearInterval(timer);
        };
    }, [page]);

    // Load the signed-in seller's listings from PostgreSQL.
    useEffect(() => {
        const ownerId = user?.id;
        const storeId = user?.sellerVerified
            ? user?.store?.id
            : null;

        if (!ownerId || !storeId) return;

        let cancelled = false;

        getStoreListings(storeId)
            .then((listings) => {
                if (cancelled) return;

                setListingsByUser((current) => ({
                    ...current,
                    [ownerId]: listings
                }));
            })
            .catch(() => {
                if (!cancelled) {
                    console.error(
                        "Unable to load seller listings."
                    );
                }
            });

        return () => {
            cancelled = true;
        };
    }, [user?.id, user?.store?.id, user?.sellerVerified]);

    const [postsError, setPostsError] = useState("");
    useEffect(() => {
        if (!previewStore) return;
        let active = true;
        const loadPosts = () =>
            previewStore
                .from("maker_posts")
                .select("*")
                .order("created_at", { ascending: false })
                .then(({ data, error }) => {
                    if (!active) return;
                    if (error)
                        setPostsError(
                            "Posts could not be loaded. Please try again later."
                        );
                    else {
                        setPublishedPosts(
                            data.map(asExplorePost)
                        );
                        setPostsError("");
                    }
                });
        loadPosts();
        window.addEventListener(
            "campus-makers-preview",
            loadPosts
        );
        const timer = window.setInterval(loadPosts, 30000);
        return () => {
            active = false;
            window.clearInterval(timer);
            window.removeEventListener(
                "campus-makers-preview",
                loadPosts
            );
        };
    }, []);

    // R04: Share the same real seller-created events with Calendar and Profile.
    const realEvents = publishedPosts.filter(
        (post) =>
            post.is_event &&
            post.moderationStatus === "approved"
    );

    // R04 FRONTEND PREVIEW: local-only joined events, separated by account.
    // TODO (backend): replace with authenticated event attendance endpoints.
    const [joinedEventsByUser, setJoinedEventsByUser] =
        useState(readPreviewEventJoins);
    useEffect(() => {
        try {
            window.localStorage.setItem(
                EVENT_JOINS_STORAGE_KEY,
                JSON.stringify(joinedEventsByUser)
            );
        } catch {
            // Local preview still works in memory if storage is unavailable.
        }
    }, [joinedEventsByUser]);

    const joinedEventIds =
        user?.id && Array.isArray(joinedEventsByUser[user.id])
            ? joinedEventsByUser[user.id]
            : [];
    const joinedEvents = realEvents.filter((event) =>
        joinedEventIds.includes(event.id)
    );
    const hostedEvents = composerEvents(publishedPosts, user);

    const joinEvent = (id) => {
        if (!user?.id) {
            requestLogin("join this event");
            return false;
        }

        const postId = eventPostId(id);
        // Sample calendar projects must never become real registrations.
        if (!realEvents.some((event) => event.id === postId)) {
            return false;
        }

        setJoinedEventsByUser((current) => {
            const previous = Array.isArray(current[user.id])
                ? current[user.id]
                : [];
            if (previous.includes(postId)) return current;
            return {
                ...current,
                [user.id]: [...previous, postId]
            };
        });
        return true;
    };

    const leaveEvent = (id) => {
        if (!user?.id) return false;
        const postId = eventPostId(id);
        setJoinedEventsByUser((current) => ({
            ...current,
            [user.id]: (Array.isArray(current[user.id])
                ? current[user.id]
                : []
            ).filter((joinedId) => joinedId !== postId)
        }));
        return true;
    };

    const visiblePublishedPosts = publishedPosts.filter((post) => {
        if (post.moderationStatus === "approved") return true;
        if (user?.id && String(post.seller_id) === String(user.id) && post.moderationStatus === "pending") return true;
        if (
            post.moderationStatus !== "pending" ||
            !user?.id
        )
            return false;
        const profiles = Array.isArray(
            post.collaborator_profiles
        )
            ? post.collaborator_profiles
            : [];
        const usernames = Array.isArray(post.collaborators)
            ? post.collaborators
            : [];
        const hasCollaborators =
            usernames.length > 1 || profiles.length > 1;
        if (!hasCollaborators) return false;
        const viewerUsername = `@${user.username || user.email?.split("@")[0] || ""}`.toLowerCase();
        return (
            String(post.seller_id) === String(user.id) ||
            profiles.some(
                (profile) =>
                    String(profile.id) === String(user.id)
            ) ||
            (viewerUsername !== "@" &&
                usernames.some(
                    (username) =>
                        String(username).toLowerCase() ===
                        viewerUsername
                ))
        );
    });
    const allPosts = [...visiblePublishedPosts].sort(
        (a, b) =>
            Number(Boolean(b.pinned)) -
            Number(Boolean(a.pinned))
    );

    const ownListings = myListings
        .filter((listing) => !listing.isDraft)
        .map((listing) => ({
            ...listing,
            id: `listing-${listing.id}`,
            image: listing.images?.[0] || "",
            media: listingMedia(listing.images),
            creator: `@${user?.username || user?.email?.split("@")[0] || "maker"}`,
            creator_profile: user ? {
                id: user.id,
                username: `@${user.username || user.email?.split("@")[0] || "maker"}`,
                name: user.name,
                image: user.image
            } : null,
            type: "listing",
            caption: listing.name,
            layout: "portrait",
            tone: "peach"
        }));
    const allListings = [
        ...ownListings,
        ...publicListings.filter((listing) => !ownListings.some((own) => own.id === listing.id))
    ];
    const exploreContent = [...visiblePublishedPosts, ...publicListings, ...ownListings.filter((listing) => listing.moderationStatus === "pending")];
    const orderedExplorePosts = [
        ...exploreContent.filter(isAdminPostPinned),
        ...exploreContent
            .filter((post) => !isAdminPostPinned(post))
            .sort(
                (left, right) =>
                    exploreOrderHash(left, exploreShuffleSeed) -
                    exploreOrderHash(right, exploreShuffleSeed)
            )
    ];
    const exploreSession = useRef(
        currentPage() === "Explore"
    );
    const mainScrollRef = useRef(null);

    const [messageRecipient, setMessageRecipient] = useState(
        currentMessageRecipient
    );
    useEffect(() => {
        const onNavigation = () => {
            const nextPage = currentPage();
            if (
                nextPage !== "Explore" &&
                exploreSession.current
            ) {
                setExploreShuffleSeed(Math.random());
                exploreSession.current = false;
            }
            if (nextPage === "Explore")
                exploreSession.current = true;
            setPage(nextPage);
            setSelectedPostId(currentExplorePostId());
            setEventDetailsOpen(
                /\/event-details(?:\?|$)/i.test(
                    window.location.hash
                )
            );
            setPostSource(currentPostSource());
            setProfileFeedUser(currentProfileFeedUsername());
            setSelectedSeller(currentSellerUsername());
            setSelectedTag(currentTagName());
            setMessageRecipient(currentMessageRecipient());
        };
        window.addEventListener("hashchange", onNavigation);
        return () =>
            window.removeEventListener(
                "hashchange",
                onNavigation
            );
    }, []);
    useLayoutEffect(() => {
        mainScrollRef.current?.scrollTo({
            top: 0,
            left: 0,
            behavior: "instant"
        });
        window.scrollTo({
            top: 0,
            left: 0,
            behavior: "instant"
        });
    }, [
        page,
        selectedPostId,
        selectedSeller,
        selectedTag,
        eventDetailsOpen
    ]);

    const openPost = (id, source = "explore") => {
            window.location.hash = `explore/${id}${source === "explore" ? "" : `?from=${source}`}`;
        },
        openSeller = (creator) => {
            const creatorUsername = creator
                .replace(/^@/, "")
                .toLowerCase();
            const ownUsername = (
                user?.username ||
                user?.email?.split("@")[0] ||
                ""
            ).toLowerCase();
            if (user && creatorUsername === ownUsername) {
                window.location.hash = "profile";
                return;
            }
            const source =
                page === "Home" ? "home" : postSource;
            window.location.hash = `seller/${encodeURIComponent(creator.slice(1))}${source === "home" ? "?from=home" : ""}`;
        },
        openTag = (tag) => {
            window.location.hash = `tag/${encodeURIComponent(tag)}`;
        },
        selectedPost = [
            ...allPosts,
            ...allListings,
            ...publishedPosts.filter(
                (post) => user && post.seller_id === user.id
            )
        ].map(post => ({ ...post, relatedEvents: realEvents.filter(event =>
            event.id === post.id || (post.type === "listing"
                ? (event.event_listings || []).some(item => String(item.id).replace(/^listing-/, "") === String(post.id).replace(/^listing-/, ""))
                : (event.event_posts || []).some(id => String(id).replace(/^post-/, "") === String(post.id).replace(/^post-/, "")))
        ) })).find((post) => post.id === selectedPostId);
    // R04: Open the existing event details screen, preserving the source
    // so Back returns to Calendar or Profile.
    const openEvent = (id, from = "calendar") => {
        const postId = eventPostId(id);
        if (!realEvents.some((event) => event.id === postId))
            return;

        const source =
            from === "profile" ? "profile" : "calendar";
        window.location.hash = `explore/${postId}/event-details?from=${source}`;
    };

    const eventOpenSource = new URLSearchParams(
        window.location.hash.split("?")[1] || ""
    ).get("from");
    const eventBackTarget =
        eventOpenSource === "calendar" ||
        eventOpenSource === "profile"
            ? eventOpenSource
            : null;
    const eventReturn = new URLSearchParams(
        window.location.hash.split("?")[1]
    ).get("eventReturn");
    const linkedEventDetails =
        eventReturn &&
        /^#explore\/(?:post-)?\d+\/event-details(?:\?.*)?$/i.test(
            eventReturn
        )
            ? eventReturn
            : null;
    const profileListingReturn =
        selectedPost?.type === "listing" && profileFeedUser
            ? `seller/${encodeURIComponent(profileFeedUser.slice(1))}?tab=listings${new URLSearchParams(window.location.hash.split("?")[1]).get("source") === "home" ? "&from=home" : ""}`
            : null;
    const profileFeedPosts = profileFeedUser
        ? [...publishedPosts].filter(
              (post) =>
                  (post.id === selectedPost?.id ||
                      post.creator?.toLowerCase() === profileFeedUser.toLowerCase() ||
                      post.collaborators?.includes(
                          profileFeedUser
                      )) &&
                  post.type !== "listing"
          ).concat(
              selectedPost?.type !== "listing" &&
              selectedPost &&
              !publishedPosts.some((post) => post.id === selectedPost.id)
                  ? [selectedPost]
                  : []
          )
        : null;
    const ownUsername = (
        user?.username ||
        user?.email?.split("@")[0] ||
        ""
    ).toLowerCase();
    const profileFeedReturn = profileFeedUser
        ? profileFeedUser.toLowerCase() === `@${ownUsername}`
            ? "profile"
            : `seller/${encodeURIComponent(profileFeedUser.slice(1))}`
        : postSource;

    if (
        new URLSearchParams(window.location.search).has(
            "reset_password"
        )
    ) {
        return <PasswordRecovery mode="update" />;
    }

    return (
        <div
            className={`app-shell${page === "Profile" ? " app-profile-scroll" : ""}`}>
            <LoginPrompt />
            {pullDistance > 0 && (
                <div className="pull-refresh-indicator" style={{ transform: `translateY(${Math.min(pullDistance - 46, 68)}px)` }} role="status">
                    {pullDistance >= 88 ? "Release to refresh" : "Pull to refresh"}
                </div>
            )}
            <header className="brand">
                <a
                    className="brand-home"
                    href="#home"
                    aria-label="Campus Makers home">
                    <h1 className="brand-title">
                        <span>Campus</span> <span>Makers</span>
                    </h1>
                </a>
            </header>
            <main
                ref={mainScrollRef}
                aria-label={`${page} page`}
                className={
                    page === "Home"
                        ? "home"
                        : page === "Explore"
                          ? "explore"
                          : page === "Tag"
                            ? "explore"
                            : "blank-page"
                }>
                {page === "VerifySeller" && <VerifySeller />}
                {page === "Cart" && (
                    <CartPage
                        items={cartItems}
                        onQuantity={setCartQuantity}
                        onRemove={removeFromCart}
                        onCheckout={(id) => {
                            if (!user)
                                return requestLogin(
                                    "purchase",
                                    true
                                );
                            window.location.hash = `checkout/${encodeURIComponent(id)}`;
                        }}
                        onContinue={() => {
                            goBack("explore");
                        }}
                    />
                )}
                {page === "Checkout" && (
                    <CheckoutPage
                        user={user}
                        onPurchased={() =>
                            removeFromCart(checkoutItemId)
                        }
                        key={window.location.hash}
                        item={cartItems.find(
                            (item) => item.id === checkoutItemId
                        )}
                        onBack={() => goBack("cart")}
                    />
                )}
                {page === "SellerAvailability" && <section className="account-detail-page profile-saved-theme">
                    <button type="button" className="profile-section-button account-detail-back" onClick={() => goBack("calendar")}>← Back</button>
                    <h2 className="account-detail-title">Appointments</h2>
                    <PublicAppointments
                        key={window.location.hash}
                        username={decodeURIComponent(window.location.hash.split("?")[0].split("/")[1] || "")}
                        initialAppointmentId={new URLSearchParams(window.location.hash.split("?")[1]).get("appointment")}
                        initialDay={new URLSearchParams(window.location.hash.split("?")[1]).get("date")}
                    />
                </section>}
                {page === "SellerAppointmentDetails" && <section className="account-detail-page profile-saved-theme"><button type="button" className="profile-section-button account-detail-back" onClick={() => goBack("calendar")}>← Back</button>{loading ? <p role="status">Loading appointments…</p> : user?.sellerVerified ? <SellerAppointmentManager key={window.location.hash} user={user} initialDay={new URLSearchParams(window.location.hash.split("?")[1]).get("date")} initialAppointmentId={window.location.hash.split("?")[0].split("/")[1]} /> : <p>Sign in to your seller account to view your appointments.</p>}</section>}
                {page === "BookingDetails" && <section className="account-detail-page profile-saved-theme">
                    <button type="button" className="profile-section-button account-detail-back" onClick={() => goBack("calendar")}>← Back</button>
                    <BuyerAppointments key={`${window.location.hash}:${user?.id || "guest"}`} bookingId={window.location.hash.split("?")[0].split("/")[1]} />
                </section>}
                {page === "SellerOrderDetails" && <section className="account-detail-page profile-saved-theme">
                    <button type="button" className="profile-section-button account-detail-back" onClick={() => goBack("notifications")}>← Back</button>
                    {loading ? <p role="status">Loading orders…</p> : user?.sellerVerified ? <OrderHistory key={`${window.location.hash}:${user.id}`} role="seller" targetOrderId={window.location.hash.split("/")[1]} /> : <p>Sign in to your seller account to confirm orders.</p>}
                </section>}
                {page === "AdminApprovals" && <section className="account-detail-page profile-saved-theme">
                    <button type="button" className="profile-section-button account-detail-back" onClick={() => goBack("notifications")}>← Back</button>
                    {loading ? <p role="status">Loading approvals…</p> : user?.role === "admin" ? <AdminPanel key={`${window.location.hash}:${user.id}`} initialTab="approvals" targetKind={window.location.hash.split("/")[1]} targetId={window.location.hash.split("/")[2]} /> : <p>Sign in to your administrator account to review approvals.</p>}
                </section>}
                {page === "Notifications" && <Notifications user={user} {...activity} />}
                {page === "Home" && (
                    <Home
                        hasUnseenNotifications={activity.hasUnseenNotifications}
                        posts={allPosts}
                        listings={allListings}
                        listingsLoading={publicListingsLoading}
                        listingsError={publicListingsError}
                        onOpenPost={(id) =>
                            openPost(id, "home")
                        }
                        onOpenSeller={openSeller}
                    />
                )}
                {page === "Explore" &&
                    (selectedPost?.type === "listing" ? (
                        <ProductDetail
                            key={`${selectedPost.id}:${user?.id || "guest"}`}
                            product={selectedPost}
                            user={user}
                            viewerId={user?.id}
                            products={allListings}
                            backLabel="Back"
                            onBack={() =>
                                goBack(
                                    linkedEventDetails ||
                                        profileListingReturn ||
                                        postSource
                                )
                            }
                            onOpenProduct={(id) =>
                                openPost(id, postSource)
                            }
                            onOpenSeller={openSeller}
                            onOpenTag={openTag}
                            onAddToCart={addToCart}
                            onViewCart={() => {
                                window.location.hash = "cart";
                            }}
                            onMessageUser={(username) => {
                                window.location.hash = `profile/messages/${encodeURIComponent(username.replace(/^@/, ""))}?from=post&source=${postSource}`;
                            }}
                        />
                    ) : selectedPost ? (
                        <PostDetail
                            key={selectedPost.id}
                            post={selectedPost}
                            user={user}
                            eventListings={myListings}
                            joinedEventIds={joinedEventIds}
                            onJoinEvent={joinEvent}
                            onLeaveEvent={leaveEvent}
                            eventDetailsBackLabel="Back"
                            onEventUpdated={(post) =>
                                setPublishedPosts((current) =>
                                    current.map((item) =>
                                        item.id ===
                                        `post-${post.id}`
                                            ? asExplorePost(
                                                  post
                                              )
                                            : item
                                    )
                                )
                            }
                            eventDetailsOpen={
                                eventDetailsOpen &&
                                selectedPost.is_event
                            }
                            onOpenEventDetails={(id) => {
                                const query =
                                    window.location.hash.split(
                                        "?"
                                    )[1];
                                window.location.hash = `explore/${id}/event-details${query ? `?${query}` : ""}`;
                            }}
                            backLabel="Back"
                            onBack={() =>
                                goBack(
                                    (eventDetailsOpen &&
                                        eventBackTarget) ||
                                        linkedEventDetails ||
                                        profileFeedReturn
                                )
                            }
                            profileFeed={profileFeedPosts}
                            profileFeedUser={profileFeedUser}
                            canReply={Boolean(
                                user?.sellerVerified
                            )}
                            onMessageUser={(username) => {
                                window.location.hash = `profile/messages/${encodeURIComponent(username.replace(/^@/, ""))}?from=post&source=${postSource}`;
                            }}
                            onOpenPost={(id) =>
                                openPost(id, postSource)
                            }
                            onOpenEventPost={(id) => {
                                const query =
                                    new URLSearchParams({
                                        eventReturn:
                                            window.location.hash
                                    });
                                window.location.hash = `explore/${id}?${query}`;
                            }}
                            onBackFromEventDetails={() =>
                                goBack(
                                    eventBackTarget || "explore"
                                )
                            }
                            onOpenSeller={openSeller}
                            onOpenTag={openTag}
                            relatedPosts={allPosts}
                        />
                    ) : (
                        <ExplorePage
                            posts={orderedExplorePosts}
                            user={user}
                            onOpenPost={openPost}
                            onOpenSeller={openSeller}
                        />
                    ))}
                {page === "Tag" && selectedTag && (
                    <TagPage
                        key={selectedTag.toLowerCase()}
                        tag={selectedTag}
                        posts={[...allPosts, ...publicListings]}
                        viewerId={user?.id}
                        onBack={() => goBack("explore")}
                        onOpenPost={openPost}
                        onOpenSeller={openSeller}
                    />
                )}
                {page === "Seller" && selectedSeller && (
                    <SellerProfilePage
                        key={selectedSeller}
                        seller={selectedSeller}
                        posts={[
                            ...visiblePublishedPosts,
                            ...allListings.filter(
                                (item, index) =>
                                    allListings.findIndex(
                                        (listing) =>
                                            listing.id ===
                                            item.id
                                    ) === index
                            )
                        ]}
                        initialTab={
                            new URLSearchParams(
                                window.location.hash.split(
                                    "?"
                                )[1]
                            ).get("tab") === "listings"
                                ? "Listings"
                                : "Posts"
                        }
                        canMessage={Boolean(user)}
                        canFollow={Boolean(user)}
                        viewerId={user?.id}
                        onOpenPost={(id) => {
                            window.location.hash = `explore/${id}?from=profile&profile=${encodeURIComponent(selectedSeller.slice(1))}`;
                        }}
                        onOpenListing={(id) => {
                            const query = new URLSearchParams({
                                from: "profile",
                                profile:
                                    selectedSeller.slice(1),
                                source: postSource
                            });
                            window.location.hash = `explore/${id}?${query}`;
                        }}
                        onOpenSeller={openSeller}
                        backLabel="Back"
                        onBack={() => goBack(postSource)}
                        onMessageSeller={() => {
                            const username =
                                selectedSeller.replace(
                                    /^@/,
                                    ""
                                );
                            const source =
                                postSource === "home"
                                    ? "home"
                                    : "explore";

                            window.location.hash = `profile/messages/${encodeURIComponent(username)}?from=seller&source=${source}`;
                        }}
                    />
                )}
                {page === "Map" && <MapPage />}
                {page === "Calendar" && (
                    <CalendarPage key={user?.id || "guest"} user={user} />
                )}
                {page === "Profile" && !loading && (
                    <Profile
                        key={`${user?.id ?? "guest"}:${messageRecipient ?? "profile"}`}
                        user={user}
                        posts={publishedPosts}
                        myListings={myListings}
                        onOpenListing={(id) => openPost(String(id).startsWith("listing-") ? id : `listing-${id}`, "profile")}
                        setMyListings={setMyListings}
                        postsError={postsError}
                        onPublished={(post) => {
                            setPublishedPosts((current) => [
                                asExplorePost(post),
                                ...current.filter(
                                    (item) =>
                                        item.id !==
                                        `post-${post.id}`
                                )
                            ]);
                            setPostsError("");
                        }}
                        onPostUpdated={(post) => {
                            const updatedPost =
                                asExplorePost(post);

                            setPublishedPosts((current) => [
                                updatedPost,
                                ...current.filter((item) => item.id !== updatedPost.id)
                            ]);
                        }}
                        onPostDeleted={(postId) => {
                            setPublishedPosts((current) =>
                                current.filter(
                                    (item) =>
                                        item.id !==
                                            `post-${postId}` &&
                                        item.id !== postId
                                )
                            );
                        }}
                        sellerVerified={user?.sellerVerified}
                        initialConversation={
                            user ? messageRecipient : null
                        }
                        joinedEvents={joinedEvents}
                        hostedEvents={hostedEvents}
                        onLeaveEvent={leaveEvent}
                        onOpenEvent={(id) =>
                            openEvent(id, "profile")
                        }
                        cartCount={cartCount}
                        onOpenCart={() => {
                            window.location.hash = "cart";
                        }}
                    />
                )}
                {page === "Login" &&
                    (loading ? (
                        null
                    ) : (
                        <Login />
                    ))}
            </main>
            <nav
                className="bottom-nav"
                aria-label="Main navigation">
                {pages.map((item) => (
                    <a
                        key={item}
                        href={`#${item.toLowerCase()}`}
                        onClick={() => {
                            if (
                                item !== "Explore" &&
                                exploreSession.current
                            ) {
                                setExploreShuffleSeed(
                                    Math.random()
                                );
                                exploreSession.current = false;
                            } else if (item === "Explore")
                                exploreSession.current = true;
                            setPage(item);
                            setSelectedPostId(null);
                        }}
                        aria-label={item}
                        aria-current={
                            page === item ? "page" : undefined
                        }>
                        <Icon name={item} theme={theme} />
                        {item === "Home" && activity.hasUnseenNotifications && <span className="nav-unread-dot" role="status" aria-label="New notifications" />}
                        {item === "Profile" && activity.unreadMessages > 0 && <span className="nav-unread-dot" role="status" aria-label="Unread messages" />}
                    </a>
                ))}
            </nav>
        </div>
    );
}
export default App;
