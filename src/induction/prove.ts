import { degree, fromPoly, polyDivide, polyMul, scaled, trim, type Poly } from "../analysis/poly";
import { bin, neg, num, substitute, variable, type Expr } from "../investigate/expr";
import { Q, toNumber, type Rat } from "../linalg/field";
import type { Step } from "../linalg/answers";
import { gcd, isSum, Notes, NoWay, polyGcd, polyLcm, polySum, whole } from "../steps/common";
import { factored } from "../steps/equation";
import { lettersOf, NEXT, parse, readClaim, relationOf, shifted, sumTex, tex, type Claim, type Relation, type Side } from "./claim";
import { notNegative } from "./sign";
import { add, exprOf, K, minus, rational, scale, split, termsOf, times, valueAt, whole as wholeTerm, type Term, type Terms } from "./terms";

export interface Proof {
  /** The exercise, as a paragraph. */
  question: string;
  steps: Step[];
  /** false: the last part has to be done by hand. */
  complete: boolean;
  note?: string;
}

const k = variable("k");
const CHECKED = 25;
const show = (x: Rat) => Q.tex(x);
const natural = (letter: string, from: number) => `לכל $${letter}\\ge ${from}$ טבעי`;
const closing = (letter: string, from: number, base = `$${letter}=${from}$`) => `**סיכום.** הראינו שהטענה נכונה עבור ${base}, ושאם היא נכונה עבור $${letter}=k$ היא נכונה גם עבור $${letter}=k+1$. לכן לפי עקרון האינדוקציה היא נכונה ${natural(letter, from)}.`;
const holds = (d: Rat, rel: Relation) => (rel === "=" ? d.n === 0n : rel === ">" ? d.n > 0n : rel === "<" ? d.n < 0n : rel === "\\ge " ? d.n >= 0n : d.n <= 0n);
const FALSE: Record<Relation, string> = { "=": "\\ne ", ">": "\\le ", "<": "\\ge ", "\\ge ": "<", "\\le ": ">" };
/** A product or a sum as a factor. */
const inside = (e: Expr) => (isSum(e) || e.t === "neg" ? `\\left(${tex(e)}\\right)` : tex(e));

/** Looks for a number where the claim fails, before trying to prove it. */
function check(c: Claim, from: number) {
  const bad = (n: number) => {
    const [l, r] = [c.left.value(n), c.right.value(n)];
    if (!l || !r) throw new NoWay(`אחד האגפים לא מוגדר עבור ${c.letter}=${n}`);
    return holds(Q.add(l, Q.neg(r)), c.rel) ? null : `$${show(l)}${FALSE[c.rel]}${show(r)}$`;
  };
  for (let n = from; n < from + CHECKED; n++) {
    const wrong = bad(n);
    if (!wrong) continue;
    let start = n + 1;
    for (let m = n + 1; m < from + 2 * CHECKED; m++) if (bad(m)) start = m + 1;
    const later = start < from + CHECKED ? ` נראה שהיא נכונה החל מ-${c.letter}=${start}.` : "";
    throw new NoWay(`הטענה לא נכונה: עבור ${c.letter}=${n} ${wrong.replace(/\$/g, "").replace(/\\ne /, " ≠ ").replace(/\\le /, " ≤ ").replace(/\\ge /, " ≥ ").replace(/([<>])/, " $1 ").replace(/\\frac\{(\d+)\}\{(\d+)\}/g, "$1/$2")}.${later}`);
  }
}

function opening(c: Claim, from: number, notes: Notes, start = from) {
  const side = (s: Side) => {
    const n = num(from);
    const v = show(s.value(from)!);
    const items = s.sum?.items(from);
    const written = items ? (items.length && items.length < 5 ? sumTex(items) : v) : s.show(n);
    return written === v ? v : `${written}=${v}`;
  };
  const [l, r] = [side(c.left), side(c.right)];
  const [lv, rv] = [show(c.left.value(from)!), show(c.right.value(from)!)];
  notes.aside(`**בסיס.** בודקים עבור $${c.letter}=${from}$. אגף שמאל`, l);
  notes.aside("אגף ימין", r);
  notes.aside("הטענה נכונה במקרה הזה", `${lv}${c.rel}${rv}`);
  for (let n = from + 1; n <= start; n++) notes.aside(`בודקים גם עבור $${c.letter}=${n}$, כי הצעד יעבוד רק כאשר $k\\ge ${start}$`, `${c.left.show(num(n))}=${show(c.left.value(n)!)}${c.rel}${show(c.right.value(n)!)}=${c.right.show(num(n))}`);
  notes.aside(`**הנחה.** מניחים שהטענה נכונה עבור $${c.letter}=k$, כאשר $k\\ge ${start}$`, `${c.left.show(k)}${c.rel}${c.right.show(k)}`);
  notes.aside(`**צעד.** צריך להוכיח עבור $${c.letter}=k+1$`, `${c.left.show(NEXT)}${c.rel}${c.right.show(NEXT)}`);
}

const question = (latex: string, letter: string, from: number) => `הוכח באינדוקציה ש-$${latex}$ ${natural(letter, from)}.`;
const numbers = (p: readonly Rat[]): Poly => p.map(toNumber);

/** Adds quotients of polynomials on one line after another: a common denominator, a common factor, and the product. */
function addRational(list: readonly Terms[], notes: Notes) {
  const items = list.map(rational).filter((x): x is NonNullable<typeof x> => !!x && !K.isZero(x)).map((x) => split(x));
  const M = items.reduce((m, x) => (m * Number(x.b)) / gcd(m, Number(x.b)), 1);
  const L = items.map((x) => numbers(x.D)).reduce<Poly>((m, d) => (degree(d) < 1 ? m : degree(m) < 1 ? d : polyLcm(m, d)), [1]);
  const lifted = items.map((x) => ({ c: (Number(x.a) * M) / Number(x.b), p: polyMul(numbers(x.N), polyDivide(L, numbers(x.D)).quotient) }));
  const below = scaled(M, factored(L, "k"));
  const over = (top: Expr) => (tex(below) === "1" ? top : bin("/", top, below));
  const sum = (parts: { c: number; p: Poly }[]) => parts.slice(1).reduce<Expr>((s, x) => (x.c < 0 ? bin("-", s, scaled(-x.c, factored(x.p, "k"))) : bin("+", s, scaled(x.c, factored(x.p, "k")))), scaled(parts[0].c, factored(parts[0].p, "k")));
  if (tex(below) !== "1") notes.say("מכנה משותף", `=${tex(over(sum(lifted)))}`);
  const G = lifted.map((x) => x.p).reduce(polyGcd);
  const total = trim(polySum(lifted.map((x) => x.p.map((c) => c * x.c))));
  if (degree(G) > 0 && lifted.length > 1) {
    const left = lifted.map((x) => ({ c: x.c, p: polyDivide(x.p, G).quotient }));
    // a number that all of them share goes out too
    const g = left.map((x) => x.c * whole(x.p).reduce((s, c, i) => (whole(x.p)[i] ? x.p[i] / c : s), 1)).reduce(gcd);
    const factor = factored(G, "k");
    const rest = left.map((x) => ({ ...x, c: x.c / (Number.isInteger(g) && g ? g : 1) }));
    const lead = scaled(Number.isInteger(g) && g ? g : 1, factor);
    notes.say(`מוציאים גורם משותף $${tex(lead)}$`, `=${tex(over(bin("*", lead, sum(rest))))}`);
    const opened = fromPoly(trim(polySum(rest.map((x) => x.p.map((c) => c * x.c)))), "k");
    notes.say("מפשטים בסוגריים", `=${tex(over(bin("*", lead, opened)))}`);
  } else notes.say("פותחים סוגריים ומכנסים איברים דומים", `=${tex(over(fromPoly(total, "k")))}`);
  notes.say("מפרקים לגורמים", `=${tex(over(factored(total, "k")))}`);
  if (degree(L) > 0 && degree(polyGcd(total, L)) > 0) notes.say("מצמצמים", `=${tex(exprOf(list.reduce(add), true))}`);
}

// ---------- a sum, or any other equality ----------

function proveEqual(c: Claim, notes: Notes) {
  const [main, other] = c.left.sum ? [c.left, c.right] : [c.right, c.left];
  if (!main.sum) throw new NoWay("בשוויון צריך להיות סכום באחד האגפים. שוויון בלי סכום מוכיחים ישירות, בלי אינדוקציה");
  if (other.sum) throw new NoWay("הכלי מוכיח סכום ששווה לביטוי בלי סכום");
  const now = other.e!;
  const { added, removed } = main.sum;
  const extra = added.map((e) => termsOf(e));
  const gone = removed.map((e) => scale(termsOf(e), K.int(-1n)));
  const change = [...added, ...removed.map((e) => neg(e))];
  const tail = change.map((e) => (e.t === "neg" ? `-${inside(e.a)}` : `+${inside(e)}`)).join("");
  notes.say(removed.length ? "כשעוברים מ-$k$ ל-$k+1$ נוספים איברים בסוף ויורדים איברים בהתחלה" : added.length > 1 ? `מפרידים את ${added.length} האיברים האחרונים. מה שנשאר הוא הסכום של ההנחה` : "מפרידים את האיבר האחרון. מה שנשאר הוא הסכום של ההנחה", `${main.show(NEXT)}=${main.show(k)}${tail}`);
  notes.say("לפי ההנחה מחליפים את הסכום", `=${tex(now)}${tail}`);
  const all = [termsOf(now), ...extra, ...gone];
  const sum = all.reduce(add);
  const goal = shifted(now, 1);
  const target = termsOf(goal);
  if (minus(sum, target).length) throw new NoWay("הצעד לא מתאים לאגף השני");
  if (all.every(rational)) addRational(all, notes);
  else {
    notes.say("כותבים את החזקות והעצרות בעזרת אלה של $k$, ומכנסים איברים דומים", `=${tex(exprOf(sum, true))}`);
    notes.aside("ועכשיו אגף ימין של מה שצריך להוכיח. מתקבל אותו ביטוי", tex(goal) === tex(exprOf(target, true)) ? tex(goal) : `${tex(goal)}=${tex(exprOf(target, true))}`);
    return;
  }
  const reached = notes.steps[notes.steps.length - 1];
  const why = `זה בדיוק מה שצריך: הביטוי שבטענה, עם $k+1$ במקום $${c.letter}$`;
  if (reached.latex === `=${tex(goal)}`) reached.why = `${reached.why}. ${why}`;
  else notes.aside(why, `=${tex(goal)}`);
}

// ---------- inequality ----------

const FLIP: Record<Relation, Relation> = { "=": "=", "<": ">", ">": "<", "\\le ": "\\ge ", "\\ge ": "\\le " };

function proveInequality(c: Claim, from: number, notes: Notes) {
  // the side that is followed from k to k + 1, and how it stands to the other
  type Way = { main: Side; other: Side; rel: Relation; how: "times" | "plus" };
  const sides: Omit<Way, "how">[] = [{ main: c.left, other: c.right, rel: c.rel }, { main: c.right, other: c.left, rel: FLIP[c.rel] }];
  const ways: Way[] = sides.some((s) => s.main.sum)
    ? sides.filter((s) => s.main.sum).map((s) => ({ ...s, how: "plus" }))
    : [...sides].sort((a) => (a.rel === ">" || a.rel === "\\ge " ? -1 : 1)).flatMap((s) => [{ ...s, how: "times" as const }, { ...s, how: "plus" as const }]);
  if (sides.every((s) => s.main.sum)) throw new NoWay("הכלי מוכיח אי־שוויון שבו רק אחד האגפים הוא סכום");
  for (const w of ways) if (notes.attempt(() => follow(w))) return true;
  return false;

  function follow({ main, other, rel, how }: Way): true | null {
    const big = rel === ">" || rel === "\\ge ";
    const soft = big ? "\\ge " : "\\le ";
    const o = termsOf(other.e!);
    const oNext = termsOf(shifted(other.e!, 1));
    const next = main.show(NEXT);
    let middle: string;
    let reached: Terms;
    if (how === "times") {
      const m = termsOf(main.e!);
      const after = termsOf(shifted(main.e!, 1));
      if (m.length !== 1 || after.length !== 1 || rational(m)) return null;
      const ratio: Term = { c: K.mul(after[0].c, K.inv(m[0].c)), base: { n: 1n, d: 1n }, fact: 0 };
      if (after[0].fact !== m[0].fact || !Q.isZero(Q.add(after[0].base, Q.neg(m[0].base)))) return null;
      const r = [ratio];
      if (!notNegative(r, from, true)) return null;
      const factor = exprOf(r, true);
      reached = times(r, o);
      middle = `${inside(factor)}${/^\d+$/.test(tex(factor)) && /^\d/.test(tex(other.e!)) ? "\\cdot " : " "}${inside(other.e!)}`;
      notes.say(`כותבים את הביטוי עבור $k+1$ בעזרת הביטוי עבור $k$`, `${next}=${inside(factor)}\\cdot ${inside(main.e!)}`);
      notes.say(`לפי ההנחה. מותר לכפול ב-$${tex(factor)}$, כי הוא חיובי`, `${next}${rel}${middle}`);
    } else {
      const parts = main.sum ? [...main.sum.added, ...main.sum.removed.map((e) => neg(e))] : [exprOf(minus(termsOf(shifted(main.e!, 1)), termsOf(main.e!)))];
      const tail = parts.map((e) => (e.t === "neg" ? `-${inside(e.a)}` : `+${main.sum ? inside(e) : tex(e)}`)).join("");
      reached = parts.map(termsOf).reduce(add, o);
      middle = `${tex(other.e!)}${tail}`;
      notes.say(main.sum ? (parts.length > 1 ? "מפרידים את מה שנוסף ומה שירד. מה שנשאר הוא הסכום של ההנחה" : "מפרידים את האיבר האחרון. מה שנשאר הוא הסכום של ההנחה") : "כותבים את הביטוי עבור $k+1$ בעזרת הביטוי עבור $k$", `${next}=${main.show(k)}${tail}`);
      notes.say("לפי ההנחה", `${next}${rel}${middle}`);
    }
    const goal = tex(shifted(other.e!, 1));
    const gap = big ? minus(reached, oNext) : minus(oNext, reached);
    if (!gap.length) {
      notes.say("הביטוי שקיבלנו שווה למה שצריך", `${middle}=${goal}`);
      return true;
    }
    const proof = notNegative(gap, from);
    if (!proof) return null;
    const written = big ? `${middle}-${inside(shifted(other.e!, 1))}` : `${goal}-\\left(${middle}\\right)`;
    notes.say(`נשאר להראות ש-$${middle}${soft}${goal}$. מחשבים את ההפרש`, `${written}=${tex(exprOf(gap, !!rational(gap) && gap[0].c.d.length > 1))}`);
    // the same line isn't written twice
    for (const s of proof) notes.aside(s.why!, s.latex!);
    notes.say("לכן", `${next}${rel}${middle}${soft}${goal}`);
    return true;
  }
}

// ---------- the claim as a whole ----------

/** 1+2+…+n = …, 2ⁿ > n², Σ 1/i² ≤ 2 − 1/n */
export function proveClaim(latex: string, from: number): Proof {
  needStart(from);
  const c = readClaim(latex);
  const notes = new Notes();
  const text = `${c.left.show(variable(c.letter))}${c.rel}${c.right.show(variable(c.letter))}`;
  check(c, from);
  opening(c, from, notes);
  let complete = true;
  let base = `$${c.letter}=${from}$`;
  if (c.rel === "=") proveEqual(c, notes);
  else {
    // when the step works only from a later number, the ones before it are checked too
    const start = [0, 1, 2, 3].map((d) => from + d).find((n) => {
      const trial = new Notes();
      opening(c, from, trial, n);
      if (!proveInequality(c, n, trial)) return false;
      notes.steps.splice(0, notes.steps.length, ...trial.steps);
      return true;
    });
    complete = start !== undefined;
    if (start !== undefined && start > from) base = `$${c.letter}=${Array.from({ length: start - from + 1 }, (_, i) => from + i).join(",")}$`;
  }
  if (!complete) notes.tell("**כאן צריך להשלים ידנית:** לעבור מהאי־שוויון של ההנחה לזה שצריך להוכיח.");
  notes.tell(closing(c.letter, from, base));
  return { question: question(text, c.letter, from), steps: notes.steps, complete, note: complete ? undefined : `הטענה נכונה בכל המספרים שנבדקו (מ-${from} עד ${from + CHECKED - 1}), אבל הכלי לא מצא דרך פשוטה להוכיח את הצעד.` };
}
const needStart = (from: number) => {
  if (!Number.isInteger(from) || from < 0 || from > 50) throw new NoWay("הערך הראשון צריך להיות מספר שלם בין 0 ל-50");
};

// ---------- divisibility ----------

const single = (latex: string) => {
  if (relationOf(latex)) throw new NoWay("כאן כותבים רק את הביטוי, בלי סימן שוויון");
  const e = parse(latex, "הביטוי");
  const letters = lettersOf(e);
  if (letters.size !== 1) throw new NoWay(letters.size ? `יש בביטוי כמה אותיות (${[...letters].join(", ")})` : "אין בביטוי אות, למשל n");
  const letter = [...letters][0];
  return { letter, e: substitute(e, letter, k) };
};
const mod = (a: bigint, m: bigint) => ((a % m) + m) % m;

/** f(n) is divisible by m for every n ≥ from. */
export function proveDivisible(latex: string, m: number, from: number): Proof {
  needStart(from);
  if (!Number.isInteger(m) || m < 2 || m > 1e6) throw new NoWay("המחלק צריך להיות מספר שלם גדול מ-1");
  const { letter, e } = single(latex);
  const f = termsOf(e);
  const M = BigInt(m);
  for (let n = from; n < from + CHECKED; n++) {
    const v = valueAt(f, n);
    if (!v || v.d !== 1n) throw new NoWay(`עבור ${letter}=${n} הביטוי הוא לא מספר שלם`);
    if (mod(v.n, M)) throw new NoWay(`הטענה לא נכונה: עבור ${letter}=${n} הביטוי שווה ל-${v.n}, והוא לא מתחלק ב-${m}`);
  }
  const written = tex(e);
  const first = valueAt(f, from)!.n;
  const notes = new Notes();
  notes.aside(`**בסיס.** בודקים עבור $${letter}=${from}$. התוצאה מתחלקת ב-$${m}$`, `${tex(substitute(e, "k", num(from)))}=${first}=${m}\\cdot ${first < 0n ? `\\left(${first / M}\\right)` : first / M}`);
  notes.aside(`**הנחה.** הביטוי מתחלק ב-$${m}$ עבור $${letter}=k$. לכן יש מספר שלם $t$ כך ש`, `${written}=${m}t`);
  const nextE = shifted(e, 1);
  notes.aside(`**צעד.** צריך להראות שגם הביטוי עבור $${letter}=k+1$ מתחלק ב-$${m}$`, tex(nextE));

  // f(k+1) = c·f(k) + rest, where the rest is divisible
  const next = termsOf(nextE);
  const bases = f.filter((t) => t.base.d === 1n && (t.base.n !== 1n || t.c.n.length > 1 || f.length > 1)).map((t) => t.base.n);
  const options = [...new Set([...bases, 1n])].map((c) => ({ c, rest: minus(next, scale(f, K.int(c))) }));
  const divisible = (r: Terms) => r.every((t) => t.base.d === 1n && t.fact >= 0 && t.c.d.length === 1 && t.c.n.every((x) => {
    // 7/3·3ᵏ is 7·3^{k−1}, a whole number
    let d = x.d;
    for (let i = 0; i < from; i++) d = t.base.n % d === 0n ? 1n : d % t.base.n === 0n && t.base.n > 1n ? d / t.base.n : d;
    return d === 1n && mod(x.n, M) === 0n && (x.d === 1n || gcdBig(M, t.base.n) === 1n);
  }));
  const weight = (r: Terms) => r.reduce((s, t) => s + t.c.n.length + (t.base.n === 1n ? 0 : 3), 0);
  const direct = options.filter((o) => divisible(o.rest)).sort((a, b) => weight(a.rest) - weight(b.rest))[0];
  const chosen = direct ?? options.filter((o) => rational(o.rest)?.d.length === 1).sort((a, b) => weight(a.rest) - weight(b.rest))[0];
  if (chosen && (direct || byResidues(chosen.rest, M))) {
    const { c, rest } = chosen;
    if (f.some((t) => t.base.n !== 1n || t.fact)) notes.say("מפרקים את החזקות", `${tex(nextE)}=${tex(exprOf(next))}`);
    else notes.say("פותחים סוגריים", `${tex(nextE)}=${tex(exprOf(next))}`);
    const times_ = c === 1n ? "" : c < 0n ? `\\left(${c}\\right)` : String(c);
    const group = isSum(e) || !times_ ? `${times_}\\left(${written}\\right)` : `${times_}\\cdot ${written}`;
    const plus = (s: string) => (s.startsWith("-") ? s : `+${s}`);
    const restTex = rest.length ? plus(tex(exprOf(rest))) : "";
    notes.say("מסדרים כך שיופיע הביטוי של ההנחה", `=${group}${restTex}`);
    notes.say("מציבים את ההנחה", `=${c === 1n ? "" : `${times_}\\cdot `}${m}t${restTex}`);
    if (direct) {
      const inner = exprOf(scale(rest, { n: [{ n: 1n, d: M }], d: [Q.one] }));
      const ct = c === 1n ? "t" : c === -1n ? "-t" : `${c}t`;
      if (rest.length) {
        notes.say(`מוציאים את $${m}$ מחוץ לסוגריים. בסוגריים יש מספר שלם, ולכן הביטוי מתחלק ב-$${m}$`, `=${m}\\left(${ct}${plus(tex(inner))}\\right)`);
      } else notes.say(`הביטוי מתחלק ב-$${m}$`, `=${m}\\cdot ${ct}`);
    } else residues(rest, M, notes);
    notes.tell(closing(letter, from));
    return { question: divisionQuestion(e, letter, m, from), steps: notes.steps, complete: true };
  }
  notes.tell(`**כאן צריך להשלים ידנית:** לכתוב את הביטוי עבור $k+1$ בעזרת הביטוי עבור $k$ ועוד משהו שמתחלק ב-$${m}$.`);
  notes.tell(closing(letter, from));
  return { question: divisionQuestion(e, letter, m, from), steps: notes.steps, complete: false, note: `הטענה נכונה בכל המספרים שנבדקו (מ-${from} עד ${from + CHECKED - 1}), אבל הכלי לא מצא פירוק פשוט לצעד.` };
}
const gcdBig = (a: bigint, b: bigint): bigint => (b ? gcdBig(b, a % b) : a < 0n ? -a : a);
const divisionQuestion = (e: Expr, letter: string, m: number, from: number) => `הוכח באינדוקציה שהביטוי $${tex(substitute(e, "k", variable(letter)))}$ מתחלק ב-$${m}$ ${natural(letter, from)}.`;

/** rest = g·P(k), and P is checked for every remainder of k modulo m/g. */
function residueParts(rest: Terms, M: bigint) {
  const p = rational(rest)?.n;
  if (!p || p.some((c) => c.d !== 1n)) return null;
  const g = p.reduce((s, c) => gcdBig(s, c.n), 0n);
  const r = M / gcdBig(M, g);
  return r > 12n ? null : { g, P: p.map((c) => c.n / g), r };
}
function byResidues(rest: Terms, M: bigint): boolean {
  const x = residueParts(rest, M);
  return !!x && Array.from({ length: Number(x.r) }, (_, i) => BigInt(i)).every((i) => mod(x.P.reduceRight((s, c) => s * i + c, 0n), x.r) === 0n);
}
function residues(rest: Terms, M: bigint, notes: Notes) {
  const { g, P, r } = residueParts(rest, M)!;
  const p = factored(P.map(Number), "k");
  const written = tex(scaled(Number(g), p));
  notes.say("מפרקים את מה שנוסף", `${tex(exprOf(rest))}=${written}`);
  const close = `לכן $${written}$ מתחלק ב-$${M}$. גם המחובר הראשון מתחלק ב-$${M}$, ולכן גם הסכום.`;
  // k(k+1) in the product: one of two neighbours is even
  if (r === 2n && mod(P[0], 2n) === 0n && P.length === 3 && /k \\left\(k[+-]1\\right\)|\\left\(k[+-](\d+)\\right\) \\left\(k[+-](\d+)\\right\)/.test(tex(p))) {
    notes.tell(`מבין שני מספרים עוקבים אחד זוגי, ולכן $${tex(p)}$ זוגי. ${close}`);
    return;
  }
  const row = Array.from({ length: Number(r) }, (_, i) => i);
  notes.aside(`בודקים את השארית של $${tex(p)}$ בחלוקה ב-$${r}$, לפי השארית של $k$`, `\\begin{array}{|c|${"c|".repeat(row.length)}} \\hline k & ${row.join(" & ")} \\\\ \\hline ${tex(p)} & ${row.map((i) => { const v = P.reduceRight((s, c) => s * BigInt(i) + c, 0n); return v === 0n ? "0" : `${v}\\to 0`; }).join(" & ")} \\\\ \\hline \\end{array}`);
  notes.tell(`$${tex(p)}$ מתחלק ב-$${r}$ בכל המקרים. ${close}`);
}

// ---------- a formula for a sequence that is given by a rule ----------

/** a₁ and aₙ₊₁ = F(aₙ, n) are given. The claim is aₙ = R(n). */
export function proveRule(rule: string, first: string, claim: string, from: number): Proof {
  needStart(from);
  const named = (s: string) => s.replace(/a_(?:\{\s*n\s*\}|n)/g, "a");
  const right = (s: string) => { const cut = relationOf(s); return cut ? cut.right : s; };
  const F = parseRule(named(right(rule)));
  const R = substitute(parse(right(claim), "הנוסחה"), "n", k);
  const start = termsOf(parse(right(first), "האיבר הראשון"));
  const a1 = valueAt(start, 0);
  if (!a1) throw new NoWay("האיבר הראשון צריך להיות מספר");
  const formula = termsOf(R);
  const step = (value: Terms) => termsOf2(F, value);
  let a = a1;
  for (let n = from; n < from + 12; n++) {
    const v = valueAt(formula, n);
    if (!v) throw new NoWay(`הנוסחה לא מוגדרת עבור n=${n}`);
    if (!Q.isZero(Q.add(v, Q.neg(a)))) throw new NoWay(`הטענה לא נכונה: לפי הכלל a${sub(n)} = ${plainNumber(a)}, ולפי הנוסחה ${plainNumber(v)}`);
    const next = valueAt(termsOf2(substitute(F, "k", num(n)), constantTerms(a)), n);
    if (!next) throw new NoWay(`אי אפשר לחשב את האיבר ה-${n + 1}: יש חילוק באפס`);
    a = next;
  }
  const n = variable("n");
  const inN = (e: Expr) => tex(substitute(substitute(e, "k", n), "a", variable("a_{n}")));
  const notes = new Notes();
  const sym = (e: Expr) => tex(substitute(e, "a", variable("a_{k}")));
  const v1 = show(a1);
  const f1 = tex(substitute(R, "k", num(from)));
  notes.aside(`**בסיס.** בודקים עבור $n=${from}$. גם לפי הנוסחה מתקבל האיבר הראשון`, `a_{${from}}=${f1}${f1 === v1 ? "" : `=${v1}`}`);
  notes.aside("**הנחה.** מניחים שהנוסחה נכונה עבור $n=k$", `a_{k}=${tex(R)}`);
  const goal = shifted(R, 1);
  notes.aside("**צעד.** צריך להוכיח עבור $n=k+1$", `a_{k+1}=${tex(goal)}`);
  notes.aside("לפי כלל הנסיגה", `a_{k+1}=${sym(F)}`);
  notes.say("מציבים את ההנחה", `a_{k+1}=${tex(substitute(F, "a", R))}`);
  const got = step(formula);
  const target = termsOf(goal);
  if (minus(got, target).length) throw new NoWay("הצעד לא מתאים לנוסחה");
  notes.say("מפשטים", `=${tex(exprOf(got, true))}`);
  const same = tex(exprOf(target, true));
  if (tex(goal) === same) notes.steps[notes.steps.length - 1].why = "מפשטים. זה בדיוק מה שצריך להוכיח";
  else notes.aside("גם מה שצריך להוכיח שווה לביטוי הזה", `${tex(goal)}=${same}`);
  notes.tell(closing("n", from));
  return { question: `נתונה הסדרה $a_{${from}}=${v1}$, $a_{n+1}=${inN(F)}$. הוכח באינדוקציה ש-$a_{n}=${tex(substitute(R, "k", n))}$ ${natural("n", from)}.`, steps: notes.steps, complete: true };
}
const sub = (n: number) => String(n).replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[Number(d)]);
const plainNumber = (x: Rat) => (x.d === 1n ? String(x.n) : `${x.n}/${x.d}`);
const constantTerms = (a: Rat): Terms => (a.n ? [{ c: { n: [a], d: [Q.one] }, base: Q.one, fact: 0 }] : []);

function parseRule(latex: string): Expr {
  const e = parse(latex, "כלל הנסיגה");
  const other = [...lettersOf(e)].find((x) => x !== "a" && x !== "n");
  if (other) throw new NoWay(`בכלל הנסיגה אפשר להשתמש רק ב-a_n וב-n, ויש שם גם ${other}`);
  return substitute(e, "n", k);
}

/** F with the terms of a in place of a. */
function termsOf2(F: Expr, a: Terms): Terms {
  switch (F.t) {
    case "var": return F.name === "a" ? a : termsOf(F);
    case "neg": return scale(termsOf2(F.a, a), K.int(-1n));
    case "bin": {
      if (F.op === "^") {
        const p = termsOf(F.b);
        const v = p.length ? valueAt(p, 0) : Q.zero;
        if (!lettersOf(F.a).has("a")) return termsOf(F);
        if (!v || v.d !== 1n || v.n < 1n || v.n > 6n || F.b.t !== "num") throw new NoWay("בכלל הנסיגה אפשר להעלות את a_n רק בחזקה שלמה קטנה");
        const base = termsOf2(F.a, a);
        return Array.from({ length: Number(v.n) }).reduce<Terms>((s) => times(s, base), wholeTerm(1));
      }
      const [x, y] = [termsOf2(F.a, a), termsOf2(F.b, a)];
      if (F.op === "+") return add(x, y);
      if (F.op === "-") return minus(x, y);
      if (F.op === "*") return times(x, y);
      return divide(x, y);
    }
    default: return termsOf(F);
  }
}
function divide(x: Terms, y: Terms): Terms {
  if (y.length !== 1) throw new NoWay("הכלי לא יודע לפשט את המכנה בכלל הנסיגה");
  const [t] = y;
  return times(x, [{ c: K.inv(t.c), base: Q.inv(t.base), fact: -t.fact }]);
}
