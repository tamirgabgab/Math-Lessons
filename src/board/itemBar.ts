import type { IconName } from "../ui/icons";

/** Every button that a selected equation can have. Which of them are always there is the setting `itemBar`, and the others are behind ⋯. */
export const ITEM_BUTTONS: { id: string; title: string; icon: IconName }[] = [
  { id: "edit", title: "ערוך", icon: "edit" },
  { id: "graph", title: "הצג בגרף", icon: "graph" },
  { id: "solve", title: "פתור בצעדים", icon: "list" },
  { id: "units", title: "בדוק יחידות", icon: "ruler" },
  { id: "substitute", title: "הצב", icon: "solve" },
  { id: "check", title: "בדוק פתרונות", icon: "check" },
  { id: "decimals", title: "ערך עשרוני", icon: "approx" },
  { id: "values", title: "טבלת ערכים", icon: "table" },
  { id: "convert", title: "המר יחידות", icon: "swap" },
  { id: "operate", title: "פעולה על האגפים", icon: "both" },
  { id: "part", title: "פעולה על חלק", icon: "function" },
  { id: "back", title: "החזר את x", icon: "undo" },
  { id: "line", title: "על ציר", icon: "bars" },
  { id: "rows", title: "פעולת שורה", icon: "matrix" },
  { id: "change", title: "הצבה באינטגרל", icon: "swap" },
  { id: "parts", title: "בחלקים", icon: "columns" },
  { id: "hopital", title: "לופיטל", icon: "function" },
  { id: "reduce", title: "פתח בדירוג", icon: "matrix" },
  { id: "next", title: "שורה הבאה", icon: "nextLine" },
  { id: "break", title: "שבור שורה", icon: "nextLine" },
  { id: "split", title: "פרק לשורות", icon: "list" },
  { id: "cases", title: "פצל למקרים", icon: "columns" },
  { id: "unite", title: "אחד את המקרים", icon: "both" },
  { id: "signs", title: "טבלת סימנים", icon: "table" },
  { id: "signsEmpty", title: "טבלה ריקה", icon: "table" },
  { id: "number", title: "מספר", icon: "hash" },
  { id: "frame", title: "מסגרת", icon: "frame" },
  { id: "colour", title: "צבע חלקים", icon: "marker" },
  { id: "word", title: "Word", icon: "download" },
  { id: "copyText", title: "העתק ל-WhatsApp", icon: "copy" },
  { id: "copyPicture", title: "העתק כתמונה", icon: "image" },
  { id: "save", title: "שמור לספרייה", icon: "star" },
  { id: "forces", title: "ערוך כוחות", icon: "arrow" },
  { id: "style", title: "העתק עיצוב", icon: "brush" },
  { id: "link", title: "קישור", icon: "link" },
  { id: "ink", title: "נתק את הכתב", icon: "unlink" },
  { id: "wipe", title: "מחק את הכתב", icon: "eraser" },
  { id: "zoom", title: "התקרב", icon: "zoom" },
];

/** The buttons that are in the bar, and those that are in its menu. */
export const divided = <T extends { id: string }>(actions: readonly T[], shown: readonly string[]): { bar: T[]; more: T[] } => ({
  bar: actions.filter((a) => shown.includes(a.id)),
  more: actions.filter((a) => !shown.includes(a.id)),
});
