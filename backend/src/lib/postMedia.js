import { hasPublicUrl, publicUrlFor } from "./storage.js";

// Backend-proxy post media link, e.g.
// http://localhost:8787/api/uploads/post-media/<ownerId>/<id>.jpg
// The R2 object key is <ownerId>/<id>.<ext>.
const proxyPostMedia =
    /^https?:\/\/[^/]+\/api\/uploads\/post-media\/([A-Za-z0-9_-]+\/[a-f0-9-]+\.(?:jpg|png|webp|gif|heic|mp4|mov|webm))$/i;

// Returns the public R2 URL for a proxy post-media link, or the value unchanged.
export const toR2MediaUrl = (value) => {
    if (typeof value !== "string" || !hasPublicUrl()) return value;
    const key = proxyPostMedia.exec(value)?.[1];
    return key ? publicUrlFor(key) : value;
};

// Rewrites every proxy post-media URL anywhere inside post metadata
// (nested objects and arrays included) to its public R2 URL.
export const metadataWithR2Urls = (value) => {
    if (Array.isArray(value)) return value.map(metadataWithR2Urls);
    if (value && typeof value === "object")
        return Object.fromEntries(
            Object.entries(value).map(([k, v]) => [k, metadataWithR2Urls(v)])
        );
    return toR2MediaUrl(value);
};
