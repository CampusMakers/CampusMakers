// Converts HEIC/HEIF photos (the iPhone default) to JPEG before preview/upload.
// The converter is loaded on demand so it only costs bundle size when needed.

export function isHeic(file) {
    if (!file) return false;
    const type = (file.type || "").toLowerCase();
    if (type === "image/heic" || type === "image/heif") return true;
    // Some browsers report an empty type for HEIC files.
    return !type && /\.(heic|heif)$/i.test(file.name || "");
}

export async function toJpegIfHeic(file) {
    if (!isHeic(file)) return file;
    const { default: convert } = await import("heic-convert/browser");
    const input = new Uint8Array(await file.arrayBuffer());
    const output = await convert({ buffer: input, format: "JPEG", quality: 0.9 });
    const name = (file.name || "photo").replace(/\.(heic|heif)$/i, "") + ".jpg";
    return new File([output], name, { type: "image/jpeg", lastModified: Date.now() });
}

export async function convertHeicFiles(files) {
    return Promise.all(files.map(toJpegIfHeic));
}
