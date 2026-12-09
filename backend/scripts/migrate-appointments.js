import { readFile } from "node:fs/promises";
await import("./env.js");
const { default: pool } = await import("../src/db/pool.js");
try {
    const sql = await readFile(
        new URL(
            "../supabase/appointments-migration.sql",
            import.meta.url
        ),
        "utf8"
    );
    await pool.query("begin");
    await pool.query(sql);
    await pool.query("commit");
    console.log("Appointment schema applied.");
} catch (error) {
    await pool.query("rollback");
    throw error;
} finally {
    await pool.end();
}
