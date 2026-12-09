import { authFetch } from "./authApi";
import { mediaUrl } from "./mediaUrl";

const API_ORIGIN = (import.meta.env.VITE_API_URL || "").replace(
    /\/$/,
    ""
);

async function readResponse(response, fallback) {
    const payload = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(
            payload?.error?.message ||
                payload?.message ||
                fallback
        );
    }

    return payload;
}

/** Convert the backend listing into the Seller Mode format. */
export function toSellerListing(listing) {
    return {
        id: listing.id,
        name: listing.title,
        description: listing.description || "",
        category: listing.category?.name || "",
        categoryId: listing.category?.id ?? null,
        quantity: Number(listing.quantity),
        price: Number(listing.price),
        originalPrice: Number(
            listing.originalPrice ?? listing.price
        ),
        salePrice: listing.salePrice,
        moderationStatus: listing.moderationStatus,
        rejectionCount: listing.rejectionCount,
        rejectionReason: listing.rejectionReason,
        rejectionDescription: listing.rejectionDescription,
        // Preserve optional work-in-progress fields for private drafts.
        color:
            listing.color ?? listing.draftDetails?.color ?? "",
        pickupLocation:
            listing.draftDetails?.pickupLocation || "",
        maxPerOrder: listing.draftDetails?.maxPerOrder ?? 1,
        // Keep tags and draft state when reopening the edit form.
        tags: Array.isArray(listing.tags) ? listing.tags : [],
        isDraft: Boolean(listing.isDraft),
        images: (listing.images || []).map(
            (image) => mediaUrl(image.url)
        ),
        status: listing.isDraft
            ? "Draft"
            : listing.moderationStatus !== "approved"
              ? listing.moderationStatus === "rejected"
                  ? "Rejected"
                  : "Pending approval"
              : listing.status === "active"
                ? "Active"
                : listing.status === "sold_out"
                  ? "Sold Out"
                  : "Inactive"
    };
}

// Load all listings belonging to the signed-in seller's store.
export async function getStoreListings(storeId) {
    const params = new URLSearchParams({
        storeId: String(storeId),
        status: "all"
    });

    const response = await authFetch(
        `${API_ORIGIN}/api/listings?${params}`
    );

    const payload = await readResponse(
        response,
        "Unable to load your listings."
    );

    return payload.data.map(toSellerListing);
}

// Create a published listing or private draft.
export async function createListing(listingData) {
    const response = await authFetch(
        `${API_ORIGIN}/api/listings`,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(listingData)
        }
    );

    const payload = await readResponse(
        response,
        "Unable to create listing."
    );

    return toSellerListing(payload.data);
}

// Update the listing, including its photos, tags and draft status.
export async function updateListing(listingId, listingData) {
    const response = await authFetch(
        `${API_ORIGIN}/api/listings/${listingId}`,
        {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(listingData)
        }
    );

    const payload = await readResponse(
        response,
        "Unable to update listing."
    );

    return toSellerListing(payload.data);
}

export async function deleteListing(listingId) {
    const response = await authFetch(
        `${API_ORIGIN}/api/listings/${listingId}`,
        { method: "DELETE" }
    );

    await readResponse(response, "Unable to delete listing.");
}

/** Upload a listing photo through the existing authenticated R2 endpoint. */
export async function uploadListingPhoto(file) {
    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/heic"
    ];
    if (!allowedTypes.includes(file.type)) {
        throw new Error("Choose a JPG, PNG, WebP, or HEIC image.");
    }
    if (file.size > 10 * 1024 * 1024) {
        throw new Error(
            "Listing photos must be 10 MB or smaller."
        );
    }

    const form = new FormData();
    form.append("file", file);

    const response = await authFetch(
        `${API_ORIGIN}/api/uploads/listing-photos`,
        { method: "POST", body: form }
    );

    const payload = await readResponse(
        response,
        "Unable to upload listing photo."
    );

    const url = payload?.data?.url;
    if (
        typeof url !== "string" ||
        !/^https?:\/\//.test(url)
    ) {
        throw new Error("Invalid listing photo URL returned.");
    }
    return url;
}

export async function uploadListingVideo(file) {
    if (!["video/mp4", "video/quicktime", "video/webm"].includes(file.type)) throw new Error("Choose an MP4, MOV, or WebM video.");
    if (file.size > 10 * 1024 * 1024) throw new Error("Videos must be 10 MB or smaller.");
    const form = new FormData();
    form.append("file", file);
    const response = await authFetch(`${API_ORIGIN}/api/uploads/listing-photos`, { method: "POST", body: form });
    const payload = await readResponse(response, "Unable to upload listing video.");
    return payload.data.url;
}

export async function getListingCategories() {
    const response = await fetch(
        `${API_ORIGIN}/api/categories`
    );
    const payload = await readResponse(
        response,
        "Unable to load listing categories."
    );
    if (!Array.isArray(payload?.data)) {
        throw new Error("Invalid listing categories response.");
    }
    return payload.data;
}

/** Published listings for Home and Explore (drafts are filtered by API). */
export const listingMedia = (images = []) => images.map((image) => {
    const url = typeof image === "string" ? image : image.url;
    return { url, type: /\.(mp4|mov|webm)(\?|$)/i.test(url) ? "video" : "image" };
});

export async function getPublicListings(query = "") {
    const params = new URLSearchParams({ status: "active", limit: "100" });
    if (query.trim()) params.set("q", query.trim());
    const response = await fetch(
        `${API_ORIGIN}/api/listings?${params}`,
        { cache: "no-store" }
    );

    const payload = await readResponse(
        response,
        "Unable to load published listings."
    );
    if (!Array.isArray(payload?.data)) {
        throw new Error("Invalid listings response.");
    }

    return payload.data.map((listing) => {
        const item = toSellerListing(listing);
        return {
            ...item,
            id: `listing-${item.id}`,
            image: item.images[0] || "",
            media: listingMedia(item.images),
            creator: `@${listing.store?.owner?.username || "maker"}`,
            creator_profile: listing.store?.owner
                ? { ...listing.store.owner, username: `@${listing.store.owner.username}` }
                : null,
            type: "listing",
            caption: item.name,
            tags: Array.isArray(listing.tags)
                ? listing.tags
                : [],
            layout: "portrait",
            tone: "peach",
            store: listing.store
        };
    });
}
