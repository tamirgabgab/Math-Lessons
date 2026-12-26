import { loadSetting } from "../settings";

/** "יימחק בעוד 12 ימים", for something that is in the trash. */
export function daysLeft(deletedAt: number, now = Date.now()): string {
  const days = Math.max(0, Math.ceil(loadSetting("trashDays") - (now - deletedAt) / (24 * 3600 * 1000)));
  return days <= 1 ? "יימחק תוך יום" : days === 2 ? "יימחק בעוד יומיים" : `יימחק בעוד ${days} ימים`;
}
