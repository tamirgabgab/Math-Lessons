import type { TopicId } from "../library/types";
import type { Progress } from "../storage/db";

const NEXT: Record<string, Progress | undefined> = { none: "learning", learning: "done", done: undefined };

export const PROGRESS_LABEL: Record<Progress | "none", string> = { none: "עוד לא נלמד", learning: "בלימוד", done: "נלמד" };

/** Not started → learning → done → not started. */
export function nextProgress(progress: Record<TopicId, Progress>, topic: TopicId): Record<TopicId, Progress> {
  const out = { ...progress };
  const next = NEXT[out[topic] ?? "none"];
  if (next) out[topic] = next;
  else delete out[topic];
  return out;
}
