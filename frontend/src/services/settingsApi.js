import { authFetch } from "./authApi.js";
import { api } from "./api.js";

const API_ORIGIN = (import.meta.env.VITE_API_URL || "").replace(
    /\/$/,
    ""
);

// Fetch the signed-in user's comments with pagination.
export async function getMyComments({
    limit = 20,
    offset = 0,
    signal
} = {}) {
    const params = new URLSearchParams({
        limit: String(limit),
        offset: String(offset)
    });

    const response = await authFetch(
        `${API_ORIGIN}/api/users/me/comments?${params}`,
        { signal }
    );

    const result = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(
            result?.error?.message ||
                "Unable to load your comments."
        );
    }

    if (
        !Array.isArray(result?.data) ||
        typeof result?.pagination?.total !== "number"
    ) {
        throw new Error("Invalid comments response.");
    }

    return {
        comments: result.data,
        total: result.pagination.total
    };
}

// Delete either a post comment or a product listing comment.
export async function deleteMyComment(comment) {
    const { id, type, postId, listingId } = comment;

    if (!id || !["post", "listing"].includes(type)) {
        throw new Error("Invalid comment.");
    }

    const resourceId = type === "listing" ? listingId : postId;

    if (!resourceId) {
        throw new Error("Comment resource could not be found.");
    }

    const path =
        type === "listing"
            ? `/listings/${encodeURIComponent(resourceId)}/activity/comments/${encodeURIComponent(id)}`
            : `/posts/${encodeURIComponent(resourceId)}/comments/${encodeURIComponent(id)}`;

    await api(path, { method: "DELETE" });
}

// Fetch comments and replies on the signed-in seller's posts.
export async function getSellerComments({
    limit = 20,
    offset = 0,
    signal
} = {}) {
    const params = new URLSearchParams({
        limit: String(limit),
        offset: String(offset)
    });

    const response = await authFetch(
        `${API_ORIGIN}/api/users/me/seller-comments?${params}`,
        { signal }
    );

    const result = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(
            result?.error?.message ||
                "Unable to load seller comments."
        );
    }

    if (
        !Array.isArray(result?.data) ||
        typeof result?.pagination?.total !== "number"
    ) {
        throw new Error("Invalid seller comments response.");
    }

    return {
        comments: result.data,
        total: result.pagination.total
    };
}

// Post a public reply to a comment on a seller's post.
export async function replyToSellerComment(
    postId,
    parentId,
    content
) {
    return api(
        `/posts/${encodeURIComponent(postId)}/comments`,
        {
            method: "POST",
            body: JSON.stringify({
                parentId,
                content: content.trim()
            })
        }
    );
}

// Delete a comment from a post owned by the seller.
export async function deleteSellerComment(postId, commentId) {
    await api(
        `/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`,
        { method: "DELETE" }
    );
}

// Fetch ratings submitted by the signed-in user.
export async function getMyRatings({
    limit = 20,
    offset = 0,
    signal
} = {}) {
    const params = new URLSearchParams({
        limit: String(limit),
        offset: String(offset)
    });

    const response = await authFetch(
        `${API_ORIGIN}/api/users/me/ratings?${params}`,
        { signal }
    );

    const result = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(
            result?.error?.message ||
                "Unable to load your ratings."
        );
    }

    if (
        !Array.isArray(result?.data) ||
        typeof result?.pagination?.total !== "number"
    ) {
        throw new Error("Invalid ratings response.");
    }

    return {
        ratings: result.data,
        total: result.pagination.total
    };
}

// Update an existing product rating in PostgreSQL.
export async function updateMyRating(listingId, rating) {
    return api(
        `/listings/${encodeURIComponent(listingId)}/activity/rating`,
        {
            method: "PUT",
            body: JSON.stringify({ rating })
        }
    );
}

// Get the signed-in user's followed tags from PostgreSQL.
export async function getFollowedTags() {
    const tags = await api("/users/me/followed-tags");

    if (!Array.isArray(tags)) {
        throw new Error("Unable to load followed tags.");
    }

    return tags;
}

// Follow an existing Campus Makers tag.
export async function followTag(name) {
    return api("/users/me/followed-tags", {
        method: "POST",
        body: JSON.stringify({ name })
    });
}

// Remove a tag from the signed-in user's followed tags.
export async function unfollowTag(tagId) {
    await api(
        `/users/me/followed-tags/${encodeURIComponent(tagId)}`,
        { method: "DELETE" }
    );
}

// Search available tags from PostgreSQL.
export async function searchAvailableTags(
    query = "",
    { signal } = {}
) {
    const params = new URLSearchParams({
        q: query.trim()
    });

    const tags = await api(`/tags?${params}`, { signal });

    if (!Array.isArray(tags)) {
        throw new Error("Unable to load available tags.");
    }

    return tags;
}

// Submit a problem report to PostgreSQL.
export async function submitProblemReport({
    type,
    subject,
    description
}) {
    return api("/users/me/reports", {
        method: "POST",
        body: JSON.stringify({
            type,
            subject,
            description
        })
    });
}

// Contact Us messages are available to admins in the reports inbox.
export async function submitContactMessage({
    topic,
    subject,
    message
}) {
    return api("/users/me/contact", {
        method: "POST",
        body: JSON.stringify({ topic, subject, message })
    });
}

// Fetch approved community posts liked by the signed-in user.
export async function getMyLikedPosts({
    limit = 20,
    offset = 0,
    signal
} = {}) {
    const params = new URLSearchParams({
        limit: String(limit),
        offset: String(offset)
    });

    const response = await authFetch(
        `${API_ORIGIN}/api/users/me/liked-posts?${params}`,
        { signal }
    );
    const result = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(
            result?.error?.message ||
                "Unable to load liked posts."
        );
    }
    if (
        !Array.isArray(result?.data) ||
        typeof result?.pagination?.total !== "number"
    ) {
        throw new Error("Invalid liked posts response.");
    }
    return {
        posts: result.data,
        total: result.pagination.total
    };
}
