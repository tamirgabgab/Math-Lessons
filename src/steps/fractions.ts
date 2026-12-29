import { degree, factorise, fromPoly, polyAt, polyDivide, polyMul, solveLinear, total, type Poly } from "../analysis/poly";
import { bin, evaluate, num, type Expr } from "../investigate/expr";
import { fraction, gcd, Notes, NoWay, tex, writePoly, type Solved } from "./common";
import { clean, E, quotientOf } from "./division";

/** Partial fractions: the lines of the way, shared by the step solver and by the board (`substitute/fractions.ts`). */

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

/** One fraction of the answer: (up/down) · top/low, where `top` has no common factor. */
export interface Term { up: number; down: number; top: Poly; low: string }
/** Unknowns that are found by comparing coefficients. */
interface Compared { powers: string; system: string; values: string }
export interface Fractions {
  /** The fraction with its polynomials multiplied out. */
  start: string;
  /** What comes out of the division when the fraction isn't proper, and the fraction that is left (null: nothing). */
  whole: Poly;
  rest: string | null;
  /** The denominator as a product, and the fraction over it. */
  factored: string;
  bases: Poly[];
  /** The fraction with A, B, … and why it looks so. */
  form: string;
  why: string;
  cleared: string;
  /** The right side of `cleared` by powers of the variable. */
  expanded: string;
  /** What each root of the denominator gives, and the unknowns that are left after them. */
  roots: { at: string; line: string }[];
  left: Compared | null;
  /** All the unknowns by comparing coefficients. */
  all: Compared;
  terms: Term[];
  answer: string;
  verified: boolean;
}

/** Everything about the partial fractions of f. Throws the reason when there is nothing to split. */
export function fractionsOf(f: Expr, v: string): Fractions {
  const both = quotientOf(f, v);
  if (!both) throw new NoWay("לפירוק לשברים חלקיים צריך שבר שבו גם המונה וגם המכנה הם פולינומים");
  const [P0, D] = both;
  let P = P0;
  let Q: Poly = [];
  if (degree(P) >= degree(D)) {
    const { quotient, rest } = polyDivide(P, D);
    [Q, P] = [clean(quotient), clean(rest)];
  }
  const start = `\\frac{${writePoly(P0, v)}}{${writePoly(D, v)}}`;
  const rest = degree(P) < 0 ? null : `\\frac{${writePoly(P, v)}}{${writePoly(D, v)}}`;
  if (rest === null) {
    const none: Compared = { powers: "", system: "", values: "" };
    return { start, whole: Q, rest, factored: "", bases: [], form: "", why: "", cleared: "", expanded: "", roots: [], left: null, all: none, terms: [], answer: writePoly(Q, v), verified: check(fromPoly(Q, v)) };
  }
  const known = splitting(D);
  if (!known || known.factors.some((x) => x.poly.some((c) => !fraction(c, 60)))) throw new NoWay("המכנה לא מתפרק לגורמים עם מספרים רציונליים, ולכן הכלי לא מפרק אותו לשברים חלקיים");
  // 2x − 1 and not 2(x − 1/2)
  let lead = known.lead;
  const factors = known.factors.map(({ poly, power }) => {
    const q = poly.map((c) => fraction(c, 60)![1]).reduce((a, b) => (a * b) / gcd(a, b), 1);
    lead /= q ** power;
    return { poly: poly.map((c) => Math.round(c * q * 1e9) / 1e9), power };
  });
  if (factors.length === 1 && factors[0].power > 1 && degree(P) < degree(factors[0].poly) && !Q.length) throw new NoWay("זה כבר שבר חלקי אחד, ואין מה לפרק");
  if (factors.length === 1 && factors[0].power === 1) throw new NoWay("המכנה לא מתפרק לגורמים, ולכן אין פירוק לשברים חלקיים");
  if (Math.abs(lead - 1) > 1e-9 && Math.abs(lead - Math.round(lead)) < 1e-9 && P.every((c) => Number.isInteger(c / lead))) { P = P.map((c) => c / lead); lead = 1; }
  const write = (p: Poly) => { const s = writePoly(p, v); return p.filter((c) => c).length > 1 ? `\\left(${s}\\right)` : s; };
  const power = (p: Poly, k: number) => { const s = write(p); return k === 1 ? s : `${s}^{${k}}`; };
  const outside = Math.abs(lead - 1) > 1e-9 ? E(lead) : "";
  const factored = `\\frac{${writePoly(P, v)}}{${outside}${factors.map((x) => power(x.poly, x.power)).join("")}}`;

  // one unknown for every power of a linear factor, and two for a quadratic one
  const parts: { poly: Poly; k: number; names: string[] }[] = [];
  let used = 0;
  for (const { poly, power: n } of factors) for (let k = 1; k <= n; k++) {
    const names = LETTERS.slice(used, used + degree(poly));
    used += degree(poly);
    if (names.length < degree(poly)) throw new NoWay("יש כאן יותר מדי גורמים");
    parts.push({ poly, k, names });
  }
  const top = (names: readonly string[]) => (names.length === 1 ? names[0] : `${names[0]}${v}+${names[1]}`);
  const under = ({ poly, k }: { poly: Poly; k: number }) => (k === 1 ? writePoly(poly, v) : power(poly, k));
  const quadratic = parts.some((x) => x.names.length > 1);
  const repeated = parts.some((x) => x.k > 1);

  const product = (list: readonly Poly[]) => list.reduce((a, b) => polyMul(a, b), [1] as Poly);
  const whole = product(factors.map((x) => product(Array.from({ length: x.power }, () => x.poly)))).map((c) => c * lead);
  const others = parts.map((x) => clean(polyDivide(whole, product(Array.from({ length: x.k }, () => x.poly))).quotient));
  const named = parts.map((x) => {
    const left = factors.map((y) => ({ poly: y.poly, power: y.poly === x.poly ? y.power - x.k : y.power })).filter((y) => y.power > 0);
    return `${outside}${x.names.length > 1 ? `\\left(${top(x.names)}\\right)` : x.names[0]}${left.map((y) => power(y.poly, y.power)).join("")}`;
  });

  const columns: Poly[] = parts.flatMap((x, i) => (x.names.length > 1 ? [polyMul(others[i], [0, 1]), others[i]] : [others[i]]));
  const letters = parts.flatMap((x) => x.names);
  const size = letters.length;
  const values = solveLinear(Array.from({ length: size }, (_, r) => columns.map((c) => c[r] ?? 0)), Array.from({ length: size }, (_, r) => P[r] ?? 0));
  if (!values) throw new NoWay("לא הצלחתי למצוא את המקדמים");
  const found = new Set<number>();
  const roots = factors.flatMap(({ poly, power: n }) => {
    if (degree(poly) > 1) return [];
    const x = -poly[0] / poly[1];
    const i = parts.findIndex((p) => p.poly === poly && p.k === n);
    const j = letters.indexOf(parts[i].names[0]);
    const c = polyAt(others[i], x);
    found.add(j);
    return [{ at: `${v}=${E(x)}`, line: Math.abs(c - 1) < 1e-12 ? `${letters[j]}=${E(values[j])}` : `${E(polyAt(P, x))}=${tidySum([{ c, l: letters[j] }])}\\ \\Rightarrow\\ ${letters[j]}=${E(values[j])}` }];
  });
  const row = (k: number) => tidySum(letters.map((l, j) => ({ c: columns[j][k] ?? 0, l })));
  /** The equations of the coefficients for these unknowns, the highest powers first. */
  const compare = (js: readonly number[], every = false): Compared => {
    const rows: number[] = [];
    for (let k = size - 1; k >= 0 && (every || rows.length < js.length); k--) {
      const pick = [...rows, k];
      if (every || rank(pick.map((r) => js.map((j) => columns[j][r] ?? 0))) === pick.length) rows.push(k);
    }
    const lines = rows.map((k) => `${E(P[k] ?? 0)}=${row(k)}`);
    return {
      powers: rows.map((k) => (k === 0 ? "האיבר החופשי" : `$${k === 1 ? v : `${v}^{${k}}`}$`)).join(" ושל "),
      system: lines.length > 1 ? `\\begin{cases} ${lines.join(" \\\\ ")} \\end{cases}` : lines[0],
      values: js.map((j) => `${letters[j]}=${E(values[j])}`).join(",\\quad "),
    };
  };
  const every = letters.map((_, j) => j);
  const left = every.filter((j) => !found.has(j));

  const terms = parts.flatMap((x): (Term & { e: Expr })[] => {
    const cs = x.names.map((l) => values[letters.indexOf(l)]).map((c) => (Math.abs(c) < 1e-10 ? 0 : c));
    const p: Poly = cs.length > 1 ? clean([cs[1], cs[0]]) : [cs[0]];
    if (degree(p) < 0 || !p.some((c) => c)) return [];
    const low = x.k === 1 ? fromPoly(x.poly, v) : bin("^", fromPoly(x.poly, v), num(x.k));
    // 1/(3(x − 1)) and not (1/3)/(x − 1)
    const fs = p.map((c) => fraction(c, 5000));
    const q = fs.every(Boolean) ? fs.reduce((a, b) => (a * b![1]) / gcd(a, b![1]), 1) : 1;
    const sign = p[p.length - 1] < 0 ? -1 : 1;
    const own = p.map((c) => (fs.every(Boolean) ? Math.round(c * q) : c * q) * sign);
    const common = own.every(Number.isInteger) ? own.reduce((a, b) => gcd(a, b), 0) : 1;
    const e = bin("/", fromPoly(own, v), q === 1 ? low : bin("*", num(q), low));
    return [{ up: sign * common, down: q, top: own.map((c) => c / common), low: under(x), e: sign < 0 ? { t: "neg", a: e } : e }];
  });
  const out = total([...(Q.length ? [fromPoly(Q, v)] : []), ...terms.map((t) => t.e)]);
  return {
    start, whole: Q, rest, factored, bases: factors.map((x) => x.poly),
    form: parts.map((x) => `\\frac{${top(x.names)}}{${under(x)}}`).join("+"),
    why: `מעל כל גורם מהמעלה הראשונה יש מספר${quadratic ? ", ומעל גורם ריבועי שלא מתפרק יש ביטוי מהמעלה הראשונה" : ""}${repeated ? ". גורם שמופיע בחזקה מקבל שבר לכל חזקה" : ""}`,
    cleared: `${writePoly(P, v)}=${named.join("+")}`,
    expanded: tidyPowers(Array.from({ length: size }, (_, i) => size - 1 - i).map((k) => ({ k, s: row(k) })), v),
    roots, left: left.length ? compare(left) : null, all: compare(every, true),
    terms: terms.map(({ e: _, ...t }) => t), answer: tex(out), verified: check(out),
  };

  function check(e: Expr): boolean {
    let seen = 0;
    for (const x of [0.37, 1.63, -2.41, 3.3, 5.7, -4.9]) {
      const [a, b] = [evaluate(f, { [v]: x }), evaluate(e, { [v]: x })];
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
      if (Math.abs(a - b) > 1e-7 * (1 + Math.abs(a))) return false;
      seen++;
    }
    return seen > 3;
  }
}

export function solveFractions(f: Expr, v: string): Solved {
  const s = fractionsOf(f, v);
  const notes = new Notes();
  notes.say("הביטוי", s.start);
  if (s.whole.length) notes.say("החזקה במונה לא קטנה מזו שבמכנה, ולכן קודם מחלקים", s.rest === null ? s.answer : `${writePoly(s.whole, v)}+${s.rest}`);
  if (s.rest !== null) {
    notes.say("מפרקים את המכנה לגורמים", s.factored);
    notes.say(`הצורה של הפירוק: ${s.why}`, `${s.factored}=${s.form}`);
    notes.say("כופלים במכנה המשותף", s.cleared);
    for (const { at, line } of s.roots) notes.aside(`מציבים $${at}$: כל המחוברים האחרים מתאפסים`, line);
    if (s.left) {
      notes.aside(`משווים מקדמים של ${s.left.powers}`, s.left.system);
      notes.aside(s.roots.length ? "מציבים את מה שכבר נמצא" : "פותרים את המערכת", s.left.values);
    }
    notes.say("הפירוק", `${s.start}=${s.answer}`);
  }
  return { steps: notes.steps, answer: s.answer, verified: s.verified };
}

/** (A+B)x+(A-2B) */
const tidyPowers = (list: readonly { k: number; s: string }[], v: string) => {
  const own = list.filter((x) => x.s !== "0");
  return own.map(({ k, s }, i) => {
    const sum = /[+-]/.test(s.slice(1));
    const minus = !sum && s.startsWith("-");
    const body = sum ? `\\left(${s}\\right)` : minus ? s.slice(1) : s;
    return `${minus ? "-" : i ? "+" : ""}${body}${k === 0 ? "" : k === 1 ? v : `${v}^{${k}}`}`;
  }).join("");
};

/** Rational roots first: a root of a high power is lost when it's looked for with numbers. */
function splitting(D: Poly): ReturnType<typeof factorise> {
  const q = D.map((c) => fraction(c, 60)?.[1] ?? 1).reduce((a, b) => (a * b) / gcd(a, b), 1);
  let rest = D.map((c) => Math.round(c * q));
  const roots: number[] = [];
  const divisors = (n: number) => Array.from({ length: Math.min(200, Math.abs(n)) }, (_, i) => i + 1).filter((d) => n % d === 0);
  while (degree(rest) > 0) {
    const n = degree(rest);
    const r = rest[0] === 0 ? 0 : divisors(rest[0]).flatMap((a) => divisors(rest[n]).flatMap((b) => [a / b, -a / b])).find((x) => Math.abs(polyAt(rest, x)) < 1e-9 * (1 + Math.abs(x)) ** n);
    if (r === undefined) break;
    roots.push(r);
    rest = clean(polyDivide(rest, [-r, 1]).quotient);
  }
  const tail = degree(rest) > 0 ? factorise(rest) : { lead: rest[0], factors: [] };
  if (!tail) return null;
  const mine = [...new Set(roots)].sort((a, b) => Math.abs(a) - Math.abs(b) || b - a).map((r) => ({ poly: [-r, 1], power: roots.filter((x) => x === r).length }));
  return { lead: D[degree(D)], factors: [...mine, ...tail.factors] };
}

function rank(m0: number[][]): number {
  const m = m0.map((r) => [...r]);
  let r = 0;
  for (let c = 0; c < m[0].length && r < m.length; c++) {
    const p = m.findIndex((row, i) => i >= r && Math.abs(row[c]) > 1e-9);
    if (p < 0) continue;
    [m[r], m[p]] = [m[p], m[r]];
    for (let i = r + 1; i < m.length; i++) { const k = m[i][c] / m[r][c]; m[i] = m[i].map((x, j) => x - k * m[r][j]); }
    r++;
  }
  return r;
}
const tidySum = (list: readonly { c: number; l: string }[]) => list.filter((x) => Math.abs(x.c) > 1e-12).map(({ c, l }, i) => `${c < 0 ? "-" : i ? "+" : ""}${Math.abs(Math.abs(c) - 1) < 1e-12 ? "" : E(Math.abs(c))}${l}`).join("") || "0";
