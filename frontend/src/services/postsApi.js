import { api } from "./api.js";
import { mediaUrl } from "./mediaUrl.js";
export const fromPost = (p) => ({
    ...p.metadata,
    media: Array.isArray(p.metadata?.media)
        ? p.metadata.media.map((item) => ({ ...item, url: mediaUrl(item.url) }))
        : p.metadata?.media,
    id: p.id,
    seller_id: p.author.id,
    creator: `@${p.author.username}`,
    creator_profile: {
        id: p.author.id,
        username: `@${p.author.username}`,
        name: p.author.name,
        image: p.author.image
    },
    collaborator_profiles:
        p.collaboratorProfiles?.length > 0
            ? p.collaboratorProfiles
            : p.metadata?.collaborator_profiles || [],
    caption: p.caption,
    image: mediaUrl(p.mediaUrl),
    post_type: p.type,
    type: p.type,
    tags: p.tags,
    created_at: p.createdAt,
    moderationStatus: p.moderationStatus,
    isDraft: p.isDraft,
    rejectionCount: p.rejectionCount,
    rejectionReason: p.rejectionReason,
    rejectionDescription: p.rejectionDescription,
    pinned: p.pinned,
    announcement: p.announcement,
    likeCount: p.likeCount,
    likedByMe: p.likedByMe,
    commentCount: p.commentCount
});
export const postBody = (p) => ({
    type: p.post_type || p.type || "text",
    caption: p.caption,
    mediaUrl: p.image || null,
    isDraft: Boolean(p.isDraft),
    tags: p.tags || [],
    metadata: Object.fromEntries(
        Object.entries(p).filter(
            ([key]) =>
                key.startsWith("event_") ||
                key === "is_event" ||
                key === "is_admin_post" ||
                key === "collaborators" ||
                key === "media"
        )
    )
});
export async function loadPosts() {
    return (await api("/posts?includeOwn=true&limit=100")).map(
        fromPost
    );
}
export async function loadDraftPosts() {
    return (await api("/posts?drafts=true&limit=100")).map(fromPost);
}
// Event posts are backed by a row in the events table (the one the Map and
// Calendar read). The post keeps that row's id in metadata.event_id.
const eventBody = (p) => ({
    title: (p.event_title || "").trim(),
    description: p.caption?.trim() || null,
    ...(p.event_location?.trim()
        ? { locationName: p.event_location.trim() }
        : {}),
    startsAt: p.event_starts_at,
    endsAt: p.event_ends_at || null
});
async function syncEvent(p) {
    if (p.is_event) {
        const event = await api(
            `/events${p.event_id ? `/${p.event_id}` : ""}`,
            {
                method: p.event_id ? "PATCH" : "POST",
                body: JSON.stringify(eventBody(p))
            }
        );
        return { ...p, event_id: event.id };
    }
    if (p.event_id) await deleteEvent(p.event_id);
    return { ...p, event_id: null };
}
export async function deleteEvent(eventId) {
    if (!eventId) return;
    try {
        await api(`/events/${eventId}`, { method: "DELETE" });
    } catch (error) {
        if (!/not found/i.test(error.message)) throw error;
    }
}
export async function savePost(p, id) {
    const existing = id
        ? ([...(await loadPosts()), ...(await loadDraftPosts())]).find(
              (post) => String(post.id) === String(id)
          )
        : null;
    const eventDetailsChanged =
        !existing ||
        existing.is_event !== p.is_event ||
        existing.event_title !== p.event_title ||
        existing.caption !== p.caption ||
        existing.event_location !== p.event_location ||
        existing.event_starts_at !== p.event_starts_at ||
        existing.event_ends_at !== p.event_ends_at;
    const synced = p.isDraft
        ? { ...p, event_id: existing?.event_id || null }
        : p.is_event && existing?.is_event && !eventDetailsChanged
            ? { ...p, event_id: p.event_id || existing.event_id }
            : await syncEvent(p);
    try {
        return fromPost(
            await api(`/posts${id ? `/${id}` : ""}`, {
                method: id ? "PATCH" : "POST",
                body: JSON.stringify(postBody(synced))
            })
        );
    } catch (error) {
        // Don't leave an orphaned event behind if the new post failed.
        if (!p.event_id && synced.event_id)
            await deleteEvent(synced.event_id).catch(() => {});
        throw error;
    }
}
