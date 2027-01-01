import { edge, solid, stop } from "../part/work";
import { readParts, rowAt, spliced, withoutColors, write, type Part, type Range, type Row } from "./parts";

/** One part of an equation gets another value, in the line itself. Nothing is checked: the line is meant to say something else now. Pure. */

const text = (p: Part) => withoutColors(write([p]));

/** The line with `typed` in the place of a part. Brackets, a sign and a · are added where the line would say something else without them. null: nothing would be left there, or it can't be read. */
export function fixPart(latex: string, { path, from, to }: Range, typed: string): string | null {
  let inside: Row;
  try {
    inside = readParts(typed);
  } catch {
    return null;
  }
  const root = readParts(latex);
  const row = rowAt(root, path);
  const { kind, color } = row[from];
  if (!inside.length && !row.some((p, i) => solid(p) && (i < from || i >= to))) return null;
  const [before, after] = [row.slice(0, from).filter(solid).at(-1), row.slice(to).find(solid)];
  const outer = { path: path.slice(0, -2), from: path[path.length - 2], to: path[path.length - 2] + 1 };
  const above = path.length ? rowAt(root, outer.path) : [];
  const holder: Part | undefined = above[outer.from];
  const isBase = holder?.kind === "script" && path[path.length - 1] === 0;
  const left = isBase && above.slice(0, outer.from).filter(solid).at(-1);
  const signed = inside.length > 1 && inside[0].kind === "sign";
  const sum = inside.slice(1).some((p) => p.kind === "sign");
  let [start, end] = [from, to];
  if (!inside.length) {
    // the sign of a term goes with it, and two terms need one between them
    if (kind === "sign" && to === from + 1) { if (!edge(before)) return null; }
    else if (before?.kind === "sign" && stop(after)) start = row.lastIndexOf(before);
    else if (edge(before) && after?.pieces[0] === "+") end = row.indexOf(after) + 1;
  } else if (kind === "sign") {
    // +3 that becomes 4
    if (to > from + 1 && inside[0].kind !== "sign" && !edge(before)) inside = [...readParts("+"), ...inside];
  } else {
    if (signed && before?.pieces[0] === "+" && stop(after)) start = row.lastIndexOf(before);
    else if (isBase ? inside.length > 1 || inside[0].kind === "script" || /frac/.test(inside[0].pieces[0]) : (signed && !edge(before)) || (sum && (!stop(after) || (!edge(before) && before!.pieces[0] !== "+"))))
      inside = [{ kind: "bracket", pieces: ["\\left(", "\\right)"], kids: [inside] }];
    const dot = readParts("\\cdot");
    if (before && !stop(before) && /\d$/.test(text(before)) && /^\d/.test(text(inside[0]))) inside = [...dot, ...inside];
    if (after && /^\d/.test(text(after)) && /\d$/.test(text(inside[inside.length - 1]))) inside = [...inside, ...dot];
  }
  if (color) inside = inside.map((p) => ({ ...p, color: p.color ?? color }));
  // 2a² with 3 is 2·3², and the · is beside the power and not in it
  if (left && /\d$/.test(text(left)) && inside.length === 1 && /^\d/.test(text(inside[0]))) return fixPart(latex, outer, write([{ ...holder!, kids: [inside, ...holder!.kids.slice(1)] }]));
  return write(spliced(root, { path, from: start, to: end }, inside));
}
