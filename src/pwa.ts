import { useEffect, useState } from "react";
import { lessonIsOpen } from "./openLessons";

/** Chrome/Edge's "install this site as an app" event (not in the standard DOM typings). */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// The event can fire before React renders, so it's captured as soon as this module loads.
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferred = e as BeforeInstallPromptEvent;
  notify();
});
window.addEventListener("appinstalled", () => {
  deferred = null;
  notify();
});

function useChanges() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
}

/** Returns a function that shows the browser's install dialog, or null when installing isn't offered. */
export function useInstallPrompt(): (() => Promise<void>) | null {
  useChanges();
  if (!deferred) return null;
  return async () => {
    const event = deferred;
    if (!event) return;
    await event.prompt();
    await event.userChoice;
    deferred = null;
    notify();
  };
}

// ---------- a new version of the site ----------

/**
 * A new version is downloaded in the background and waits: it never replaces the files under a lesson that is open.
 * It starts when the teacher asks for it on the home screen, or by itself after the whole app was closed.
 */
let waiting: ServiceWorker | null = null;
const CHECK_EVERY = 60 * 60_000;

async function watchForUpdates() {
  const registration = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL });
  const offer = (worker: ServiceWorker | null) => {
    // the first visit has nothing to replace
    if (!worker || !navigator.serviceWorker.controller) return;
    waiting = worker;
    notify();
  };
  offer(registration.waiting);
  registration.addEventListener("updatefound", () => {
    const worker = registration.installing;
    worker?.addEventListener("statechange", () => worker.state === "installed" && offer(worker));
  });
  // the browser looks for a new version only when a page loads, and the board stays open for days
  let checked = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || Date.now() - checked < CHECK_EVERY) return;
    checked = Date.now();
    void registration.update().catch(() => {}); // offline
  });
}
if (import.meta.env.PROD && "serviceWorker" in navigator) window.addEventListener("load", () => void watchForUpdates().catch(() => {}));

/** Returns a function that moves to the new version, or null when there is none. It returns false when a lesson is open somewhere. */
export function useUpdate(): (() => Promise<boolean>) | null {
  useChanges();
  const worker = waiting;
  if (!worker) return null;
  return async () => {
    if (await lessonIsOpen()) return false;
    navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
    worker.postMessage({ type: "SKIP_WAITING" });
    return true;
  };
}
