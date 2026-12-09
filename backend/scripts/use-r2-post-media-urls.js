// Rewrite post media URLs saved as backend-proxy links (for example
// http://localhost:8787/api/uploads/post-media/<ownerId>/<id>.jpg) to the
// public R2 URL from R2_PUBLIC_URL. The objects are already in R2 under the
// key <ownerId>/<id>.<ext>, so only the database row changes.
//
// Only approved posts are rewritten by default: pending and rejected posts keep
// the proxy URL, which hides their media from everyone but the author and admins.
// Pass --include-unapproved to rewrite those too.
//
//   npm run db:use-r2-post-media            # preview
//   npm run db:use-r2-post-media -- --apply # write changes
await import("./env.js");
const { default: pool } = await import("../src/db/pool.js");
const { hasPublicUrl, publicUrlFor } = await import("../src/lib/storage.js");

const apply = process.argv.includes("--apply");
const includeUnapproved = process.argv.includes("--include-unapproved");
const proxyPath =
    /^https?:\/\/[^/]+\/api\/uploads\/post-media\/([A-Za-z0-9_-]+\/[a-f0-9-]+\.(?:jpg|png|webp|gif|heic|mp4|mov|webm))$/i;

try {
    if (!hasPublicUrl()) throw new Error("Set R2_PUBLIC_URL to the bucket's public URL first.");
    const { rows } = await pool.query(
        `select id, media_url as url, moderation_status as status from posts
         where media_url like '%/api/uploads/post-media/%'
         ${includeUnapproved ? "" : "and moderation_status = 'approved'"}`
    );
    let changed = 0;
    for (const row of rows) {
        const key = proxyPath.exec(row.url)?.[1];
        if (!key) {
            console.warn(`posts ${row.id}: skipped unrecognised URL ${row.url}`);
            continue;
        }
        const url = publicUrlFor(key);
        console.log(`posts ${row.id} [${row.status}]: ${row.url} -> ${url}`);
        if (apply) await pool.query("update posts set media_url = $2 where id = $1", [row.id, url]);
        changed++;
    }
    console.log(`posts: ${changed} URL(s) ${apply ? "updated" : "would change"}`);
    if (!includeUnapproved) {
        const { rows: [{ count }] } = await pool.query(
            `select count(*)::int as count from posts
             where media_url like '%/api/uploads/post-media/%' and moderation_status <> 'approved'`
        );
        if (count) console.log(`${count} unapproved post(s) left on the proxy URL (use --include-unapproved to change them).`);
    }
    if (!apply) console.log("Preview only. Re-run with --apply to save.");
} finally {
    await pool.end();
}
