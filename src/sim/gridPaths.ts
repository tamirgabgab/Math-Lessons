import { choose } from "../steps/binomial";
import { arrowTo } from "./mechanics";
import { dot, formula, INK, line, ltr, poly, text, type P } from "./svg";
import { random } from "./trials";
import type { Sim } from "./types";

/** Paths from one corner of a grid to the other, only to the right and up: how many get to each node, or with what probability. */
type State = {
  w: number; h: number;
  what: "count" | "chance";
  /** The probability to go right, in every node. */
  p: number;
  /** A node that every path must pass. It's always in the grid. */
  through: boolean; mx: number; my: number;
  numbers: boolean;
  /** The node that was clicked. −1: none. */
  x: number; y: number;
  seed: number;
  /** How much of the path was drawn. 0: there is none. */
  t: number;
};

const AREA = { x: 70, y: 74, w: 500, h: 252 };

const inGrid = (s: State, x: number, y: number) => x >= 0 && y >= 0 && x <= s.w && y <= s.h;

/** The ways from A to the node, or the probability to get there. With a node that must be passed: only through it, and 0 where no such path passes. */
export function valueAt(s: State, x: number, y: number): number {
  const ways = (a: number, b: number) => (a < 0 || b < 0 ? 0 : s.what === "count" ? choose(a + b, a) : choose(a + b, a) * s.p ** a * (1 - s.p) ** b);
  if (!s.through || (x <= s.mx && y <= s.my)) return ways(x, y);
  return ways(s.mx, s.my) * ways(x - s.mx, y - s.my);
}
/** One path, as steps: true is to the right. Each of the paths has the same chance, or each step goes right with probability p and may leave the grid. */
export function pathOf(s: State): boolean[] {
  const next = random(s.seed);
  if (s.what === "chance") {
    const out: boolean[] = [];
    for (let x = 0, y = 0; inGrid(s, x, y) && !(x === s.w && y === s.h); ) {
      out.push(next() < s.p);
      if (out[out.length - 1]) x++;
      else y++;
    }
    return out;
  }
  // in a random order: the next one is to the right with the part of those that are left
  const mixed = (right: number, up: number) => Array.from({ length: right + up }, () => { const goes = next() * (right + up) < right; if (goes) right--; else up--; return goes; });
  return s.through ? [...mixed(s.mx, s.my), ...mixed(s.w - s.mx, s.h - s.my)] : mixed(s.w, s.h);
}

const place = (s: State) => {
  const cell = Math.min(AREA.w / s.w, AREA.h / s.h, 72);
  const left = AREA.x + (AREA.w - cell * s.w) / 2;
  const bottom = AREA.y + (AREA.h + cell * s.h) / 2;
  return { cell, at: (x: number, y: number): P => [left + x * cell, bottom - y * cell], node: (px: number, py: number): [number, number] => [Math.round((px - left) / cell), Math.round((bottom - py) / cell)] };
};
const short = (v: number, digits = 3) => String(Number(v.toFixed(digits)));

export const gridPaths: Sim<State> = {
  id: "grid-paths",
  title: "מסלולים ברשת",
  about: "מפינה לפינה, רק ימינה ולמעלה. ליד כל צומת כתוב כמה מסלולים מגיעים אליו, וזה משולש פסקל. אפשר גם נקודה שחייבים לעבור בה, והסתברות",
  play: "מסלול אקראי אחד, צעד אחר צעד",
  initial: { w: 4, h: 3, what: "count", p: 0.5, through: false, mx: 2, my: 1, numbers: true, x: -1, y: -1, seed: 1, t: 0 },
  draw(s, shown) {
    const { cell, at } = place(s);
    const chance = s.what === "chance";
    const must = s.through;
    const write = (v: number) => (chance ? short(v) : String(v));
    const corner = (x: number, y: number) => x === s.w && y === s.h;
    const range = (n: number) => Array.from({ length: n + 1 }, (_, i) => i);
    const open = shown("total");
    // a path that must pass P has nothing to do outside of these two parts
    const dead = (x: number, y: number) => must && !(x <= s.mx && y <= s.my) && !(x >= s.mx && y >= s.my);
    const size = Math.min(17, Math.max(12, cell * 0.3));
    const before = ([[s.x - 1, s.y, s.p], [s.x, s.y - 1, 1 - s.p]] as const).filter(([x, y]) => inGrid(s, x, y) && inGrid(s, s.x, s.y) && valueAt(s, x, y) > 0 && !dead(x, y) && !dead(s.x, s.y));
    const sum = before.length ? `${corner(s.x, s.y) && !open ? "?" : write(valueAt(s, s.x, s.y))} = ${before.map(([x, y, p]) => `${chance ? `${short(p, 2)}·` : ""}${write(valueAt(s, x, y))}`).join(" + ")}` : "";

    const steps = pathOf(s);
    const gone = s.t * steps.length;
    const nodes: P[] = [[0, 0]];
    for (const right of steps) { const [x, y] = nodes[nodes.length - 1]; nodes.push(right ? [x + 1, y] : [x, y + 1]); }
    const walked = nodes.slice(0, Math.floor(gone) + 1);
    const ahead = nodes[Math.floor(gone) + 1];
    if (ahead) { const [x, y] = walked[walked.length - 1]; const k = gone - Math.floor(gone); walked.push([x + (ahead[0] - x) * k, y + (ahead[1] - y) * k]); }
    const left = !inGrid(s, ...(nodes[nodes.length - 1] as [number, number]));
    const missed = must && !nodes.some(([x, y]) => x === s.mx && y === s.my);

    const ways = (a: number, b: number) => `\\binom{${a + b}}{${a}}`;
    const powers = (a: number, b: number) => [a ? `${short(s.p, 2)}${a > 1 ? `^{${a}}` : ""}` : "", b ? `${short(1 - s.p, 2)}${b > 1 ? `^{${b}}` : ""}` : ""].filter(Boolean).map((x) => `\\cdot ${x}`).join("");
    const parts: [number, number][] = must ? [[s.mx, s.my], [s.w - s.mx, s.h - s.my]] : [[s.w, s.h]];
    const total = valueAt(s, s.w, s.h);
    const latex = `${parts.map(([a, b]) => `${ways(a, b)}${chance ? powers(a, b) : ""}`).join("\\cdot ")}${chance ? "\\approx " : "="}${write(total)}`;
    return {
      svg: [
        ...range(s.w).map((x) => line(at(x, 0), at(x, s.h), { color: INK.soft, width: 1.5 })),
        ...range(s.h).map((y) => line(at(0, y), at(s.w, y), { color: INK.soft, width: 1.5 })),
        ...before.map(([x, y]) => arrowTo(at(x, y), at(s.x, s.y), INK.orange, 4)),
        s.t > 0 ? poly(walked.map(([x, y]) => at(x, y)), { color: s.t >= 1 && (left || missed) ? INK.soft : INK.green, width: 6, opacity: 0.75 }) : "",
        ...range(s.w).flatMap((x) => range(s.h).map((y) => {
          const near = before.some(([a, b]) => a === x && b === y);
          const mine = x === s.x && y === s.y;
          const value = dead(x, y) ? "" : corner(x, y) && !open ? "?" : s.numbers || near || mine || corner(x, y) ? write(valueAt(s, x, y)) : "";
          return dot(at(x, y), dead(x, y) ? INK.grid : near || mine ? INK.orange : INK.line, 4) + (value && text(at(x, y)[0] - 7, at(x, y)[1] - size * 0.75, ltr(value), { size, anchor: "end", bold: near || mine || corner(x, y), color: near || mine ? INK.orange : INK.blue }));
        })),
        text(at(0, 0)[0] - 12, at(0, 0)[1] + 16, "A", { size: 19, bold: true }),
        text(at(s.w, s.h)[0] + 16, at(s.w, s.h)[1] - 12, "B", { size: 19, bold: true }),
        must ? text(at(s.mx, s.my)[0] + 17, at(s.mx, s.my)[1] + 16, "P", { size: 19, bold: true, color: INK.red }) : "",
        open ? formula(14, 8, latex, INK.line, 18) : "",
        sum ? text(626, 24, ltr(sum), { size: 19, bold: true, color: INK.orange, anchor: "end" }) : "",
        s.t > 0 ? text(320, 364, ltr(steps.slice(0, Math.ceil(gone)).map((right) => (right ? "→" : "↑")).join(" ")), { size: 20, color: INK.green, bold: true }) : "",
      ].join(""),
      handles: must ? [{ id: "P", label: "הנקודה שחייבים לעבור בה", x: at(s.mx, s.my)[0], y: at(s.mx, s.my)[1], color: INK.red }] : [],
      facts: [
        ...(must ? [
          { id: "first", label: chance ? "ההסתברות להגיע ל-P" : "מסלולים מ-A ל-P", value: write(valueAt(s, s.mx, s.my)) },
          { id: "second", label: chance ? "ההסתברות מ-P ל-B" : "מסלולים מ-P ל-B", value: write(valueAt({ ...s, through: false }, s.w - s.mx, s.h - s.my)) },
        ] : []),
        { id: "total", label: chance ? (must ? "להגיע ל-B דרך P" : "ההסתברות להגיע ל-B") : must ? "מסלולים מ-A ל-B דרך P" : "מסלולים מ-A ל-B", value: write(total) },
      ],
      hint: s.t >= 1 && left ? "המסלול יצא מהרשת לפני B, ולכן הוא לא נספר"
        : s.t >= 1 && missed ? "המסלול לא עבר ב-P, ולכן הוא לא נספר"
        : sum ? "לצומת מגיעים רק משמאל או מלמטה, ולכן מחברים" : "לוחצים על צומת ורואים מאיזה שני מספרים הוא בא",
    };
  },
  controls: (s) => [
    { kind: "choice", label: "מה כתוב בצמתים", value: s.what, options: [["count", "כמה מסלולים"], ["chance", "הסתברות להגיע"]], set: (what) => ({ ...s, what: what as State["what"], t: 0 }) },
    { kind: "slider", label: "צעדים ימינה", value: s.w, text: String(s.w), min: 1, max: 7, step: 1, set: (w) => ({ ...s, w, mx: Math.min(s.mx, w), t: 0 }) },
    { kind: "slider", label: "צעדים למעלה", value: s.h, text: String(s.h), min: 1, max: 6, step: 1, set: (h) => ({ ...s, h, my: Math.min(s.my, h), t: 0 }) },
    ...(s.what === "chance" ? [{ kind: "slider" as const, label: "p, ההסתברות ללכת ימינה", value: s.p, text: s.p.toFixed(2), min: 0.05, max: 0.95, step: 0.05, set: (p: number) => ({ ...s, p: Number(p.toFixed(2)), t: 0 }) }] : []),
    { kind: "check", label: "חייבים לעבור ב-P", value: s.through, set: (through) => ({ ...s, through, t: 0 }) },
    { kind: "check", label: "מספרים ליד הצמתים", value: s.numbers, set: (numbers) => ({ ...s, numbers }) },
  ],
  drag(s, _, px, py) {
    const [x, y] = place(s).node(px, py);
    return { ...s, t: 0, mx: Math.min(s.w, Math.max(0, x)), my: Math.min(s.h, Math.max(0, y)) };
  },
  press(s, px, py) {
    const { at, node } = place(s);
    const [x, y] = node(px, py);
    if (!inGrid(s, x, y) || Math.hypot(px - at(x, y)[0], py - at(x, y)[1]) > 18 || (s.through && x === s.mx && y === s.my)) return null;
    return x === s.x && y === s.y ? { ...s, x: -1, y: -1 } : { ...s, x, y };
  },
  start: (s) => ({ ...s, t: 0, seed: s.seed + 1 }),
  step: (s, dt) => { const t = Math.min(1, s.t + dt / (0.6 * pathOf(s).length)); return { state: { ...s, t }, done: t >= 1 }; },
};
