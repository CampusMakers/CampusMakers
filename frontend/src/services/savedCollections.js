export const savedItemKey = (item) => `${item.kind}-${item.id}`;
export function folderContains(folder, item) {
    return folder.items.some(
        (entry) => savedItemKey(entry) === savedItemKey(item)
    );
}
export function matchesSavedFilter(item, filter) {
    if (filter === "all") return true;
    if (filter === "listings") return item.kind === "listings";
    if (item.kind !== "posts") return false;
    if (filter === "posts") return true;
    if (filter === "events")
        return Boolean(item.metadata?.is_event);
    return (
        filter === "text" &&
        item.type === "text" &&
        !item.mediaUrl &&
        !item.metadata?.media?.length
    );
}
