import { buildGauss } from "../draw/complex";
import { bin, num, type Expr } from "../investigate/expr";
import { chain } from "../spatial/common";
import { Notes, NoWay } from "../steps/common";
import { flat, product, quotient, raised, toPolar, type Answer, type Known } from "./calc";
import { clean, powers, solveComplex } from "./equation";
import { abs, add, arg, C, cis, cx, div, eq, exact, hasZ, isNone, isReal, minus, mul, near, paren, polar, power, readComplex, show, value, zero, type Complex } from "./number";

/** Arithmetic and geometric sequences of complex numbers. */

const r = String.raw;
export type Sequence = "geometric" | "arithmetic";
interface Term { k: number; e: Expr }

/** "2, 2i, -2" are the first terms; "a_1=1+i, a_4=8" says which ones. */
function readTerms(text: string): Term[] {
  const terms = text.split(/[,;]/).map((t) => t.trim()).filter(Boolean).map((t, i): Term => {
    const m = /^a_\{?(\d+)\}?\s*=(.+)$/.exec(t.replace(/\\left|\\right/g, "").trim());
    if (!m && t.includes("=")) throw new NoWay("כותבים איבר כך: a_3=2+i, או רק את האיברים הראשונים: 2, 2i, -2");
    return m ? { k: Number(m[1]), e: readComplex(m[2]) } : { k: i + 1, e: readComplex(t) };
  }).sort((a, b) => a.k - b.k);
  if (terms.length < 2) throw new NoWay("צריך לפחות שני איברים");
  if (terms.some((t, i) => t.k < 1 || t.k > 100 || t.k === terms[i - 1]?.k)) throw new NoWay("המספרים של האיברים צריכים להיות שונים, בין 1 ל-100");
  return terms;
}
const an = (k: number) => `a_{${k}}`;
/** The value at place k of the sequence. */
const place = (kind: Sequence, first: Complex, step: Complex, k: number) => (kind === "geometric" ? mul(first, power(step, k - 1)) : add(first, mul(cx(k - 1), step)));

/** z is unknown: the condition on three terms becomes an equation. */
function unknown(kind: Sequence, terms: readonly Term[], notes: Notes): Answer {
  const three = terms.flatMap((_, i) => terms.flatMap((_, j) => terms.map((_, k) => [i, j, k])))
    .find(([i, j, k]) => i < j && j < k && terms[j].k - terms[i].k === terms[k].k - terms[j].k && [i, j, k].some((x) => hasZ(terms[x].e)));
  if (!three) throw new NoWay("כדי למצוא את z צריך שלושה איברים במרחקים שווים, למשל z, z+2, 2z+i");
  const [a, b, c] = three.map((i) => terms[i]);
  const gap = b.k - a.k;
  const [L, R] = kind === "geometric" ? [bin("^", b.e, num(2)), bin("*", a.e, c.e)] : [bin("*", num(2), b.e), bin("+", a.e, c.e)];
  notes.say(kind === "geometric" ? "בסדרה הנדסית הריבוע של האיבר האמצעי שווה למכפלת שכניו" : "בסדרה חשבונית האיבר האמצעי הוא הממוצע של שכניו", kind === "geometric" ? `${an(b.k)}^{2}=${an(a.k)}\\cdot ${an(c.k)}` : `2${an(b.k)}=${an(a.k)}+${an(c.k)}`);
  const solved = solveComplex(L, R);
  if (!solved.roots) throw new NoWay("התנאי הזה לא קובע את z");
  notes.steps.push(...solved.steps);
  const good: Complex[] = [];
  for (const z of solved.roots) {
    const v = terms.map((t) => clean(value(t.e, z)));
    const list = v.map(C).join(r`,\ `);
    if (kind === "geometric" && v.some(isNone)) { notes.say(`$z=${C(z)}$ נפסל: בסדרה הנדסית אין איבר שהוא 0`, list); continue; }
    const [va, vb] = three.map((i) => v[i]);
    const step = kind === "geometric" ? div(vb, va) : mul(minus(vb, va), cx(1 / gap));
    // for a larger gap the quotient is one of the roots of what was found
    const steps = kind === "geometric" ? Array.from({ length: gap }, (_, i) => polar(abs(step) ** (1 / gap), (arg(step) + 360 * i) / gap)) : [step];
    if (!steps.some((q) => terms.every((t, i) => near(place(kind, va, q, t.k - a.k + 1), v[i])))) { notes.say(`$z=${C(z)}$ נפסל: שאר האיברים לא מתאימים`, list); continue; }
    notes.say(`עבור $z=${C(z)}$ האיברים הם`, `${list}${gap === 1 ? r`,\qquad ${kind === "geometric" ? "q" : "d"}${eq(step)}` : ""}`);
    good.push(z);
  }
  notes.tell(good.length ? `**התשובה:** $${good.map((z) => `z${eq(z)}`).join(r`\ \lor\ `)}$.` : "**אין z מתאים.**");
  return {
    question: `$${terms.map((t) => `${an(t.k)}=${show(t.e)}`).join(r`,\ `)}$ הם איברים בסדרה ${kind === "geometric" ? "הנדסית" : "חשבונית"}. מצא את $z$.`,
    steps: notes.steps,
    verified: solved.verified,
  };
}

/** The difference or the quotient, the first term, and what is asked about the n-th place. */
export function sequence(kind: Sequence, text: string, places: string): Answer {
  const terms = readTerms(text);
  const n = places.trim() ? Number(places) : null;
  if (n !== null && (!Number.isInteger(n) || n < 1 || n > 200)) throw new NoWay("n צריך להיות מספר טבעי, עד 200");
  const notes = new Notes();
  const geometric = kind === "geometric";
  if (terms.some((t) => hasZ(t.e))) return unknown(kind, terms, notes);
  const known = terms.map((t) => ({ k: t.k, z: clean(value(t.e)) }));
  const [a, b] = known;
  if (geometric && known.some((t) => isNone(t.z))) throw new NoWay("בסדרה הנדסית אין איבר שהוא 0");
  const gap = b.k - a.k;
  const letter = geometric ? "q" : "d";
  const [A, B] = [an(a.k), an(b.k)];
  let steps: Complex[];
  if (geometric) {
    if (gap > 12) throw new NoWay("המרחק בין שני האיברים הראשונים צריך להיות עד 12");
    notes.say("מחלקים את האיברים", r`q${gap > 1 ? `^{${gap}}` : ""}=\frac{${B}}{${A}}=\frac{${C(b.z)}}{${C(a.z)}}`);
    const w = clean(flat(quotient({ z: b.z }, { z: a.z }, notes), notes));
    steps = gap > 1 ? powers(gap, w, notes, "q") : [w];
    notes.say("המנה", steps.map((q) => `q${eq(q)}`).join(r`\ \lor\ `));
  } else {
    const d = clean(mul(minus(b.z, a.z), cx(1 / gap)));
    notes.say("ההפרש", chain(`d=${gap > 1 ? r`\frac{${B}-${A}}{${gap}}` : `${B}-${A}`}`, gap > 1 ? r`\frac{${C(b.z)}-${paren(a.z)}}{${gap}}` : `${C(b.z)}-${paren(a.z)}`, C(d)));
    steps = [d];
  }
  const firsts = (s: Complex) => clean(geometric ? div(a.z, power(s, a.k - 1)) : minus(a.z, mul(cx(a.k - 1), s)));
  const fits = steps.filter((s) => known.every((t) => near(clean(place(kind, firsts(s), s, t.k)), t.z)));
  if (known.length > 2) notes.tell(fits.length ? `בודקים את שאר האיברים: ${fits.length < steps.length ? `רק $${fits.map((s) => `${letter}=${C(s)}`).join(",\\ ")}$ מתאים.` : "הם מתאימים."}` : `**האיברים האלה לא נמצאים בסדרה ${geometric ? "הנדסית" : "חשבונית"}:** ${geometric ? "היחסים" : "ההפרשים"} ביניהם שונים.`);
  let verified = true;
  for (const s of fits) {
    if (fits.length > 1) notes.tell(`**עבור $${letter}=${C(s)}$:**`);
    const first = firsts(s);
    if (a.k > 1) notes.say("האיבר הראשון", geometric ? r`a_1=\frac{${A}}{q^{${a.k - 1}}}=\frac{${C(a.z)}}{${C(clean(power(s, a.k - 1)))}}${eq(first)}` : `a_1=${A}-${a.k - 1}d=${C(a.z)}-${a.k - 1}\\cdot ${paren(s)}=${C(first)}`);
    if (geometric) cycle(s, notes);
    if (n === null) continue;
    verified = nth(kind, first, s, n, notes) && verified;
  }
  const line = known.map((t) => `${an(t.k)}=${C(t.z)}`).join(r`,\ `);
  return {
    question: `בסדרה ${geometric ? "הנדסית" : "חשבונית"} נתון $${line}$. מצא את ${geometric ? "המנה $q$" : "ההפרש $d$"}${n !== null ? `, את $${an(n)}$ ואת הסכום $S_{${n}}$` : ""}.`,
    steps: notes.steps,
    verified,
    drawing: fits.length ? buildGauss({ points: Array.from({ length: Math.min(n ?? 6, 8) }, (_, i) => ({ label: `a${"₁₂₃₄₅₆₇₈"[i]}`, z: place(kind, firsts(fits[0]), fits[0], i + 1) })).filter(({ z }, i, all) => !all.slice(0, i).some((x) => near(x.z, z))), vectors: geometric, conjugates: false, polygon: false, circles: [] }) : undefined,
  };
}

/** qᵏ = 1: the sequence repeats itself, and every k terms add up to 0. */
function cycle(q: Complex, notes: Notes) {
  if (!zero(abs(q) - 1) || near(q, cx(1))) return;
  const k = Array.from({ length: 360 }, (_, i) => i + 1).find((i) => near(power(q, i), cx(1)));
  if (k) notes.tell(`$q=${cis(1, arg(q))}$, ולכן $q^{${k}}=1$: הסדרה חוזרת על עצמה כל ${k} איברים, והסכום של כל ${k} איברים עוקבים הוא 0.`);
}

/** Four digits after the point, and a power of 10 for a number that is very small or very large. */
function rounded(z: Complex): string {
  const k = abs(z) < 1e-2 || abs(z) > 1e9 ? Math.ceil(-Math.log10(abs(z))) : 0;
  const [re, im] = [z.re, z.im].map((v) => Number((v * 10 ** k).toFixed(4)));
  const t = im ? `${re || ""}${im < 0 ? "-" : re ? "+" : ""}${Math.abs(im)}i` : String(re);
  return k ? r`${re && im ? r`\left(${t}\right)` : t}\cdot 10^{${-k}}` : t;
}

/** aₙ and Sₙ, and whether adding the terms one by one gives the same. */
function nth(kind: Sequence, first: Complex, s: Complex, n: number, notes: Notes): boolean {
  let last: Complex;
  let sum: Complex;
  if (kind === "arithmetic") {
    last = clean(add(first, mul(cx(n - 1), s)));
    notes.say(`האיבר במקום ${n}`, `${an(n)}=a_1+${n - 1}d=${C(first)}+${n - 1}\\cdot ${paren(s)}=${C(last)}`);
    sum = clean(mul(cx(n / 2), add(first, last)));
    notes.say(`הסכום של ${n} האיברים הראשונים`, r`S_{${n}}=\frac{${n}\left(a_1+${an(n)}\right)}{2}=\frac{${n}\left(${C(first)}+${paren(last)}\right)}{2}=${C(sum)}`);
  } else if (near(s, cx(1))) {
    last = first;
    sum = mul(cx(n), first);
    notes.say("$q=1$, ולכן כל האיברים שווים", `${an(n)}=${C(last)},\\qquad S_{${n}}=${n}\\cdot ${paren(first)}=${C(sum)}`);
  } else if (exact(s) && [n - 1, n].flatMap((k) => [power(s, k), mul(first, power(s, k))]).some((z) => !exact(z) || abs(z) < 1e-4 || abs(z) > 1e15)) {
    // (2/5)^30 and 2^90 have no short form: straight to the number
    const [q, one] = [isReal(s) && /^\d+$/.test(C(s)) ? C(s) : r`\left(${C(s)}\right)`, near(first, cx(1)) ? "" : paren(first)];
    last = mul(first, power(s, n - 1));
    sum = div(mul(first, minus(power(s, n), cx(1))), minus(s, cx(1)));
    notes.say(`האיבר במקום ${n}`, r`${an(n)}=a_1q^{${n - 1}}=${one}${one ? r`\cdot ` : ""}${q}^{${n - 1}}\approx ${rounded(last)}`);
    notes.say(`הסכום של ${n} האיברים הראשונים`, r`S_{${n}}=\frac{a_1\left(q^{${n}}-1\right)}{q-1}=\frac{${one}${one ? r`\left(` : ""}${q}^{${n}}-1${one ? r`\right)` : ""}}{${C(s)}-1}\approx ${rounded(sum)}`);
  } else {
    notes.say(`האיבר במקום ${n}`, r`${an(n)}=a_1q^{${n - 1}}=${paren(first)}\cdot ${isReal(s) || paren(s).startsWith("\\left") ? paren(s) : r`\left(${C(s)}\right)`}^{${n - 1}}`);
    // the polar form is written once, and both powers use it
    const q: Known = isReal(s) || near(s, cx(0, 1)) || !zero(arg(s) / 15 - Math.round(arg(s) / 15)) ? { z: s } : { z: s, polar: toPolar(s, "q", notes) };
    const up = (k: number): Known => ({ z: clean(flat(k > 1 ? raised(q, k, notes, "q") : { z: k ? s : cx(1) }, notes)) });
    last = clean(flat(product({ z: first }, up(n - 1), notes), notes));
    notes.say("ולכן", `${an(n)}${eq(last)}`);
    notes.say(`הסכום של ${n} האיברים הראשונים`, r`S_{${n}}=\frac{a_1\left(q^{${n}}-1\right)}{q-1}`);
    const top = up(n).z;
    const [over, under] = [clean(mul(first, minus(top, cx(1)))), clean(minus(s, cx(1)))];
    notes.say("מציבים", r`S_{${n}}=\frac{${paren(first)}\left(${C(top)}-1\right)}{${C(s)}-1}=\frac{${C(over)}}{${C(under)}}`);
    sum = clean(div(over, under));
    // the long division is worth writing only when it comes out exact
    if (exact(sum)) quotient({ z: over }, { z: under }, notes);
    notes.say("ולכן", `S_{${n}}${eq(sum)}`);
  }
  let total = cx(0);
  for (let k = 1; k <= n; k++) total = add(total, place(kind, first, s, k));
  return near(total, sum) && near(place(kind, first, s, n), last);
}
