import { constant, degree, factorise, fromPoly, polyAdd, polyAt, polyDivide, polyMul, powerOf, scaled, solveLinear, toRational, total, trim, type Poly } from "../analysis/poly";
import { bin, evaluate, num, variable, type Expr } from "../investigate/expr";
import { fraction, Notes, NoWay, samePoly, tex, writePoly, type Solved } from "./common";

/** Dividing polynomials the way it's written in a notebook, and partial fractions. */
export type Layout = "top" | "side";
export interface Division { f: Expr; v: string; layout: Layout }

const E = (c: number) => tex(constant(c));
const paren = (c: number) => (c < 0 || !Number.isInteger(c) ? `\\left(${E(c)}\\right)` : E(c));
const clean = (p: Poly): Poly => trim(p.map((c) => (Math.abs(c) < 1e-9 ? 0 : c)));

/** The top and the bottom as polynomials, without cancelling. null when this isn't a quotient of polynomials. */
export function quotientOf(f: Expr, v: string): [Poly, Poly] | null {
  let r: [Poly, Poly] | null;
  try { r = toRational(f, v); } catch { return null; }
  if (!r || degree(r[1]) < 1 || degree(r[0]) < 0) return null;
  // whole coefficients on both sides
  const all = [...r[0], ...r[1]].map((c) => fraction(c, 60));
  return all.some((x) => !x) ? null : [clean(r[0]), clean(r[1])];
}
export const canDivide = (f: Expr, v: string) => { const q = quotientOf(f, v); return !!q && degree(q[0]) >= degree(q[1]); };
export const canSplit = (f: Expr, v: string) => { const q = quotientOf(f, v); return !!q && degree(q[1]) >= 2; };

// ---------- the picture ----------

const term = (c: number, k: number, v: string) => tex(k === 0 ? constant(c) : c === 0 ? bin("^", variable(v), num(k)) : scaled(c, powerOf(variable(v), k)));
/** "+0x": a power that is missing keeps its place. */
const cell = (c: number, k: number, v: string, first: boolean) => {
  const body = c === 0 ? (k ? `0${tex(powerOf(variable(v), k))}` : "0") : term(c, k, v);
  return first || body.startsWith("-") ? body : `+${body}`;
};

interface Row { from: number; to: number; p: Poly }
/** Every power has a column of a fixed width, so that a line can run under several of them. */
export function picture(P: Poly, D: Poly, v: string, layout: Layout): string {
  const n = degree(P);
  const m = degree(D);
  const rows: { minus: Row; rest: Row | null }[] = [];
  const Q: Poly = new Array(n - m + 1).fill(0);
  let rest = P;
  for (let k = n - m; k >= 0; k--) {
    const c = (rest[k + m] ?? 0) / D[m];
    if (Math.abs(c) < 1e-12) continue;
    Q[k] = c;
    const by = clean(polyMul(D, [...new Array(k).fill(0), c]));
    rest = clean(polyAdd(rest, by, -1));
    const low = by.findIndex((x) => x !== 0);
    rows.push({ minus: { from: k + m, to: low, p: by }, rest: { from: Math.max(0, degree(rest)), to: 0, p: rest } });
  }
  const at = (row: Row, k: number) => (k <= row.from && k >= row.to ? cell(row.p[k] ?? 0, k, v, k === row.from) : "");
  const all: Row[] = [{ from: n, to: 0, p: P }, ...rows.flatMap((r) => (r.rest ? [r.minus, r.rest] : [r.minus]))];
  const quotient: Row = { from: n - m, to: 0, p: Q };
  const size = (s: string) => s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, (_, a: string, b: string) => (a.length > b.length ? a : b)).replace(/\\[a-z]+|[{}^\s]/g, "").length;
  const widest = Array.from({ length: n + 1 }, (_, k) => [...all, ...(layout === "top" ? [quotient] : [])].map((r) => at(r, k)).concat(`+${v}`).reduce((a, b) => (size(b) > size(a) ? b : a)));
  const gap = "\\,";
  const box = (k: number, s: string) => `${gap}\\phantom{${widest[k]}}${s ? `\\llap{${s}}` : ""}`;
  const above = Array.from({ length: n - m + 1 }, (_, i) => box(n - m - i, Q[n - m - i] ? at(quotient, n - m - i) : "")).join("");
  const span = (from: number, to: number, row: Row | null) => Array.from({ length: Math.max(0, from - to + 1) }, (_, i) => box(from - i, row ? at(row, from - i) : "")).join("");
  const body = rows.flatMap(({ minus, rest: r }) => [
    `-\\Big(\\underline{${span(minus.from, minus.to, minus)}}\\rlap{\\Big)}${span(minus.to - 1, 0, null)}`,
    ...(r ? [span(r.from, 0, r)] : []),
  ]);
  if (layout === "top") {
    const head = [above, `${writePoly(D, v)}\\ \\Big)\\overline{${span(n, 0, all[0])}}`];
    // the bracket that closes a row may stand outside of the last column
    return `\\begin{array}{r} ${[...head, ...body].map((x) => `${x}\\phantom{\\Big)}`).join(" \\\\ ")} \\end{array}`;
  }
  const lines = [`${span(n, 0, all[0])} & :\\left(${writePoly(D, v)}\\right)=${writePoly(Q, v)}`, ...body.map((x) => `${x} & `)];
  return `\\begin{array}{rl} ${lines.join(" \\\\ ")} \\end{array}`;
}

// ---------- the division ----------

export function solveDivision({ f, v, layout }: Division): Solved {
  const both = quotientOf(f, v);
  if (!both) throw new NoWay("כדי לחלק צריך שבר שבו גם המונה וגם המכנה הם פולינומים");
  const [P, D] = both;
  if (degree(P) < degree(D)) throw new NoWay("החזקה הגבוהה במונה קטנה מזו שבמכנה, ולכן אין מה לחלק. אפשר לפרק לשברים חלקיים");
  const notes = new Notes();
  notes.say("מחלקים את הפולינומים", `\\left(${writePoly(P, v)}\\right):\\left(${writePoly(D, v)}\\right)`);
  const missing = P.slice(0, -1).some((c) => c === 0);
  if (missing) notes.tell("במחולק חסרות חזקות. משאירים להן מקום וכותבים אותן עם המקדם 0.");
  const { Q, R } = rounds(P, D, v, notes);
  notes.aside(layout === "top" ? "כל החילוק ביחד: המנה למעלה, והמחלק משמאל" : "כל החילוק ביחד: המנה אחרי סימן השוויון, והשאריות יורדות מתחת למחולק", picture(P, D, v, layout));
  const q = writePoly(Q, v);
  const zero = degree(R) < 0;
  notes.aside(zero ? "השארית היא אפס, ולכן הפולינום מתחלק בלי שארית" : `החזקה של השארית קטנה מהחזקה של המחלק, ולכן עוצרים. השארית היא $${writePoly(R, v)}$`, `${writePoly(P, v)}=\\left(${writePoly(D, v)}\\right)${Q.filter((c) => c).length > 1 ? `\\left(${q}\\right)` : `\\cdot ${q.startsWith("-") ? `\\left(${q}\\right)` : q}`}${zero ? "" : plus(R, v)}`);
  // −11/(2(2x − 3)) and not (−11/2)/(2x − 3)
  const many = R.map((c) => fraction(c, 5000)?.[1] ?? 1).reduce((a, b) => (a * b) / gcd(a, b), 1);
  const minus = !zero && R[degree(R)] < 0 && R.filter((c) => c).length === 1;
  const over = R.map((c) => Math.round(c * many * (minus ? -1 : 1) * 1e9) / 1e9);
  const answer = zero ? q : `${q}${minus ? "-" : "+"}\\frac{${writePoly(over, v)}}{${many === 1 ? writePoly(D, v) : `${many}\\left(${writePoly(D, v)}\\right)`}}`;
  if (!zero) notes.say("וכשבר", `\\frac{${writePoly(P, v)}}{${writePoly(D, v)}}=${answer}`);
  if (degree(D) === 1) {
    const a = -D[0] / D[1];
    const value = polyAt(P, a);
    notes.aside(`בדיקה לפי משפט השארית: השארית בחלוקה ב-$${writePoly(D, v)}$ היא הערך של הפולינום ב-$${v}=${E(a)}$`, `P\\left(${E(a)}\\right)=${P.map((c, k) => ({ c, k })).filter((x) => x.c).reverse().map(({ c, k }, i) => `${c < 0 ? "-" : i ? "+" : ""}${k ? `${Math.abs(c) === 1 ? "" : `${E(Math.abs(c))}\\cdot `}${paren(a)}${k > 1 ? `^{${k}}` : ""}` : E(Math.abs(c))}`).join("")}=${E(value)}`);
  }
  const back = clean(polyAdd(polyMul(D, Q), R));
  const xs = [0.37, 1.63, -2.41, 3.3];
  const verified = samePoly(back.map((c) => Math.round(c * 1e9) / 1e9), P.map((c) => Math.round(c * 1e9) / 1e9)) && xs.every((x) => Math.abs(polyAt(Q, x) + polyAt(R, x) / polyAt(D, x) - evaluate(f, { [v]: x })) < 1e-7 * (1 + Math.abs(evaluate(f, { [v]: x }))));
  return { steps: notes.steps, answer, verified };
}
const plus = (R: Poly, v: string) => { const r = writePoly(R, v); return r.startsWith("-") && R.filter((c) => c).length === 1 ? r : R.filter((c) => c).length === 1 ? `+${r}` : `+\\left(${r}\\right)`; };

function rounds(P: Poly, D: Poly, v: string, notes: Notes): { Q: Poly; R: Poly } {
  const m = degree(D);
  let rest = P;
  const Q: Poly = new Array(degree(P) - m + 1).fill(0);
  let i = 0;
  while (degree(rest) >= m) {
    const k = degree(rest) - m;
    const c = rest[degree(rest)] / D[m];
    Q[k] = c;
    const by = clean(polyMul(D, [...new Array(k).fill(0), c]));
    const lead = term(rest[degree(rest)], degree(rest), v);
    const next = clean(polyAdd(rest, by, -1));
    const t = term(c, k, v);
    notes.aside(i ? "שוב: מחלקים את האיבר המוביל, כופלים ומחסירים" : `מחלקים את האיבר המוביל באיבר המוביל של המחלק, כופלים את התוצאה בכל המחלק ומחסירים`, `\\frac{${lead}}{${term(D[m], m, v)}}=${t},\\qquad ${t.startsWith("-") ? `\\left(${t}\\right)` : t}\\left(${writePoly(D, v)}\\right)=${writePoly(by, v)},\\qquad \\text{${"נשאר"}: }${degree(next) < 0 ? "0" : writePoly(next, v)}`);
    rest = next;
    i++;
  }
  return { Q: trim(Q), R: rest };
}

// ---------- partial fractions ----------

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

export function solveFractions(f: Expr, v: string): Solved {
  const both = quotientOf(f, v);
  if (!both) throw new NoWay("לפירוק לשברים חלקיים צריך שבר שבו גם המונה וגם המכנה הם פולינומים");
  const notes = new Notes();
  const [P0, D] = both;
  notes.say("הביטוי", `\\frac{${writePoly(P0, v)}}{${writePoly(D, v)}}`);
  let P = P0;
  let Q: Poly = [0];
  if (degree(P) >= degree(D)) {
    const { quotient, rest } = polyDivide(P, D);
    [Q, P] = [clean(quotient), clean(rest)];
    notes.say("החזקה במונה לא קטנה מזו שבמכנה, ולכן קודם מחלקים", degree(P) < 0 ? writePoly(Q, v) : `${writePoly(Q, v)}+\\frac{${writePoly(P, v)}}{${writePoly(D, v)}}`);
    if (degree(P) < 0) return { steps: notes.steps, answer: writePoly(Q, v), verified: check(fromPoly(Q, v)) };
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
  if (factors.length === 1 && factors[0].power > 1 && degree(P) < degree(factors[0].poly) && degree(Q) < 1 && !Q[0]) throw new NoWay("זה כבר שבר חלקי אחד, ואין מה לפרק");
  if (factors.length === 1 && factors[0].power === 1) throw new NoWay("המכנה לא מתפרק לגורמים, ולכן אין פירוק לשברים חלקיים");
  if (Math.abs(lead - 1) > 1e-9 && Math.abs(lead - Math.round(lead)) < 1e-9 && P.every((c) => Number.isInteger(c / lead))) { P = P.map((c) => c / lead); lead = 1; }
  const write = (p: Poly) => { const s = writePoly(p, v); return p.filter((c) => c).length > 1 ? `\\left(${s}\\right)` : s; };
  const power = (p: Poly, k: number) => { const s = write(p); return k === 1 ? s : `${s}^{${k}}`; };
  const denominator = `${Math.abs(lead - 1) > 1e-9 ? E(lead) : ""}${factors.map((x) => power(x.poly, x.power)).join("")}`;
  notes.say("מפרקים את המכנה לגורמים", `\\frac{${writePoly(P, v)}}{${denominator}}`);

  // one unknown for every power of a linear factor, and two for a quadratic one
  const parts: { poly: Poly; k: number; names: string[]; }[] = [];
  let used = 0;
  for (const { poly, power: n } of factors) for (let k = 1; k <= n; k++) {
    const names = LETTERS.slice(used, used + degree(poly));
    used += degree(poly);
    if (names.length < degree(poly)) throw new NoWay("יש כאן יותר מדי גורמים");
    parts.push({ poly, k, names });
  }
  const top = (names: readonly string[]) => (names.length === 1 ? names[0] : `${names[0]}${v}+${names[1]}`);
  const under = ({ poly, k }: { poly: Poly; k: number }) => { const s = writePoly(poly, v); return k === 1 ? s : `${poly.filter((c) => c).length > 1 ? `\\left(${s}\\right)` : s}^{${k}}`; };
  const quadratic = parts.some((x) => x.names.length > 1);
  const repeated = parts.some((x) => x.k > 1);
  notes.say(`הצורה של הפירוק: מעל כל גורם מהמעלה הראשונה יש מספר${quadratic ? ", ומעל גורם ריבועי שלא מתפרק יש ביטוי מהמעלה הראשונה" : ""}${repeated ? ". גורם שמופיע בחזקה מקבל שבר לכל חזקה" : ""}`, `\\frac{${writePoly(P, v)}}{${denominator}}=${parts.map((x) => `\\frac{${top(x.names)}}{${under(x)}}`).join("+")}`);

  const product = (list: readonly Poly[]) => list.reduce((a, b) => polyMul(a, b), [1] as Poly);
  const whole = product(factors.map((x) => product(Array.from({ length: x.power }, () => x.poly)))).map((c) => c * lead);
  const others = parts.map((x) => clean(polyDivide(whole, product(Array.from({ length: x.k }, () => x.poly))).quotient));
  const named = parts.map((x) => {
    const left = factors.map((y) => ({ poly: y.poly, power: y.poly === x.poly ? y.power - x.k : y.power })).filter((y) => y.power > 0);
    return `${Math.abs(lead - 1) > 1e-9 ? E(lead) : ""}${x.names.length > 1 ? `\\left(${top(x.names)}\\right)` : x.names[0]}${left.map((y) => power(y.poly, y.power)).join("")}`;
  });
  notes.say("כופלים במכנה המשותף", `${writePoly(P, v)}=${named.join("+")}`);

  // the unknowns: by the roots first, and what is left by the coefficients
  const columns: Poly[] = parts.flatMap((x, i) => (x.names.length > 1 ? [polyMul(others[i], [0, 1]), others[i]] : [others[i]]));
  const letters = parts.flatMap((x) => x.names);
  const size = letters.length;
  const values = solveLinear(Array.from({ length: size }, (_, r) => columns.map((c) => c[r] ?? 0)), Array.from({ length: size }, (_, r) => P[r] ?? 0));
  if (!values) throw new NoWay("לא הצלחתי למצוא את המקדמים");
  const found = new Set<number>();
  for (const { poly, power: n } of factors) {
    if (degree(poly) > 1) continue;
    const x = -poly[0] / poly[1];
    const i = parts.findIndex((p) => p.poly === poly && p.k === n);
    const j = letters.indexOf(parts[i].names[0]);
    const c = polyAt(others[i], x);
    notes.aside(`מציבים $${v}=${E(x)}$: כל המחוברים האחרים מתאפסים`, Math.abs(c - 1) < 1e-12 ? `${letters[j]}=${E(values[j])}` : `${E(polyAt(P, x))}=${E(c)}${letters[j]}\\ \\Rightarrow\\ ${letters[j]}=${E(values[j])}`);
    found.add(j);
  }
  const left = letters.map((_, j) => j).filter((j) => !found.has(j));
  if (left.length) {
    // the highest powers first, until every letter that is left appears
    const rows: number[] = [];
    for (let k = size - 1; k >= 0 && rows.length < left.length; k--) {
      const pick = [...rows, k];
      const m = pick.map((r) => left.map((j) => columns[j][r] ?? 0));
      if (rank(m) === pick.length) rows.push(k);
    }
    const line = (k: number) => `${E(P[k] ?? 0)}=${tidySum(letters.map((l, j) => ({ c: columns[j][k] ?? 0, l })))}`;
    notes.aside(`משווים מקדמים של ${rows.map((k) => (k === 0 ? "האיבר החופשי" : `$${k === 1 ? v : `${v}^{${k}}`}$`)).join(" ושל ")}`, rows.length > 1 ? `\\begin{cases} ${rows.map(line).join(" \\\\ ")} \\end{cases}` : line(rows[0]));
    notes.aside(found.size ? "מציבים את מה שכבר נמצא" : "פותרים את המערכת", left.map((j) => `${letters[j]}=${E(values[j])}`).join(",\\quad "));
  }
  const pieces = parts.flatMap((x): Expr[] => {
    const cs = x.names.map((l) => values[letters.indexOf(l)]).map((c) => (Math.abs(c) < 1e-10 ? 0 : c));
    const p: Poly = cs.length > 1 ? clean([cs[1], cs[0]]) : [cs[0]];
    if (degree(p) < 0) return [];
    const low = x.k === 1 ? fromPoly(x.poly, v) : bin("^", fromPoly(x.poly, v), num(x.k));
    // 1/(3(x − 1)) and not (1/3)/(x − 1)
    const fs = p.map((c) => fraction(c, 5000));
    const q = fs.every(Boolean) ? fs.reduce((a, b) => (a * b![1]) / gcd(a, b![1]), 1) : 1;
    const minus = p[p.length - 1] < 0;
    const e = bin("/", fromPoly(p.map((c) => (minus ? -c : c) * q), v), q === 1 ? low : bin("*", num(q), low));
    return [minus ? { t: "neg", a: e } : e];
  });
  const out = total([...(degree(Q) >= 0 ? [fromPoly(Q, v)] : []), ...pieces]);
  const answer = tex(out);
  notes.say("הפירוק", `\\frac{${writePoly(P0, v)}}{${writePoly(D, v)}}=${answer}`);
  return { steps: notes.steps, answer, verified: check(out) };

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

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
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
const tidySum = (list: readonly { c: number; l: string }[]) => list.filter((x) => Math.abs(x.c) > 1e-12).map(({ c, l }, i) => `${c < 0 ? "-" : i ? "+" : ""}${Math.abs(c) === 1 ? "" : E(Math.abs(c))}${l}`).join("") || "0";
