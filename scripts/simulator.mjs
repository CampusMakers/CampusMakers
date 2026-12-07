import { existsSync } from "node:fs";
import { execFileSync, spawn } from "node:child_process";
const url =
    process.env.SIMULATOR_URL || "http://localhost:8787";
if (process.platform !== "darwin")
    throw new Error(
        "The iPhone simulator requires macOS and Xcode."
    );
const inventory = JSON.parse(
    execFileSync(
        "xcrun",
        ["simctl", "list", "devices", "available", "-j"],
        { encoding: "utf8" }
    )
);
const phones = Object.values(inventory.devices)
    .flat()
    .filter((device) => device.name.startsWith("iPhone"));
const device =
    phones.find(
        (device) => device.udid === process.env.SIMULATOR_DEVICE
    ) ||
    phones.find((device) => device.state === "Booted") ||
    phones[0];
if (!device)
    throw new Error(
        "Install an iOS simulator runtime in Xcode Settings > Components."
    );
let server;
try {
    try {
        await fetch(url);
    } catch {
        server = spawn("npm", ["run", "dev"], {
            stdio: "inherit"
        });
        let ready = false;
        for (let attempt = 0; attempt < 60; attempt++) {
            await new Promise((resolve) =>
                setTimeout(resolve, 1000)
            );
            try {
                const response = await fetch(url);
                if (response.ok) {
                    ready = true;
                    break;
                }
            } catch {
                /* Wait for Wrangler. */
            }
        }
        if (!ready)
            throw new Error("The app did not start at " + url);
    }
    if (device.state !== "Booted")
        execFileSync("xcrun", ["simctl", "boot", device.udid], {
            stdio: "inherit"
        });
    const developerDirectory = execFileSync(
        "xcode-select",
        ["-p"],
        { encoding: "utf8" }
    ).trim();
    const simulatorApp = [
        `${developerDirectory}/Applications/Simulator.app`,
        `${developerDirectory}/../Applications/Simulator.app`,
        `${developerDirectory}/../Applications/DeviceHub.app`
    ].find(existsSync);
    if (!simulatorApp)
        throw new Error(
            "Install the Simulator application through Xcode before launching."
        );
    execFileSync("open", ["-a", simulatorApp]);
    execFileSync(
        "xcrun",
        ["simctl", "bootstatus", device.udid, "-b"],
        { stdio: "inherit" }
    );
    execFileSync(
        "xcrun",
        ["simctl", "openurl", device.udid, url],
        { stdio: "inherit" }
    );
    console.log(`Opened ${url} in Safari on ${device.name}.`);
    if (server) {
        process.on("SIGINT", () => {
            server.kill("SIGINT");
            process.exit();
        });
        process.on("SIGTERM", () => {
            server.kill("SIGTERM");
            process.exit();
        });
    }
} catch (error) {
    server?.kill();
    throw error;
}
