import type { Expr } from "../investigate/expr";
import { close, Notes } from "../steps/common";
import { eq, namesOf, paren, readAsks, readGivens, W, type Given, type Kind } from "../progression/givens";
import { solveProgression } from "../progression/solve";
import { at } from "../steps/common";
import { lengthOf, working, type Way } from "./common";

const r = String.raw;
type Fact = { k: number; v: number };

/** What was asked, by the middle term and the distance between terms, and not by a₁ and d. */
export const progressionWays = (kind: Kind, text: string, asked: string): Way[] => working([() => {
  if (kind === "inf") return null;
  const main = solveProgression(kind, text, asked);
  const givens = readGivens(text, kind);
  const asks = readAsks(asked, kind);
  if (!asks.length || asks.some((a) => namesOf(a).has("n")) || main.found.length > 2) return null;
  const targets = asks.map((a) => {
    const m = a.t === "var" ? /^([aS])_\{(\d+)\}$/.exec(a.name) : null;
    return m && { sum: m[1] === "S", k: Number(m[2]) };
  });
  if (targets.some((t) => !t)) return null;
  const notes = new Notes();
  const found = kind === "arith" ? arithmetic(givens, targets as Target[], notes) : geometric(givens, targets as Target[], notes);
  // when both are given there is nothing to save
  if (!found || ["a_{1}", kind === "arith" ? "d" : "q"].every((n) => givens.some((g) => g.L.t === "var" && g.L.name === n))) return null;
  // the first way found the same sequence
  const value = (t: Target, c: { a1: number; step: number }) => {
    const term = (k: number) => (kind === "arith" ? c.a1 + (k - 1) * c.step : c.a1 * c.step ** (k - 1));
    return t.sum ? Array.from({ length: t.k }, (_, i) => term(i + 1)).reduce((s, x) => s + x, 0) : term(t.k);
  };
  const verified = (targets as Target[]).every((t, i) => (main.found.length ? main.found.every((c) => close(value(t, c), found[i])) : main.answer.includes(W(found[i]))));
  notes.aside("התשובה", (targets as Target[]).map((t, i) => `${t.sum ? "S" : "a"}_{${t.k}}${eq(found[i])}`).join(r`,\quad `));
  const [mine, theirs] = [lengthOf(notes.steps), lengthOf(main.steps)];
  const free = !notes.steps.some((s) => new RegExp(`(^|[^\\w])${kind === "arith" ? "d" : "q"}=`).test(s.latex ?? ""));
  const step = kind === "arith" ? "$d$" : "$q$";
  const compare = mine < theirs
    ? `כאן הדרך הזאת קצרה יותר: ${free ? `לא צריך למצוא את $a_1$ ואת ${step}, רק את מה ששואלים עליו` : "אין מערכת של שתי משוואות"}. הדרך עם $a_1$ ו-${step} מתאימה לכל שאלה, וטובה כשצריך גם את האיבר הראשון.`
    : `כאן הדרכים דומות באורך. הדרך עם $a_1$ ו-${step} מתאימה לכל שאלה.`;
  return { title: kind === "arith" ? "לפי האיבר האמצעי" : "לפי המרחק בין האיברים", steps: notes.steps, verified, compare };
}]);
interface Target { sum: boolean; k: number }

const number = (e: Expr) => (namesOf(e).size ? null : at(e, "n", 0));
/** The given as a sum of terms on one side and a number on the other. */
function terms(g: Given): { list: [string, number][]; v: number } | null {
  const v = number(g.R);
  if (v === null) return null;
  const list: [string, number][] = [];
  const go = (e: Expr): boolean => {
    if (e.t === "bin" && e.op === "+") return go(e.a) && go(e.b);
    const m = e.t === "var" ? /^([aS])_\{(\d+)\}$/.exec(e.name) : null;
    if (!m) return false;
    list.push([m[1], Number(m[2])]);
    return true;
  };
  return go(g.L) ? { list, v } : null;
}
const stepOf = (g: Given, s: string) => (g.L.t === "var" && g.L.name === s ? number(g.R) : null);
const signed = (v: number) => (v < 0 || W(v).startsWith("-") ? `-${W(-v)}` : `+${W(v)}`);

function arithmetic(givens: readonly Given[], targets: readonly Target[], notes: Notes): number[] | null {
  const known: Fact[] = [];
  let d: number | null = null;
  /** a_p + a_q for p + q = this. */
  const pairs = new Map<number, number>();
  const learn = (k: number, v: number) => { if (!known.some((f) => f.k === k)) known.push({ k, v }); };
  const term = (k: number) => known.find((f) => f.k === k)?.v;
  for (const g of givens) {
    const step = stepOf(g, "d");
    if (step !== null) { d = step; continue; }
    const t = terms(g);
    if (!t) return null;
    const [[c, k]] = t.list;
    if (t.list.length === 1 && c === "a") learn(k, t.v);
    else if (t.list.length === 1) {
      if (k % 2) {
        const m = (k + 1) / 2;
        notes.aside(`מספר האיברים אי־זוגי, ולכן הסכום הוא ${k} פעמים האיבר האמצעי`, r`S_{${k}}=${k}\cdot a_{${m}}\ \Rightarrow\ a_{${m}}=\frac{${W(t.v)}}{${k}}${eq(t.v / k)}`);
        learn(m, t.v / k);
      } else {
        notes.aside(`סכום ${k} איברים הוא ${k / 2} זוגות עם אותו סכום`, r`S_{${k}}=\frac{${k}\left(a_{1}+a_{${k}}\right)}{2}\ \Rightarrow\ a_{1}+a_{${k}}=\frac{2\cdot ${W(t.v)}}{${k}}${eq((2 * t.v) / k)}`);
        pairs.set(k + 1, (2 * t.v) / k);
      }
    } else if (t.list.every(([x]) => x === "a")) {
      const sum = t.list.reduce((s, [, i]) => s + i, 0);
      const n = t.list.length;
      const names = t.list.map(([, i]) => `a_{${i}}`).join("+");
      if (sum % n === 0) {
        const m = sum / n;
        // the places are symmetric around m, or simply have it as their mean
        notes.aside(n === 2 ? `$a_{${m}}$ הוא האיבר האמצעי בין $a_{${t.list[0][1]}}$ ל-$a_{${t.list[1][1]}}$, והוא הממוצע שלהם` : `ממוצע המקומות הוא ${m}, ולכן ממוצע האיברים הוא $a_{${m}}$`, r`${names}=${n}a_{${m}}=${W(t.v)}\ \Rightarrow\ a_{${m}}${eq(t.v / n)}`);
        learn(m, t.v / n);
      } else if (n === 2) pairs.set(sum, t.v);
      else return null;
    } else return null;
  }
  // a pair and one of its terms
  for (const [sum, v] of pairs) for (const f of [...known]) if (f.k < sum && !known.some((x) => x.k === sum - f.k)) {
    notes.aside("לכל זוג איברים שסכום המקומות שלהם שווה יש אותו סכום", r`a_{${f.k}}+a_{${sum - f.k}}=${W(v)}\ \Rightarrow\ a_{${sum - f.k}}=${W(v)}${signed(-f.v)}${eq(v - f.v)}`);
    learn(sum - f.k, v - f.v);
  }
  const difference = (): number | null => {
    if (d !== null) return d;
    const [a, b] = [...known].sort((x, y) => x.k - y.k);
    if (!b) return null;
    d = (b.v - a.v) / (b.k - a.k);
    const gap = b.k - a.k;
    notes.aside(gap === 1 ? "ההפרש בין שני איברים סמוכים" : `בין $a_{${a.k}}$ ל-$a_{${b.k}}$ יש ${gap} הפרשים`, r`${gap === 1 ? "" : gap}d=a_{${b.k}}-a_{${a.k}}=${W(b.v)}${signed(-a.v)}\ \Rightarrow\ d${eq(d)}`);
    return d;
  };
  const find = (k: number): number | null => {
    const has = term(k);
    if (has !== undefined) return has;
    const step = difference();
    if (step === null || !known.length) return null;
    const f = [...known].sort((x, y) => Math.abs(x.k - k) - Math.abs(y.k - k))[0];
    const v = f.v + (k - f.k) * step;
    const gap = Math.abs(k - f.k);
    notes.aside(`מ-$a_{${f.k}}$ ל-$a_{${k}}$ ${k > f.k ? "מוסיפים" : "מחסרים"} ${gap === 1 ? "הפרש אחד" : `${gap} הפרשים`}`, r`a_{${k}}=a_{${f.k}}${k > f.k ? "+" : "-"}${gap === 1 ? "" : gap}d=${W(f.v)}${k > f.k ? "+" : "-"}${gap === 1 ? "" : r`${gap}\cdot `}${paren(step)}${eq(v)}`);
    learn(k, v);
    return v;
  };
  const out: number[] = [];
  for (const { sum, k } of targets) {
    if (!sum) { const v = find(k); if (v === null) return null; out.push(v); continue; }
    if (k % 2 && !pairs.has(k + 1)) {
      const m = (k + 1) / 2;
      const v = find(m);
      if (v === null) return null;
      out.push(k * v);
      notes.aside(`מספר האיברים אי־זוגי, ולכן הסכום הוא ${k} פעמים האיבר האמצעי`, r`S_{${k}}=${k}\cdot a_{${m}}=${k}\cdot ${paren(v)}${eq(k * v)}`);
      continue;
    }
    let pair = pairs.get(k + 1);
    let who: [number, number] = [1, k];
    if (pair === undefined) {
      // the two in the middle, or a pair that is known
      const have = known.find((f) => f.k <= k && known.some((x) => x.k === k + 1 - f.k));
      who = term(1) !== undefined ? [1, k] : have ? [Math.min(have.k, k + 1 - have.k), Math.max(have.k, k + 1 - have.k)] : [k / 2, k / 2 + 1];
      const [a, b] = [find(who[0]), find(who[1])];
      if (a === null || b === null) return null;
      pair = a + b;
    }
    out.push((k * pair) / 2);
    notes.aside(who[0] === 1 ? "סכום של סדרה חשבונית" : `סכום המקומות הוא ${k + 1}, ולכן $a_{1}+a_{${k}}=a_{${who[0]}}+a_{${who[1]}}$`, r`S_{${k}}=\frac{${k}\left(a_{${who[0]}}+a_{${who[1]}}\right)}{2}=\frac{${k}\cdot ${paren(pair)}}{2}${eq((k * pair) / 2)}`);
  }
  return out;
}

function geometric(givens: readonly Given[], targets: readonly Target[], notes: Notes): number[] | null {
  const known: Fact[] = [];
  let q: number | null = null;
  for (const g of givens) {
    const step = stepOf(g, "q");
    if (step !== null) { q = step; continue; }
    const t = terms(g);
    if (!t || t.list.length > 1 || t.list[0][0] !== "a") return null;
    known.push({ k: t.list[0][1], v: t.v });
  }
  if (!known.length) return null;
  const out: number[] = [];
  const multiplier = () => {
    const [a, b] = [...known].sort((x, y) => x.k - y.k);
    const gap = b.k - a.k;
    const ratio = b.v / a.v;
    q = Math.sign(ratio) * Math.abs(ratio) ** (1 / gap);
    notes.aside(gap === 1 ? "המנה של שני איברים סמוכים" : `מ-$a_{${a.k}}$ ל-$a_{${b.k}}$ כופלים ${gap} פעמים ב-$q$`, r`q^{${gap}}=\frac{a_{${b.k}}}{a_{${a.k}}}=\frac{${W(b.v)}}{${W(a.v)}}${eq(ratio)}${gap === 1 ? "" : r`\ \Rightarrow\ q${eq(q)}`}`.replace("^{1}", ""));
  };
  const find = (k: number): number | null => {
    const has = known.find((f) => f.k === k);
    if (has) return has.v;
    const [a, b] = [...known].sort((x, y) => x.k - y.k);
    // equal jumps: a₂, a₅, a₈ are a geometric sequence too
    if (q === null && b) {
      const gap = b.k - a.k;
      const jumps = (k - b.k) / gap;
      const ratio = b.v / a.v;
      if (Number.isInteger(jumps) && Math.abs(jumps) < 7) {
        const v = b.v * ratio ** jumps;
        notes.aside(`מ-$a_{${a.k}}$ ל-$a_{${b.k}}$ יש ${gap} מקומות. בקפיצות שוות מתקבלת שוב סדרה הנדסית`, r`q^{${gap}}=\frac{a_{${b.k}}}{a_{${a.k}}}=\frac{${W(b.v)}}{${W(a.v)}}${eq(ratio)}`);
        notes.aside(jumps > 0 ? `עוד ${jumps === 1 ? "קפיצה אחת" : `${jumps} קפיצות`}` : "קופצים אחורה", r`a_{${k}}=a_{${b.k}}\cdot \left(q^{${gap}}\right)^{${jumps}}=${W(b.v)}\cdot ${paren(ratio)}^{${jumps}}${eq(v)}`.replace(/\\left\((q\^\{\d+\})\\right\)\^\{1\}/, "$1").replace(/\^\{1\}(?=[=\\])/, ""));
        known.push({ k, v });
        return v;
      }
      if (gap % 2 === 0) return null;
      multiplier();
    }
    if (q === null) return null;
    const f = [...known].sort((x, y) => Math.abs(x.k - k) - Math.abs(y.k - k))[0];
    const v = f.v * q ** (k - f.k);
    if (k < f.k) notes.aside(`חוזרים אחורה מ-$a_{${f.k}}$`, r`a_{${k}}=\frac{a_{${f.k}}}{q^{${f.k - k}}}=\frac{${W(f.v)}}{${paren(q)}^{${f.k - k}}}${eq(v)}`.replaceAll("^{1}", ""));
    else notes.aside(f.k === 1 ? "האיבר הכללי" : `מתחילים מ-$a_{${f.k}}$, ולא מ-$a_{1}$`, r`a_{${k}}=a_{${f.k}}\cdot q^{${k - f.k}}=${W(f.v)}\cdot ${paren(q)}^{${k - f.k}}${eq(v)}`.replaceAll("^{1}", ""));
    known.push({ k, v });
    return v;
  };
  for (const { sum, k } of targets) {
    // a sum needs q itself, and not only a jump of several places
    if (sum && q === null) { const [a, b] = known; if (!b || (b.k - a.k) % 2 === 0) return null; multiplier(); }
    const v = find(sum ? 1 : k);
    if (v === null) return null;
    if (!sum) { out.push(v); continue; }
    if (q === null || close(q, 1)) return null;
    const S = (v * (q ** k - 1)) / (q - 1);
    notes.aside("סכום של סדרה הנדסית", r`S_{${k}}=\frac{a_{1}\left(q^{${k}}-1\right)}{q-1}=\frac{${W(v)}\left(${paren(q)}^{${k}}-1\right)}{${W(q)}-1}${eq(S)}`);
    out.push(S);
  }
  return out;
}
