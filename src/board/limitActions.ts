import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { grid } from "../draw/grid";
import { insertDiagram } from "../probability/materialize";
import { answersHidden } from "../settings";
import { limitTable } from "../values/limitTable";

/** Adds the table of a limit under its equation. Every value waits under a "?" until it's clicked. */
export function insertLimitTable(api: ExcalidrawImperativeAPI, limit: string, typed: string) {
  const { xs, ys, latex } = limitTable(limit, typed)!;
  const hidden = answersHidden();
  const values = ys.slice(1);
  const cells = grid([xs, hidden ? ys.map((y, i) => (i ? "?" : y)) : ys], { headerColumn: true, widths: xs.map((_, i) => ys[i].length * 11 + 28) });
  insertDiagram(api, cells.map((s) => (hidden && s.type === "text" && s.text === "?" ? { ...s, customData: { ...s.customData, cover: values.shift() } } : s)), { tool: "values", config: { latex } });
}
