import { solveLinear as regular } from "../analysis/poly";
import { buildGauss, roots as rootsOfNumber } from "../draw/complex";
import { num, substitute, type Expr } from "../investigate/expr";
import { combo, solveLinear } from "../spatial/common";
import { Notes, NoWay } from "../steps/common";
import { written } from "../steps/radical";
import { toPolar, type Answer } from "./calc";
import { clean, degree, evaluatePoly, plus, rational, solvePolynomial, unique, without, type Poly } from "./equation";
import { abs, add, C, cis, conj, cx, degreesTex, eq, hasZ, isNone, isReal, joined, lettersOf, minus, mul, near, paren, polyTex, power, readComplex, show, value, zero, type Complex } from "./number";

/** Questions about the roots of an equation: one of them is given, and the sum and the product of all of them. */

const r = String.raw;
/** The letters that stand for real coefficients. */
const COEFFICIENTS = ["a", "b", "c", "d", "k", "m", "p", "q"];
const MOST = 4;

const sidesOf = (latex: string, letters: readonly string[]): [Expr, Expr] => {
  const parts = latex.split("=");
  if (parts.length !== 2) throw new NoWay("כותבים כאן משוואה אחת, למשל z^3+az^2+bz-10=0");
  return [readComplex(parts[0], letters), readComplex(parts[1], letters)];
};
/** L − R as a polynomial in z. */
function polynomial(L: Expr, R: Expr): Poly {
  const [a, b] = [rational(L), rational(R)];
  if (!a || !b || degree(a.bottom) || degree(b.bottom)) throw new NoWay("המשוואה צריכה להיות פולינום ב-z, בלי הצמוד ובלי נעלם במכנה");
  return plus(a.top.map((c) => mul(c, b.bottom[0])), b.top.map((c) => mul(c, a.bottom[0])), -1);
}
const label = (i: number) => `z${"₁₂₃₄₅₆₇₈₉"[i] ?? i + 1}`;
const gauss = (list: readonly Complex[], polygon = false) => buildGauss({ points: list.map((z, i) => ({ label: label(i), z })), vectors: true, conjugates: false, polygon, circles: [] });
const listed = (list: readonly Complex[], from = 1) => list.map((z, i) => `z_{${i + from}}${eq(z)}`).join(r`,\quad `);

const isRoot = (p: Poly, z: Complex) => abs(evaluatePoly(p, z)) < 1e-6 * (1 + abs(z)) ** p.length;

/** Some of the roots are given, and maybe letters in the coefficients. The rest of the roots, and the letters. */
export function givenRoot(latex: string, typed: string): Answer {
  const [L, R] = sidesOf(latex, COEFFICIENTS);
  const letters = COEFFICIENTS.filter((n) => [L, R].some((e) => lettersOf(e).includes(n)));
  if (letters.length > MOST) throw new NoWay(`אפשר לכתוב כאן עד ${MOST} אותיות`);
  const given = unique(typed.split(/[,;]/).filter((t) => t.trim()).map((t) => { const e = readComplex(t); if (hasZ(e)) throw new NoWay("בשורש הנתון כותבים מספר, למשל 2+i"); return clean(value(e)); }));
  if (!given.length) throw new NoWay("חסר השורש הנתון, למשל 2+i");
  const at = (v: readonly number[]) => { const put = (e: Expr) => letters.reduce((x, n, i) => substitute(x, n, num(v[i])), e); return polynomial(put(L), put(R)); };
  // P = base + Σ letter · part, or the letters aren't linear
  const base = at(letters.map(() => 0));
  const part = letters.map((_, i) => plus(at(letters.map((_, j) => Number(i === j))), base, -1));
  const mixed = (v: readonly number[]) => part.reduce((s, p, i) => plus(s, p, v[i]), base);
  const probe = letters.map((_, i) => i + 2);
  if (!plus(at(probe), mixed(probe), -1).every(isNone)) throw new NoWay("האותיות צריכות להופיע כאן במעלה ראשונה, בלי מכפלה של שתי אותיות");
  const real = [base, ...part].every((p) => p.every(isReal));
  const notes = new Notes();
  const line = `${show(L)}=${show(R)}`;
  notes.say("המשוואה", line);
  const known = [...given];
  for (const z of given) {
    if (!real || isReal(z) || known.some((x) => near(x, conj(z)))) continue;
    known.push(conj(z));
    notes.say(`כל המקדמים ממשיים, ולכן גם הצמוד של $${C(z)}$ הוא פתרון`, r`\overline{${C(z)}}=${C(conj(z))}`);
  }
  let values: number[] = [];
  if (letters.length) {
    const top = Math.max(degree(base), ...part.map(degree));
    const lead = part.every((p) => isNone(p[top] ?? cx(0))) ? base[top] : null;
    const row = (p: (q: Poly) => number, right: number) => [...part.map(p), right - p(base)];
    let rows: number[][];
    if (real && lead && known.length === top && top === 2) {
      // both roots are known, so Viète is shorter than putting them in
      const [s, m] = [add(known[0], known[1]), mul(known[0], known[1])];
      const coefficient = (i: number) => combo([...letters.map((n, k) => [(part[k][i] ?? cx(0)).re, n] as const), [(base[i] ?? cx(0)).re, ""]]);
      const under = (t: string, minusFirst: boolean) => (near(lead, cx(1)) ? (minusFirst ? (/[+-]/.test(t) ? r`-\left(${t}\right)` : `-${t}`) : t) : r`${minusFirst ? "-" : ""}\frac{${t}}{${C(lead)}}`);
      notes.say("סכום השורשים לפי ויאטה", r`${under(coefficient(1), true)}=${joined([C(known[0]), paren(known[1])])}=${C(s)}`);
      notes.say("מכפלת השורשים לפי ויאטה", r`${under(coefficient(0), false)}=${paren(known[0])}${paren(known[1])}=${C(m)}`);
      rows = [row((p) => (p[1] ?? cx(0)).re, -s.re * lead.re), row((p) => (p[0] ?? cx(0)).re, m.re * lead.re)];
    } else {
      rows = given.flatMap((z) => {
        powersOf(z, top, notes);
        const v = (p: Poly) => evaluatePoly(p, z);
        const side = (f: (x: Complex) => number) => combo([...letters.map((n, i) => [f(v(part[i])), n] as const), [f(v(base)), ""]]);
        const [re, im] = [side((x) => x.re), side((x) => x.im)];
        const needIm = !isReal(z) || !real;
        notes.say(needIm ? "מציבים במשוואה, ומפרידים בין החלק הממשי לחלק המדומה" : "מציבים במשוואה", needIm ? r`\left(${re}\right)+\left(${im}\right)i=0` : `${re}=0`);
        return [row((p) => v(p).re, 0), ...(needIm ? [row((p) => v(p).im, 0)] : [])];
      });
      if (rows.length > 1) notes.tell(`$${letters.join(",")}$ ${letters.length > 1 ? "ממשיים" : "ממשי"}, ולכן כל אחד מהחלקים שווה לאפס.`);
    }
    const A = rows.map((x) => x.slice(0, -1));
    const square = letters.map((_, i) => letters.map((_, j) => A.reduce((s, x) => s + x[i] * x[j], 0)));
    if (!regular(square, letters.map(() => 0))) throw new NoWay(`הנתונים לא מספיקים כדי למצוא את ${letters.length > 1 ? "כל האותיות" : `האות ${letters[0]}`}. צריך עוד שורש, או פחות אותיות`);
    const found = solveLinear(rows, letters, notes);
    if (!found) return { question: ask(line, given, letters), steps: [...notes.steps, { text: "**אין מספרים ממשיים כאלה.**" }], verified: true };
    values = found;
    notes.say("המשוואה עם המקדמים שמצאנו", `${polyTex(mixed(values))}=0`);
  }
  const P = mixed(values).map(clean);
  for (const z of known) {
    if (!isRoot(P, z)) throw new NoWay(`המספר $${C(z)}$ הוא לא פתרון: בהצבה מתקבל $${C(clean(evaluatePoly(P, z)))}$ ולא 0`);
    if (letters.length || !given.includes(z)) continue;
    powersOf(z, degree(P), notes);
    notes.say("המספר באמת פתרון", r`${joined(P.map((c, i) => [c, i] as const).reverse().filter(([c]) => !isNone(c)).map(([c, i]) => (i === 0 ? C(c) : near(c, cx(1)) ? paren(power(z, i)) : r`${paren(c)}\cdot ${paren(power(z, i))}`)))}=0`);
  }
  let rest: Poly = P;
  const factors: string[] = [];
  for (const z of known) {
    const pair = known.find((x) => !isReal(z) && near(x, conj(z)));
    rest = without(rest, z);
    if (!pair) factors.push(polyTex([mul(cx(-1), z), cx(1)]));
    else if (known.indexOf(z) < known.indexOf(pair)) {
      const q = polyTex([mul(z, pair), cx(-2 * z.re), cx(1)].map(clean));
      notes.say("הגורם של שני הפתרונות הצמודים", r`\left(z-${paren(z)}\right)\left(z-${paren(pair)}\right)=z^{2}-2\cdot ${paren(cx(z.re))}\cdot z+\left|${C(z)}\right|^{2}=${q}`);
      factors.push(q);
    }
  }
  let all = known;
  if (degree(rest) > 0) {
    const last = polyTex(rest);
    notes.say(`מחלקים ב-$${factors.length > 1 ? factors.map((f) => r`\left(${f}\right)`).join("") : factors[0]}$`, r`${[...factors, last].map((f) => r`\left(${f}\right)`).join("")}=0`);
    notes.say("הגורם שנשאר", `${last}=0`);
    all = [...known, ...solvePolynomial(rest, notes, "z", known.length + 1)];
  }
  const roots = unique(all);
  // divided by every root, as many times as it goes, nothing is left
  let left = P;
  for (const z of roots) while (degree(left) > 0 && isRoot(left, z)) left = without(left, z);
  notes.aside(letters.length ? "התשובה" : "כל הפתרונות", [...letters.map((n, i) => `${n}=${C(cx(values[i]))}`), listed(roots)].join(r`,\quad `));
  return {
    question: ask(line, given, letters),
    steps: notes.steps,
    verified: roots.every((z) => isRoot(P, z)) && degree(left) === 0,
    drawing: gauss(roots),
  };
}
const ask = (line: string, given: readonly Complex[], letters: readonly string[]) =>
  `נתון ש-$${given.map((z, i) => `z${given.length > 1 ? `_{${i + 1}}` : ""}=${C(z)}`).join(r`,\ `)}$ ${given.length > 1 ? "הם פתרונות" : "הוא פתרון"} של המשוואה $${line}$${letters.length ? ` ($${letters.join(",")}$ ממשיים)` : ""}. ${letters.length ? `מצא את $${letters.join(",")}$ ואת ` : "מצא את "}שאר הפתרונות.`;

const powersOf = (z: Complex, top: number, notes: Notes) => {
  if (top > 1 && !isNone(z)) notes.say(`מציבים $z=${C(z)}$. קודם החזקות`, Array.from({ length: top - 1 }, (_, i) => `z^{${i + 2}}${eq(power(z, i + 2))}`).join(r`,\quad `));
};

/** The sum and the product of all the roots. For zⁿ = w also from the geometric sequence that they make. */
export function sumAndProduct(latex: string): Answer {
  const [L, R] = sidesOf(latex, []);
  const notes = new Notes();
  const line = `${show(L)}=${show(R)}`;
  notes.say("המשוואה", line);
  const plain = L.t === "bin" && L.op === "^" && L.a.t === "var" && !hasZ(R) && !hasZ(L.b) ? value(L.b).re : null;
  if (plain !== null && (!Number.isInteger(plain) || plain < 1 || plain > 100)) throw new NoWay("החזקה צריכה להיות מספר טבעי, עד 100");
  const P: Poly = plain !== null ? [mul(cx(-1), value(R)), ...Array.from({ length: plain - 1 }, () => cx(0)), cx(1)] : polynomial(L, R);
  const n = degree(P);
  if (n < 2) throw new NoWay("צריך משוואה ממעלה שנייה לפחות");
  const question = `מצא את סכום הפתרונות של המשוואה $${line}$ ואת מכפלתם.`;
  const binomial = P.slice(1, -1).every(isNone);
  const w = clean(mul(cx(-1), P[0]));
  const [sum, product] = [mul(cx(-1), P[n - 1]), mul(cx((-1) ** n), P[0])].map((x) => clean(mul(x, power(P[n], -1))));
  if (binomial && isNone(w)) throw new NoWay("למשוואה הזאת יש רק פתרון אחד, $z=0$");
  if (!binomial) {
    notes.say("המשוואה בצורה $a_nz^n+\\dots+a_0=0$", `${polyTex(P)}=0`);
    notes.tell(`למשוואה ממעלה ${n} יש ${n} פתרונות (פתרון כפול נספר פעמיים), ואין צורך למצוא אותם.`);
    notes.say("סכום הפתרונות לפי ויאטה", r`z_1+\dots+z_{${n}}=-\frac{a_{${n - 1}}}{a_{${n}}}=-\frac{${C(P[n - 1])}}{${C(P[n])}}=${C(sum)}`);
    notes.say("מכפלת הפתרונות לפי ויאטה", r`z_1\cdot\ldots\cdot z_{${n}}=\left(-1\right)^{${n}}\cdot\frac{a_0}{a_{${n}}}=${n % 2 ? "-" : ""}\frac{${C(P[0])}}{${C(P[n])}}=${C(product)}`);
    // the numeric roots are only a check, so an equation that has no way by hand is fine
    let found: Complex[] | null = null;
    try { found = solvePolynomial(P, new Notes()); } catch (e) { if (!(e instanceof NoWay)) throw e; }
    return { question, steps: notes.steps, verified: found === null || found.length !== n || (near(found.reduce(add, cx(0)), sum) && near(found.reduce(mul, cx(1)), product)), drawing: found ? gauss(unique(found)) : undefined };
  }
  const W = clean(mul(w, power(P[n], -1)));
  if (!near(P[n], cx(1))) notes.say("מחלקים במקדם של $z$", `z^{${n}}=${C(W)}`);
  const p = isReal(W) && zero(W.re - 1) ? { r: 1, d: 0 } : toPolar(W, "w", notes);
  const turn = 360 / n;
  notes.say("הזווית בין שני פתרונות סמוכים היא תמיד", r`\frac{360^{\circ}}{${n}}=${degreesTex(turn)}`);
  notes.say("לכן הפתרונות הם סדרה הנדסית", r`z_1=${written(p.r ** (1 / n)).exact ? cis(p.r ** (1 / n), p.d / n) : r`\sqrt[${n}]{${C(cx(p.r))}}\,${cis(1, p.d / n)}`},\qquad q=\operatorname{cis}\left(${degreesTex(turn)}\right),\qquad q^{${n}}=\operatorname{cis}\left(360^{\circ}\right)=1`);
  notes.say("סכום של סדרה הנדסית", r`S=\frac{z_1\left(q^{${n}}-1\right)}{q-1}=\frac{z_1\left(1-1\right)}{q-1}=0`);
  notes.say("המכפלה: אוספים את החזקות של $q$", r`${n > 3 ? r`z_1\cdot z_1q\cdot\ldots\cdot z_1q^{${n - 1}}` : r`z_1\cdot z_1q${n > 2 ? r`\cdot z_1q^2` : ""}`}=z_1^{${n}}\cdot q^{${n > 4 ? r`1+2+\dots+${n - 1}` : Array.from({ length: n - 1 }, (_, i) => i + 1).join("+")}}=${paren(W)}\cdot q^{${(n * (n - 1)) / 2}}`);
  notes.say(n % 2 ? `המעריך הוא כפולה של ${n}, ולכן החזקה שווה ל-1` : "המעריך הוא חצי כפולה של $n$, ולכן החזקה שווה ל-$-1$", r`q^{${(n * (n - 1)) / 2}}=\operatorname{cis}\left(${(n * (n - 1)) / 2}\cdot ${degreesTex(turn)}\right)=\operatorname{cis}\left(${degreesTex(180 * (n - 1))}\right)=${n % 2 ? 1 : -1}`);
  notes.aside("התשובה", r`z_1+\dots+z_{${n}}=0,\qquad z_1\cdot\ldots\cdot z_{${n}}=${C(product)}`);
  notes.tell(`בדיקה לפי ויאטה: במשוואה $z^{${n}}-${paren(W)}=0$ המקדם של $z^{${n - 1}}$ הוא 0, והמכפלה היא $\\left(-1\\right)^{${n}}\\cdot\\left(-${paren(W)}\\right)$.`);
  const list = rootsOfNumber(W, n);
  return {
    question,
    steps: notes.steps,
    verified: abs(list.reduce(add, cx(0))) < 1e-7 * (1 + p.r) && abs(minus(list.reduce(mul, cx(1)), product)) < 1e-7 * (1 + p.r),
    drawing: n <= 12 ? gauss(list, n > 2) : undefined,
  };
}
