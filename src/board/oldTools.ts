import type { FigureSource } from "./boardActions";
import { NOTHING } from "../draw/inside";

/**
 * A figure on the board remembers the tool that made it. When a tool is gone, its figures open in the tool that took
 * its place, with the same data.
 */

/** "וקטורים בצעדים", which became a part of "וקטורים ומרחב בצעדים". Only its solids had a drawing. */
interface OldSolid { kind: "box" | "prism" | "pyramid" | "tetrahedron"; letters: string; lengths: string[]; angles: string[]; points: string[][]; one: string; two: string }
const FIXED: Record<OldSolid["kind"], (string | null)[]> = { box: ["90", "90", "90"], prism: [null, "90", "90"], pyramid: [null, null, null], tetrahedron: [null, null, null] };
const ASKS: Record<string, string> = { cross: "lines", "cross-plane": "plane", normal: "normal" };

function fromVectors(config: Record<string, unknown>): Record<string, unknown> {
  const t = config["vec.solid"] as OldSolid | undefined;
  if (config["vec.task"] !== "solid" || !t) return { "sp.group": "vectors" };
  const ask = ASKS[String(config["vec.solid.task"])];
  const points = t.points.filter(([name, on]) => name.trim() && on.trim()).map(([name, on, k, l]) => `${name.trim()}=${on.replace(/\s/g, "")}${on.replace(/[\s']/g, "").length === 3 ? "" : ` ${k}:${l}`}`);
  return {
    "sp.group": "basis",
    "sp.frame": t.kind === "tetrahedron" ? "tetra" : t.kind,
    "sp.letters": t.letters,
    "sp.points": points.join("; "),
    "sp.numbers": true,
    "sp.sizes": [...t.lengths, ...t.angles.map((x, i) => FIXED[t.kind][i] ?? x)],
    "sp.ask": ask ?? "express",
    ...(ask ? { "sp.others": { [ask]: [t.one, t.two] } } : { "sp.pair": [t.one, config["vec.solid.task"] === "angle" ? t.two : ""] }),
  };
}

/** What a figure of "מרחב בצעדים" didn't have yet, so that it doesn't get what was typed since then. */
const NEW_FIELDS = { "sp.ask": "express", "sp.letters": "", "sp.way": "equations" };

/** "טבלה משלימה" and "התפלגות בינומית" are the quick side of "הסתברות בצעדים", with the same fields. */
const QUICK = ["table", "binomial"];

export function currentSource({ tool, config }: FigureSource): FigureSource {
  if (QUICK.includes(tool as string)) return { tool: "chance", config: { ...config, "chance.mode": tool, "chance.how": "quick" } };
  // a graph of "חוקר הפונקציות"
  if ((tool as string) === "investigate") return { tool: "study", config: { ...config, "study.how": "quick" } };
  // a figure that was made before there was a choice
  if (tool === "chance") return { tool, config: { "chance.how": "full", ...config } };
  if (tool === "study") return { tool, config: { "study.how": "full", ...config } };
  if ((tool as string) === "vectors") return { tool: "spatial", config: { ...NEW_FIELDS, ...fromVectors(config) } };
  if (tool === "solids") return { tool, config: { "solids.inside": NOTHING, ...config } };
  if (tool === "spatial") return { tool, config: { ...NEW_FIELDS, ...config } };
  return { tool, config };
}
