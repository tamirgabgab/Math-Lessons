import { useSyncExternalStore } from "react";
import { onSettingsChange } from "./settings";

let version = 0;
onSettingsChange(() => version++);
// another tab changed them: see installTheme
if (typeof window !== "undefined") window.addEventListener("math-lessons:settings", () => version++);

const subscribe = (fn: () => void) => {
  const off = onSettingsChange(fn);
  window.addEventListener("math-lessons:settings", fn);
  return () => {
    off();
    window.removeEventListener("math-lessons:settings", fn);
  };
};

/** Draws the component again whenever a setting changes. The number is for the lists of dependencies. */
export const useSettingsVersion = (): number => useSyncExternalStore(subscribe, () => version);
