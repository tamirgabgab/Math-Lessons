import type { Answer } from "../draw/answers";
import { reductionSteps, tidy, type Step, type Worked } from "./answers";
import type { El } from "./cases";
import { compound, joinTerms, type Field } from "./field";
import { equal, identity, isZeroRow, kernelOf, matrixTex, multiply, rankOf, reduceAll, spanTex, transpose, vectorTex, type Matrix } from "./matrix";
import { columnOf, name, power, shifted, spectrum, valueSteps, verdict, works, type Spectrum } from "./eigen";

type F_ = Field<El>;
type V = El[];

export interface Part {
  x: El;
  times: number;
  /** rank N⁰, N¹, N², … until it stops going down, where N = A − λI. */
  ranks: number[];
  /** Sizes of the blocks, the biggest first. */
  blocks: number[];
  /** For every block: (N^{k−1}v, …, Nv, v). */
  chains: V[][];
}

/** The chains of one eigenvalue, from the longest: v is in ker Nᵏ and not in ker Nᵏ⁻¹. */
function chainsOf(F: F_, N: Matrix<El>, ranks: readonly number[]): V[][] {
  const n = N.length;
  const units = identity(F, n);
  const image = (v: V, k = 1): V => multiply(F, power(F, N, k), columnOf(v)).map((r) => r[0]);
  const free = (vs: readonly V[]) => rankOf(F, vs) === vs.length;
  const chains: V[][] = [];
  for (let k = ranks.length - 1; k >= 1; k--) {
    const below = k > 1 ? kernelOf(F, power(F, N, k - 1)) : [];
    const kernel = kernelOf(F, power(F, N, k)).map((v) => tidy(F, v));
    // the vectors of this level that longer chains have already given
    const taken = chains.map((c) => c[k - 1]);
    const simple = units.filter((v) => isZeroRow(F, image(v, k)));
    for (const v of [...simple, ...kernel]) {
      if (below.length + taken.length === kernel.length) break;
      if (!free([...below, ...taken, v])) continue;
      taken.push(v);
      chains.push(Array.from({ length: k }, (_, j) => image(v, k - 1 - j)));
    }
  }
  return chains;
}

export function jordanParts({ F, A, values }: Spectrum): Part[] {
  const n = A.length;
  return values.map(({ x, times }) => {
    const N = shifted(F, A, x);
    const ranks = [n];
    do ranks.push(rankOf(F, power(F, N, ranks.length)));
    while (ranks[ranks.length - 1] > n - times);
    const chains = chainsOf(F, N, ranks);
    return { x, times, ranks, chains, blocks: chains.map((c) => c.length) };
  });
}
export function jordanMatrix(F: F_, parts: readonly Part[]): El[][] {
  const cells = parts.flatMap((p) => p.blocks.flatMap((size) => Array.from({ length: size }, (_, i) => ({ x: p.x, up: i > 0 }))));
  return cells.map((c, i) => cells.map((d, j) => (i === j ? c.x : j === i + 1 && d.up ? F.one : F.zero)));
}

export function jordan(F: F_, A: Matrix<El>): Worked {
  const s = spectrum(F, A);
  const steps: Step[] = valueSteps(F, A, s);
  if (!s.split) {
    const text = F.size || s.approximate.length || F.i !== undefined ? "כדי למצוא צורת ז'ורדן צריך את כל הערכים העצמיים, וכאן הם לא נכתבים במדויק בשדה הזה." : "מעל $\\mathbb{R}$ אין ל-$A$ צורת ז'ורדן, כי הפולינום האופייני לא מתפרק לגורמים לינאריים. אפשר לעבור ל-$\\mathbb{C}$.";
    return { steps: [...steps, { text }], answers: [{ id: "form", title: "צורת ז'ורדן", question: "מצא את צורת ז'ורדן של $A$.", answer: text }] };
  }
  const G = s.F;
  const n = A.length;
  const parts = jordanParts(s);
  const write = (v: readonly El[]) => vectorTex(G, v);
  parts.forEach((p, i) => {
    const l = name(i, parts.length);
    const N = `N_{${i + 1}}`;
    const M = shifted(G, s.A, p.x);
    const top = p.ranks.length - 1;
    steps.push({ latex: `${N} = A-${l} I = ${matrixTex(G, M)}`, why: `עובדים עם $${l} = ${G.tex(p.x)}$, שהריבוי האלגברי שלו הוא ${p.times}` });
    if (p.times === 1) {
      steps.push(...reductionSteps(G, reduceAll(G, M, "canonical"), []), { latex: `V_{${l}} = ${spanTex(p.chains[0], write)}`, why: "הריבוי האלגברי הוא 1, ולכן יש בלוק אחד בגודל 1 ומספיק וקטור עצמי" });
      return;
    }
    for (let k = 2; k <= top; k++) steps.push({ latex: `${N}^{${k}} = ${matrixTex(G, power(G, M, k))}`, why: k === 2 ? "מחשבים חזקות עד שהדרגה מפסיקה לרדת" : undefined });
    const heads = p.ranks.map((_, k) => `${k}`).join(" & ");
    steps.push(
      { latex: `\\begin{array}{c|${"c".repeat(top + 1)}} k & ${heads} \\\\ \\hline \\operatorname{rank} ${N}^{k} & ${p.ranks.join(" & ")} \\end{array}`, why: `הדרגה נעצרת ב-$n-${p.times} = ${n - p.times}$, כי $${p.times}$ הוא הריבוי האלגברי` },
      { text: `מספר הבלוקים בגודל לפחות $k$ הוא $\\operatorname{rank} ${N}^{k-1} - \\operatorname{rank} ${N}^{k}$: ${p.ranks.slice(1).map((r, k) => `עבור $k = ${k + 1}$ יש $${p.ranks[k]}-${r} = ${p.ranks[k] - r}$`).join(", ")}. לכן ${blocksText(p.blocks, G.tex(p.x))}.` },
    );
    p.chains.forEach((c, j) => {
      const u = c[c.length - 1];
      if (c.length === 1) return steps.push({ latex: `${write(u)}`, why: `לבלוק בגודל 1 מוסיפים וקטור עצמי שלא תלוי בקודמים` });
      steps.push({ latex: `u = ${write(u)}\\ \\Rightarrow\\ ${Array.from({ length: c.length - 1 }, (_, k) => `${N}${k ? `^{${k + 1}}` : ""}u = ${write(c[c.length - 2 - k])}`).join(",\\quad ")}`, why: `${j ? "עוד שרשרת" : "שרשרת"} באורך ${c.length}: בוחרים $u$ ב-$\\ker ${N}^{${c.length}}$ שאינו ב-$\\ker ${N}${c.length > 2 ? `^{${c.length - 1}}` : ""}$, ומפעילים את $${N}$` });
    });
  });
  const P = transpose(parts.flatMap((p) => p.chains.flat()));
  const J = jordanMatrix(G, parts);
  const [pt, jt] = [matrixTex(G, P), matrixTex(G, J)];
  steps.push({ latex: `P = ${pt},\\quad J = ${jt}`, why: "בכל שרשרת כותבים קודם את הווקטור העצמי ובסוף את $u$. מתקיים $A = PJP^{-1}$" });
  const diagonal = parts.every((p) => p.blocks[0] === 1);
  const minimal = parts.map((p) => factor(G, p.x) + (p.blocks[0] > 1 ? `^{${p.blocks[0]}}` : "")).join("");
  // the minimal polynomial has to vanish at A, and not to vanish with one factor less
  const at = (powers: readonly number[]) => parts.reduce<El[][]>((M, p, i) => multiply(G, M, power(G, shifted(G, s.A, p.x), powers[i])), identity(G, n));
  const zero = (M: Matrix<El>) => M.every((r) => isZeroRow(G, r));
  const degrees = parts.map((p) => p.blocks[0]);
  const answers: Answer[] = [
    { id: "form", title: "צורת ז'ורדן", question: "מצא את צורת ז'ורדן של $A$.", answer: `$$J = ${jt}$$\n${parts.map((p) => `ל-$\\lambda = ${G.tex(p.x)}$: ${blocksText(p.blocks)}.`).join("\n")}`, verified: works(s, P, J) },
    { id: "basis", title: "בסיס ז'ורדן", question: "מצא $P$ הפיכה כך ש-$A = PJP^{-1}$.", answer: `$$P = ${pt}$$`, verified: equal(G, multiply(G, s.A, P), multiply(G, P, J)) },
    { id: "minimal", title: "הפולינום המינימלי", question: "מצא את הפולינום המינימלי של $A$.", answer: `$m_A(x) = ${minimal}$\nהחזקה של כל גורם היא הגודל של הבלוק הגדול ביותר.`, verified: zero(at(degrees)) && degrees.every((_, i) => !zero(at(degrees.map((d, j) => d - Number(i === j))))) },
    { id: "diagonal", title: "האם A לכסינה?", question: "האם $A$ לכסינה?", answer: diagonal ? "כן: כל הבלוקים בגודל 1, ולכן $J$ אלכסונית." : verdict(F, s) },
  ];
  return { steps, answers };
}
function factor(F: F_, x: El): string {
  if (F.isZero(x)) return "x";
  const minus = F.tex(F.neg(x));
  return `\\left(${joinTerms(["x", compound(minus) ? `-\\left(${F.tex(x)}\\right)` : minus])}\\right)`;
}
function blocksText(blocks: readonly number[], x?: string): string {
  const sizes = [...new Set(blocks)];
  const text = sizes.map((k) => {
    const n = blocks.filter((b) => b === k).length;
    return n === 1 ? `בלוק אחד בגודל $${k}$` : `$${n}$ בלוקים בגודל $${k}$`;
  }).join(" ו");
  return `${x === undefined ? "" : `ל-$\\lambda = ${x}$ יש `}${text}`.replace("ו$", "ו-$");
}
