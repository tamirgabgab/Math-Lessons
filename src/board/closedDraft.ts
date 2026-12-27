import { loadSetting, resetSettings, saveSetting } from "../settings";
import type { Closed } from "./closed";

/** The last equation or paragraph that was closed before it was added. One is kept, in this browser, for a week. */
export type ClosedDraft = Closed & {
  at: number;
  /** The element that was being changed, and its lesson. */
  board?: string;
  existing?: string;
};
const KEPT = 7 * 24 * 60 * 60 * 1000;

export function readClosed(now = Date.now()): ClosedDraft | null {
  const { kind, value, at } = loadSetting("closedDraft") as Partial<ClosedDraft>;
  const text = kind === "math" ? (value as { latex?: unknown } | undefined)?.latex : kind === "para" ? (value as { source?: unknown } | undefined)?.source : null;
  return typeof text === "string" && text.trim() && typeof at === "number" && now - at < KEPT ? (loadSetting("closedDraft") as ClosedDraft) : null;
}
export const keepClosed = (typed: Closed, place: Pick<ClosedDraft, "board" | "existing">, at = Date.now()) => saveSetting("closedDraft", { ...typed, ...place, at });
export const forgetClosed = () => resetSettings(["closedDraft"]);
