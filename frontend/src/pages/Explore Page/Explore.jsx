import MediaCarousel from "../../components/MediaCarousel";
import ImageLightbox from "../../components/ImageLightbox";
import PublicAppointments from "../PublicAppointments";
import AdminPostPin from "../../components/AdminPostPin";
import { useNavigationView } from "../../services/useNavigationView";
import SalePrice from "../../components/SalePrice";
import SaveButton from "../../components/SaveButton";
import { api } from "../../services/api";
import { requestLogin } from "../../services/loginFlow";
import { useEffect, useState } from "react";
import "./Explore.css";

import { isAdminPostPinned, postTags } from "./exploreData";
import { useFollows } from "../../services/useFollows";
import { useTagFollow } from "../../services/useTagFollow";
import EventManager from "../EventManager";
import PostComments from "../PostComments";
import { formatScheduledTime } from "../../services/dateTime";

import { eventStatusAt } from "../../services/eventStatus";
import { usePostMediaUrl } from "../../services/usePostMediaUrl";
import { getPublicListings } from "../../services/listingApi";

function PostMediaAsset({ url, video = false, label, controls = false, expandable = false }) {
    const src = usePostMediaUrl(url);
    const [expanded, setExpanded] = useState(false);
    return video ? (
        <video className="seller-post-photo" src={src} aria-label={label} controls={controls} playsInline />
    ) : (
        <>{expandable ? <button type="button" className="post-photo-expand" onClick={() => setExpanded(true)} aria-label={`View full photo: ${label || "Post photo"}`}><img className="seller-post-photo" src={src} alt={label || "Post photo"} /></button> : <img className="seller-post-photo" src={src} alt={label || "Post photo"} />}{expanded && <ImageLightbox src={src} alt={label || "Post photo"} onClose={() => setExpanded(false)} />}</>
    );
}

const mentionPattern = /(^|\s)(@[a-z0-9._-]+)/gi;

function MentionText({ children, onOpenSeller }) {
    if (!onOpenSeller || typeof children !== "string")
        return children;
    return children.split(mentionPattern).map((part, index) =>
        part?.startsWith("@") ? (
            <button
                className="explore-mention"
                key={`${part}-${index}`}
                type="button"
                onClick={(event) => {
                    event.stopPropagation();
                    onOpenSeller(part);
                }}>
                {part}
            </button>
        ) : (
            part
        )
    );
}

const normalizedUsername = (username = "") =>
    username.startsWith("@") ? username : `@${username}`;

const postAuthorUsernames = (post) => {
    const usernames = Array.isArray(post.collaborators)
        ? post.collaborators
              .map(normalizedUsername)
              .filter(Boolean)
        : [];
    const profileUsernames = Array.isArray(
        post.collaborator_profiles
    )
        ? post.collaborator_profiles
              .map((profile) => profile.username)
              .filter(Boolean)
              .map(normalizedUsername)
        : [];
    const creator = normalizedUsername(
        post.creator || post.creator_profile?.username || ""
    );
    const authors = usernames.length > 1
        ? usernames
        : [...new Set([creator, ...profileUsernames].filter(Boolean))];
    return [...new Set(authors)];
};

const postAuthors = (post) => {
    const usernames = postAuthorUsernames(post);
    const profiles = [
        ...(Array.isArray(post.collaborator_profiles)
            ? post.collaborator_profiles
            : []),
        ...(post.creator_profile ? [post.creator_profile] : [])
    ];
    const profileByUsername = new Map(
        profiles.map((profile) => [
            normalizedUsername(profile.username).toLowerCase(),
            profile
        ])
    );

    return usernames.map((username) => {
        const normalized = normalizedUsername(username);
        return {
            ...profileByUsername.get(normalized.toLowerCase()),
            username: normalized
        };
    });
};

function AuthorAvatar({ author }) {
    return (
        <span className="explore-avatar" aria-hidden="true">
            {author.image ? (
                <img src={author.image} alt="" />
            ) : (
                author.username
                    .replace("@", "")
                    .slice(0, 2)
                    .toUpperCase()
            )}
        </span>
    );
}

function CreatorLink({ creator, profile, onOpenSeller }) {
    const creatorLengthClass =
        creator.length > 15
            ? " explore-creator-extra-long"
            : creator.length > 12
              ? " explore-creator-long"
              : "";

    return (
        <button
            type="button"
            className="explore-creator-link"
            onClick={(event) => {
                event.stopPropagation();
                onOpenSeller(creator);
            }}
            onKeyDown={(event) => event.stopPropagation()}>
            <AuthorAvatar
                author={profile || { username: creator }}
            />
            <span
                className={`explore-creator${creatorLengthClass}`}>
                {creator}
            </span>
        </button>
    );
}

function PinIcon() {
    return (
        <svg
            className="admin-pin-icon"
            viewBox="0 0 24 24"
            aria-hidden="true">
            <path
                d="M8 3h8l-1 6 3 3v2H6v-2l3-3-1-6Zm4 11v7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

function PostAuthors({ post, onOpenSeller, expanded = false }) {
    const authors = postAuthors(post);
    const isCollaboration = authors.length > 1;

    if (!isCollaboration) {
        return (
            <CreatorLink
                creator={authors[0].username}
                profile={authors[0]}
                onOpenSeller={onOpenSeller}
            />
        );
    }

    return (
        <div
            className={`explore-authors${expanded ? " explore-authors-expanded" : ""}`}>
            <div className="explore-avatar-stack">
                {authors.slice(0, 3).map((author) => (
                    <button
                        className="explore-avatar"
                        key={author.username}
                        type="button"
                        aria-label={`Open ${author.username}'s profile`}
                        onClick={(event) => {
                            event.stopPropagation();
                            onOpenSeller(author.username);
                        }}>
                        {author.image ? (
                            <img src={author.image} alt="" />
                        ) : (
                            author.username
                                .replace("@", "")
                                .slice(0, 2)
                                .toUpperCase()
                        )}
                    </button>
                ))}
            </div>
            {expanded ? (
                <div className="explore-collaborator-names explore-collaborator-names-expanded" title={authors.map((author) => author.username).join(", ")}>
                    {authors.map((author, index) => (
                        <button type="button" key={author.username} onClick={(event) => { event.stopPropagation(); onOpenSeller(author.username); }}>
                            {author.username}{index < authors.length - 1 ? " · " : ""}
                        </button>
                    ))}
                </div>
            ) : null}
            {expanded ? (
                <details className="explore-collaborators">
                    <summary aria-label="Show collaboration participants">
                        {authors.length} collaborators
                    </summary>
                    <div>
                        {authors.map((author) => (
                            <button
                                key={author.username}
                                type="button"
                                onClick={() =>
                                    onOpenSeller(
                                        author.username
                                    )
                                }>
                                <AuthorAvatar author={author} />
                                <span className="explore-collaborator-identity">
                                    <strong>
                                        {author.username}
                                    </strong>
                                    {author.name && (
                                        <small>
                                            {author.name}
                                        </small>
                                    )}
                                </span>
                            </button>
                        ))}
                    </div>
                </details>
            ) : (
                <div
                    className="explore-collaborator-names"
                    title={authors
                        .map((author) => author.username)
                        .join(", ")}>
                    {authors.map((author, index) => (
                        <button
                            type="button"
                            key={author.username}
                            onClick={(event) => {
                                event.stopPropagation();
                                onOpenSeller(author.username);
                            }}>
                            {author.username}
                            {index < authors.length - 1
                                ? " · "
                                : ""}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

const displayNameFromUsername = (username) =>
    username
        .replace(/^@/, "")
        .split(/[._-]/)
        .map(
            (part) =>
                part.charAt(0).toUpperCase() + part.slice(1)
        )
        .join(" ");

const newestFirst = (items) =>
    [...items].sort((a, b) => {
        const timeDifference =
            new Date(b.created_at || 0) -
            new Date(a.created_at || 0);
        return (
            timeDifference ||
            String(b.id).localeCompare(
                String(a.id),
                undefined,
                { numeric: true }
            )
        );
    });

const toExploreCardPost = (post) => ({
    ...post,
    id:
        post.seller_id && !String(post.id).startsWith("post-")
            ? `post-${post.id}`
            : post.id,
    type:
        post.type ||
        post.post_type ||
        (post.image ? "image" : "text"),
    tags: post.tags || ["Campus makers"],
    layout: post.layout || "standard",
    tone: post.tone || "peach"
});

function CreatorResult({ creator, onOpenSeller }) {
    return (
        <button
            className="explore-creator-result"
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onOpenSeller(creator.username)}>
            <span
                className="explore-creator-result-avatar"
                aria-hidden="true">
                {creator.image ? (
                    <img src={creator.image} alt="" />
                ) : (
                    creator.username.slice(1, 3).toUpperCase()
                )}
            </span>
            <span>
                <strong>{creator.username}</strong>
                {creator.name && <small>{creator.name}</small>}
            </span>
        </button>
    );
}

function PostResults({
    posts,
    onOpenPost,
    onOpenSeller,
    emptyMessage
}) {
    if (!posts.length)
        return (
            <div className="explore-empty">{emptyMessage}</div>
        );

    const columns = [[], [], []];
    posts.forEach((post, index) =>
        columns[index % columns.length].push(post)
    );
    return (
        <div className="explore-search-masonry">
            {columns.map((column, index) => (
                <div
                    className="explore-search-column"
                    key={index}>
                    {column.map((post) => (
                        <PostCard
                            key={post.id}
                            post={post}
                            onOpenPost={onOpenPost}
                            onOpenSeller={onOpenSeller}
                        />
                    ))}
                </div>
            ))}
        </div>
    );
}

export function TagPage({
    tag,
    posts,
    viewerId,
    onBack,
    onOpenPost,
    onOpenSeller
}) {
    const [signInPromptOpen, setSignInPromptOpen] =
        useState(false);
    const taggedPosts = posts.filter((post) =>
        postTags(post).some(
            (postTag) =>
                postTag.toLowerCase() === tag.toLowerCase()
        )
    );
    const { isFollowing, busy, error, toggleFollow } =
        useTagFollow(tag, viewerId);

    return (
        <section
            className="tag-page"
            aria-labelledby="tag-page-title">
            <button
                type="button"
                className="explore-back"
                onClick={onBack}>
                ← Back
            </button>
            <header className="tag-page-header">
                <div>
                    <p className="tag-page-eyebrow">Tag</p>
                    <h2 id="tag-page-title">#{tag}</h2>
                    <p>
                        {taggedPosts.length}{" "}
                        {taggedPosts.length === 1
                            ? "post"
                            : "posts"}
                    </p>
                </div>
                <button
                    type="button"
                    className={`tag-follow-button${isFollowing ? " is-following" : ""}`}
                    disabled={busy}
                    onClick={() => {
                        if (!viewerId) {
                            setSignInPromptOpen(true);
                            return;
                        }
                        toggleFollow();
                    }}>
                    {busy
                        ? "Saving…"
                        : isFollowing
                          ? "Following"
                          : "Follow"}
                </button>
            </header>
            {error && (
                <p className="tag-follow-error" role="alert">
                    {error}
                </p>
            )}
            <PostResults
                posts={taggedPosts}
                onOpenPost={onOpenPost}
                onOpenSeller={onOpenSeller}
                emptyMessage={`No posts have been shared with #${tag} yet.`}
            />
            {signInPromptOpen && (
                <div
                    className="tag-sign-in-backdrop"
                    onClick={() => setSignInPromptOpen(false)}>
                    <section
                        className="tag-sign-in-prompt"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="tag-sign-in-title"
                        onClick={(event) =>
                            event.stopPropagation()
                        }>
                        <h3 id="tag-sign-in-title">
                            Sign in to follow tags
                        </h3>
                        <p>
                            Create an account or sign in to keep
                            track of #{tag}.
                        </p>
                        <button
                            type="button"
                            onClick={() =>
                                setSignInPromptOpen(false)
                            }>
                            Got it
                        </button>
                    </section>
                </div>
            )}
        </section>
    );
}

function TwoColumnPostGrid({
    posts,
    onOpenPost,
    onOpenSeller
}) {
    const columns = [[], []];
    posts.forEach((post, index) =>
        columns[index % 2].push(post)
    );
    return (
        <div className="explore-two-column-grid">
            {columns.map((column, index) => (
                <div className="explore-two-column" key={index}>
                    {column.map((post) => (
                        <PostCard
                            key={post.id}
                            post={post}
                            onOpenPost={onOpenPost}
                            onOpenSeller={onOpenSeller}
                        />
                    ))}
                </div>
            ))}
        </div>
    );
}

function EventStatusBadge({ post }) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = setInterval(
            () => setNow(Date.now()),
            1000
        );
        return () => clearInterval(timer);
    }, []);
    const status = eventStatusAt(post, now);
    const state =
        status === "Event Ended"
            ? "completed"
            : status === "Coming Back Soon"
              ? "break"
            : status === "In Progress"
              ? "current"
              : "upcoming";
    return (
        <span
            className={`event-status-badge event-status-${state}`}
            aria-live="polite">
            {status === "Event Ended" ? "Completed" : status}
        </span>
    );
}

export function PostCard({
    post,
    onOpenPost,
    onOpenSeller
}) {
    const isListing = post.type === "listing";
    const isEvent = Boolean(post.is_event);
    const isAdminPost = Boolean(
        (post.is_admin_post || post.announcement) &&
            isAdminPostPinned(post)
    );
    const openPost = () => onOpenPost(post.id);

    return (
        <article
            className={`explore-card ${post.layout} ${post.type}${isListing ? " explore-listing-card" : ""}${isAdminPost ? " explore-admin-card" : ""}`}
            role="link"
            tabIndex="0"
            onClick={openPost}
            onKeyDown={(event) => {
                if (event.target !== event.currentTarget)
                    return;
                if (
                    event.key === "Enter" ||
                    event.key === " "
                ) {
                    event.preventDefault();
                    openPost();
                }
            }}>
            <div className="explore-card-body">
                {post.moderationStatus === "pending" && !post.isDraft && (
                    <small className="explore-review-status">
                        Pending approval · visible to collaborators
                    </small>
                )}
                {isAdminPost ? (
                    <>
                        <div className="admin-card-bar">
                            <PinIcon />
                            <strong>
                                {post.admin_title || "Pinned post"}
                            </strong>
                        </div>
                        <PostAuthors
                            post={post}
                            onOpenSeller={onOpenSeller}
                        />
                    </>
                ) : isEvent ? (
                    <>
                        <div className="event-card-bar">
                            <span
                                className="event-indicator"
                                role="img"
                                aria-label="Event"
                                title="Event">
                                !
                            </span>
                            <strong>
                                {post.event_title || "Event"}
                            </strong>
                        </div>
                        <PostAuthors
                            post={post}
                            onOpenSeller={onOpenSeller}
                        />
                    </>
                ) : (
                    <PostAuthors
                        post={post}
                        onOpenSeller={onOpenSeller}
                    />
                )}
                {post.media?.length ? (
                    <MediaCarousel
                        items={post.media}
                        caption={post.caption}
                        showNavigation={false}
                    />
                ) : post.type !== "text" ? (
                    <div className="explore-media-button">
                        <span
                            className={`explore-visual ${post.tone}`}
                            role="img"
                            aria-label={
                                post.image
                                    ? post.caption
                                    : `${post.type} placeholder`
                            }>
                            {post.image &&
                            post.type === "video" ? (
                                <PostMediaAsset url={post.image} video label={post.caption} controls />
                            ) : post.image ? (
                                <PostMediaAsset url={post.image} label={post.caption} />
                            ) : post.type === "video" ? (
                                <span
                                    className="explore-play"
                                    aria-label="Play video">
                                    {"\u25b6"}
                                </span>
                            ) : (
                                <span className="explore-placeholder-label">
                                    Photo
                                </span>
                            )}
                        </span>
                    </div>
                ) : (
                    <p className="explore-caption preview">
                        <MentionText>
                            {post.caption}
                        </MentionText>
                    </p>
                )}
                {isListing && (
                    <div className="explore-listing-info">
                        <h2>{post.name}</h2>
                        <span>${post.price.toFixed(2)}</span>
                        <SalePrice item={post} />
                        {post.availability && (
                            <p className="event-listing-label">
                                {
                                    {
                                        event: "Available at event",
                                        preorder:
                                            "Available for preorder",
                                        both: "At event and for preorder"
                                    }[post.availability]
                                }
                            </p>
                        )}
                    </div>
                )}
            </div>
        </article>
    );
}

export function ExplorePage({
    posts,
    onOpenPost,
    onOpenSeller
}) {
    const [query, setQuery] = useState("");
    const [submittedQuery, setSubmittedQuery] = useState("");
    const [searchedListings, setSearchedListings] = useState([]);
    const [searchFocused, setSearchFocused] = useState(false);
    const [searchTab, setSearchTab] = useState("creators");
    const [profiles, setProfiles] = useState([]);
    const [filterOpen, setFilterOpen] = useState(false);
    const [activeFilter, setActiveFilter] =
        useState("All posts");
    useEffect(() => {
        const term = query.trim();
        if (!term) {
            setProfiles([]);
            return undefined;
        }
        let active = true;
        const timer = window.setTimeout(() => {
            api(`/users?search=${encodeURIComponent(term)}&limit=8`)
                .then((result) => {
                    if (!active) return;
                    const rows = Array.isArray(result)
                        ? result
                        : result?.data || [];
                    setProfiles(rows.map((profile) => ({
                        ...profile,
                        username: `@${profile.username}`
                    })));
                })
                .catch(() => {
                    if (active) setProfiles([]);
                });
        }, 180);
        return () => {
            active = false;
            window.clearTimeout(timer);
        };
    }, [query]);

    const fallbackCreators = [
        ...[...new Set(posts.flatMap(postAuthorUsernames))].map(
            (username) => ({
                username,
                name: displayNameFromUsername(username),
                image: ""
            })
        )
    ];
    const creators = [
        ...new Map(
            [...fallbackCreators, ...profiles].map(
                (creator) => [
                    creator.username.toLowerCase(),
                    creator
                ]
            )
        ).values()
    ];
    const normalizedQuery = query.trim().toLowerCase();
    const normalizedSubmittedQuery = submittedQuery
        .trim()
        .toLowerCase();
    useEffect(() => {
        if (!normalizedSubmittedQuery) {
            setSearchedListings([]);
            return;
        }
        let active = true;
        getPublicListings(normalizedSubmittedQuery)
            .then((listings) => { if (active) setSearchedListings(listings); })
            .catch(() => { if (active) setSearchedListings([]); });
        return () => { active = false; };
    }, [normalizedSubmittedQuery]);
    const creatorMatches = (term) =>
        creators.filter(
            ({ username, name }) =>
                username.toLowerCase().includes(term) ||
                name?.toLowerCase().includes(term)
        );
    const matchingCreators = normalizedQuery
        ? creatorMatches(normalizedQuery)
        : [];
    const submittedCreators = normalizedSubmittedQuery
        ? creatorMatches(normalizedSubmittedQuery)
        : [];
    const searchPosts = [
        ...posts,
        ...searchedListings.filter((listing) => !posts.some((post) => post.id === listing.id))
    ];
    const filteredPosts = searchPosts.filter(
        (post) =>
            `${post.creator} ${post.name || ""} ${post.caption || ""} ${post.category || ""} ${post.color || ""} ${post.description || ""} ${postTags(post).join(" ")}`
                .toLowerCase()
                .includes(normalizedSubmittedQuery) &&
            (activeFilter === "All posts" ||
                (activeFilter === "Photos" &&
                    post.type === "image") ||
                (activeFilter === "Videos" &&
                    post.type === "video") ||
                (activeFilter === "Text" &&
                    post.type === "text") ||
                (activeFilter === "Events" && post.is_event) ||
                (activeFilter === "Products" &&
                    post.type === "listing"))
    );
    const pinnedPosts = filteredPosts.filter(isAdminPostPinned);
    const regularPosts = filteredPosts.filter(
        (post) => !isAdminPostPinned(post)
    );
    const renderPostResults = (emptyMessage) =>
        !filteredPosts.length ? (
            <div className="explore-empty">{emptyMessage}</div>
        ) : (
            <PostResults
                posts={[...pinnedPosts, ...regularPosts]}
                onOpenPost={onOpenPost}
                onOpenSeller={onOpenSeller}
                emptyMessage={emptyMessage}
            />
        );
    return (
        <div className="explore-page">
            <form
                className="explore-search-wrap"
                onSubmit={(event) => {
                    event.preventDefault();
                    setSubmittedQuery(query);
                    setSearchTab("posts");
                    setSearchFocused(false);
                }}>
                <label className="explore-search">
                    <span aria-hidden="true">⌕</span>
                    <input
                        type="search"
                        placeholder="Search creators, projects, and ideas"
                        value={query}
                        onFocus={() => setSearchFocused(true)}
                        onChange={(event) => {
                            setQuery(event.target.value);
                            setSubmittedQuery("");
                        }}
                    />
                </label>
                {searchFocused && normalizedQuery && (
                    <div className="explore-creator-suggestions">
                        {matchingCreators
                            .slice(0, 5)
                            .map((creator) => (
                                <CreatorResult
                                    creator={creator}
                                    key={creator.username}
                                    onOpenSeller={onOpenSeller}
                                />
                            ))}
                        {!matchingCreators.length && (
                            <p>No matching creators.</p>
                        )}
                    </div>
                )}
            </form>
            {normalizedSubmittedQuery ? (
                <section className="explore-search-results">
                    <div
                        className="explore-search-tabs"
                        role="tablist"
                        aria-label="Search results">
                        <button
                            role="tab"
                            aria-selected={
                                searchTab === "creators"
                            }
                            onClick={() =>
                                setSearchTab("creators")
                            }>
                            Creators ({submittedCreators.length}
                            )
                        </button>
                        <button
                            role="tab"
                            aria-selected={
                                searchTab === "posts"
                            }
                            onClick={() =>
                                setSearchTab("posts")
                            }>
                            Posts &amp; Products (
                            {filteredPosts.length})
                        </button>
                    </div>
                    {searchTab === "creators" ? (
                        submittedCreators.length ? (
                            <div className="explore-creator-results">
                                {submittedCreators.map(
                                    (creator) => (
                                        <CreatorResult
                                            creator={creator}
                                            key={
                                                creator.username
                                            }
                                            onOpenSeller={
                                                onOpenSeller
                                            }
                                        />
                                    )
                                )}
                            </div>
                        ) : (
                            <div className="explore-empty">
                                No creators match “
                                {submittedQuery}”.
                            </div>
                        )
                    ) : (
                        <>
                            <div className="explore-filter-row">
                                <button
                                    className="explore-filter-button"
                                    aria-expanded={filterOpen}
                                    onClick={() =>
                                        setFilterOpen(
                                            !filterOpen
                                        )
                                    }>
                                    Filter
                                </button>
                            </div>
                            {filterOpen && (
                                <div className="explore-filter-panel">
                                    {[
                                        "All posts",
                                        "Photos",
                                        "Videos",
                                        "Text",
                                        "Events",
                                        "Products"
                                    ].map((filter) => (
                                        <button
                                            className={`explore-filter-option${activeFilter === filter ? " selected" : ""}`}
                                            key={filter}
                                            onClick={() =>
                                                setActiveFilter(
                                                    filter
                                                )
                                            }>
                                            {filter}
                                        </button>
                                    ))}
                                </div>
                            )}
                            {renderPostResults(
                                "No posts or products match your search."
                            )}
                        </>
                    )}
                </section>
            ) : (
                <>
                    <div className="explore-filter-row">
                        <button
                            className="explore-filter-button"
                            aria-expanded={filterOpen}
                            onClick={() =>
                                setFilterOpen(!filterOpen)
                            }>
                            Filter
                        </button>
                    </div>
                    {filterOpen && (
                        <div className="explore-filter-panel">
                            {[
                                "All posts",
                                "Photos",
                                "Videos",
                                "Text",
                                "Events",
                                "Products"
                            ].map((filter) => (
                                <button
                                    className={`explore-filter-option${activeFilter === filter ? " selected" : ""}`}
                                    key={filter}
                                    onClick={() =>
                                        setActiveFilter(filter)
                                    }>
                                    {filter}
                                </button>
                            ))}
                        </div>
                    )}
                    {renderPostResults(
                        "No posts match your search."
                    )}
                </>
            )}
        </div>
    );
}

export function PostDetail({
    post,
    backLabel = "Back to Explore",
    onBack,
    onOpenPost,
    onOpenSeller,
    onOpenTag,
    profileFeed = null,
    profileFeedUser = null,
    embedded = false,
    canReply = false,
    onMessageUser,
    relatedPosts = [],
    eventDetailsOpen = false,
    onOpenEventDetails,
    onOpenEventPost,
    onBackFromEventDetails,
    user,
    eventListings = [],
    onEventUpdated,
    joinedEventIds = [],
    onJoinEvent,
    onLeaveEvent,
    eventDetailsBackLabel = "Back to Explore"
}) {
    const [liked, setLiked] = useState(Boolean(post.likedByMe)),
        [likeCount, setLikeCount] = useState(
            post.seller_id
                ? post.likeCount || 0
                : 18 + post.id * 3
        ),
        [commentCount, setCommentCount] = useState(
            post.seller_id ? 0 : 4
        ),
        [eventTab, setEventTab] = useState("posts");
    const linkedEventListings = Array.isArray(
        post.event_listings
    )
        ? post.event_listings
        : [];
    const eventSlots = Array.isArray(post.event_slots)
        ? post.event_slots
        : [];
    const eventPosts = relatedPosts.filter((item) =>
        (post.event_posts || [])
            .map((id) => String(id).replace(/^post-/, ""))
            .includes(String(item.id).replace(/^post-/, ""))
    );
    const currentUsername = `@${user?.username || user?.email?.split("@")[0] || ""}`.toLowerCase();
    const canManageEvent = Boolean(
        post.seller_id &&
        user?.sellerVerified &&
        (String(post.seller_id) === String(user.id) ||
            (post.collaborator_profiles || []).some(
                (profile) => String(profile.id) === String(user.id)
            ) ||
            (post.collaborators || []).some(
                (name) => name.toLowerCase() === currentUsername
            ))
    );
    const eventTabs = [
        { id: "posts", label: "Posts", visible: true },
        {
            id: "listings",
            label: "Listings",
            visible:
                Boolean(post.event_include_listings) ||
                linkedEventListings.length > 0
        },
        {
            id: "appointments",
            label: "Appointments",
            visible:
                Boolean(post.event_include_appointments) ||
                eventSlots.length > 0 ||
                (post.event_appointment_slots || []).length > 0
        }
    ].filter((tab) => tab.visible);
    const currentEventTab = eventTabs.some(
        (tab) => tab.id === eventTab
    )
        ? eventTab
        : "posts";
    const suggestions = relatedPosts
        .filter((item) => item.id !== post.id)
        .map((item) => ({
            item,
            score:
                postTags(item).filter((tag) =>
                    postTags(post).includes(tag)
                ).length *
                    2 +
                Number(item.type === post.type)
        }))
        .sort(
            (a, b) => b.score - a.score || a.item.id - b.item.id
        )
        .slice(0, 4)
        .map(({ item }) => item);
    const profileFeedPosts = profileFeed
        ? newestFirst(
              profileFeed.filter((item) => item.id !== post.id)
          )
        : null;
    useEffect(() => {
        if (!profileFeed || embedded) return;
        document
            .getElementById(`profile-post-${post.id}`)
            ?.scrollIntoView({
                block: "start"
            });
    }, [embedded, post.id, profileFeed]);

    if (profileFeed && !embedded && !eventDetailsOpen) {
        return (
            <section className="explore-post-page explore-profile-full-feed">
                <button
                    type="button"
                    className="explore-back"
                    onClick={onBack}>
                    ← {backLabel}
                </button>
                {newestFirst(profileFeed).map((feedPost) => (
                    <PostDetail
                        embedded
                        key={feedPost.id}
                        post={feedPost}
                        onOpenPost={onOpenPost}
                        onOpenSeller={onOpenSeller}
                        onOpenTag={onOpenTag}
                        canReply={canReply}
                        onMessageUser={onMessageUser}
                        relatedPosts={relatedPosts}
                        onOpenEventDetails={onOpenEventDetails}
                        user={user}
                        eventListings={eventListings}
                        onEventUpdated={onEventUpdated}
                    />
                ))}
            </section>
        );
    }
    return (
        <section
            className={
                embedded
                    ? "explore-profile-full-card"
                    : "explore-post-page"
            }
            id={
                embedded ? `profile-post-${post.id}` : undefined
            }>
            {!embedded && (
                <button
                    type="button"
                    className="explore-back"
                    onClick={
                        eventDetailsOpen
                            ? onBackFromEventDetails
                            : onBack
                    }>
                    ←{" "}
                    {eventDetailsOpen
                        ? eventDetailsBackLabel
                        : backLabel}
                </button>
            )}
            <article className="explore-post-detail">
                {(post.is_admin_post || post.announcement) &&
                    isAdminPostPinned(post) && (
                        <div className="admin-post-banner">
                            <span>ADMIN POST</span>
                            <h2>
                                <PinIcon />
                                {post.admin_title || "Pinned post"}
                            </h2>
                        </div>
                    )}
                {post.is_event && (
                    <div className="event-details-heading event-details-banner">
                        <h2>{post.event_title}</h2>
                        <p>
                            {post.event_location} ·{" "}
                            {formatScheduledTime(
                                post.event_starts_at,
                                post.event_time_zone
                            )}
                            {post.event_ends_at
                                ? ` – ${formatScheduledTime(post.event_ends_at, post.event_time_zone)}`
                                : ""}
                        </p>
                        <EventStatusBadge post={post} />
                        <EventManager
                            key={`${post.id}:status`}
                            post={post}
                            user={user}
                            onUpdated={onEventUpdated}
                            listings={eventListings}
                            activeTab="status"
                        />
                    </div>
                )}
                <PostAuthors
                    post={post}
                    onOpenSeller={onOpenSeller}
                    expanded
                />
                {post.moderationStatus === "pending" && (
                    <p className="explore-review-status">
                        Pending approval. This collaboration is visible to its participants while it is reviewed.
                    </p>
                )}
                {post.media?.length ? (
                    <MediaCarousel
                        items={post.media}
                        caption={post.caption}
                        allowExpand
                    />
                ) : post.type !== "text" ? (
                    <div
                        className={`explore-visual ${post.tone}`}
                        role="img">
                        {post.image && post.type === "video" ? (
                            <PostMediaAsset url={post.image} video label={post.caption} controls />
                        ) : post.image ? (
                            <PostMediaAsset url={post.image} label={post.caption} expandable />
                        ) : post.type === "video" ? (
                            <span
                                className="explore-play"
                                aria-label="Play video">
                                {"\u25b6"}
                            </span>
                        ) : (
                            <span className="explore-placeholder-label">
                                Photo
                            </span>
                        )}
                    </div>
                ) : (
                    <p className="explore-detail-text">
                        <MentionText
                            onOpenSeller={
                                post.type === "listing"
                                    ? null
                                    : onOpenSeller
                            }>
                            {post.caption}
                        </MentionText>
                    </p>
                )}
                <div className="explore-detail-body">
                    {post.type !== "text" && (
                        <p className="explore-caption">
                            <MentionText
                                onOpenSeller={
                                    post.type === "listing"
                                        ? null
                                        : onOpenSeller
                                }>
                                {post.caption}
                            </MentionText>
                        </p>
                    )}
                    <div className="explore-tag-list">
                        {postTags(post).map((tag) => (
                            <a
                                className="explore-tag explore-tag-link"
                                href={`#/tag/${encodeURIComponent(tag)}`}
                                key={tag}
                                aria-label={`View posts tagged ${tag}`}
                                onClick={(event) => {
                                    event.stopPropagation();
                                    // Keep existing app navigation for normal clicks.
                                    if (
                                        onOpenTag &&
                                        !event.metaKey &&
                                        !event.ctrlKey &&
                                        !event.shiftKey &&
                                        !event.altKey
                                    ) {
                                        event.preventDefault();
                                        onOpenTag(tag);
                                    }
                                }}>
                                #{tag}
                            </a>
                        ))}
                    </div>
                    <div className="explore-engagement">
                        <button
                            className={liked ? "is-liked" : ""}
                            aria-label={
                                liked ? "Unlike" : "Like"
                            }
                            onClick={async () => {
                                if (!user)
                                    return requestLogin(
                                        "like this post"
                                    );
                                if (!post.seller_id) return;
                                try {
                                    const saved = await api(
                                        `/posts/${String(post.id).replace(/^post-/, "")}/like`,
                                        {
                                            method: liked
                                                ? "DELETE"
                                                : "PUT"
                                        }
                                    );
                                    setLiked(saved.likedByMe);
                                    setLikeCount(
                                        saved.likeCount
                                    );
                                } catch (error) {
                                    window.alert(error.message);
                                }
                            }}>
                            <span className="explore-heart">
                                {liked ? "♥" : "♡"}
                            </span>
                            {likeCount}
                        </button>
                        <SaveButton
                            item={post}
                            viewerId={user?.id}
                        />
                        <AdminPostPin post={post} />
                        <span>{commentCount} comments</span>
                    </div>
                    {post.is_event && !eventDetailsOpen && (
                        <button
                            className="event-details-button"
                            type="button"
                            onClick={() =>
                                onOpenEventDetails?.(post.id)
                            }>
                            Event Details{" "}
                            <span aria-hidden="true">→</span>
                        </button>
                    )}
                    <PostComments
                        post={post}
                        user={user}
                        canReply={canReply}
                        onOpenSeller={onOpenSeller}
                        onMessageUser={onMessageUser}
                        onCountChange={setCommentCount}
                    />
                </div>
            </article>
            {eventDetailsOpen && (
                <section
                    className="event-details"
                    aria-label="Event Details">
                    {post.is_event && (
                        <div className="event-attendance-actions">
                            {user?.id &&
                            post.seller_id === user.id ? (
                                <span>Hosted by you</span>
                            ) : (
                                <button
                                    type="button"
                                    className="event-attendance-button"
                                    onClick={() => {
                                        if (
                                            joinedEventIds.includes(
                                                post.id
                                            )
                                        ) {
                                            onLeaveEvent?.(
                                                post.id
                                            );
                                        } else {
                                            onJoinEvent?.(
                                                post.id
                                            );
                                        }
                                    }}>
                                    {joinedEventIds.includes(
                                        post.id
                                    )
                                        ? "Leave Event"
                                        : "Join Event"}
                                </button>
                            )}

                            <p className="event-attendance-note">
                                Registration preview only —
                                saved in this browser.
                            </p>
                        </div>
                    )}

                    <div
                        className="event-tabs"
                        role="tablist"
                        aria-label="Event content">
                        {eventTabs.map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                role="tab"
                                aria-selected={
                                    currentEventTab === tab.id
                                }
                                onClick={() =>
                                    setEventTab(tab.id)
                                }>
                                {tab.label}
                            </button>
                        ))}
                    </div>
                    {currentEventTab === "posts" && (
                        <div className="event-tab-panel">
                            {canManageEvent && (
                                <EventManager
                                    key={`${post.id}:posts`}
                                    post={post}
                                    user={user}
                                    onUpdated={onEventUpdated}
                                    listings={eventListings}
                                    posts={relatedPosts}
                                    activeTab="posts"
                                />
                            )}
                            {eventPosts.length ? (
                                <TwoColumnPostGrid
                                    posts={eventPosts}
                                    onOpenPost={
                                        onOpenEventPost ||
                                        onOpenPost
                                    }
                                    onOpenSeller={onOpenSeller}
                                />
                            ) : (
                                <p>
                                    No promotion posts have been
                                    linked yet.
                                </p>
                            )}
                        </div>
                    )}
                    {currentEventTab === "listings" && (
                        <div className="event-tab-panel">
                            {canManageEvent && (
                                <EventManager
                                    key={`${post.id}:listings`}
                                    post={post}
                                    user={user}
                                    onUpdated={onEventUpdated}
                                    listings={eventListings}
                                    posts={relatedPosts}
                                    activeTab="listings"
                                />
                            )}
                            <TwoColumnPostGrid
                                posts={linkedEventListings.map(
                                    (item) => ({
                                        ...item,
                                        id: `listing-${item.id}`,
                                        type: "listing",
                                        creator:
                                            item.creator ||
                                            post.creator,
                                        caption: item.name,
                                        price:
                                            Number(
                                                item.price
                                            ) || 0,
                                        layout: "portrait",
                                        tone: "peach"
                                    })
                                )}
                                onOpenPost={
                                    onOpenEventPost ||
                                    onOpenPost
                                }
                                onOpenSeller={onOpenSeller}
                            />
                        </div>
                    )}
                    {currentEventTab === "appointments" && (
                        <div className="event-tab-panel event-slots">
                            {canManageEvent && (
                                <EventManager
                                    key={`${post.id}:appointments`}
                                    post={post}
                                    user={user}
                                    onUpdated={onEventUpdated}
                                    listings={eventListings}
                                    posts={relatedPosts}
                                    activeTab="appointments"
                                />
                            )}
                            {post.event_time_zone && (
                                <p className="event-slots-time-zone">
                                    Appointment slots are in{" "}
                                    {post.event_time_zone}.
                                </p>
                            )}
                            {!post.event_time_zone && (
                                <p className="event-slots-time-zone">
                                    The creator’s time zone is
                                    unavailable for these slots.
                                </p>
                            )}
                            {eventSlots.map((slot, index) => (
                                <div key={`${slot}-${index}`}>
                                    <span>Available</span>
                                    {slot}
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            )}
            {embedded ||
            eventDetailsOpen ? null : profileFeedPosts ? (
                <section
                    className="explore-profile-feed"
                    aria-label={`${profileFeedUser} posts`}>
                    {profileFeedPosts.map((item) => (
                        <PostCard
                            key={item.id}
                            post={item}
                            onOpenPost={onOpenPost}
                            onOpenSeller={onOpenSeller}
                        />
                    ))}
                </section>
            ) : (
                <section className="explore-suggestions">
                    <div className="explore-suggestions-heading">
                        <h2>Suggested posts</h2>
                        <span>{suggestions.length} posts</span>
                    </div>
                    <TwoColumnPostGrid
                        posts={suggestions}
                        onOpenPost={onOpenPost}
                        onOpenSeller={onOpenSeller}
                    />
                </section>
            )}
        </section>
    );
}

export function SellerProfilePage({
    seller,
    onBack,
    backLabel = "Back to Explore",
    onMessageSeller,
    canMessage = false,
    canFollow = false,
    viewerId,
    posts = [],
    onOpenPost,
    onOpenSeller,
    onOpenListing,
    initialTab = "Posts"
}) {
    const [profile, setProfile] = useState(null);
    const [profileLoading, setProfileLoading] = useState(true);
    const [activeTab, setActiveTab] = useNavigationView(
        `seller-tab-${seller}`,
        initialTab,
        true
    );
    const [messageNotice, setMessageNotice] = useState("");
    const username = seller.replace(/^@/, "");
    const follow = useFollows(profile?.id, viewerId);
    const isFollowing = follow.isFollowing;
    const profilePosts = newestFirst(
        posts.filter((post) =>
            postAuthorUsernames(post).includes(seller)
        )
    );

    useEffect(() => {
        let active = true;
        api(`/users/${encodeURIComponent(username)}`)
            .then((data) => {
                if (active) {
                    setProfile({
                        ...data,
                        seller_verified:
                            data.store?.verified &&
                            data.store?.active
                    });
                    setProfileLoading(false);
                }
            })
            .catch(() => {
                if (active) {
                    setProfile(null);
                    setProfileLoading(false);
                }
            });
        return () => {
            active = false;
        };
    }, [username]);

    const viewedProfile = profile;
    const isSeller = Boolean(viewedProfile?.seller_verified);
    const tabs = isSeller
        ? ["Posts", "Listings", "Appointments"]
        : [];
    const selectedTab = tabs.includes(activeTab)
        ? activeTab
        : tabs[0];
    const displayName =
        viewedProfile?.name || displayNameFromUsername(seller);
    const publicPosts = profilePosts.filter(
        (post) => post.type !== "listing"
    );
    const publicListings = profilePosts.filter(
        (post) => post.type === "listing"
    );
    const publicPostColumns = [
        publicPosts.filter((_, index) => index % 2 === 0),
        publicPosts.filter((_, index) => index % 2 === 1)
    ];
    const openMessage = () => {
        if (!canMessage) {
            setMessageNotice(
                "Sign in or create an account to message this user."
            );
            return;
        }
        onMessageSeller();
    };
    const toggleFollow = () => {
        if (!canFollow) {
            setMessageNotice(
                "Sign in or create an account to start following people."
            );
            return;
        }
        if (!profile?.id) {
            setMessageNotice(
                "This account could not be found."
            );
            return;
        }
        follow.toggleFollow();
    };

    if (profileLoading || !profile) {
        return (
            <section className="profile-page public-profile-page">
                <button
                    type="button"
                    className="explore-back"
                    onClick={onBack}>
                    ← {backLabel}
                </button>
                <p role="status">
                    {profileLoading
                        ? "Loading account..."
                        : "This account could not be found."}
                </p>
            </section>
        );
    }

    return (
        <section className="profile-page public-profile-page">
            <button
                type="button"
                className="explore-back"
                onClick={onBack}>
                ← {backLabel}
            </button>

            <div className="profile-toolbar">
                <div>
                    <span className="profile-eyebrow">
                        CAMPUS MAKERS
                    </span>
                    <h2>Profile</h2>
                </div>
                <div className="profile-toolbar-actions">
                    <button
                        type="button"
                        className="profile-icon-button"
                        aria-label={`Message ${displayName}`}
                        title={`Message ${displayName}`}
                        onClick={openMessage}>
                        {"\u2709"}
                    </button>
                </div>
            </div>
            {messageNotice && (
                <div className="profile-notice" role="status">
                    <span>{messageNotice}</span>
                    <button
                        type="button"
                        aria-label="Dismiss message"
                        onClick={() => setMessageNotice("")}>
                        ×
                    </button>
                </div>
            )}
            {follow.error && (
                <div className="profile-notice" role="alert">
                    {follow.error}
                </div>
            )}
            <div className="profile-header">
                <div className="profile-avatar public-profile-avatar">
                    {viewedProfile?.image ? (
                        <img src={viewedProfile.image} alt="" />
                    ) : (
                        seller.slice(1, 3).toUpperCase()
                    )}
                </div>
                <div
                    className={`profile-social-stats${isSeller ? "" : " buyer-profile-stats"}`}
                    aria-label="Profile statistics">
                    {isSeller && (
                        <div>
                            <strong>
                                {publicPosts.length}
                            </strong>
                            <span>Posts</span>
                        </div>
                    )}
                    <div>
                        <strong>
                            {follow.ready && !follow.error
                                ? follow.followingCount
                                : "—"}
                        </strong>
                        <span>Following</span>
                    </div>
                    <div>
                        <strong>
                            {follow.ready && !follow.error
                                ? follow.followerCount
                                : "—"}
                        </strong>
                        <span>Followers</span>
                    </div>
                </div>
            </div>
            <div className="profile-bio">
                <h3>{displayName}</h3>
                <p className="profile-username">{seller}</p>
                <p className="profile-description">
                    {isSeller
                        ? "Campus Maker sharing original work with the campus community."
                        : "Campus community member."}
                </p>
            </div>
            <button
                type="button"
                className={`public-profile-follow${isFollowing ? " is-following" : ""}`}
                aria-pressed={isFollowing}
                disabled={
                    follow.busy ||
                    (profile?.id &&
                        (!follow.ready ||
                            Boolean(follow.error))) ||
                    (profile?.id && profile.id === viewerId)
                }
                onClick={toggleFollow}>
                {profile?.id && profile.id === viewerId
                    ? "Your profile"
                    : isFollowing
                      ? "Following"
                      : "Follow"}
            </button>
            {isSeller && (
                <div
                    className="profile-tabs"
                    role="tablist"
                    aria-label={`${seller} profile sections`}>
                    {tabs.map((tab) => (
                        <button
                            key={tab}
                            type="button"
                            role="tab"
                            aria-pressed={selectedTab === tab}
                            onClick={() => setActiveTab(tab)}>
                            {tab === "Appointments" ? "Appt" : tab}
                        </button>
                    ))}
                </div>
            )}
            {isSeller &&
                (selectedTab === "Posts" ? (
                    publicPosts.length ? (
                        <div className="public-profile-posts">
                            {publicPostColumns.map(
                                (column, index) => (
                                    <div
                                        className="public-profile-post-column"
                                        key={index}>
                                        {column.map((post) => (
                                            <PostCard
                                                allowSave
                                                viewerId={
                                                    viewerId
                                                }
                                                key={post.id}
                                                post={toExploreCardPost(
                                                    post
                                                )}
                                                onOpenPost={
                                                    onOpenPost
                                                }
                                                onOpenSeller={
                                                    onOpenSeller
                                                }
                                            />
                                        ))}
                                    </div>
                                )
                            )}
                        </div>
                    ) : (
                        <div className="explore-empty">
                            No public posts yet.
                        </div>
                    )
                ) : selectedTab === "Listings" ? (
                    publicListings.length ? (
                        <section className="profile-listings">
                            <div className="profile-panel-heading">
                                <h3>Listings</h3>
                                <span className="profile-count">
                                    {publicListings.length}{" "}
                                    items
                                </span>
                            </div>
                            <div className="profile-listings-grid">
                                {publicListings.map(
                                    (listing) => (
                                        <article
                                            className="profile-listing-card public-profile-listing-link"
                                            key={listing.id}
                                            role="link"
                                            tabIndex={0}
                                            aria-label={`View ${listing.name}`}
                                            onClick={() =>
                                                onOpenListing(
                                                    listing.id
                                                )
                                            }
                                            onKeyDown={(
                                                event
                                            ) => {
                                                if (
                                                    event.target !==
                                                    event.currentTarget
                                                )
                                                    return;
                                                if (
                                                    event.key ===
                                                        "Enter" ||
                                                    event.key ===
                                                        " "
                                                ) {
                                                    event.preventDefault();
                                                    onOpenListing(
                                                        listing.id
                                                    );
                                                }
                                            }}>
                                            {listing.image && (
                                                <img
                                                    className="profile-listing-image"
                                                    src={
                                                        listing.image
                                                    }
                                                    alt=""
                                                />
                                            )}
                                            <SalePrice
                                                item={listing}
                                            />
                                            <SaveButton
                                                item={listing}
                                                viewerId={
                                                    viewerId
                                                }
                                            />
                                            <h4>
                                                {listing.name}
                                            </h4>
                                            <p>
                                                $
                                                {listing.price?.toFixed(
                                                    2
                                                )}
                                            </p>
                                        </article>
                                    )
                                )}
                            </div>
                        </section>
                    ) : (
                        <div className="explore-empty">
                            No public listings to display.
                        </div>
                    )
                ) : selectedTab === "Appointments" ? (
                    <PublicAppointments
                        key={username}
                        username={username}
                    />
                ) : (
                    <div className="explore-empty">
                        No public {selectedTab.toLowerCase()} to
                        display.
                    </div>
                ))}
        </section>
    );
}
