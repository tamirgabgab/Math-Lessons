import type { IconName } from "../ui/icons";

/** The headings of the menu, in this order. */
const GROUPS = { item: "הפריט", calc: "פתרון וחישוב", draw: "גרפים וטבלאות", lines: "שורות", look: "עיצוב", out: "העתקה ושמירה" };

/** Every button that a selected equation can have. Which of them are always there is the setting `itemBar`, and the others are behind ⋯. */
export const ITEM_BUTTONS: { id: string; title: string; icon: IconName; group: keyof typeof GROUPS }[] = [
  { id: "edit", title: "ערוך", icon: "edit", group: "item" },
  { id: "fix", title: "תקן חלק", icon: "edit", group: "item" },
  { id: "graph", title: "הצג בגרף", icon: "graph", group: "draw" },
  { id: "follow", title: "חבר למחוון", icon: "link", group: "draw" },
  { id: "family", title: "משפחת פונקציות", icon: "graph", group: "draw" },
  { id: "solve", title: "פתור בצעדים", icon: "list", group: "calc" },
  { id: "units", title: "בדוק יחידות", icon: "ruler", group: "calc" },
  { id: "substitute", title: "הצב", icon: "solve", group: "calc" },
  { id: "check", title: "בדוק פתרונות", icon: "check", group: "calc" },
  { id: "decimals", title: "ערך עשרוני", icon: "approx", group: "calc" },
  { id: "values", title: "טבלת ערכים", icon: "table", group: "draw" },
  { id: "convert", title: "המר יחידות", icon: "swap", group: "calc" },
  { id: "operate", title: "פעולה על האגפים", icon: "both", group: "calc" },
  { id: "part", title: "פעולה על חלק", icon: "function", group: "calc" },
  { id: "back", title: "החזר את x", icon: "undo", group: "calc" },
  { id: "line", title: "על ציר", icon: "bars", group: "draw" },
  { id: "rows", title: "פעולת שורה", icon: "matrix", group: "calc" },
  { id: "change", title: "הצבה באינטגרל", icon: "swap", group: "calc" },
  { id: "parts", title: "בחלקים", icon: "columns", group: "calc" },
  { id: "fractions", title: "שברים חלקיים", icon: "list", group: "calc" },
  { id: "hopital", title: "לופיטל", icon: "function", group: "calc" },
  { id: "approach", title: "טבלה לגבול", icon: "table", group: "draw" },
  { id: "epsilon", title: "לפי ההגדרה", icon: "check", group: "calc" },
  { id: "negate", title: "שלול", icon: "swap", group: "calc" },
  { id: "reduce", title: "פתח בדירוג", icon: "matrix", group: "calc" },
  { id: "next", title: "שורה הבאה", icon: "nextLine", group: "lines" },
  { id: "break", title: "שבור שורה", icon: "nextLine", group: "lines" },
  { id: "split", title: "פרק לשורות", icon: "list", group: "lines" },
  { id: "cases", title: "פצל למקרים", icon: "columns", group: "lines" },
  { id: "unite", title: "אחד את המקרים", icon: "both", group: "lines" },
  { id: "signs", title: "טבלת סימנים", icon: "table", group: "draw" },
  { id: "signsEmpty", title: "טבלה ריקה", icon: "table", group: "draw" },
  { id: "number", title: "מספר", icon: "hash", group: "look" },
  { id: "frame", title: "מסגרת", icon: "frame", group: "look" },
  { id: "colour", title: "צבע חלקים", icon: "marker", group: "look" },
  { id: "bond", title: "קשר לציור", icon: "bond", group: "draw" },
  { id: "word", title: "Word", icon: "download", group: "out" },
  { id: "copyText", title: "העתק ל-WhatsApp", icon: "copy", group: "out" },
  { id: "copyPicture", title: "העתק כתמונה", icon: "image", group: "out" },
  { id: "save", title: "שמור לספרייה", icon: "star", group: "out" },
  { id: "forces", title: "ערוך כוחות", icon: "arrow", group: "item" },
  { id: "style", title: "העתק עיצוב", icon: "brush", group: "look" },
  { id: "link", title: "קישור", icon: "link", group: "item" },
  { id: "ink", title: "נתק את הכתב", icon: "unlink", group: "item" },
  { id: "wipe", title: "מחק את הכתב", icon: "eraser", group: "item" },
  { id: "zoom", title: "התקרב", icon: "zoom", group: "item" },
];

/** The buttons that are in the bar, and those that are in its menu. */
export const divided = <T extends { id: string }>(actions: readonly T[], shown: readonly string[]): { bar: T[]; more: T[] } => ({
  bar: actions.filter((a) => shown.includes(a.id)),
  more: actions.filter((a) => !shown.includes(a.id)),
});

/** The menu, under headings. What only other items have, like a graph, is about the item itself. */
export function grouped<T extends { id: string }>(actions: readonly T[]): { title: string; items: T[] }[] {
  const groupOf = (id: string) => ITEM_BUTTONS.find((b) => b.id === id)?.group ?? "item";
  return Object.entries(GROUPS)
    .map(([id, title]) => ({ title, items: actions.filter((a) => groupOf(a.id) === id) }))
    .filter((g) => g.items.length);
}
