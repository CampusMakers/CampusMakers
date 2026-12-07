import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawn } from 'node:child_process';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT ||
    (process.platform === 'darwin' ? join(homedir(), 'Library/Android/sdk') :
        process.platform === 'win32' ? join(process.env.LOCALAPPDATA || homedir(), 'Android/Sdk') : join(homedir(), 'Android/Sdk'));
const suffix = process.platform === 'win32' ? '.exe' : '';
const adb = join(sdk, 'platform-tools', `adb${suffix}`);
const emulator = join(sdk, 'emulator', `emulator${suffix}`);
const run = (tool, args) => execFileSync(tool, args, { encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const delay = () => new Promise(resolve => setTimeout(resolve, 1000));
let server;
const cleanup = () => server?.kill('SIGTERM');
process.on('SIGINT', () => { cleanup(); process.exit(0); });
process.on('SIGTERM', () => { cleanup(); process.exit(0); });

try {
    if (!existsSync(adb) || !existsSync(emulator))
        throw new Error('Install Android Studio, Android Emulator and Platform-Tools; set ANDROID_HOME if your SDK is elsewhere.');
    const avds = run(emulator, ['-list-avds']).split(/\r?\n/).filter(Boolean);
    if (process.argv.includes('--list')) {
        console.log(avds.join('\n') || 'No virtual phones. Create one in Android Studio > Device Manager.');
        process.exit(0);
    }
    const requested = process.env.ANDROID_AVD;
    if (requested && !avds.includes(requested)) throw new Error(`Unknown AVD ${requested}. Run npm run simulator:android -- --list.`);
    const running = run(adb, ['devices']).split(/\r?\n/)
        .filter(line => /^emulator-\d+\s+device$/.test(line)).map(line => line.split(/\s+/)[0]);
    let serial = running.find(id => !requested || run(adb, ['-s', id, 'emu', 'avd', 'name']).split(/\r?\n/)[0] === requested);
    if (!serial) {
        const avd = requested || avds[0];
        if (!avd) throw new Error('Create a phone in Android Studio > Device Manager first.');
        const occupied = run(adb, ['devices']);
        let port = 5554;
        while (occupied.includes(`emulator-${port}`)) port += 2;
        serial = `emulator-${port}`;
        console.log(`Starting ${avd}…`);
        const child = spawn(emulator, ['-avd', avd, '-port', String(port)], { detached: true, stdio: 'ignore' });
        child.on('error', error => { console.error(error.message); cleanup(); process.exit(1); });
        child.unref();
    }
    let booted = false;
    for (let attempt = 0; attempt < 180; attempt++) {
        try { booted = run(adb, ['-s', serial, 'shell', 'getprop', 'sys.boot_completed']) === '1'; } catch { /* Still booting. */ }
        if (booted) break;
        await delay();
    }
    if (!booted) throw new Error('Android did not boot within three minutes. Check Android Studio Device Manager.');
    const url = new URL(process.env.SIMULATOR_URL || 'http://localhost:8787');
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('SIMULATOR_URL must be an HTTP or HTTPS URL.');
    const local = ['localhost', '127.0.0.1'].includes(url.hostname);
    const ready = async () => {
        try { return (await fetch(url, { signal: AbortSignal.timeout(2000) })).ok; } catch { return false; }
    };
    let existing;
    try { existing = await fetch(url, { signal: AbortSignal.timeout(2000) }); } catch { /* No reachable server. */ }
    if (existing && !existing.ok) throw new Error(`A server at ${url} returned HTTP ${existing.status}. Restart the app server with npm run dev, or set SIMULATOR_URL to a working frontend URL.`);
    if (!existing) {
        if (!local || (url.port || '80') !== '8787') throw new Error(`Start the app at ${url} first.`);
        server = spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'dev'], { cwd: root, stdio: 'inherit' });
        server.on('error', error => { console.error(error.message); process.exit(1); });
        let available = false;
        for (let attempt = 0; attempt < 60; attempt++) {
            if (server.exitCode !== null) throw new Error('The development server exited before becoming ready.');
            if (await ready()) { available = true; break; }
            await delay();
        }
        if (!available) throw new Error(`The app did not start at ${url}.`);
    }
    if (local) {
        const port = url.port || (url.protocol === 'https:' ? '443' : '80');
        run(adb, ['-s', serial, 'reverse', `tcp:${port}`, `tcp:${port}`]);
    }
    run(adb, ['-s', serial, 'shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', `'${url.href.replaceAll("'", '%27')}'`]);
    console.log(`Opened ${url} on ${serial}. Localhost is forwarded to your computer.\nIf this command started the app server, keep it running; Ctrl+C stops that server.`);
} catch (error) {
    cleanup();
    console.error(error.message);
    process.exitCode = 1;
}
