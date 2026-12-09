import { readFile } from "node:fs/promises";
await import("./env.js");
const { default: pool, transaction } = await import("../src/db/pool.js");
try {
    const sql = await readFile(new URL("../supabase/notification-history-migration.sql", import.meta.url), "utf8");
    await transaction(client => client.query(sql));
    console.log("Notification history schema applied.");
} finally {
    await pool.end();
}
