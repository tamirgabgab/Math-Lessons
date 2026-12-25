import type { ItemKind, LibraryItem, TopicId } from "./types";

/** A personal snippet as the October 2026 version of the app stored it. */
export interface LegacySnippet {
  id: string;
  topic: "linear1" | "linear2" | "infi1";
  subtopic?: string;
  title: string;
  kind: "para" | "math";
  body: string;
  builtin: boolean;
}

export const isLegacySnippet = (x: LibraryItem | LegacySnippet): x is LegacySnippet => x.kind === "para" || x.kind === "math";

const COURSE: Record<LegacySnippet["topic"], TopicId> = { linear1: "linalg.matrices", linear2: "linalg.eigen", infi1: "inf.limits" };

/** The old sub-topics were free text; these are the ones the app itself suggested. */
const SUBTOPIC: Record<string, TopicId> = {
  "מספרים מרוכבים": "cx.algebra",
  "שדות": "linalg.fields",
  "מערכות משוואות": "linalg.systems",
  "מטריצות": "linalg.matrices",
  "דטרמיננטות": "linalg.det",
  "מרחבים וקטוריים": "linalg.spaces",
  "העתקות לינאריות": "linalg.maps",
  "ערכים עצמיים ולכסון": "linalg.eigen",
  "מרחבי מכפלה פנימית": "linalg.inner",
  "צורת ז'ורדן": "linalg.jordan",
  "תבניות בילינאריות": "linalg.forms",
  "חסמים": "inf.reals",
  "סדרות": "inf.sequences",
  "טורים": "inf.series",
  "גבולות ורציפות": "inf.limits",
  "נגזרות": "calc.derivative",
  "אינטגרלים": "calc.integral",
};

const kindOf = (s: LegacySnippet): ItemKind =>
  s.kind === "math" ? "formula" : /^\W*הגדרה/.test(s.body) ? "definition" : /^\W*משפט/.test(s.body) ? "theorem" : "method";

export const fromLegacySnippet = (s: LegacySnippet): LibraryItem => ({
  id: s.id,
  topic: SUBTOPIC[s.subtopic?.trim() ?? ""] ?? COURSE[s.topic] ?? "inf.limits",
  kind: kindOf(s),
  title: s.title,
  body: s.body,
  keywords: s.subtopic?.trim() ? [s.subtopic.trim()] : [],
  builtin: false,
});
