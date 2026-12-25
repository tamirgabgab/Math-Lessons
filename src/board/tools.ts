import type { ToolId } from "../profiles/profiles";
import type { IconName } from "../ui/icons";

/** The tools that add something to the board. Shown in the tools menu and in the knowledge panel. */
export const TOOLS: Partial<Record<ToolId, { title: string; description: string; icon: IconName; shortcut?: string }>> = {
  prob: { title: "הסתברות", description: "עץ, דיאגרמת ון וטבלה דו-ממדית", icon: "tree", shortcut: "Alt+P" },
  graph: { title: "גרף", description: "מערכת צירים אינטראקטיבית", icon: "graph", shortcut: "Alt+G" },
};
