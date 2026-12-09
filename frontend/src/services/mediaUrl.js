const API_ORIGIN = (import.meta.env?.VITE_API_URL || "").replace(/\/$/, "");

// Older uploads saved a local development URL in the database. The object is
// still in R2; only the host needs to change for installed mobile apps.
export function mediaUrl(url, origin = API_ORIGIN) {
    if (typeof url !== "string" || !origin) return url;
    try {
        const parsed = new URL(url);
        if (!["localhost", "127.0.0.1"].includes(parsed.hostname) ||
            !/^\/api\/uploads\/(?:post-media|listing-photos|profile-photos)\//.test(parsed.pathname)) return url;
        return `${origin}${parsed.pathname}${parsed.search}`;
    } catch {
        return url;
    }
}
