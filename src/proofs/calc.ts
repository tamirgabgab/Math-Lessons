import type { Env } from "../investigate/expr";
import { samplesOf, typed, namesIn } from "../letters/cases";
import { solveFor } from "../letters/solve";
import { World, type Frac } from "../letters/world";
import type { Step } from "../linalg/answers";
import { Notes, NoWay } from "../steps/common";
import type { Expr } from "../investigate/expr";
import { foot, type P } from "../draw/figures";
import type { Points, Pt } from "./claims";
import { drawScene, type Scene } from "./figure";
import { meet, PROOFS, sceneOf } from "./library";
import type { Skeleton } from "../probability/shapes";

/**
 * Calculations with a theorem: lengths that are given (numbers, letters or expressions with x), and the relations of
 * the figure. A relation with one unknown is solved, and when there is none, one of the lengths becomes x.
 */
export interface Relation {
  why: string;
  /** How it's written on the board. */
  tex: string;
  /** The same relation without denominators: it is zero. The names are the lengths. */
  zero: string;
}
export type CalcKind = "thales" | "crossed" | "bisector" | "altitude" | "chords" | "tangent" | "secants" | "incircle" | "trapezoid" | "similar" | "centre" | "hypotenuse";
export interface Calc { id: CalcKind; label: string; names: string[]; relations: Relation[]; scene: Scene; examples: [string, string, string][] }
const r = String.raw;
const sum = (whole: string, ...parts: string[]): Relation => ({ why: "חיבור קטעים", tex: `${whole}=${parts.join("+")}`, zero: `${whole}-${parts.join("-")}` });
const equalRatio = (why: string, a: string, b: string, c: string, d: string): Relation => ({ why, tex: r`\frac{${a}}{${b}}=\frac{${c}}{${d}}`, zero: `${a}*${d}-${c}*${b}` });
const product = (why: string, a: [string, string], b: [string, string]): Relation => {
  const write = ([x, y]: [string, string]) => (x === y ? `${x}^{2}` : r`${x}\cdot ${y}`);
  return { why, tex: `${write(a)}=${write(b)}`, zero: `${a.join("*")}-${b.join("*")}` };
};
const pythagoras = (why: string, c: string, a: string, b: string): Relation => ({ why, tex: `${a}^{2}+${b}^{2}=${c}^{2}`, zero: `${a}^2+${b}^2-${c}^2` });
const from = (id: string, more: Partial<Scene> = {}): Scene => ({ ...sceneOf(PROOFS.find((p) => p.id === id)!), ...more });
const crossed = (): Points => { const [A, B, C, D]: Pt[] = [[0.4, 2.4], [2.6, 2.4], [4, 0], [0, 0]]; return { A, B, C, D, O: meet(A, C, B, D) }; };
const incircle = (): Points => {
  const [A, B, C]: P[] = [[1.4, 3], [0, 0], [4.4, 0]];
  const [a, b, c] = [Math.hypot(B[0] - C[0], B[1] - C[1]), Math.hypot(A[0] - C[0], A[1] - C[1]), Math.hypot(A[0] - B[0], A[1] - B[1])];
  const I: P = [(a * A[0] + b * B[0] + c * C[0]) / (a + b + c), (a * A[1] + b * B[1] + c * C[1]) / (a + b + c)];
  return { A, B, C, I, D: foot(I, A, B), E: foot(I, B, C), F: foot(I, A, C) };
};

export const CALCS: Calc[] = [
  {
    id: "thales", label: "מקביל לצלע במשולש", names: ["AD", "DB", "AB", "AE", "EC", "AC", "DE", "BC"], scene: from("parallel-in-triangle"),
    relations: [
      sum("AB", "AD", "DB"), sum("AC", "AE", "EC"), equalRatio("משפט תלס", "AD", "DB", "AE", "EC"),
      equalRatio("דמיון המשולשים ADE ו-ABC", "AD", "AB", "DE", "BC"), equalRatio("דמיון המשולשים ADE ו-ABC", "AE", "AC", "DE", "BC"), equalRatio("דמיון המשולשים ADE ו-ABC", "AD", "AB", "AE", "AC"),
    ],
    examples: [["תלס עם x", "AD=x, DB=4, AE=x+3, EC=10", "AD, AC"], ["לפי דמיון", "AD=6, DB=3, BC=12, AC=15", "DE, AE"], ["יחס נתון", "AD:DB=2:3, AB=15, DE=6", "AD, BC"]],
  },
  {
    id: "crossed", label: "טרפז ואלכסונים", names: ["AB", "CD", "AO", "OC", "BO", "OD", "AC", "BD"], scene: { points: crossed(), lines: "AB BC CD DA AC BD" },
    relations: [
      sum("AC", "AO", "OC"), sum("BD", "BO", "OD"), equalRatio("דמיון המשולשים AOB ו-COD", "AO", "OC", "AB", "CD"), equalRatio("דמיון המשולשים AOB ו-COD", "BO", "OD", "AB", "CD"), equalRatio("דמיון המשולשים AOB ו-COD", "AO", "OC", "BO", "OD"),
    ],
    examples: [["לפי הבסיסים", "AB=6, CD=10, AC=12", "AO, OC"], ["עם x", "AO=x, OC=x+4, BO=3, OD=5", "AC"]],
  },
  {
    id: "bisector", label: "חוצה זווית", names: ["AB", "AC", "BD", "DC", "BC", "AD"], scene: from("bisector-theorem", { points: strip(sceneOf(PROOFS.find((p) => p.id === "bisector-theorem")!).points, "E"), extra: "" }),
    relations: [sum("BC", "BD", "DC"), equalRatio("משפט חוצה הזווית", "BD", "DC", "AB", "AC"), { why: "אורך חוצה הזווית", tex: r`AD^{2}=AB\cdot AC-BD\cdot DC`, zero: "AD^2-AB*AC+BD*DC" }],
    examples: [["שלוש צלעות", "AB=6, AC=9, BC=10", "BD, DC"], ["עם x", "AB=x, AC=x+3, BD=4, DC=6", "AB, AC"], ["אורך החוצה", "AB=6, AC=8, BC=7", "AD"]],
  },
  {
    id: "altitude", label: "גובה ליתר", names: ["AD", "DB", "AB", "CD", "AC", "BC"], scene: from("altitude-mean"),
    relations: [
      sum("AB", "AD", "DB"), product("הגובה ליתר: ממוצע גאומטרי של ההיטלים", ["CD", "CD"], ["AD", "DB"]), product("ניצב: ממוצע גאומטרי של היתר וההיטל", ["AC", "AC"], ["AD", "AB"]),
      product("ניצב: ממוצע גאומטרי של היתר וההיטל", ["BC", "BC"], ["DB", "AB"]), pythagoras("משפט פיתגורס במשולש ABC", "AB", "AC", "BC"), pythagoras("משפט פיתגורס במשולש ACD", "AC", "AD", "CD"),
      product("שטח המשולש בשתי דרכים", ["AC", "BC"], ["AB", "CD"]),
    ],
    examples: [["לפי ההיטלים", "AD=4, DB=9", "CD, AC"], ["לפי הניצבים", "AC=6, BC=8", "CD, AD"], ["עם x", "CD=6, AD=x, DB=x+5", "AD, AB"]],
  },
  {
    id: "chords", label: "מיתרים נחתכים", names: ["PA", "PB", "PC", "PD", "AB", "CD"], scene: from("crossing-chords", { extra: "" }),
    relations: [sum("AB", "PA", "PB"), sum("CD", "PC", "PD"), product("מיתרים נחתכים", ["PA", "PB"], ["PC", "PD"])],
    examples: [["חסר קטע אחד", "PA=4, PB=9, PC=3", "PD"], ["אורך המיתר", "PA=4, PB=6, CD=11", "PC, PD"], ["עם x", "PA=x, PB=x+5, PC=4, PD=6", "PA, AB"]],
  },
  {
    id: "tangent", label: "משיק וחותך", names: ["PT", "PA", "AB", "PB"], scene: from("tangent-secant", { extra: "" }),
    relations: [sum("PB", "PA", "AB"), product("משיק וחותך", ["PT", "PT"], ["PA", "PB"])],
    examples: [["המשיק", "PA=4, AB=5", "PT"], ["עם משוואה ריבועית", "PT=6, AB=5", "PA"], ["עם אות", "PA=a, AB=3a", "PT"]],
  },
  {
    id: "secants", label: "שני חותכים", names: ["PA", "AB", "PB", "PC", "CD", "PD"], scene: from("two-secants", { extra: "" }),
    relations: [sum("PB", "PA", "AB"), sum("PD", "PC", "CD"), product("שני חותכים", ["PA", "PB"], ["PC", "PD"])],
    examples: [["חסר מיתר", "PA=4, AB=8, PC=3", "CD"], ["עם משוואה ריבועית", "PA=3, AB=13, CD=8", "PC"]],
  },
  {
    id: "incircle", label: "מעגל חסום במשולש", names: ["AB", "BC", "AC", "AD", "BD", "CE"], scene: { points: incircle(), lines: "AB BC AC", circles: [["I", "D"]] },
    relations: [
      { ...sum("AB", "AD", "BD"), why: "שני משיקים מאותה נקודה שווים, ולכן" }, { ...sum("BC", "BD", "CE"), why: "BE = BD, ולכן" }, { ...sum("AC", "AD", "CE"), why: "AF = AD, CF = CE, ולכן" },
    ],
    examples: [["לפי הצלעות", "AB=7, BC=9, AC=8", "AD, BD, CE"], ["לפי קטע אחד", "AB=10, AD=4, AC=9", "BC"]],
  },
  {
    id: "trapezoid", label: "קטע אמצעים בטרפז", names: ["AB", "CD", "EF"], scene: from("trapezoid-midline", { points: strip(sceneOf(PROOFS.find((p) => p.id === "trapezoid-midline")!).points, "G"), extra: "" }),
    relations: [{ why: "קטע אמצעים בטרפז", tex: r`EF=\frac{AB+CD}{2}`, zero: "2*EF-AB-CD" }],
    examples: [["בסיס חסר", "AB=5, EF=8", "CD"], ["עם x", "AB=x, CD=2x+1, EF=11", "AB, CD"]],
  },
  {
    id: "similar", label: "משולשים דומים", names: ["AB", "BC", "AC", "DE", "EF", "DF", "P1", "P2", "S1", "S2"],
    scene: { points: { A: [1, 2.6], B: [0, 0], C: [3, 0], D: [4.6, 1.6], E: [4, 0], F: [5.85, 0] }, lines: "AB BC AC DE EF DF" },
    relations: [
      equalRatio("דמיון המשולשים ABC ו-DEF", "AB", "DE", "BC", "EF"), equalRatio("דמיון המשולשים ABC ו-DEF", "AB", "DE", "AC", "DF"), equalRatio("דמיון המשולשים ABC ו-DEF", "BC", "EF", "AC", "DF"),
      sum("P1", "AB", "BC", "AC"), sum("P2", "DE", "EF", "DF"),
      ...[["AB", "DE"], ["BC", "EF"], ["AC", "DF"]].flatMap(([a, b]): Relation[] => [
        equalRatio("יחס ההיקפים שווה ליחס הדמיון", "P1", "P2", a, b),
        { why: "יחס השטחים שווה לריבוע יחס הדמיון", tex: r`\frac{S1}{S2}=\left(\frac{${a}}{${b}}\right)^{2}`, zero: `S1*${b}^2-S2*${a}^2` },
      ]),
    ],
    examples: [["יחס השטחים", "AB=6, DE=4, S1=27", "S2"], ["היקפים", "AB=5, BC=7, AC=8, P2=30", "DE, DF"], ["עם x", "AB=x, DE=4, BC=9, EF=x", "AB"]],
  },
  {
    id: "centre", label: "מיתר ומרחק מהמרכז", names: ["OA", "OM", "AB", "AM"], scene: { points: { O: [0, 0], A: [-0.88, -0.475], B: [0.88, -0.475], M: [0, -0.475] }, lines: "AB OM OA", circles: [["O", "A"]] },
    relations: [{ why: "אנך מהמרכז למיתר חוצה אותו", tex: r`AB=2\cdot AM`, zero: "AB-2*AM" }, pythagoras("משפט פיתגורס במשולש OAM", "OA", "OM", "AM")],
    examples: [["אורך המיתר", "OA=13, OM=5", "AB"], ["הרדיוס", "AB=x, OM=x-2, OA=x", "OA"]],
  },
  {
    id: "hypotenuse", label: "תיכון ליתר", names: ["AC", "BC", "AB", "CD"], scene: from("hypotenuse-median", { points: strip(sceneOf(PROOFS.find((p) => p.id === "hypotenuse-median")!).points, "E"), extra: "" }),
    relations: [{ why: "התיכון ליתר שווה למחצית היתר", tex: r`AB=2\cdot CD`, zero: "AB-2*CD" }, pythagoras("משפט פיתגורס", "AB", "AC", "BC")],
    examples: [["לפי הניצבים", "AC=6, BC=8", "CD"], ["עם x", "AC=x, BC=x+2, CD=5", "AC, BC"]],
  },
];
function strip(p: Points, name: string): Points { const { [name]: _, ...rest } = p; return rest; }

export interface Solved { question: string; steps: Step[]; answer: string; verified: boolean; drawing: Skeleton[]; note?: string }
/** Names of lengths are read as one symbol. The world of the calculation only knows letters, so they are replaced. */
const nice = (name: string) => name.replace(/^([PS])(\d)$/, "$1_{$2}");
const pretty = (t: string) => t.replace(/([PS])([12])(?!\d)/g, "$1_{$2}");

/** `without` leaves out some of the relations, by their place: another way does without them. */
export function calculate(id: CalcKind, data: string, target: string, without: readonly number[] = []): Solved {
  const all = CALCS.find((c) => c.id === id)!;
  const calc = { ...all, relations: all.relations.filter((_, i) => !without.includes(i)) };
  const flip = (name: string) => calc.names.find((n) => n === name || [...n].reverse().join("") === name);
  const nameOf = (raw: string) => {
    const n = flip(raw.trim().replace(/[\s_{}\\]/g, ""));
    if (!n) throw new NoWay(`אין כאן קטע בשם ${raw.trim() || "ריק"}. אפשר: ${calc.names.join(", ")}`);
    return n;
  };
  const given: { name: string; expr: Expr; shown: string }[] = [];
  let shared: [string, string, Expr, Expr] | null = null;
  for (const part of data.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean)) {
    const ratio = part.match(/^([^:=]+):([^:=]+)=([^:=]+):([^:=]+)$/);
    if (ratio) {
      if (shared) throw new NoWay("אפשר לתת יחס אחד בלבד");
      shared = [nameOf(ratio[1]), nameOf(ratio[2]), typed(ratio[3], "היחס"), typed(ratio[4], "היחס")];
      continue;
    }
    const m = part.match(/^([^=]+)=([^=]+)$/);
    if (!m) throw new NoWay(`לא הבנתי את "${part}". כותבים למשל AD=4 או AD:DB=2:3`);
    const name = nameOf(m[1]);
    if (given.some((g) => g.name === name)) throw new NoWay(`האורך ${name} נתון פעמיים`);
    given.push({ name, expr: typed(m[2], name), shown: m[2] });
  }
  if (!given.length && !shared) throw new NoWay("חסרים נתונים, למשל AD=4, DB=6");
  const wanted = target.split(/[,;]/).map((x) => x.trim()).filter(Boolean).map(nameOf);
  if (!wanted.length) throw new NoWay("צריך לכתוב מה מחפשים, למשל AC");
  const letters = [...new Set([...given.map((g) => g.expr), ...(shared ? [shared[2], shared[3]] : [])].flatMap(namesIn))].filter((l) => l !== "x").sort();
  const hasX = given.some((g) => namesIn(g.expr).includes("x"));
  const W = new World("x", letters);
  // lengths, so the letters are positive
  W.samples = letters.length ? samplesOf(letters, (env) => letters.every((l) => env[l] > 0)) : [{}];
  const usesX = (f: Frac) => W.uses(f.n, 0) || W.uses(f.d, 0);
  const question = () => {
    const list = [...given.map((g) => `$${nice(g.name)}=${W.tex(W.read(g.expr))}$`), ...(shared ? [`$${shared[0]}:${shared[1]}=${W.tex(W.read(shared[2]))}:${W.tex(W.read(shared[3]))}$`] : [])];
    return `${calc.label}. נתון: ${list.join(", ")}${letters.length ? ` ($${letters.join(", ")}>0$)` : ""}. מצא את ${wanted.map((n) => `$${nice(n)}$`).join(", ")}.`;
  };

  // a relation as a polynomial in the names: what is known goes in
  type Known = Map<string, Frac>;
  const polys = calc.relations.map((rel) => parseTerms(rel.zero));
  const missing = (i: number, known: Known) => [...new Set(polys[i].flatMap((t) => t.names))].filter((n) => !known.has(n));
  /** Σ over the terms, by the power of one name. */
  const byName = (i: number, known: Known, name: string | null): Frac[] => {
    const out = [W.zero, W.zero, W.zero];
    for (const t of polys[i]) {
      let f = W.num(t.k);
      let p = 0;
      for (const n of t.names) if (n === name) p++; else f = W.mul(f, known.get(n)!);
      out[p] = W.add(out[p], f);
    }
    return out;
  };
  const filled = (i: number, known: Known) => pretty(calc.relations[i].tex.replace(/[A-Z][A-Z12]/g, (n, at: number, all: string) => {
    const v = known.get(n);
    if (!v) return n;
    const s = W.tex(v);
    // alone in a fraction or on its side it needs no brackets
    const [before, after] = [all[at - 1] ?? "", all[at + n.length] ?? ""];
    const alone = (before === "{" || before === "=" || before === "") && (after === "}" || after === "=" || after === "");
    return !alone && (/[+-]/.test(s.slice(1)) || /^-/.test(s) || (after === "^" && !/^\d+$|^[a-z]$/.test(s))) ? r`\left(${s}\right)` : s;
  }));
  const positive = (f: Frac) => W.samples.every((e) => { const v = W.at(f, e); return Number.isFinite(v) && v > 1e-9; });

  interface Line { step: Step[]; makes: string[]; needs: string[] }
  const solutions: { known: Known; lines: Line[] }[] = [];
  const start: Known = new Map(given.map((g) => [g.name, W.read(g.expr)]));
  const first: Line[] = [];
  let x = hasX;
  if (shared) {
    if (x) throw new NoWay("כשנתון יחס, האות x כבר תפוסה. אפשר לכתוב את הנתונים האחרים בלי x");
    const [a, b, k, l] = shared;
    const X = W.letter("x");
    for (const [n, c] of [[a, k], [b, l]] as const) {
      if (start.has(n)) continue;
      start.set(n, W.mul(X, W.read(c)));
    }
    first.push({ step: [{ why: "לפי היחס הנתון מסמנים", latex: `${a}=${W.tex(start.get(a)!)},\\qquad ${b}=${W.tex(start.get(b)!)}` }], makes: [a, b], needs: [] });
    x = true;
  }

  const go = (known: Known, lines: Line[], marked: boolean, depth: number): void => {
    if (depth > 30) throw new NoWay("לא מצאתי דרך לפתור עם הנתונים האלה");
    if (wanted.every((n) => known.has(n) && !usesX(known.get(n)!))) { solutions.push({ known, lines }); return; }
    const all = calc.relations.map((_, i) => ({ i, open: missing(i, known) }));
    // an equation for x
    for (const { i, open } of all) {
      if (open.length) continue;
      const [value] = byName(i, known, null);
      if (W.isZero(value)) continue;
      if (!usesX(value)) throw new NoWay(`הנתונים סותרים זה את זה: ${calc.relations[i].why} לא מתקיים`);
      const notes = new Notes();
      notes.say(calc.relations[i].why, pretty(calc.relations[i].tex));
      notes.say("מציבים", filled(i, known));
      notes.say("מסדרים", `${W.tex({ n: value.n, d: W.one.n })}=0`);
      const roots = solveFor(W, value.n, 0, notes);
      const fits = roots.filter((z) => {
        const ok = [...known.values()].every((f) => positive(W.put(f, 0, z.value)));
        if (!ok) notes.tell(`$x=${W.tex(z.value)}$ נפסל: אורך של קטע צריך להיות חיובי.`);
        return ok;
      });
      if (!fits.length) throw new NoWay("אין פתרון שבו כל האורכים חיוביים");
      const used = [...new Set(polys[i].flatMap((t) => t.names))];
      for (const z of fits) {
        const next: Known = new Map([...known].map(([n, f]) => [n, W.put(f, 0, z.value)]));
        const head: Step[] = [...notes.steps, ...(fits.length > 1 ? [{ text: `**כאשר $x=${W.tex(z.value)}$:**` }] : [])];
        const back = [...known].filter(([, f]) => usesX(f)).map(([n]) => n);
        go(next, [...lines, { step: head, makes: ["x"], needs: used }, ...back.map((n): Line => ({ step: [{ why: "מציבים את x", latex: `${nice(n)}=${W.tex(next.get(n)!)}` }], makes: [n], needs: ["x"] }))], marked, depth + 1);
      }
      return;
    }
    // one length is missing: first with numbers, then with x, and a sum before anything else
    const cost = ({ i, open }: { i: number; open: string[] }) => {
      const withX = polys[i].flatMap((t) => t.names).some((n) => known.has(n) && usesX(known.get(n)!));
      const linear = polys[i].every((t) => t.names.length < 2);
      return (withX ? (linear ? 6 : 20) : 0) + (linear ? 0 : 1) + (wanted.includes(open[0]) ? 0 : 2);
    };
    const one = all.filter((o) => o.open.length === 1).sort((a, b) => cost(a) - cost(b));
    for (const { i, open: [name] } of one) {
      const [c, b, a] = byName(i, known, name);
      let v: Frac;
      if (W.isZero(a)) { if (W.isZero(b)) continue; v = W.div(W.times(c, -1), b); } else if (W.isZero(b)) {
        const square = W.div(W.times(c, -1), a);
        if (usesX(square)) continue;
        if (!positive(square)) throw new NoWay(`הנתונים לא אפשריים: ${nice(name)} בריבוע יוצא שלילי`);
        v = W.sqrt(square);
      } else continue;
      if (!usesX(v) && !positive(v)) throw new NoWay(`הנתונים לא אפשריים: $${nice(name)}$ יוצא $${W.tex(v)}$, ואורך צריך להיות חיובי`);
      const used = [...new Set(polys[i].flatMap((t) => t.names))].filter((n) => n !== name);
      const plain = pretty(calc.relations[i].tex);
      const step: Step[] = [{ why: calc.relations[i].why, latex: plain }, { why: "מציבים", latex: filled(i, known) }, { latex: `${nice(name)}=${W.tex(v)}` }].filter((t, k, list) => k === 0 || t.latex !== list[k - 1].latex);
      go(new Map(known).set(name, v), [...lines, { step, makes: [name], needs: used }], marked, depth + 1);
      return;
    }
    // nothing is left with one unknown, so a length becomes x
    if (!x && !marked) {
      const X = W.letter("x");
      const score = (n: string) => polys.filter((p) => p.some((t) => t.names.includes(n)) && [...new Set(p.flatMap((t) => t.names))].filter((m) => !known.has(m)).length === 2).length;
      const free = calc.names.filter((n) => !known.has(n));
      const pick = [...wanted.filter((n) => free.includes(n)), ...free].sort((m, n) => score(n) - score(m) || Number(wanted.includes(n)) - Number(wanted.includes(m)))[0];
      if (pick && score(pick)) return go(new Map(known).set(pick, X), [...lines, { step: [{ why: "אין קשר עם נעלם אחד, ולכן מסמנים", latex: `${nice(pick)}=x` }], makes: [pick], needs: [] }], true, depth + 1);
    }
    throw new NoWay("חסרים נתונים: אי אפשר לקבוע את מה שמחפשים");
  };
  go(start, first, false, 0);

  /** Only the lines that lead to what was asked. */
  const way = ({ lines }: { lines: Line[] }): Line[] => {
    const need = new Set(wanted);
    const keep: Line[] = [];
    // a line that gives a value in x is needed by the equation, and one that puts x back only when asked
    for (const l of [...lines].reverse()) {
      if (!l.makes.some((n) => need.has(n))) continue;
      keep.unshift(l);
      l.makes.forEach((n) => { if (n !== "x" || l.step.length) need.delete(n); });
      l.needs.forEach((n) => need.add(n));
    }
    return keep;
  };
  const steps: Step[] = [];
  const answers = solutions.map((s) => wanted.map((n) => `${nice(n)}=${W.tex(s.known.get(n)!)}`).join(",\\ "));
  const ways = solutions.map(way);
  // what the solutions share is written once
  let same = 0;
  while (ways.length > 1 && ways.every((w) => w[same] && JSON.stringify(w[same].step.slice(0, -1)) === JSON.stringify(ways[0][same].step.slice(0, -1)) && (w[same] === ways[0][same] || w[same].makes[0] === "x")) && same < ways[0].length) {
    if (ways[0][same].makes[0] === "x") break;
    same++;
  }
  ways.forEach((w, k) => w.forEach((l, i) => {
    if (k > 0 && i < same) return;
    if (k > 0 && i === same && ways.length > 1) steps.push(l.step[l.step.length - 1]);
    else steps.push(...l.step);
  }));
  const distinct = [...new Set(answers)];
  steps.push({ why: "התשובה", latex: distinct.join(r`\ \lor\ `) });

  // every relation, with numbers, on all that was found
  const env: Env = W.samples[0];
  const verified = solutions.every(({ known }) => polys.every((p, i) => {
    if (missing(i, known).length || [...known.values()].some(usesX)) return true;
    const v = p.map((t) => t.k * t.names.reduce((s, n) => s * W.at(known.get(n)!, env), 1));
    return Math.abs(v.reduce((a, b) => a + b, 0)) < 1e-7 * (1 + v.reduce((a, b) => a + Math.abs(b), 0));
  })) && solutions.every(({ known }) => given.every((g) => usesX(W.read(g.expr)) || W.equal(known.get(g.name)!, W.read(g.expr))));
  const labels = Object.fromEntries(given.filter((g) => /^[A-Z]{2}$/.test(g.name)).map((g) => [g.name, g.shown.trim()]));
  return { question: question(), steps, answer: distinct.join(r`\ \lor\ `), verified, drawing: drawScene(calc.scene, [], outer(calc, labels)) };
}
/** A length that covers others (AB over AD and DB) isn't written on the figure when a part of it is. */
function outer(calc: Calc, labels: Record<string, string>): Record<string, string> {
  const parts = calc.relations.filter((x) => x.why.startsWith("חיבור") || /^[A-Z]{2}=[A-Z]{2}\+/.test(x.tex)).map((x) => x.tex.split("="));
  return Object.fromEntries(Object.entries(labels).filter(([n]) => !parts.some(([whole, sum_]) => whole === n && sum_.split("+").some((q) => labels[q]))));
}

interface Term { k: number; names: string[] }
/** "AD*AC-AE*AB", "2*EF-AB-CD", "S1*DE^2-S2*AB^2" */
function parseTerms(s: string): Term[] {
  return [...s.matchAll(/([+-]?)([^+-]+)/g)].map(([, sign, body]) => {
    const t: Term = { k: sign === "-" ? -1 : 1, names: [] };
    for (const part of body.split("*")) {
      const m = part.match(/^([A-Z][A-Z12])(\^2)?$/);
      if (m) t.names.push(m[1], ...(m[2] ? [m[1]] : []));
      else t.k *= Number(part);
    }
    return t;
  });
}
