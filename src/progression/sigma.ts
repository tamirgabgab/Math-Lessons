import { bin, evaluate, num, substitute, variable, type Expr } from "../investigate/expr";
import { exprOf, K, polyExpr, rational, split, termsOf, valueAt, type Term, type Terms } from "../induction/terms";
import { lettersOf, parse, tex } from "../induction/claim";
import { evaluate as at, polyAdd, polyMul, polyScale, Q, rat, toNumber, type Rat } from "../linalg/field";
import { close, Notes, NoWay } from "../steps/common";
import type { Answer } from "./kinds";
import { eq, W } from "./givens";

const r = String.raw;
type P = readonly Rat[];
const ONE = rat(1n);
const n = variable("n");

/** Σ from k = from to `to`: a number, or m·n + b. */
export interface Sum { index: string; from: number; to: { m: number; b: number }; term: Expr; shown: string }

/** \sum_{k=1}^{20}(3k-1). null when it isn't a sum that ends. */
export function readSum(latex: string): Sum | null {
  const text = latex.trim().replace(/=\s*\??\s*$/, "").replace(/^\s*S(?:_\{?[n\d]+\}?)?\s*=/, "").trim();
  const m = /^\\sum\s*(?:\\limits)?\s*_\s*\{\s*([a-zA-Z])\s*=\s*(-?\d+)\s*\}\s*\^\s*(?:\{([^{}]*)\}|(\d|[a-z]))\s*([\s\S]+)$/.exec(text);
  if (!m || /\\infty|∞/.test(m[3] ?? "")) return null;
  const upper = m[3] ?? m[4];
  const u = /^\s*(\d*)\s*n\s*(?:([+-])\s*(\d+))?\s*$/.exec(upper);
  const plain = /^\s*(-?\d+)\s*$/.exec(upper);
  if (!u && !plain) throw new NoWay("הגבול העליון של הסכום צריך להיות מספר, או n, 2n, n+1 וכדומה");
  const to = u ? { m: u[1] ? Number(u[1]) : 1, b: u[3] ? Number(`${u[2]}${u[3]}`) : 0 } : { m: 0, b: Number(plain![1]) };
  const from = Number(m[2]);
  if (!to.m && to.b < from) throw new NoWay("הגבול העליון קטן מהתחתון, ולכן אין מה לחבר");
  if (!to.m && to.b - from > 100000) throw new NoWay("יש כאן יותר מדי איברים");
  if (from < -1000) throw new NoWay("הגבול התחתון קטן מדי");
  const raw = parse(m[5], "האיבר שמחברים");
  const other = [...lettersOf(raw)].filter((x) => x !== m[1]);
  if (other.length) throw new NoWay(`יש בתוך הסכום אות נוספת: ${other.join(", ")}`);
  const term = substitute(raw, m[1], variable("k"));
  return { index: m[1], from, to, term, shown: text };
}

/** A polynomial at m·n + b, as a polynomial in n. */
const compose = (p: P, m: number, b: number): P => p.reduceRight<P>((s, c) => polyAdd(Q, polyMul(Q, s, [rat(BigInt(b)), rat(BigInt(m))]), [c]), [Q.zero]);
const POWERS: P[] = [
  [Q.zero, ONE],
  [Q.zero, rat(1n, 2n), rat(1n, 2n)],
  [Q.zero, rat(1n, 6n), rat(1n, 2n), rat(1n, 3n)],
  [Q.zero, Q.zero, rat(1n, 4n), rat(1n, 2n), rat(1n, 4n)],
];
const RULES = [r`\sum_{k=1}^{m}1=m`, r`\sum_{k=1}^{m}k=\frac{m(m+1)}{2}`, r`\sum_{k=1}^{m}k^{2}=\frac{m(m+1)(2m+1)}{6}`, r`\sum_{k=1}^{m}k^{3}=\frac{m^{2}(m+1)^{2}}{4}`];
/** A closed form in n: a polynomial or a fraction, and a power for each geometric part. */
interface Closed { frac: { n: P; d: P }; powers: { c: Rat; q: Rat }[] }

const whole = (p: P, d: P = [ONE]): Terms => (p.every(Q.isZero) ? [] : [{ c: K.mul({ n: [...p], d: [ONE] }, K.inv({ n: [...d], d: [ONE] })), base: ONE, fact: 0 }]);
const inN = (e: Expr) => substitute(e, "k", n);
const polyTex = (p: P, product = true) => tex(inN(exprOf(whole(p), product)));
const R = (x: Rat) => tex(x.n < 0n ? { t: "neg", a: ratio(rat(-x.n, x.d)) } : ratio(x));
const ratio = (x: Rat): Expr => (x.d === 1n ? num(Number(x.n)) : bin("/", num(Number(x.n)), num(Number(x.d))));
const inBrackets = (s: string) => (/^-|[+-]/.test(s.replace(/\{[^{}]*\}/g, "")) ? `\\left(${s}\\right)` : s);
const power = (q: Rat, k: number): Rat => { const e = BigInt(Math.abs(k)); const x = rat(q.n ** e, q.d ** e); return k < 0 ? Q.inv(x) : x; };
const baseTex = (q: Rat) => (q.d !== 1n || q.n < 0n ? `\\left(${R(q)}\\right)` : R(q));

export function solveSum(latex: string): Answer {
  const s = readSum(latex);
  if (!s) throw new NoWay(r`כותבים סכום סופי, כמו \sum_{k=1}^{20}(3k-1). לטור אינסופי יש כלי משלו: "מעבדת סדרות וטורים"`);
  const { from, to } = s;
  const symbolic = to.m > 0;
  const notes = new Notes();
  const T = termsOf(s.term);
  const upper: P = [rat(BigInt(to.b)), rat(BigInt(to.m))];
  const count: P = polyAdd(Q, upper, [rat(BigInt(1 - from))]);
  const upTex = polyTex(upper, false);
  const countTex = polyTex(count, false);
  const last = (p: P) => compose(p, to.m, to.b);
  const show = (e: Expr) => tex(substitute(e, "k", variable(s.index)));
  const sigma = (e: Expr, low = String(from), up = upTex) => `\\sum_{${s.index}=${low}}^{${up}}${e.t === "neg" || (e.t === "bin" && /[+-]/.test(e.op)) ? `\\left(${show(e)}\\right)` : ` ${show(e)}`}`;
  const start = [0, 1, 2].filter((i) => symbolic || i <= to.b - from).map((i) => valueAt(T, from + i));
  if (start.some((x) => !x)) throw new NoWay("האיבר לא מוגדר באחד המקומות של הסכום");
  notes.aside("כותבים את הסכום בפירוט", `${sigma(s.term)}=${start.map((x, i) => (i ? (x!.n < 0n ? R(x!) : `+${R(x!)}`) : R(x!))).join("")}${symbolic || to.b - from > 2 ? "+\\dots" : ""}${!symbolic && to.b - from > 3 ? ((x) => (x.n < 0n ? R(x) : `+${R(x)}`))(valueAt(T, to.b) ?? rat(0n)) : ""}`);
  notes.aside("מספר האיברים", `${upTex}-${from < 0 ? `\\left(${from}\\right)` : from}+1=${countTex}`);

  const isPower = (t: Term) => t.fact === 0 && !(t.base.n === 1n && t.base.d === 1n) && t.c.n.length === 1 && t.c.d.length === 1;
  const powers = T.filter(isPower);
  const rest = T.filter((t) => !isPower(t));
  const frac = rational(rest);
  const poly = frac && frac.d.length === 1 ? frac.n : null;
  let closed: Closed | null = null;

  if (poly && poly.length <= 4) {
    let sum: P = [Q.zero];
    const out: Closed = { frac: { n: [Q.zero], d: [ONE] }, powers: [] };
    if (powers.length + (poly.some((c) => !Q.isZero(c)) ? 1 : 0) > 1) notes.say("סכום של סכום הוא סכום הסכומים, ולכן מחשבים כל חלק בנפרד", [...powers.map((t) => sigma(exprOf([t]))), ...(poly.some((c) => !Q.isZero(c)) ? [sigma(exprOf(rest))] : [])].join("+"));
    for (const t of powers) {
      const q = t.base;
      const first = Q.mul(t.c.n[0], power(q, from));
      const gap = Q.add(q, rat(-1n));
      const c = Q.mul(first, Q.inv(gap));
      notes.aside(`$${show(exprOf([t]))}$: כל איבר הוא הקודם כפול $${R(q)}$, ולכן זו סדרה הנדסית`, `a_{1}=${R(first)},\\quad q=${R(q)},\\quad ${countTex}\\ \\text{איברים}`);
      const small = c.n < 0n;
      const [lead, inside] = small ? [Q.neg(c), `1-${baseTex(q)}^{${countTex}}`] : [c, `${baseTex(q)}^{${countTex}}-1`];
      const done = times(lead, inside);
      const value = symbolic ? null : Q.mul(c, Q.add(power(q, to.b - from + 1), rat(-1n)));
      notes.say("סכום של סדרה הנדסית", `\\frac{a_{1}\\left(q^{m}-1\\right)}{q-1}=\\frac{${inBrackets(R(first))}\\left(${baseTex(q)}^{${countTex}}-1\\right)}{${R(q)}-1}=${value ? number(value) : done}`);
      if (symbolic) out.powers.push({ c, q });
      if (value) sum = polyAdd(Q, sum, [value]);
      else sum = polyAdd(Q, sum, [Q.neg(Q.mul(c, ONE))]);
    }
    if (poly.length === 2) {
      const first = at(Q, poly, rat(BigInt(from)));
      const end = last(poly);
      const total = polyScale(Q, polyMul(Q, count, polyAdd(Q, [first], end)), rat(1n, 2n));
      notes.aside(`$${show(exprOf(rest))}$: ההפרש בין איברים עוקבים קבוע, ולכן זו סדרה חשבונית`, `d=${R(poly[1])},\\quad a_{1}=${R(first)},\\quad a_{\\text{אחרון}}=${polyTex(end, false)}`);
      notes.say("סכום של סדרה חשבונית: מספר האיברים כפול הממוצע של הראשון והאחרון", `\\frac{m\\left(a_{1}+a_{\\text{אחרון}}\\right)}{2}=\\frac{${inBrackets(countTex)}\\left(${R(first)}${plus(polyTex(end, false))}\\right)}{2}=${polyTex(total)}`);
      sum = polyAdd(Q, sum, total);
    } else if (poly.some((c) => !Q.isZero(c))) {
      const used = poly.map((c, i) => [c, i] as const).filter(([c]) => !Q.isZero(c)).reverse();
      if (poly.length > 1) {
        if (used.length > 1) notes.say("מפרקים לפי החזקות ומוציאים את המקדמים", used.map(([c, i], j) => `${j && c.n > 0n ? "+" : ""}${i && c.d === 1n && (c.n === 1n || c.n === -1n) ? (c.n < 0n ? "-" : "") : R(c)}${i ? `\\sum ${s.index}${i > 1 ? `^{${i}}` : ""}` : `\\cdot ${inBrackets(countTex)}`}`).join(""));
        notes.aside("הנוסחאות", used.filter(([, i]) => i).map(([, i]) => RULES[i]).join(r`,\quad `));
      }
      let total: P = [Q.zero];
      const list = used.map(([c, i], j) => {
        // the formulas begin at 1, so what is before it goes away
        const before = i ? at(Q, POWERS[i], rat(BigInt(from - 1))) : Q.zero;
        const full = i ? polyAdd(Q, last(POWERS[i]), [Q.neg(before)]) : count;
        const v = polyScale(Q, full, c);
        total = polyAdd(Q, total, v);
        if (i && from > 1) notes.aside(`הנוסחה מתחילה מ-1, ולכן מחסרים את האיברים שלפני ${from}`, `\\sum_{${s.index}=${from}}^{${upTex}}${s.index}${i > 1 ? `^{${i}}` : ""}=${polyTex(last(POWERS[i]))}-${inBrackets(R(before))}`);
        return `${j && c.n > 0n ? "+" : ""}${R(c) === "1" ? "" : R(c) === "-1" ? "-" : `${R(c)}\\cdot `}${R(c) === "1" ? polyTex(full) : inBrackets(polyTex(full))}`;
      });
      if (from < 0) throw new NoWay("כשהסכום מתחיל ממספר שלילי, כדאי להחליף את המשתנה");
      if (poly.length > 1) notes.say("מציבים", list.join("") === polyTex(total) ? list.join("") : `${list.join("")}=${polyTex(total)}`);
      else notes.say("כל האיברים שווים", `${inBrackets(countTex)}\\cdot ${inBrackets(R(poly[0]))}=${polyTex(total)}`);
      sum = polyAdd(Q, sum, total);
    }
    out.frac = { n: sum, d: [ONE] };
    closed = out;
  } else if (frac && !powers.length && frac.d.length === 3 && frac.n.length === 1) closed = telescope(frac, s, last, notes);

  if (!closed) {
    if (symbolic || to.b - from > 11) throw new NoWay("הכלי יודע לחבר סדרות חשבוניות והנדסיות, חזקות עד k³ וסכום טלסקופי. את הסכום הזה הוא לא מכיר");
    const list = Array.from({ length: to.b - from + 1 }, (_, i) => valueAt(T, from + i));
    if (list.some((x) => !x)) throw new NoWay("האיבר לא מוגדר באחד המקומות של הסכום");
    const total = list.reduce<Rat>((x, y) => Q.add(x, y!), Q.zero);
    notes.say("אין כאן נוסחה פשוטה, אבל יש מעט איברים. מחברים אותם אחד אחד", `${list.map((x, i) => (i && x!.n >= 0n ? `+${R(x!)}` : R(x!))).join("")}=${number(total)}`);
    closed = { frac: { n: [total], d: [ONE] }, powers: [] };
  }

  const answer = write(closed);
  notes.aside("הסכום", `${sigma(s.term)}=${answer}`);
  const value = (N: number) => {
    const x = rat(BigInt(N));
    let v = Q.mul(at(Q, closed.frac.n, x), Q.inv(at(Q, closed.frac.d, x)));
    for (const p of closed.powers) v = Q.add(v, Q.mul(p.c, power(p.q, to.m * N + to.b - from + 1)));
    return toNumber(v);
  };
  const direct = (N: number) => { let t = 0; for (let k = from; k <= to.m * N + to.b; k++) t += evaluate(s.term, { k }); return t; };
  const tests = symbolic ? [1, 2, 3, 5, 8, 12].filter((N) => to.m * N + to.b >= from) : [0];
  return { question: `חשב את הסכום $${sigma(s.term)}$.`, steps: notes.steps, answer, verified: tests.length > 0 && tests.every((N) => close(value(N), direct(N))) };

  function write(c: Closed): string {
    const plain = tex(inN(exprOf(whole(c.frac.n, c.frac.d), !c.powers.length)));
    if (!symbolic) return number(Q.mul(at(Q, c.frac.n, Q.zero), Q.inv(at(Q, c.frac.d, Q.zero))));
    // 2(3ⁿ − 1) when there is only a power
    if (c.powers.length === 1 && c.frac.d.length === 1 && c.frac.n.length === 1 && Q.isZero(Q.add(c.frac.n[0], c.powers[0].c))) {
      const p = c.powers[0];
      const neg = p.c.n < 0n;
      const lead = neg ? Q.neg(p.c) : p.c;
      const inside = neg ? `1-${baseTex(p.q)}^{${countTex}}` : `${baseTex(p.q)}^{${countTex}}-1`;
      return times(lead, inside);
    }
    const items = c.powers.map((p) => `${p.c.n === 1n && p.c.d === 1n ? "" : p.c.n === -1n && p.c.d === 1n ? "-" : `${R(p.c)}\\cdot `}${baseTex(p.q)}^{${countTex}}`);
    return [...items, ...(c.frac.n.every(Q.isZero) && items.length ? [] : [plain])].map((x, i) => (i ? plus(x) : x)).join("");
  }
}
const times = (c: Rat, inside: string) => (c.d === 1n ? (c.n === 1n ? inside : `${c.n}\\left(${inside}\\right)`) : `\\frac{${c.n === 1n ? inside : `${c.n}\\left(${inside}\\right)`}}{${c.d}}`);
const plus = (s: string) => (s.startsWith("-") ? s : `+${s}`);
/** A long number stays short. */
const number = (x: Rat) => (x.d === 1n && String(x.n).length < 16 ? R(x) : String(x.d).length < 8 ? R(x) : `${W(toNumber(x))}`.replace(/^/, eq(toNumber(x)).startsWith("\\approx") ? "\\approx " : ""));

/** c/((ak+b)(ak+b+am)): the parts in the middle go away. */
function telescope(f: { n: readonly Rat[]; d: readonly Rat[] }, s: Sum, last: (p: P) => P, notes: Notes): Closed | null {
  const { a, b, D } = split({ n: [...f.n], d: [...f.d] });
  const [c0, c1, c2] = D.map(toNumber);
  const disc = c1 * c1 - 4 * c2 * c0;
  const root = Math.round(Math.sqrt(disc));
  if (disc <= 0 || root * root !== disc) return null;
  // the roots, and the line that belongs to the greater one: it is the smaller of the two factors
  const m = root / c2;
  if (!Number.isInteger(m) || m > 6) return null;
  const at0 = rat(BigInt(-c1 + root), BigInt(2 * c2));
  const line = (r0: Rat): P => [rat(-r0.n), rat(r0.d)];
  const l1 = line(at0);
  const l2 = line(Q.add(at0, rat(BigInt(-m))));
  const lead = rat(a, b);
  // c/(l1·l2) = p(1/l1 − 1/l2)
  const p = Q.mul(Q.mul(lead, Q.mul(Q.mul(l1[1], l2[1]), Q.inv(rat(BigInt(c2))))), Q.inv(Q.add(l2[0], Q.neg(l1[0]))));
  const over = (l: P, x: string) => `\\frac{1}{${x === "n" ? polyTex(l, false) : tex(substitute(polyExpr(l, false), "k", variable(s.index)))}}`;
  const pTex = p.n === 1n && p.d === 1n ? "" : R(p);
  const wrap = (x: string) => (pTex ? `${pTex}\\left(${x}\\right)` : x);
  const { from, to } = s;
  if (Array.from({ length: m + 1 }, (_, i) => at(Q, l1, rat(BigInt(from + i)))).some(Q.isZero)) throw new NoWay("האיבר לא מוגדר באחד המקומות של הסכום");
  if (!to.m && to.b - from + 1 < m) return null;
  notes.say("מפרקים לשברים חלקיים", `${tex(substitute(s.term, "k", variable(s.index)))}=${wrap(`${over(l1, s.index)}-${over(l2, s.index)}`)}`);
  const V = (i: number) => { const x = at(Q, l1, rat(BigInt(from + i))); return x.d === 1n && x.n > 0n ? (x.n === 1n ? "1" : `\\frac{1}{${x.n}}`) : R(Q.inv(x)); };
  notes.aside(m === 1 ? "כותבים כמה איברים: כל שבר שלילי מצטמצם עם החיובי שאחריו" : `כותבים כמה איברים: כל שבר שלילי מצטמצם עם החיובי שנמצא ${m} מקומות אחריו`, `${pTex}${pTex ? "\\left[" : ""}${Array.from({ length: m + 1 }, (_, i) => `\\left(${V(i)}-${V(i + m)}\\right)`).join("+")}+\\dots${pTex ? "\\right]" : ""}`);
  const heads = Array.from({ length: m }, (_, i) => at(Q, l1, rat(BigInt(from + i))));
  const tails = Array.from({ length: m }, (_, i) => compose(l1, 1, i + 1)).map(last);
  notes.say(m === 1 ? "נשארים רק השבר הראשון והשבר האחרון" : `נשארים רק ${m} השברים הראשונים ו-${m} האחרונים`, wrap(`${heads.map((_, i) => (i ? plus(V(i)) : V(i))).join("")}${tails.map((t) => `-${to.m ? over(t, "n") : R(Q.inv(t[0]))}`).join("")}`));
  let total = heads.reduce((x, h) => K.add(x, { n: [Q.inv(h)], d: [ONE] }), K.zero);
  for (const t of tails) total = K.add(total, K.neg(K.inv({ n: [...t], d: [ONE] })));
  total = K.mul(total, { n: [p], d: [ONE] });
  notes.say("מחברים", tex(inN(exprOf(whole(total.n, total.d), true))));
  return { frac: { n: total.n, d: total.d }, powers: [] };
}
