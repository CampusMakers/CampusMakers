import { notificationKey } from "./notificationReadState";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";

const isNative = () => Capacitor.isNativePlatform();
export const canNotify = () => isNative() || (typeof Notification !== "undefined" && window.isSecureContext);

export async function getNotificationPermission() {
    if (isNative()) {
        try {
            const { receive } = await PushNotifications.checkPermissions();
            return receive === "prompt-with-rationale" ? "default" : receive === "prompt" ? "default" : receive;
        } catch {
            return "unsupported";
        }
    }
    return canNotify() ? Notification.permission : "unsupported";
}

export async function requestNotificationPermission() {
    if (!canNotify()) return "unsupported";
    if (isNative()) {
        try {
            const { receive } = await PushNotifications.requestPermissions();
            return receive === "prompt-with-rationale" ? "default" : receive === "prompt" ? "default" : receive;
        } catch {
            return "unsupported";
        }
    }
    return Notification.requestPermission();
}

export function notifyNewItems(items, seenKeys) {
    if (isNative() || !canNotify() || Notification.permission !== "granted" || document.visibilityState === "visible") return;
    const seen = new Set(seenKeys);
    for (const item of items) {
        if (seen.has(notificationKey(item))) continue;
        const notification = new Notification(item.title, { tag: notificationKey(item) });
        notification.onclick = () => {
            window.focus();
            window.location.hash = item.href;
            notification.close();
        };
    }
}
