// Rewrite post media saved as backend-proxy links
// (http://.../api/uploads/post-media/<ownerId>/<id>.jpg) to the public R2 URL
// from R2_PUBLIC_URL, in both posts.media_url and posts.metadata (including
// metadata.media[].url). The objects are already in R2 under
// <ownerId>/<id>.<ext>, so only the database rows change. All posts are
// converted, whatever their moderation status.
//
//   npm run db:use-r2-post-metadata            # preview
//   npm run db:use-r2-post-metadata -- --apply # write changes
await import("./env.js");
const { default: pool } = await import("../src/db/pool.js");
const { hasPublicUrl } = await import("../src/lib/storage.js");
const { metadataWithR2Urls, toR2MediaUrl } = await import("../src/lib/postMedia.js");

const apply = process.argv.includes("--apply");

try {
    if (!hasPublicUrl()) throw new Error("Set R2_PUBLIC_URL to the bucket's public URL first.");
    const { rows } = await pool.query(
        `select id, media_url, metadata from posts
         where media_url like '%/api/uploads/post-media/%'
            or metadata::text like '%/api/uploads/post-media/%'`
    );
    let changed = 0;
    for (const row of rows) {
        const mediaUrl = toR2MediaUrl(row.media_url);
        const metadata = metadataWithR2Urls(row.metadata);
        const metadataChanged = JSON.stringify(metadata) !== JSON.stringify(row.metadata);
        if (mediaUrl === row.media_url && !metadataChanged) {
            console.warn(`posts ${row.id}: skipped, no recognised proxy URL`);
            continue;
        }
        if (mediaUrl !== row.media_url) console.log(`posts ${row.id} media_url: ${row.media_url} -> ${mediaUrl}`);
        if (metadataChanged)
            console.log(`posts ${row.id} metadata:\n  ${JSON.stringify(row.metadata)}\n  -> ${JSON.stringify(metadata)}`);
        if (apply)
            await pool.query("update posts set media_url = $2, metadata = $3 where id = $1", [
                row.id,
                mediaUrl,
                JSON.stringify(metadata)
            ]);
        changed++;
    }
    console.log(`posts: ${changed} row(s) ${apply ? "updated" : "would change"}`);
    if (!apply) console.log("Preview only. Re-run with --apply to save.");
} finally {
    await pool.end();
}
