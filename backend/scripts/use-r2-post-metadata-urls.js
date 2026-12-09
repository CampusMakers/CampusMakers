// Rewrite post media URLs stored inside posts.metadata (at any depth) from
// backend-proxy links (http://.../api/uploads/post-media/<ownerId>/<id>.jpg)
// to the public R2 URL from R2_PUBLIC_URL. The objects are already in R2 under
// <ownerId>/<id>.<ext>, so only the database row changes.
//
//   npm run db:use-r2-post-metadata            # preview
//   npm run db:use-r2-post-metadata -- --apply # write changes
await import("./env.js");
const { default: pool } = await import("../src/db/pool.js");
const { hasPublicUrl } = await import("../src/lib/storage.js");
const { metadataWithR2Urls } = await import("../src/lib/postMedia.js");

const apply = process.argv.includes("--apply");

try {
    if (!hasPublicUrl()) throw new Error("Set R2_PUBLIC_URL to the bucket's public URL first.");
    const { rows } = await pool.query(
        `select id, metadata from posts where metadata::text like '%/api/uploads/post-media/%'`
    );
    let changed = 0;
    for (const row of rows) {
        const next = metadataWithR2Urls(row.metadata);
        if (JSON.stringify(next) === JSON.stringify(row.metadata)) {
            console.warn(`posts ${row.id}: skipped, no recognised proxy URL in metadata`);
            continue;
        }
        console.log(`posts ${row.id}:\n  ${JSON.stringify(row.metadata)}\n  -> ${JSON.stringify(next)}`);
        if (apply) await pool.query("update posts set metadata = $2 where id = $1", [row.id, JSON.stringify(next)]);
        changed++;
    }
    console.log(`posts.metadata: ${changed} row(s) ${apply ? "updated" : "would change"}`);
    if (!apply) console.log("Preview only. Re-run with --apply to save.");
} finally {
    await pool.end();
}
