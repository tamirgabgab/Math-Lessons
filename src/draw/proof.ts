import { text, type Skeleton } from "../probability/shapes";
import { grid } from "./grid";

export interface ProofRow {
  claim: string;
  reason: string;
}

/** Short reasons that aren't theorems in the library. */
export const REASONS = [
  "נתון", "צלע משותפת", "זווית משותפת", "זוויות קודקודיות שוות", "זוויות צמודות משלימות ל-180°", "זוויות מתאימות בין מקבילים", "זוויות מתחלפות בין מקבילים",
  "זוויות חד-צדדיות בין מקבילים", "בנייה", "חיבור קטעים", "חיסור קטעים", "חיבור זוויות", "חיסור זוויות", "כלל המעבר",
  "חפיפה לפי צ.ז.צ", "חפיפה לפי ז.צ.ז", "חפיפה לפי צ.צ.צ", "חפיפה לפי צ.צ.ז", "צלעות מתאימות במשולשים חופפים", "זוויות מתאימות במשולשים חופפים",
  "דמיון לפי ז.ז", "דמיון לפי צ.ז.צ", "דמיון לפי צ.צ.צ", "יחס הצלעות במשולשים דומים", "רדיוסים באותו מעגל", "משלים ל-180° במשולש", "מ.ש.ל",
];

/** A formula after a Hebrew word keeps its own left-to-right order. */
const isolate = (s: string) => (/[\u0590-\u05FF]/.test(s) ? s : "\u2066" + s + "\u2069");

export function proofGrid({ given, prove, rows, reasons, numbers }: { given: string; prove: string; rows: ProofRow[]; reasons: boolean; numbers: boolean }): Skeleton[] {
  const table = grid(
    [[...(numbers ? ["#"] : []), "טענה", "נימוק"], ...rows.map((r, i) => [...(numbers ? [String(i + 1)] : []), r.claim, reasons ? r.reason : ""])],
    { rtl: true, align: "start", minWidth: 44, widths: numbers ? [44, 220, 260] : [220, 260] },
  );
  const right = Math.max(...table.map((s) => (s.type === "rectangle" ? s.x + (s.width ?? 0) : 0)));
  const lines = [given.trim() && `נתון: ${isolate(given.trim())}`, prove.trim() && `צ״ל: ${isolate(prove.trim())}`].filter(Boolean) as string[];
  return [...lines.map((l, i) => text(right, (i - lines.length) * 34 + 8, l, { size: 20, anchor: "right" })), ...table];
}
