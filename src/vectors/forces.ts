import { NAMES } from "../graph/fromLatex";
import { against, readSpec, short } from "./components";
import type { Arrow } from "./resultant";

/** The equations of motion of forces that were drawn as arrows. Pure. */

/** 0: balance. 1 and -1: the acceleration is along the axis or against it, and that side is the positive one. */
export type Motion = 0 | 1 | -1;
export interface Motions { x: Motion; y: Motion }

/** F_1, F_net or μN as LaTeX. */
const nameTex = (name: string) =>
  name
    .trim()
    .replace(/\\?(?<![a-zA-Z])(alpha|beta|gamma|theta|phi|mu|omega)(?![a-zA-Z])/g, (_, g: string) => `\\${g} `)
    .replace(/[α-ω]/g, (c) => NAMES[c] ?? c)
    // m_1g is m₁g
    .replace(/_\{([^{}]+)\}|_(\d+|[^{}\s\d]+)/g, (_, a: string, b: string) => { const s = a ?? b; return `_{${/^(?:\d+|.)$/.test(s) ? s : `\\text{${s}}`}}`; })
    .replace(/^[\u0590-\u05FF ]+/, (s) => `\\text{${s}}`);

/** The angle as it was typed: θ_1, θ1, 90-α. */
const angleTex = (typed: string) => {
  const tex = nameTex(typed.replace(/([a-zα-ω])(\d+)/gi, "$1_$2")).replace(/°/g, "^{\\circ}");
  return /[+\-−/]/.test(tex) ? `\\left(${tex}\\right)` : tex || "\\alpha ";
};

/** One line for each axis, and what looks wrong in them. Throws a message for the teacher. */
export function forceEquations(arrows: readonly Arrow[], motions: Motions): { lines: string[]; notes: string[] } {
  const bare = arrows.filter((a) => !a.spec).length;
  if (bare) throw new Error(`${bare === 1 ? "יש חץ בלי שם" : `יש ${bare} חצים בלי שם`}. מסמנים כל חץ כזה לבד, וכותבים את השם והזווית שלו בכפתור "רכיבים".`);
  const forces = arrows.map(({ spec, tail, tip }) => {
    const { tilt, angle } = readSpec(spec!, tail, tip);
    const { x, y, angle: drawn } = against(tail, tip, tilt, spec!.from);
    const name = nameTex(spec!.name);
    const at = angle === null ? angleTex(spec!.angle) : `${short(angle)}^{\\circ}`;
    const along = angle === 90 ? "" : angle === 0 ? name : `${name}\\cos ${at}`;
    const across = angle === 0 ? "" : angle === 90 ? name : `${name}\\sin ${at}`;
    const [onX, onY] = spec!.from === "x" ? [along, across] : [across, along];
    return { tilt, free: angle === null && !spec!.angle.trim() ? drawn : null, x: { sign: x, tex: onX }, y: { sign: y, tex: onY } };
  });
  if (forces.some((f) => f.tilt !== forces[0].tilt)) throw new Error('לחצים יש צירים שונים. כותבים לכולם את אותה "הטיית הצירים", בכפתור "רכיבים" של כל חץ.');
  const free = forces.flatMap((f) => (f.free === null ? [] : [f.free]));
  if (Math.max(...free) - Math.min(...free) > 2) throw new Error('לכמה חצים אין זווית, והם מצוירים בזוויות שונות. כותבים לכל אחד זווית משלו בכפתור "רכיבים", למשל α ו-β.');
  const notes: string[] = [];
  const lines = (["x", "y"] as const).flatMap((axis) => {
    const motion = motions[axis];
    const terms = forces.map((f) => ({ sign: f[axis].sign * (motion || 1), tex: f[axis].tex })).filter((t) => t.tex);
    if (!terms.length) {
      if (motion) throw new Error(`אין כוחות על ציר ${axis}, ולכן אין בו תאוצה.`);
      return [];
    }
    if (!motion && terms.every((t) => t.sign === terms[0].sign)) notes.push(`על ציר $${axis}$ כל הכוחות באותו כיוון, ולכן אין בו שיווי משקל.`);
    if (motion && terms.every((t) => t.sign < 0)) notes.push(`על ציר $${axis}$ כל הכוחות הפוכים לכיוון שנבחר לתאוצה.`);
    // the positive ones first
    const sum = [...terms].sort((a, b) => b.sign - a.sign).map((t, i) => `${t.sign < 0 ? "-" : i ? "+" : ""}${t.tex}`).join("");
    return [`\\Sigma F_{${axis}}=${sum}=${motion ? `ma${motions.x && motions.y ? `_{${axis}}` : ""}` : "0"}`];
  });
  return { lines, notes };
}
