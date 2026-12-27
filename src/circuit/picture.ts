import { add, along, arrow, mult, sub, unit, type P } from "../draw/figures";
import { abs, arg, clean, type Cx } from "../electricity/complex";
import { component, label } from "../electricity/draw";
import { plainName } from "../math/names";
import { COLORS, dot, line, text, type Skeleton } from "../probability/shapes";
import { isWithin, KINDS, valueOf, type Circuit, type Part, type Spot } from "./circuit";
import type { Reading, Readings } from "./solve";

/** The circuit as it's drawn on the board. The first shape is a line that starts at the first part, so the place of the grid can be found again. */

/** One square of the grid on the board. */
export const STEP = 40;
const at = (s: Spot): P => [s[0] * STEP, s[1] * STEP];
export const flatOf = (p: Part) => p.a[1] === p.b[1];

export function nameOf(part: Part): string {
  const name = plainName(part.name);
  const v = KINDS[part.kind].unit ? valueOf(part) : null;
  const value = v === null ? part.value.trim() : `${label(v, KINDS[part.kind].unit)}${part.phase?.trim() ? `∠${part.phase.trim().replace("°", "")}°` : ""}`;
  return [name, value].filter(Boolean).join(" = ");
}

const written = (z: Cx, u: string, ac: boolean) => {
  const c = clean(z);
  return ac && c.im ? `${label(abs(z), u)}∠${Number(arg(z).toPrecision(3))}°` : label(ac && c.re < 0 ? abs(z) : Math.abs(c.re), u) + (ac && c.re < 0 ? "∠180°" : "");
};
/** What is written beside a part when its answer is uncovered. A meter shows only what it measures. */
export function answerOf(part: Part, { V, I }: Reading, ac: boolean): string {
  const volts = V ? written(V, "V", ac) : "המתח לא מוגדר";
  if (part.kind === "U" || (part.kind === "S" && part.open)) return volts;
  if (part.kind === "V" || part.kind === "E" || part.kind === "A") return written(I, "A", ac);
  if (part.kind === "I") return volts;
  const power = part.kind === "B" && V ? `\n${label((abs(V) * abs(I)) / (ac ? 2 : 1), "W")}` : "";
  return `${written(I, "A", ac)}\n${volts}${power}`;
}
/** Where the first line of the answer is: under a part that lies, and under the name of one that stands. */
export const answerPlace = (p: Part): P => { const m = along(at(p.a), at(p.b), 0.5); return flatOf(p) ? [m[0], m[1] + 29] : [m[0] + 26, m[1] + 20]; };

export function circuitPicture(circuit: Circuit, answers: Readings | null = null, letters: readonly [string, Spot][] = []): Skeleton[] {
  const out: Skeleton[] = [];
  for (const p of circuit.parts) {
    const [a, b] = [at(p.a), at(p.b)];
    if (p.kind === "W") { out.push(line(a[0], a[1], b[0], b[1])); continue; }
    const reading = answers?.of.get(p.id);
    out.push(...component(p.kind === "E" ? "V" : p.kind, a, b, nameOf(p), { ac: p.kind === "E", open: p.open, lit: Boolean(reading && abs(reading.I) > 1e-9) }));
    if (!reading || !circuit.seen.includes(p.id)) continue;
    const [x, y] = answerPlace(p);
    answerOf(p, reading, answers!.ac).split("\n").forEach((s, i) => out.push(text(x, y + 18 * i, s, { size: 15, color: COLORS.result, anchor: flatOf(p) ? "center" : "left" })));
    // the way of the current, on the wire beside the part. Of alternating current it's the way that is called positive
    if (abs(reading.I) > 1e-9 && p.kind !== "I") {
      const [from, to] = answers!.ac || clean(reading.I).re > 0 ? [a, b] : [b, a];
      const u = unit(sub(to, from));
      out.push(arrow(add(to, mult(u, -13)), to, { color: COLORS.result, width: 2 }));
    }
  }
  const ends = circuit.parts.flatMap((p) => [p.a, p.b]);
  const seen = new Set<string>();
  for (const s of ends) {
    if (seen.has(s.join())) continue;
    seen.add(s.join());
    const meet = ends.filter((q) => q.join() === s.join()).length + 2 * circuit.parts.filter((p) => p.kind === "W" && isWithin(p, s)).length;
    if (meet > 2) out.push(dot(...at(s)));
  }
  for (const [name, s] of letters) { const [x, y] = at(s); out.push(text(x - 14, y - 14, name, { size: 18, color: COLORS.result })); }
  return out;
}
