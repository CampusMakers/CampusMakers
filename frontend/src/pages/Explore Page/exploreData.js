export const explorePosts = [];
export const exploreListings = [];

export const postTags = (post) => post.tags || [post.tag];
export const isAdminPostPinned = (post, now = Date.now()) =>
    typeof post.pinned === "boolean"
        ? post.pinned
        : Boolean(
              post.is_admin_post &&
                  (post.admin_pinned ||
                      (post.admin_pinned_until &&
                          new Date(post.admin_pinned_until).getTime() > now))
          );

export const createExploreFeed = () => {
    const items = [...explorePosts, ...exploreListings];
    const pinned = items.filter(isAdminPostPinned);
    const normal = items
        .filter((item) => !isAdminPostPinned(item))
        .sort(() => Math.random() - 0.5);
    return [...pinned, ...normal];
};
export const currentExplorePostId = () => {
    const id = window.location.hash
        .split("?")[0]
        .match(
            /^#explore\/((?:(?:post-)?\d+|listing-[a-z0-9-]+))(?:\/event-details)?$/i
        )?.[1];
    return id?.startsWith("post-") || id?.startsWith("listing-")
        ? id
        : Number(id) || null;
};
export const currentSellerUsername = () => {
    const creator = window.location.hash
        .split("?")[0]
        .match(/^#seller\/([^/]+)$/i)?.[1];
    return creator ? `@${decodeURIComponent(creator)}` : null;
};

export const currentTagName = () => {
    const tag = window.location.hash
        .split("?")[0]
        .match(/^#tag\/([^/]+)$/i)?.[1];
    if (!tag) return null;
    try {
        return decodeURIComponent(tag);
    } catch {
        return null;
    }
};

export const currentPostSource = () => {
    const source = new URLSearchParams(window.location.hash.split("?")[1]).get("from");
    return source === "home" || source === "profile" ? source : "explore";
};

export const currentProfileFeedUsername = () => {
    const username = new URLSearchParams(
        window.location.hash.split("?")[1]
    ).get("profile");
    return username ? `@${decodeURIComponent(username)}` : null;
};
