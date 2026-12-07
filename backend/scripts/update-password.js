// Usage: node scripts/set-password.js user@email.com

await import("./env.js");
const { default: pool } = await import("../src/db/pool.js");
const { default: config } = await import("../src/config.js");
const { hashPassword } = await import("better-auth/crypto");

async function readPassword(prompt) {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) {
        let data = "";
        for await (const chunk of stdin) data += chunk;
        return data.replace(/\r?\n$/, "");
    }
    stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    return new Promise((resolve, reject) => {
        let value = "";
        const onData = (char) => {
            if (char === "\u0003") {
                stdin.setRawMode(false);
                stdout.write("\n");
                reject(new Error("Cancelled."));
            } else if (char === "\r" || char === "\n") {
                stdin.setRawMode(false);
                stdin.pause();
                stdin.off("data", onData);
                stdout.write("\n");
                resolve(value);
            } else if (char === "\u007f" || char === "\b") {
                value = value.slice(0, -1);
            } else {
                value += char;
            }
        };
        stdin.on("data", onData);
    });
}

const email = process.argv[2]?.trim().toLowerCase();
try {
    if (!email) throw new Error("Usage: node scripts/set-password.js <email>");

    const user = await pool
        .query("select id, username from users where lower(email) = $1", [email])
        .then((r) => r.rows[0]);
    if (!user) throw new Error(`No account found for ${email}`);

    const password = await readPassword("New password: ");
    const min = config.auth.minPasswordLength;
    if (password.length < min)
        throw new Error(`Password must be at least ${min} characters.`);
    if (process.stdin.isTTY) {
        const again = await readPassword("Confirm password: ");
        if (again !== password) throw new Error("Passwords do not match.");
    }

    const hash = await hashPassword(password);
    const client = await pool.connect();
    try {
        await client.query("begin");
        const updated = await client.query(
            `update accounts set password = $2, updated_at = now()
             where user_id = $1 and provider_id = 'credential'`,
            [user.id, hash]
        );
        if (!updated.rowCount) {
            await client.query(
                `insert into accounts (id, user_id, account_id, provider_id, password)
                 values (gen_random_uuid()::text, $1, $1, 'credential', $2)`,
                [user.id, hash]
            );
        }
        await client.query("delete from sessions where user_id = $1", [user.id]);
        await client.query("commit");
    } catch (error) {
        await client.query("rollback");
        throw error;
    } finally {
        client.release();
    }

    console.log(
        `Password updated for ${email}${user.username ? ` (@${user.username})` : ""}. Active sessions revoked.`
    );
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
} finally {
    await pool.end();
}