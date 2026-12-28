import { branchesTex, equal, eventsTex, exactly, valueTex, type Branch } from "./branches";
import { add, decimal, formatFraction, frac, LONG, parseProb, toNumber, type Fraction } from "./fraction";
import type { Skeleton } from "./shapes";
import { buildTree, treeBranches, treeWarnings, type TreeConfig } from "./tree";

/** The same tree in another order: first B and then A. Its probabilities are covered, one stage after the other. Pure. */

export interface ReversedTree {
  stages: string[][];
  probs: Record<string, string>;
  /** How the probabilities of each stage are calculated from the first tree. */
  lines: string[][];
}

const depthOf = (path: string) => path.split(".").length;

/** The names of every stage, from the first branch of each one. */
export const stagesOf = (branches: readonly Branch[]): string[][] =>
  Array.from({ length: Math.max(0, ...branches.map((b) => depthOf(b.path))) }, (_, d) => branches.filter((b) => new RegExp(`^${"0\\.".repeat(d)}\\d+$`).test(b.path)).map((b) => b.label));

/** Brings one stage to the start, and the others keep their order. Throws a message for the teacher. */
export function reversed(branches: readonly Branch[], first: number): ReversedTree {
  const old = stagesOf(branches);
  if (treeBranches(old, {}).map((b) => b.path).sort().join() !== branches.map((b) => b.path).sort().join()) throw new Error('בעץ הזה חסרים ענפים. לוחצים "ערוך ציור" ו"עדכן את הציור", והם חוזרים.');
  for (const { label, prob } of branches) {
    if (parseProb(prob).kind === "empty") throw new Error(`לענף ${label} אין הסתברות. כותבים אותה בכפתור "ערוך ציור".`);
    if (parseProb(prob).kind === "symbol") throw new Error(`אפשר להפוך רק עץ שכל ההסתברויות בו הן מספרים. בענף ${label} כתוב ${prob}.`);
  }
  const [warning] = treeWarnings(old, Object.fromEntries(branches.map((b) => [b.path, b.prob])));
  if (warning) throw new Error(`אי אפשר להפוך את העץ: ${warning}.`);
  // red and then red again: without a number the two can't be told apart when the order changes
  const twice = (name: string) => old.filter((s) => s.includes(name)).length > 1;
  const names = old.map((labels, s) => labels.map((name) => (twice(name) ? `${name}${"₀₁₂₃₄₅₆₇₈₉"[s + 1]}` : name)));
  const named = branches.map((b) => { const at = b.path.split(".").map(Number); return { ...b, label: names[at.length - 1][at[at.length - 1]] }; });
  const fraction = named.every((b) => { const v = parseProb(b.prob); return v.kind === "number" && v.style === "fraction"; });
  const style = fraction ? "fraction" : "decimal";
  const at = new Map(named.map((b) => [b.path, parseProb(b.prob) as { value: Fraction }]));
  const order = [first, ...old.map((_, s) => s).filter((s) => s !== first)];
  const leaves = named.filter((b) => depthOf(b.path) === old.length).map(({ path }) => {
    const steps = path.split(".").map(Number);
    const value = steps.reduce((v, _, i) => { const p = at.get(steps.slice(0, i + 1).join("."))!.value; return frac(v.n * p.n, v.d * p.d); }, frac(1));
    return { path: order.map((s) => steps[s]).join("."), value };
  });
  const total = (path: string) => leaves.filter((l) => !path || l.path === path || l.path.startsWith(`${path}.`)).reduce((sum, l) => add(sum, l.value), frac(0));
  /** The events of a path, in the order of the first tree. */
  const events = (path: string) => eventsTex(path.split(".").map((i, d) => ({ s: order[d], i: Number(i) })).sort((a, b) => a.s - b.s).map(({ s, i }) => names[s][i]));
  /** All the digits of a decimal that ends. A value that was rounded would give another quotient. */
  const plain = (v: Fraction) => (fraction ? formatFraction(v, style) : decimal(toNumber(v), 1e12 % v.d ? 6 : 12));

  const stages = order.map((s) => names[s]);
  const probs: Record<string, string> = {};
  const lines: string[][] = stages.map(() => []);
  let parents = [""];
  stages.forEach((labels, d) => {
    parents = parents.flatMap((parent) => labels.map((name, i) => {
      const path = parent ? `${parent}.${i}` : String(i);
      if (!parent) {
        const own = total(path);
        probs[path] = exactly(own, style);
        lines[d].push(branchesTex(named, named.filter((b) => depthOf(b.path) === first + 1 && b.label === name).map((b) => b.path), null));
        return path;
      }
      const [top, bottom] = [total(path), total(parent)];
      if (!bottom.n) throw new Error(`ההסתברות של ${parent.split(".").map((k, s) => stages[s][Number(k)]).join(", ")} היא 0, ולכן אין הסתברות מותנית אחריה.`);
      const k = frac(bottom.d, top.d);
      const value = frac(top.n * k.n, bottom.n * k.d);
      probs[path] = exactly(value, style);
      const [a, b, short] = [plain(top), plain(bottom), formatFraction(value, style)];
      const kept = equal(top, a) === "=" && equal(bottom, b) === "=" ? "=" : "\\approx ";
      const exact = probs[path] === short || probs[path].length > LONG || kept !== "=" ? "" : `=${valueTex(probs[path])}`;
      lines[d].push(`P(${eventsTex([name])}\\mid ${events(parent)})=\\frac{P(${events(path)})}{P(${events(parent)})}${kept}\\frac{${a}}{${b}}${exact}${kept === "=" ? equal(value, short) : kept}${valueTex(short)}`);
      return path;
    }));
  });
  return { stages, probs, lines };
}

/** The drawing with a "?" in the place of every probability. The first one of each stage keeps the lines that are written when the stage is shown. */
export function coveredTree(tree: ReversedTree, look: Pick<TreeConfig, "direction" | "showProducts">): Skeleton[] {
  const started = new Set<number>();
  return buildTree({ ...tree, ...look }).map((s) => {
    const stage = s.customData?.stage as number | undefined;
    if (s.type !== "text" || stage === undefined) return s;
    const lines = started.has(stage) ? undefined : tree.lines[stage];
    started.add(stage);
    return { ...s, text: "?", customData: { ...s.customData, cover: s.text, ...(lines ? { lines } : {}) } };
  });
}
