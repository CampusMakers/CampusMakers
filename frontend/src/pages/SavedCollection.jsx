import { PostCard } from "./Explore Page/Explore";
import { fromPost } from "../services/postsApi";
import { useEffect, useState } from "react";
import { api } from "../services/api";
import {
    savedItemKey,
    folderContains,
    matchesSavedFilter
} from "../services/savedCollections";
import BookmarkIcon from "../components/BookmarkIcon";
import CalendarFilter from "../components/CalendarFilter";
import DraftsDialog from "../components/DraftsDialog";
import "../components/SaveButton.css";
import "./SavedCollection.css";

const filters = [
    ["all", "All saved"],
    ["posts", "Posts"],
    ["listings", "Listings"],
    ["events", "Events"],
    ["text", "Text posts"]
];
function FolderIcon() {
    return (
        <svg
            viewBox="0 0 24 24"
            width="19"
            height="19"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true">
            <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3z" />
        </svg>
    );
}
export default function SavedCollection({ userId }) {
    const [items, setItems] = useState([]);
    const [folders, setFolders] = useState([]);
    const [activeFolder, setActiveFolder] = useState("all");
    const [filter, setFilter] = useState("all");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(null);
    const [folderError, setFolderError] = useState("");
    const [foldersLoading, setFoldersLoading] = useState(true);
    const [creating, setCreating] = useState(false);
    const [folderName, setFolderName] = useState("");
    const [folderBusy, setFolderBusy] = useState(false);
    useEffect(() => {
        let live = true;
        Promise.all([
            api("/saved-posts"),
            api("/saved-listings?limit=100")
        ])
            .then(([posts, listings]) => {
                if (live)
                    setItems([
                        ...posts.map((item) => ({
                            ...item,
                            kind: "posts"
                        })),
                        ...listings.map((item) => ({
                            ...item,
                            kind: "listings"
                        }))
                    ]);
            })
            .catch((failure) => {
                if (live) setError(failure.message);
            })
            .finally(() => {
                if (live) setLoading(false);
            });
        api("/saved-folders")
            .then((rows) => {
                if (live) setFolders(rows);
            })
            .catch(() => {
                if (live)
                    setFolderError(
                        "Folders could not be loaded. Your saved items are still available."
                    );
            })
            .finally(() => {
                if (live) setFoldersLoading(false);
            });
        return () => {
            live = false;
        };
    }, [userId]);
    const selectedFolder = folders.find(
        (folder) => String(folder.id) === String(activeFolder)
    );
    const visibleItems = items.filter(
        (item) =>
            (!selectedFolder ||
                folderContains(selectedFolder, item)) &&
            matchesSavedFilter(item, filter)
    );
    async function removeSaved(item) {
        setBusy(savedItemKey(item));
        setError("");
        try {
            await api(`/saved-${item.kind}/${item.id}`, {
                method: "DELETE"
            });
            setItems((current) =>
                current.filter(
                    (entry) =>
                        savedItemKey(entry) !==
                        savedItemKey(item)
                )
            );
            setFolders((current) =>
                current.map((folder) => ({
                    ...folder,
                    items: folder.items.filter(
                        (entry) =>
                            savedItemKey(entry) !==
                            savedItemKey(item)
                    )
                }))
            );
        } catch (failure) {
            setError(failure.message);
        } finally {
            setBusy(null);
        }
    }
    async function createFolder(event) {
        event.preventDefault();
        if (!folderName.trim() || folderBusy) return;
        setFolderBusy(true);
        setFolderError("");
        try {
            const folder = await api("/saved-folders", {
                method: "POST",
                body: JSON.stringify({
                    name: folderName.trim()
                })
            });
            setFolders((current) => [...current, folder]);
            setActiveFolder(String(folder.id));
            setFilter("all");
            setCreating(false);
            setFolderName("");
        } catch (failure) {
            setFolderError(failure.message);
        } finally {
            setFolderBusy(false);
        }
    }
    async function deleteFolder() {
        if (
            !selectedFolder ||
            folderBusy ||
            !window.confirm(
                `Delete folder “${selectedFolder.name}”? Your posts and listings will stay saved.`
            )
        )
            return;
        setFolderBusy(true);
        setFolderError("");
        try {
            await api(`/saved-folders/${selectedFolder.id}`, {
                method: "DELETE"
            });
            setFolders((current) =>
                current.filter(
                    (folder) => folder.id !== selectedFolder.id
                )
            );
            setActiveFolder("all");
        } catch (failure) {
            setFolderError(failure.message);
        } finally {
            setFolderBusy(false);
        }
    }
    const bookmark = (item) => (
        <button
            type="button"
            className="bookmark-button"
            aria-label="Remove from saved"
            title="Remove from saved"
            aria-pressed="true"
            aria-busy={busy === savedItemKey(item)}
            disabled={busy === savedItemKey(item)}
            onClick={(event) => {
                event.stopPropagation();
                removeSaved(item);
            }}>
            <BookmarkIcon filled />
        </button>
    );
    return (
        <section
            className="saved-collection saved-workspace"
            aria-label="Saved collection"
            aria-busy={loading}>
            <button
                type="button"
                className="saved-create-folder"
                disabled={foldersLoading}
                onClick={() => {
                    setFolderName("");
                    setFolderError("");
                    setCreating(true);
                }}>
                <span aria-hidden="true">+</span> Create folder
            </button>
            {selectedFolder && (
                <button
                    type="button"
                    className="saved-show-all"
                    onClick={() => setActiveFolder("all")}>
                    ← Your saved
                </button>
            )}
            <div
                className="saved-folder-tabs"
                role="tablist"
                aria-label="Saved folders"
                onKeyDown={(event) => {
                    if (
                        ![
                            "ArrowLeft",
                            "ArrowRight",
                            "Home",
                            "End"
                        ].includes(event.key)
                    )
                        return;
                    event.preventDefault();
                    const tabs = [
                        ...event.currentTarget.querySelectorAll(
                            '[role="tab"]'
                        )
                    ];
                    const index = tabs.indexOf(event.target);
                    const next =
                        event.key === "Home"
                            ? 0
                            : event.key === "End"
                              ? tabs.length - 1
                              : (index +
                                    (event.key === "ArrowRight"
                                        ? 1
                                        : -1) +
                                    tabs.length) %
                                tabs.length;
                    tabs[next]?.click();
                    tabs[next]?.focus();
                }}>
                {folders.map((folder) => (
                    <button
                        type="button"
                        key={folder.id}
                        role="tab"
                        aria-selected={
                            String(activeFolder) ===
                            String(folder.id)
                        }
                        aria-controls="saved-folder-panel"
                        onClick={() =>
                            setActiveFolder(String(folder.id))
                        }>
                        <FolderIcon />
                        <span>{folder.name}</span>
                        <small>
                            {
                                items.filter((item) =>
                                    folderContains(folder, item)
                                ).length
                            }
                        </small>
                    </button>
                ))}
            </div>
            {folderError && !creating && (
                <p role="alert">{folderError}</p>
            )}
            <div
                className="seller-panel saved-items-panel"
                id="saved-folder-panel"
                role="tabpanel"
                aria-label={
                    selectedFolder?.name || "Your saved"
                }>
                <div className="profile-panel-heading">
                    <h3>
                        {selectedFolder?.name || "Your saved"}
                    </h3>
                    <span className="profile-count">
                        {visibleItems.length} items
                    </span>
                </div>
                <div className="saved-panel-toolbar">
                    <CalendarFilter
                        label="Saved"
                        value={filter}
                        onChange={setFilter}
                        options={filters}
                    />
                    {selectedFolder && (
                        <button
                            type="button"
                            className="saved-delete-folder"
                            disabled={folderBusy}
                            onClick={deleteFolder}>
                            Delete folder
                        </button>
                    )}
                </div>
                {loading && (
                    <p role="status">Loading saved items…</p>
                )}
                {error && <p role="alert">{error}</p>}
                {!loading && !error && !visibleItems.length && (
                    <p className="profile-events-empty">
                        {!items.length
                            ? "Save posts and listings from a creator’s profile to find them here."
                            : selectedFolder
                              ? "This folder is empty for this filter. Choose this folder when bookmarking a post or listing."
                              : "No saved items match this filter."}
                    </p>
                )}
                <div className="profile-listings-grid saved-items-grid">
                    {visibleItems.map((item) => (
                        <div
                            className="saved-item-entry"
                            key={savedItemKey(item)}>
                            {item.kind === "posts" ? (
                                <div
                                    className={
                                        item.type === "text"
                                            ? "saved-text-post"
                                            : "saved-post-preview"
                                    }>
                                    <PostCard
                                        post={{
                                            ...fromPost(item),
                                            id: `post-${item.id}`,
                                            layout: "standard",
                                            tone: "peach"
                                        }}
                                        onOpenPost={(id) => {
                                            window.location.hash = `explore/${id}?from=profile`;
                                        }}
                                        onOpenSeller={(
                                            username
                                        ) => {
                                            window.location.hash = `seller/${encodeURIComponent(username.replace(/^@/, ""))}`;
                                        }}
                                        bookmark={
                                            <span
                                                className="save-control"
                                                onClick={(
                                                    event
                                                ) =>
                                                    event.stopPropagation()
                                                }
                                                onKeyDown={(
                                                    event
                                                ) =>
                                                    event.stopPropagation()
                                                }>
                                                {bookmark(item)}
                                            </span>
                                        }
                                    />
                                </div>
                            ) : (
                                <article className="profile-listing-card saved-collection-card">
                                    <a
                                        className="saved-listing-link"
                                        href={`#explore/listing-${item.id}?from=profile`}>
                                        {item.images?.[0]
                                            ?.url ? (
                                            <img
                                                src={
                                                    item
                                                        .images[0]
                                                        .url
                                                }
                                                alt=""
                                                className="saved-collection-image"
                                            />
                                        ) : (
                                            <div className="saved-collection-placeholder">
                                                <BookmarkIcon />
                                            </div>
                                        )}
                                        <div className="saved-collection-details">
                                            <span className="saved-collection-kind">
                                                Listing
                                            </span>
                                            <h4>
                                                {item.title ||
                                                    "Saved listing"}
                                            </h4>
                                            {item.price !=
                                                null && (
                                                <p>
                                                    $
                                                    {Number(
                                                        item.price
                                                    ).toFixed(
                                                        2
                                                    )}
                                                </p>
                                            )}
                                        </div>
                                    </a>
                                    <span className="saved-collection-bookmark">
                                        {bookmark(item)}
                                    </span>
                                </article>
                            )}
                        </div>
                    ))}
                </div>
            </div>
            {creating && (
                <DraftsDialog
                    title="Create folder"
                    label="Create saved folder"
                    onClose={() => {
                        if (!folderBusy) setCreating(false);
                    }}>
                    <form
                        className="saved-folder-form"
                        onSubmit={createFolder}>
                        <label htmlFor="saved-folder-name">
                            Folder name
                        </label>
                        <input
                            id="saved-folder-name"
                            value={folderName}
                            onChange={(event) =>
                                setFolderName(
                                    event.target.value
                                )
                            }
                            maxLength={60}
                            required
                            autoComplete="off"
                            placeholder="e.g. Gift ideas"
                        />
                        {folderError && (
                            <p role="alert">{folderError}</p>
                        )}
                        <button
                            type="submit"
                            disabled={
                                !folderName.trim() || folderBusy
                            }>
                            {folderBusy
                                ? "Creating…"
                                : "Create folder"}
                        </button>
                    </form>
                </DraftsDialog>
            )}
        </section>
    );
}
