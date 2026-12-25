import type { ItemKind, LibraryItem } from "./types";

/** A saved item of the first library (October 2026), which was sorted by course and not by topic. */
export interface OldSnippet {
  id: string;
  topic: "linear1" | "linear2" | "infi1";
  subtopic?: string;
  title: string;
  kind: "para" | "math";
  body: string;
}

const BY_SUBTOPIC: Record<string, string> = {
  "מספרים מרוכבים": "linalg.complex",
  "שדות": "linalg.fields",
  "מערכות משוואות": "linalg.systems",
  "מטריצות": "linalg.matrices",
  "מרחבים וקטוריים": "linalg.spaces",
  "העתקות לינאריות": "linalg.maps",
  "דטרמיננטות": "linalg.det",
  "תבניות תרגיל": "linalg.proofs",
  "ערכים עצמיים ולכסון": "linalg.eigen",
  "מרחבי מכפלה פנימית": "linalg.inner",
  "צורת ז'ורדן": "linalg.jordan",
  "תבניות בילינאריות": "linalg.bilinear",
  "חסמים": "inf.sup",
  "סדרות": "inf.sequences",
  "טורים": "inf.series",
  "גבולות ורציפות": "inf.limits",
  "נגזרות": "inf.derivative",
  "אינטגרלים": "inf.integration",
};
const BY_COURSE: Record<OldSnippet["topic"], string> = { linear1: "linalg.systems", linear2: "linalg.eigen", infi1: "inf.limits" };
const COURSE: Record<OldSnippet["topic"], string> = { linear1: "לינארית 1", linear2: "לינארית 2", infi1: "חדו״א 1" };

const textKind = (body: string): ItemKind => (/^\*\*(המ|מ)שפט/.test(body) ? "theorem" : /^\*\*הגדרה/.test(body) ? "definition" : "method");

/** Items that are already in the current format are returned as they are. */
export function upgradeSnippet(item: LibraryItem | OldSnippet): LibraryItem {
  if (item.kind !== "para" && item.kind !== "math") return item as LibraryItem;
  const { id, topic, subtopic, title, kind, body } = item as OldSnippet;
  return {
    id,
    topic: (subtopic && BY_SUBTOPIC[subtopic]) || BY_COURSE[topic] || "linalg.systems",
    kind: kind === "math" ? "formula" : textKind(body),
    title,
    body,
    keywords: [subtopic, COURSE[topic]].filter((x): x is string => Boolean(x)),
    builtin: false,
  };
}
