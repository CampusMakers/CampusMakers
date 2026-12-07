// Rewrite listing and profile photo URLs saved as backend-proxy links (for
// example http://localhost:8787/api/uploads/listing-photos/...) to the public
// R2 URL from R2_PUBLIC_URL. The objects are already in R2 under the same key.
// Post media is left alone: it stays behind the backend for moderation.
//
//   npm run db:use-r2-urls            # preview
//   npm run db:use-r2-urls -- --apply # write changes
await import("./env.js");
const { default: pool } = await import("../src/db/pool.js");
const { hasPublicUrl, publicUrlFor } = await import("../src/lib/storage.js");

const apply = process.argv.includes("--apply");
const proxyPath = /^https?:\/\/[^/]+\/api\/uploads\/((?:listing|profile)-photos\/[A-Za-z0-9_-]+\/[a-f0-9-]+\.(?:jpg|png|webp))$/i;

const targets = [
    { table: "listing_images", column: "url" },
    { table: "users", column: "image" }
];

try {
    if (!hasPublicUrl()) throw new Error("Set R2_PUBLIC_URL to the bucket's public URL first.");
    for (const { table, column } of targets) {
        const { rows } = await pool.query(
            `select id, ${column} as url from ${table} where ${column} like '%/api/uploads/%-photos/%'`
        );
        let changed = 0;
        for (const row of rows) {
            const key = proxyPath.exec(row.url)?.[1];
            if (!key) continue;
            const url = publicUrlFor(key);
            console.log(`${table} ${row.id}: ${row.url} -> ${url}`);
            if (apply) await pool.query(`update ${table} set ${column} = $2 where id = $1`, [row.id, url]);
            changed++;
        }
        console.log(`${table}: ${changed} URL(s) ${apply ? "updated" : "would change"}`);
    }
    if (!apply) console.log("Preview only. Re-run with --apply to save.");
} finally {
    await pool.end();
}
