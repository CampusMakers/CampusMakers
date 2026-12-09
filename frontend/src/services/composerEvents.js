import { eventStatusAt } from "./eventStatus.js";
export function composerEvents(posts, user) {
    if (!user?.id) return [];
    return posts.filter(
        (post) =>
            post.is_event &&
            !post.isDraft &&
            post.moderationStatus !== "rejected" &&
            eventStatusAt(post) !== "Event Ended" &&
            (String(post.seller_id) === String(user.id) ||
                (post.collaborator_profiles || []).some(
                    (profile) =>
                        String(profile.id) === String(user.id)
                ))
    );
}
