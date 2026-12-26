import { useEffect, useState } from "react";
import type { ToolId } from "../profiles/profiles";
import { loadSetting, onSettingsChange, saveSetting } from "../settings";
import { TOOLS } from "./tools";

export const RECENT = 5;
/** The tool that was opened now comes first, and once. */
export const withRecent = (list: readonly string[], id: string) => [id, ...list.filter((x) => x !== id)].slice(0, RECENT);
export const toggled = (list: readonly string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
/** A tool that is gone since then is left out. */
export const known = (list: unknown): ToolId[] => (Array.isArray(list) ? list.filter((id): id is ToolId => typeof id === "string" && id in TOOLS) : []);

const read = () => ({ recent: known(loadSetting("recentTools")), favourites: known(loadSetting("favouriteTools")) });
export const rememberTool = (id: ToolId) => id in TOOLS && saveSetting("recentTools", withRecent(read().recent, id));
export const toggleFavourite = (id: ToolId) => saveSetting("favouriteTools", toggled(read().favourites, id));

/** The last tools and the ones with a star, on this computer. */
export function useToolMemory() {
  const [memory, setMemory] = useState(read);
  useEffect(() => onSettingsChange(() => setMemory(read())), []);
  return memory;
}
