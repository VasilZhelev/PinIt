"use client";

/** Notification permission, or "unsupported" (e.g. iOS Safari outside an installed PWA). */
export function notifyPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

async function registration() {
  if (!("serviceWorker" in navigator)) return null;
  try {
    return (await navigator.serviceWorker.getRegistration("/")) ?? (await navigator.serviceWorker.register("/sw.js"));
  } catch {
    return null;
  }
}

/** Ask for permission (must run from a tap). */
export async function enableNotifications(): Promise<NotificationPermission | "unsupported"> {
  if (notifyPermission() === "unsupported") return "unsupported";
  await registration();
  return Notification.requestPermission();
}

/** System notification when allowed; silently does nothing otherwise. */
export async function systemNotify(title: string, body: string, tag: string) {
  if (notifyPermission() !== "granted") return;
  const opts: NotificationOptions = { body, tag, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", data: { url: "/#outages" } };
  const reg = await registration();
  try {
    if (reg) await reg.showNotification(title, opts);
    else new Notification(title, opts);
  } catch {
    /* Android Chrome without SW: ignore, in-app banner still shows */
  }
  navigator.vibrate?.([120, 60, 120]);
}
