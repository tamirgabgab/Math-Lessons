import { hasVariable, termsOf } from "../analysis/poly";
import { evaluate, type Expr } from "../investigate/expr";
import { fraction, gcd, Notes, NoWay, type Solved } from "./common";

/** Newton's binomial: the whole expansion, the coefficient of a power, or one term by its place. */

/** (p/q)·x²·a… Exact, because 3¹⁰/2¹⁰ isn't a short decimal. */
interface Mono {
  p: number;
  q: number;
  powers: Record<string, number>;
}
export interface Binomial {
  f: Expr;
  a: Mono;
  b: Mono;
  n: number;
  /** What multiplies the power: 2 − x in (2 − x)(1 + 2x)⁶. */
  factor: Mono[];
}
export type Asked = { how: "expand" } | { how: "power"; power: number } | { how: "place"; place: number };

const MOST = 30;
const MOST_WRITTEN = 12;
const mono = (p: number, q = 1, powers: Record<string, number> = {}): Mono => {
  const g = gcd(p, q) || 1;
  const s = q < 0 ? -1 : 1;
  if (Math.abs(p / g) > Number.MAX_SAFE_INTEGER || Math.abs(q / g) > Number.MAX_SAFE_INTEGER) throw new NoWay("המספרים כאן גדולים מדי לכתיבה מדויקת");
  return { p: (s * p) / g, q: (s * q) / g, powers: Object.fromEntries(Object.entries(powers).filter(([, k]) => Math.abs(k) > 1e-12)) };
};
const times = (m: Mono, k: Mono): Mono => {
  const [g, h] = [gcd(m.p, k.q) || 1, gcd(k.p, m.q) || 1];
  const powers = { ...m.powers };
  for (const [v, e] of Object.entries(k.powers)) powers[v] = (powers[v] ?? 0) + e;
  return mono((m.p / g) * (k.p / h), (m.q / h) * (k.q / g), powers);
};
const raised = (m: Mono, n: number): Mono => mono(m.p ** n, m.q ** n, Object.fromEntries(Object.entries(m.powers).map(([v, e]) => [v, e * n])));
const id = (m: Mono) => Object.keys(m.powers).sort().map((v) => `${v}${Math.round(m.powers[v] * 1e6)}`).join();
function joined(list: readonly Mono[]): Mono[] {
  const out: Mono[] = [];
  for (const m of list) {
    const i = out.findIndex((x) => id(x) === id(m));
    if (i < 0) out.push(m);
    else out[i] = mono(out[i].p * (m.q / gcd(out[i].q, m.q)) + m.p * (out[i].q / gcd(out[i].q, m.q)), (out[i].q / gcd(out[i].q, m.q)) * m.q, m.powers);
  }
  return out.filter((m) => m.p !== 0);
}
const product = (a: readonly Mono[], b: readonly Mono[]) => joined(a.flatMap((x) => b.map((y) => times(x, y))));

/** e as a short sum of c·x^p. null when it isn't one. */
function monos(e: Expr): Mono[] | null {
  if (!hasVariable(e)) {
    const c = fraction(evaluate(e, {}));
    return c && [mono(...c)];
  }
  if (e.t === "var") return [mono(1, 1, { [e.name]: 1 })];
  if (e.t === "neg") return monos(e.a)?.map((m) => ({ ...m, p: -m.p })) ?? null;
  if (e.t === "call") {
    const [m, ...more] = (e.fn === "sqrt" && monos(e.args[0])) || [];
    return m && !more.length && m.p === 1 && m.q === 1 ? [mono(1, 1, Object.fromEntries(Object.entries(m.powers).map(([v, k]) => [v, k / 2])))] : null;
  }
  if (e.t !== "bin") return null;
  if (e.op === "+" || e.op === "-") {
    const parts = termsOf(e).map(monos);
    const all = parts.every(Boolean) ? joined((parts as Mono[][]).flat()) : null;
    return all && all.length <= MOST_WRITTEN ? all : null;
  }
  const a = monos(e.a);
  if (!a) return null;
  if (e.op === "^") {
    if (hasVariable(e.b)) return null;
    const n = fraction(evaluate(e.b, {}), 12);
    if (!n) return null;
    const k = n[0] / n[1];
    if (a.length === 1 && (Number.isInteger(k) || (a[0].p === 1 && a[0].q === 1))) return k < 0 && !a[0].p ? null : [k < 0 ? raised(inverse(a[0]), -k) : raised(a[0], k)];
    if (!Number.isInteger(k) || k < 0 || (a.length - 1) * k > MOST_WRITTEN) return null;
    let out = [mono(1)];
    for (let i = 0; i < k; i++) out = product(out, a);
    return out;
  }
  const b = monos(e.b);
  if (!b) return null;
  if (e.op === "/") return b.length === 1 ? a.map((m) => times(m, inverse(b[0]))) : null;
  const out = product(a, b);
  return out.length <= MOST_WRITTEN ? out : null;
}
const inverse = (m: Mono): Mono => mono(m.q, m.p, Object.fromEntries(Object.entries(m.powers).map(([v, k]) => [v, -k])));

/** The factors of a product, with −1 or 1/x² as factors of their own. */
function factors(e: Expr): Expr[] {
  if (e.t === "neg") return [{ t: "num", v: -1 }, ...factors(e.a)];
  if (e.t === "bin" && e.op === "*") return [...factors(e.a), ...factors(e.b)];
  if (e.t === "bin" && e.op === "/") return [...factors(e.a), { t: "bin", op: "/", a: { t: "num", v: 1 }, b: e.b }];
  return [e];
}

/** (a + b)ⁿ, maybe with something short that multiplies it. null when f isn't that. */
export function binomialOf(f: Expr): Binomial | null {
  try {
    const all = factors(f);
    const powers = all.map((e) => {
      if (e.t !== "bin" || e.op !== "^" || !hasVariable(e.a) || hasVariable(e.b)) return null;
      const n = evaluate(e.b, {});
      const two = Number.isInteger(n) && n >= 2 && n <= MOST && termsOf(e.a).length === 2 ? monos(e.a) : null;
      return two?.length === 2 ? { a: two[0], b: two[1], n } : null;
    });
    const at = powers.reduce((best, p, i) => (p && (best < 0 || p.n > powers[best]!.n) ? i : best), -1);
    if (at < 0) return null;
    let factor = [mono(1)];
    for (const [i, e] of all.entries()) {
      if (i === at) continue;
      const m = monos(e);
      if (!m) return null;
      factor = product(factor, m);
    }
    return factor.length && factor.length <= MOST_WRITTEN ? { f, ...powers[at]!, factor } : null;
  } catch {
    return null;
  }
}

export function choose(n: number, k: number): number {
  let c = 1;
  for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i;
  return Math.round(c);
}

// ---------- writing ----------

const exponent = (k: number) => { const f = fraction(k, 60); return f ? (f[1] === 1 ? `${f[0]}` : `${f[0] < 0 ? "-" : ""}\\frac{${Math.abs(f[0])}}{${f[1]}}`) : `${k}`; };
const letter = (v: string, k: number) => (k === 1 ? v : k === 0.5 ? `\\sqrt{${v}}` : `${v}^{${exponent(k)}}`);
/** Without the sign. */
function bare({ p, q, powers }: Mono): string {
  const names = Object.keys(powers).sort((a, b) => Number(/[xyz]/.test(a)) - Number(/[xyz]/.test(b)) || (a < b ? -1 : 1));
  const [up, down] = [names.filter((v) => powers[v] > 0).map((v) => letter(v, powers[v])), names.filter((v) => powers[v] < 0).map((v) => letter(v, -powers[v]))];
  const top = Math.abs(p);
  if (!down.length) return `${q > 1 ? `\\frac{${top}}{${q}}` : top !== 1 || !up.length ? top : ""}${up.join(" ")}`;
  return `\\frac{${top !== 1 || !up.length ? top : ""}${up.join(" ")}}{${q > 1 ? q : ""}${down.join(" ")}}`;
}
export const monoTex = (m: Mono) => `${m.p < 0 ? "-" : ""}${bare(m)}`;
const sumTex = (list: readonly Mono[]) => (list.length ? list.map((m, i) => `${m.p < 0 ? "-" : i ? "+" : ""}${bare(m)}`).join("") : "0");
const power = (m: Mono, k: number | string) => {
  const s = monoTex(m);
  if (k === 1) return m.p > 0 ? s : `\\left(${s}\\right)`;
  return `${/^(\d+|[a-z])$/.test(s) ? s : `\\left(${s}\\right)`}^{${k}}`;
};
/** C·aⁿ⁻ᵏ·bᵏ before anything is calculated. */
const raw = ({ a, b, n }: Binomial, k: number, c: string) => [c, k < n ? power(a, n - k) : "", k ? power(b, k) : ""].filter(Boolean).join("\\cdot ");
const term = ({ a, b, n }: Binomial, k: number) => times(mono(choose(n, k)), times(raised(a, n - k), raised(b, k)));
/** A long sum on several lines. */
const lines = (head: string, parts: readonly string[], each: number) => {
  const rows = Array.from({ length: Math.ceil(parts.length / each) }, (_, i) => parts.slice(i * each, (i + 1) * each).join(""));
  return rows.length < 2 ? `${head}=${rows[0]}` : `\\begin{aligned} ${head}&=${rows.join(" \\\\ &\\quad ")} \\end{aligned}`;
};
const plus = (s: string, i: number) => (i && !s.startsWith("-") ? `+${s}` : s);

/** The whole product, multiplied one bracket after the other: the check of the formula. */
function multiplied({ a, b, n, factor }: Binomial): Mono[] {
  let out = factor;
  for (let i = 0; i < n; i++) out = product(out, [a, b]);
  return out;
}
const equal = (x: Mono, y: Mono) => x.p === y.p && x.q === y.q && id(x) === id(y);
const alike = (x: readonly Mono[], y: readonly Mono[]) => x.length === y.length && x.every((m) => y.some((k) => equal(m, k)));

export function solveBinomial(B: Binomial, asked: Asked, v: string): Solved {
  const notes = new Notes();
  const { a, b, n, factor } = B;
  const head = `\\left(${sumTex([a, b])}\\right)^{${n}}`;
  const alone = factor.length === 1 && factor[0].p === 1 && factor[0].q === 1 && !Object.keys(factor[0].powers).length;
  const check = multiplied(B);
  // (ax − 1)⁷ already has an a of its own
  const [p, q] = [a, b].some((m) => "a" in m.powers || "b" in m.powers) ? ["p", "q"] : ["a", "b"];
  notes.tell(`הבינום של ניוטון: $(${p}+${q})^n=\\displaystyle\\sum_{k=0}^{n}\\binom{n}{k}${p}^{n-k}${q}^{k}$.`);
  notes.say("כאן", `${p}=${monoTex(a)},\\quad ${q}=${monoTex(b)},\\quad n=${n}`);

  if (asked.how === "expand") {
    if (n > MOST_WRITTEN) throw new NoWay(`בחזקה ${n} יש ${n + 1} איברים. פיתוח מלא נכתב כאן עד חזקה ${MOST_WRITTEN}, ובחזקה גדולה יותר מבקשים מקדם של חזקה אחת`);
    const ks = Array.from({ length: n + 1 }, (_, k) => k);
    notes.aside(`המקדמים $\\binom{${n}}{k}$ הם השורה של $n=${n}$ במשולש פסקל`, ks.map((k) => choose(n, k)).join(",\\ "));
    notes.say(`מציבים: החזקה של $${p}$ יורדת והחזקה של $${q}$ עולה, והסכום שלהן תמיד $${n}$`, lines(head, ks.map((k) => plus(raw(B, k, choose(n, k) === 1 ? "" : `${choose(n, k)}`), k)), n > 4 ? 3 : 5));
    const terms = ks.map((k) => term(B, k));
    notes.say("מחשבים כל איבר", lines(head, terms.map((m, i) => plus(monoTex(m), i)), 7));
    let out = terms;
    if (!alone) {
      out = product(factor, terms);
      const [front] = [factor.length > 1 ? `\\left(${sumTex(factor)}\\right)` : monoTex(factor[0])];
      notes.say(`כופלים את הפיתוח ב-$${sumTex(factor)}$ ומחברים איברים דומים`, lines(`${front}${head}`, out.map((m, i) => plus(monoTex(m), i)), 7));
    }
    return { steps: notes.steps, answer: sumTex(out), verified: alike(out, check) };
  }

  if (asked.how === "place") {
    const { place } = asked;
    if (!Number.isInteger(place) || place < 1 || place > n + 1) throw new NoWay(`בפיתוח יש ${n + 1} איברים, ולכן המקום צריך להיות מספר שלם בין 1 ל-${n + 1}`);
    if (!alone) throw new NoWay("איבר לפי המקום מוגדר רק לחזקה עצמה, בלי ביטוי שכופל אותה. כאן אפשר לבקש מקדם של חזקה");
    const k = place - 1;
    const T = term(B, k);
    notes.say("האיבר הכללי. הראשון הוא עם $k=0$, ולכן המקום הוא $k+1$", `T_{k+1}=\\binom{${n}}{k}\\cdot ${power(a, `${n}-k`)}\\cdot ${power(b, "k")}`);
    notes.say(`במקום ה-$${place}$ מציבים $k=${k}$`, `T_{${place}}=${raw(B, k, `\\binom{${n}}{${k}}`)}=${raw(B, k, `${choose(n, k)}`)}`);
    notes.say("האיבר המבוקש", `T_{${place}}=${monoTex(T)}`);
    return { steps: notes.steps, answer: `T_{${place}}=${monoTex(T)}`, verified: check.some((m) => equal(m, T)) };
  }

  const at = (m: Mono) => m.powers[v] ?? 0;
  const m = asked.power;
  const [A, step] = [n * at(a), at(b) - at(a)];
  if (Math.abs(step) < 1e-12) throw new NoWay(at(a) ? `ל-$${v}$ יש אותה חזקה בשני האיברים, ולכן קודם מוציאים אותו מחוץ לסוגריים` : `אין $${v}$ בתוך הסוגריים`);
  const free = m === 0;
  const target = free ? "האיבר החופשי" : `המקדם של $${letter(v, m)}$`;
  const without = (x: Mono): Mono => ({ ...x, powers: Object.fromEntries(Object.entries(x.powers).filter(([w]) => w !== v)) });
  const one = (x: Mono) => x.p === 1 && x.q === 1 && !Object.keys(x.powers).length;
  const line = `${A ? exponent(A) : ""}${step < 0 ? "-" : A ? "+" : ""}${Math.abs(step) === 1 ? "" : exponent(Math.abs(step))}k`;
  const [ca, cb] = [without(a), without(b)];
  const general = [`\\binom{${n}}{k}`, one(ca) ? "" : power(ca, `${n}-k`), one(cb) ? "" : power(cb, "k"), `${v}^{${line}}`].filter(Boolean).join("\\cdot ");
  notes.say("האיבר הכללי", `T_{k+1}=\\binom{${n}}{k}\\cdot ${power(a, `${n}-k`)}\\cdot ${power(b, "k")}`);
  notes.say(`מאחדים את החזקות של $${v}$`, `T_{k+1}=${general}`);
  const found: Mono[] = [];
  if (!alone) notes.tell(`לפני החזקה כופל $${sumTex(factor)}$. כל איבר שלו צריך להשלים ל-$${free ? `${v}^{0}` : letter(v, m)}$ איבר אחר של הפיתוח.`);
  for (const part of factor) {
    const need = m - at(part);
    const k = (need - A) / step;
    const good = Math.abs(k - Math.round(k)) < 1e-9 && k > -1e-9 && k < n + 1e-9;
    const why = alone ? (free ? `באיבר החופשי אין $${v}$, כלומר החזקה שלו היא $0$` : `החזקה של $${v}$ צריכה להיות $${exponent(m)}$`) : `עם $${monoTex(part)}$ צריך מהפיתוח ${Math.abs(need) < 1e-12 ? `איבר בלי $${v}$` : `את $${letter(v, need)}$`}`;
    notes.say(why, line === "k" ? `k=${exponent(need)}` : `${line}=${exponent(need)}\\ \\Rightarrow\\ k=${exponent(k)}`);
    if (!good) {
      notes.tell(`$k$ צריך להיות מספר שלם בין $0$ ל-$${n}$, ולכן **אין איבר כזה בפיתוח**.`);
      continue;
    }
    const i = Math.round(k);
    const T = without(term(B, i));
    const numbers = [`\\binom{${n}}{${i}}`, one(ca) || i === n ? "" : power(ca, n - i), one(cb) || !i ? "" : power(cb, i)].filter(Boolean).join("\\cdot ");
    const c = times(without(part), T);
    const own = without(part);
    notes.say(alone ? "מציבים ומחשבים את המקדם" : `המקדם של ${Math.abs(need) < 1e-12 ? "האיבר הזה" : `$${letter(v, need)}$`} בפיתוח, כפול המקדם של $${monoTex(part)}$`, `${one(own) ? "" : `${power(own, 1)}\\cdot `}${numbers}=${monoTex(c)}`);
    found.push(c);
  }
  const sum = joined(found);
  if (found.length > 1) notes.say("מחברים", `${found.map((c, i) => plus(monoTex(c), i)).join("")}=${sumTex(sum)}`);
  if (sum.length) notes.tell(`${target} הוא $${sumTex(sum)}$.`);
  else notes.tell(`${target} הוא $0$.`);
  const expected = joined(check.filter((x) => Math.abs(at(x) - m) < 1e-9).map(without));
  return { steps: notes.steps, answer: sumTex(sum), verified: alike(sum, expected) };
}


