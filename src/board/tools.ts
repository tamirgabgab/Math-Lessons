import type { ToolId } from "../profiles/profiles";
import type { IconName } from "../ui/icons";

/** The tools that add something to the board. Shown in the tools menu and in the knowledge panel. */
export const TOOLS: Partial<Record<ToolId, { title: string; description: string; icon: IconName; shortcut?: string }>> = {
  investigate: { title: "חוקר הפונקציות", description: "תחום, אסימפטוטות, קיצון, פיתול, טבלה וגרף", icon: "function", shortcut: "Alt+I" },
  related: { title: "פונקציות קשורות", description: "הנגזרת, ‎1/f, ערך מוחלט ועוד, עם כללי המעבר", icon: "graph" },
  prob: { title: "הסתברות", description: "עץ, דיאגרמת ון וטבלה דו-ממדית", icon: "tree", shortcut: "Alt+P" },
  graph: { title: "גרף", description: "מערכת צירים אינטראקטיבית", icon: "graph", shortcut: "Alt+G" },
};
