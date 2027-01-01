import { useSyncExternalStore } from "react";
import { loadSetting, onSettingsChange, saveSetting, type ThemeChoice } from "../settings";

export type Theme = "dark" | "light";

/**
 * The one place that decides what "Auto" means. The teacher asked for Auto = dark
 * (Windows on this PC reports "light" for apps, so following the system would give light).
 */
export function resolveTheme(choice: ThemeChoice): Theme {
  return choice === "light" ? "light" : "dark";
}

export const currentTheme = (): Theme => resolveTheme(loadSetting("theme"));

export const setThemeChoice = (choice: ThemeChoice) => saveSetting("theme", choice);

export const toggleTheme = () => setThemeChoice(currentTheme() === "dark" ? "light" : "dark");

/** Keeps <html data-theme>, and the size of the interface, in step with the settings; app.css reads them. */
export function installTheme() {
  const apply = () => {
    document.documentElement.dataset.theme = currentTheme();
    document.documentElement.style.setProperty("--ui", String(loadSetting("uiSize")));
  };
  apply();
  // another tab (or the teacher window) changed the setting
  window.addEventListener("storage", (e) => {
    if (e.key?.startsWith("math-lessons:")) window.dispatchEvent(new Event("math-lessons:settings"));
  });
  window.addEventListener("math-lessons:settings", apply);
  onSettingsChange(apply);
}

const subscribe = (fn: () => void) => {
  const off = onSettingsChange(fn);
  window.addEventListener("math-lessons:settings", fn);
  return () => {
    off();
    window.removeEventListener("math-lessons:settings", fn);
  };
};

export const useTheme = (): Theme => useSyncExternalStore(subscribe, currentTheme);
export const useThemeChoice = (): ThemeChoice => useSyncExternalStore(subscribe, () => loadSetting("theme"));
