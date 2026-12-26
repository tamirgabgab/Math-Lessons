import { fromPoly, scaled, toPoly, total } from "../analysis/poly";
import { bin, evaluate, num, parseExpr, substitute, variable, type Expr } from "../investigate/expr";
import { exprOf, minus, rational, termsOf, times, valueAt, type Terms } from "../induction/terms";
import { parse } from "../induction/claim";
import { nice } from "../draw/nice";
import { toNumber } from "../linalg/field";
import { close, Notes, NoWay, tex as write, type Solved } from "../steps/common";
import { ALL, solveIt } from "../steps/equation";
import { base, eq, exact, namesOf, paren, W } from "./givens";

export interface Answer extends Solved { question: string }
const r = String.raw;
/** 3·(1/2)ⁿ with a dot before the brackets. */
const tex = (e: Expr) => write(e).replace(/(?<=[\d}]) (?=\\left\((?:[^()]|\\left\([^()]*\\right\))*\\right\)\^)/g, r`\cdot `);
const n = variable("n");
const k = variable("k");

// ---------- three terms in a row ----------

const readTerm = (raw: string, i: number): Expr => {
  try {
    const e = parseExpr(raw.trim().replace(/−/g, "-").replace(/√\s*(\d+|[a-z]|\([^)]*\))/g, (_, x: string) => `sqrt(${x.replace(/^\(|\)$/g, "")})`));
    return e;
  } catch {
    throw new NoWay(raw.trim() ? `לא הצלחתי לקרוא את האיבר ה${["ראשון", "שני", "שלישי"][i]}: "${raw.trim()}"` : `חסר האיבר ה${["ראשון", "שני", "שלישי"][i]}`);
  }
};
/** Three terms in a row, with one unknown: 2b = a + c, or b² = ac. */
export function threeTerms(kind: "arith" | "geo", texts: readonly string[]): Answer {
  const [a, b, c] = texts.map(readTerm);
  const names = new Set([a, b, c].flatMap((e) => [...namesOf(e)]));
  const all = [a, b, c].map(tex);
  const what = kind === "arith" ? "חשבונית" : "הנדסית";
  const notes = new Notes();
  const law = kind === "arith" ? r`2a_{2}=a_{1}+a_{3}` : r`a_{2}^{2}=a_{1}\cdot a_{3}`;
  const step = (values: readonly number[]) => (kind === "arith" ? values[1] - values[0] : values[1] / values[0]);
  const s = kind === "arith" ? "d" : "q";
  notes.aside(kind === "arith" ? "בסדרה חשבונית כל איבר הוא הממוצע של שכניו" : "בסדרה הנדסית הריבוע של כל איבר שווה למכפלת שכניו", law);
  if (!names.size) {
    const v = [a, b, c].map((e) => evaluate(e, {}));
    const ok = kind === "arith" ? close(2 * v[1], v[0] + v[2]) : close(v[1] ** 2, v[0] * v[2]) && v.every((x) => Math.abs(x) > 1e-12);
    const [L, R] = kind === "arith" ? [2 * v[1], v[0] + v[2]] : [v[1] ** 2, v[0] * v[2]];
    notes.aside("בודקים", `${kind === "arith" ? `2\\cdot ${paren(v[1])}${eq(L)}` : `${base(v[1])}^{2}${eq(L)}`},\\quad ${kind === "arith" ? `${W(v[0])}+${paren(v[2])}` : `${paren(v[0])}\\cdot ${paren(v[2])}`}${eq(R)}`);
    notes.tell(ok ? `השוויון מתקיים, ולכן זו **סדרה ${what}**, ו-$${s}${eq(step(v))}$.` : `השוויון לא מתקיים, ולכן זו **לא סדרה ${what}**.`);
    return { question: `האם $${all.join(",\\ ")}$ הם איברים עוקבים בסדרה ${what}?`, steps: notes.steps, answer: ok ? `${s}${eq(step(v))}` : "לא", verified: true };
  }
  if (names.size > 1) throw new NoWay("בשלושת האיברים צריך להיות נעלם אחד");
  const x = [...names][0];
  const [L, R] = kind === "arith" ? [bin("*", num(2), b), bin("+", a, c)] : [bin("^", b, num(2)), bin("*", a, c)];
  notes.say("מציבים את האיברים", `${tex(L)}=${tex(R)}`);
  const found = solveIt(L, R, x, notes);
  const question = `$${all.join(",\\ ")}$ הם שלושה איברים עוקבים בסדרה ${what}. מצא את $${x}$ ואת האיברים.`;
  if (found === ALL) {
    notes.tell(`השוויון נכון לכל $${x}$, ולכן זו סדרה ${what} לכל ערך${kind === "geo" ? " שבו האיברים אינם אפס" : ""}.`);
    return { question, steps: notes.steps, answer: `${x}\\in\\mathbb{R}`, verified: true };
  }
  const good = found.filter((q) => {
    const v = [a, b, c].map((e) => evaluate(e, { [x]: q.value }));
    if (!v.every(Number.isFinite)) return false;
    const sick = kind === "geo" && v.some((t) => Math.abs(t) < 1e-10);
    if (sick) notes.tell(`$${x}${eq(q.value)}$ נפסל: יוצא $${v.map(W).join(",\\ ")}$, ובסדרה הנדסית אין איבר שהוא אפס.`);
    else notes.aside(`כאשר $${x}${eq(q.value)}$`, `${v.map(W).join(",\\ ")}\\quad\\Rightarrow\\quad ${s}${eq(step(v))}`);
    return !sick;
  });
  if (!good.length) notes.tell("**אין סדרה כזאת.**");
  const verified = good.every((q) => { const v = [a, b, c].map((e) => evaluate(e, { [x]: q.value })); return kind === "arith" ? close(2 * v[1], v[0] + v[2]) : close(v[1] ** 2, v[0] * v[2]); });
  return { question, steps: notes.steps, answer: good.length ? good.map((q) => `${x}${eq(q.value)}`).join(",\\ ") : "אין סדרה כזאת", verified, note: good.some((q) => !exact(q.value)) ? "חלק מהערכים מעוגלים." : undefined };
}

// ---------- a formula for a_n or S_n ----------

const inN = (t: Terms, product = false) => substitute(exprOf(t, product), "k", n);
const read = (latex: string, what: string): Expr => parse(latex.replace(/^\s*[aS]_\{?n\}?\s*=/, ""), what);
const shifted = (e: Expr, by: number) => exponents(substitute(e, "n", bin(by < 0 ? "-" : "+", n, num(Math.abs(by)))));
/** 2^{n+1+1} is 2^{n+2} */
function exponents(e: Expr): Expr {
  if (e.t === "neg") return { t: "neg", a: exponents(e.a) };
  if (e.t !== "bin") return e;
  const p = e.op === "^" ? toPoly(e.b, "n") : null;
  return p && p.length === 2 ? { ...e, a: exponents(e.a), b: fromPoly(p, "n") } : { ...e, a: exponents(e.a), b: exponents(e.b) };
}
const terms = (e: Expr) => termsOf(substitute(e, "n", k));
/** The number that a constant expression is. */
const constantOf = (t: Terms): number | null => {
  if (!t.length) return 0;
  const f = rational(t);
  return f && f.n.length === 1 && f.d.length === 1 ? toNumber(f.n[0]) / toNumber(f.d[0]) : null;
};
const ratioOf = (x: Terms, y: Terms): number | null => {
  if (x.length !== 1 || y.length !== 1) return null;
  // c·bᵏ over c'·bᵏ: only one term can be turned over
  try {
    return constantOf(times(x, termsOf(bin("/", num(1), exprOf(y)))));
  } catch {
    return null;
  }
};

/** a_{n+1} − a_n or a_{n+1}/a_n doesn't depend on n. */
function classify(e: Expr, notes: Notes): { kind: "arith" | "geo" | "none"; step: number } {
  const next = shifted(e, 1);
  const [A, B] = [terms(e), terms(next)];
  const wrap = (x: Expr) => (/[+-]/.test(tex(x).replace(/\{[^{}]*\}/g, "")) ? `\\left(${tex(x)}\\right)` : tex(x));
  notes.say("רושמים את האיבר הבא", `a_{n+1}=${tex(next)}`);
  const diff = minus(B, A);
  const d = constantOf(diff);
  if (d !== null) {
    notes.say("מחשבים את ההפרש של שני איברים עוקבים", `a_{n+1}-a_{n}=${tex(next)}-${wrap(e)}=${W(d)}`);
    notes.tell(`ההפרש לא תלוי ב-$n$, ולכן הסדרה **חשבונית**, ו-$d=${W(d)}$.`);
    return { kind: "arith", step: d };
  }
  const q = ratioOf(B, A);
  if (q !== null) {
    notes.say("מחשבים את המנה של שני איברים עוקבים", `\\frac{a_{n+1}}{a_{n}}=\\frac{${tex(next)}}{${tex(e)}}=${W(q)}`);
    notes.tell(`המנה לא תלויה ב-$n$, ולכן הסדרה **הנדסית**, ו-$q=${W(q)}$.`);
    return { kind: "geo", step: q };
  }
  notes.say("מחשבים את ההפרש של שני איברים עוקבים", `a_{n+1}-a_{n}=${tex(inN(diff))}`);
  const v = [1, 2, 3].map((i) => valueAt(A, i)).map((x) => (x ? toNumber(x) : NaN));
  if (v.every(Number.isFinite)) notes.aside("שלושת האיברים הראשונים מראים שגם המנה לא קבועה", `${v.map(W).join(",\\ ")}`);
  notes.tell("ההפרש תלוי ב-$n$, וגם המנה, ולכן הסדרה **לא חשבונית ולא הנדסית**.");
  return { kind: "none", step: NaN };
}
const onlyN = (e: Expr) => { const other = [...namesOf(e)].find((v) => v !== "n"); if (other) throw new NoWay(`בנוסחה צריך להיות רק n, ויש שם גם ${other}`); };

/** Is the sequence with this a_n arithmetic or geometric? */
export function fromTerm(latex: string): Answer {
  const e = read(latex, "הנוסחה");
  onlyN(e);
  const notes = new Notes();
  notes.aside("הנוסחה", `a_{n}=${tex(e)}`);
  const { kind, step } = classify(e, notes);
  const v = (i: number) => evaluate(e, { n: i });
  if (kind !== "none") notes.aside("האיבר הראשון", `a_{1}${eq(v(1))}`);
  const verified = kind === "none" || [2, 3, 4, 7].every((i) => (kind === "arith" ? close(v(i) - v(i - 1), step) : close(v(i), v(i - 1) * step)));
  return { question: `נתונה הסדרה $a_{n}=${tex(e)}$. קבע אם היא חשבונית, הנדסית או אף אחת מהן, ונמק.`, steps: notes.steps, answer: kind === "none" ? "לא חשבונית ולא הנדסית" : `${kind === "arith" ? "d" : "q"}=${W(step)}`, verified };
}

/** a_n = S_n − S_{n−1}, and a₁ = S₁ on its own. */
export function fromSum(latex: string): Answer {
  const S = read(latex, "הנוסחה של הסכום");
  onlyN(S);
  const notes = new Notes();
  notes.aside("הנוסחה של הסכום", `S_{n}=${tex(S)}`);
  const s1 = evaluate(S, { n: 1 });
  if (!Number.isFinite(s1)) throw new NoWay("הנוסחה לא מוגדרת עבור n=1");
  notes.aside("האיבר הראשון הוא הסכום של איבר אחד", `a_{1}=S_{1}${eq(s1)}`);
  const before = shifted(S, -1);
  const wrap = (x: Expr) => (/[+-]/.test(tex(x).replace(/\{[^{}]*\}/g, "")) ? `\\left(${tex(x)}\\right)` : tex(x));
  notes.say("עבור $n\\ge 2$ כל איבר הוא ההפרש של שני סכומים", `a_{n}=S_{n}-S_{n-1}=${tex(S)}-${wrap(before)}`);
  const A = minus(terms(S), terms(before));
  const e = inN(A);
  notes.say("פותחים סוגריים ומכנסים", `a_{n}=${tex(e)}`);
  const at1 = evaluate(e, { n: 1 });
  const fits = close(at1, s1);
  let answer = `a_{n}=${tex(e)}`;
  if (fits) {
    notes.aside("בודקים את $n=1$", `${W(at1)}=a_{1}`);
    notes.tell("הנוסחה מתאימה גם ל-$n=1$, ולכן היא נכונה **לכל** $n$.");
    classify(e, notes);
  } else {
    notes.aside("בודקים את $n=1$", `${Number.isFinite(at1) ? W(at1) : r`\text{לא מוגדר}`}\\ne ${W(s1)}=a_{1}`);
    answer = `a_{n}=\\begin{cases} ${W(s1)} & n=1 \\\\ ${tex(e)} & n\\ge 2 \\end{cases}`;
    notes.say("הנוסחה לא מתאימה ל-$n=1$, ולכן כותבים אותו בנפרד", answer);
    notes.tell("גם אם מהאיבר השני והלאה ההפרש או המנה קבועים, הסדרה כולה **לא חשבונית ולא הנדסית**.");
  }
  let sum = s1;
  const verified = [2, 3, 4, 5, 6].every((i) => close((sum += evaluate(e, { n: i })), evaluate(S, { n: i })));
  return { question: `הסכום של $n$ האיברים הראשונים בסדרה הוא $S_{n}=${tex(S)}$. מצא את $a_{n}$, וקבע אם הסדרה חשבונית או הנדסית.`, steps: notes.steps, answer, verified };
}

// ---------- a rule from one term to the next ----------

/** a_{n+1} = p·a_n + r with an auxiliary geometric sequence, or a_{n+1} = a_n/(1 + k·a_n) with 1/a_n. */
export function fromRule(latex: string, firstText: string): Answer {
  const right = latex.includes("=") ? latex.slice(latex.indexOf("=") + 1) : latex;
  const F = parse(right.replace(/a_(?:\{\s*n\s*\}|n)/g, "a"), "כלל הנסיגה");
  const other = [...namesOf(F)].find((v) => v !== "a");
  if (other) throw new NoWay(other === "n" ? "הכלי מטפל בכלל נסיגה בלי n, כמו a_{n+1}=2a_n+3. לכלל עם n יש את הכלי \"אינדוקציה\"" : `בכלל הנסיגה צריך להיות רק a_n, ויש שם גם ${other}`);
  const first = evaluate(parse(firstText.replace(/^\s*a_?\{?1\}?\s*=/, ""), "האיבר הראשון"), {});
  if (!Number.isFinite(first)) throw new NoWay("האיבר הראשון צריך להיות מספר");
  const an = variable("a_{n}");
  const notes = new Notes();
  const rule = `a_{n+1}=${tex(substitute(F, "a", an))}`;
  notes.aside("הכלל", `a_{1}=${W(first)},\\quad ${rule}`);
  const value = (i: number) => { let v = first; for (let j = 1; j < i; j++) v = evaluate(F, { a: v }); return v; };
  notes.aside("האיברים הראשונים", `${[1, 2, 3, 4].map((i) => W(value(i))).join(",\\ ")},\\ \\ldots`);
  const line = toPoly(F, "a");
  const base0 = `נתונה הסדרה $a_{1}=${W(first)}$, $${rule}$.`;
  const done = (e: Expr, question: string, extra?: string): Answer => ({ question, steps: notes.steps, answer: `a_{n}=${tex(e)}${extra ? `,\\ ${extra}` : ""}`, verified: [1, 2, 3, 4, 5, 6].every((i) => close(evaluate(e, { n: i }), value(i))) });
  if (line && line.length === 1) throw new NoWay("האיבר הבא לא תלוי בקודם, ולכן אין כאן כלל נסיגה");
  if (line && line.length === 2) {
    const [c, p] = line;
    if (p === 1) {
      notes.say("ההפרש של שני איברים עוקבים קבוע, ולכן הסדרה חשבונית", `a_{n+1}-a_{n}=${W(c)}=d`);
      const e = total([scaled(c, n), num(0)].slice(0, 1).concat(constantExpr(first - c)));
      notes.say("האיבר הכללי", `a_{n}=${W(first)}+(n-1)\\cdot ${paren(c)}=${tex(e)}`);
      return done(e, `${base0} מצא את $a_{n}$.`);
    }
    if (c === 0) {
      notes.say("המנה של שני איברים עוקבים קבועה, ולכן הסדרה הנדסית", `\\frac{a_{n+1}}{a_{n}}=${W(p)}=q`);
      const e = powerOf(first, p);
      notes.say("האיבר הכללי", `a_{n}=${tex(e)}`);
      return done(e, `${base0} מצא את $a_{n}$.`);
    }
    // b_n = a_n + s with s = c/(p − 1)
    const s = c / (p - 1);
    const plus = (x: string) => `${x}${s < 0 ? "-" : "+"}${W(Math.abs(s))}`;
    const b1 = first + s;
    notes.aside("מחפשים מספר $s$ כך ש-$b_n=a_n+s$ תהיה הנדסית עם אותה מנה", `${tex(total([scaled(p, an)]))}+${W(c)}+s=${W(p)}\\left(a_{n}+s\\right)\\ \\Rightarrow\\ s=\\frac{${W(c)}}{${W(p - 1)}}=${W(s)}`.replace("+-", "-"));
    notes.say("מגדירים סדרת עזר", `b_{n}=${plus("a_{n}")}`);
    notes.say("מראים שהיא הנדסית", `b_{n+1}=${plus("a_{n+1}")}=${plus(tex(substitute(F, "a", an)))}=${tex(fromTermsOf(p, c + s, an))}=${W(p)}\\left(${plus("a_{n}")}\\right)=${W(p)}b_{n}`);
    notes.say("האיבר הראשון של סדרת העזר", `b_{1}=${plus(W(first))}=${W(b1)}`);
    if (Math.abs(b1) < 1e-12) {
      notes.tell(`$b_1=0$, ולכן כל $b_n$ הם אפס, והסדרה $a_n$ קבועה.`);
      return done(constantExpr(first)[0], `${base0} מצא את $a_{n}$.`);
    }
    const B = powerOf(b1, p);
    notes.say(`$b_n$ הנדסית, עם $q=${W(p)}$`, `b_{n}=${tex(B)}`);
    const e = total([B, constantExpr(-s)[0]]);
    notes.say("חוזרים ל-$a_n$", `a_{n}=b_{n}${s < 0 ? "+" : "-"}${W(Math.abs(s))}=${tex(e)}`);
    const top0 = `${W(b1)}\\left(${base(p)}^{n}-1\\right)`;
    const sum = `${p === 2 ? top0 : `\\frac{${top0}}{${W(p - 1)}}`}${s < 0 ? "+" : "-"}${Math.abs(Math.abs(s) - 1) < 1e-12 ? "" : W(Math.abs(s))}n`;
    notes.say("הסכום: סכום של סדרה הנדסית, ועוד מספר קבוע $n$ פעמים", `S_{n}=${sum}`);
    const Sn = (i: number) => (b1 * (p ** i - 1)) / (p - 1) - s * i;
    let running = 0;
    const out = done(e, `${base0} הגדר סדרת עזר הנדסית $b_{n}=${plus("a_{n}")}$, ומצא את $a_{n}$ ואת $S_{n}$.`, `S_{n}=${sum}`);
    return { ...out, verified: out.verified && [1, 2, 3, 4, 5].every((i) => close((running += value(i)), Sn(i))) };
  }
  // p·a/(m·a + s)
  const flipped = F.t === "bin" && F.op === "/" ? [toPoly(F.a, "a"), toPoly(F.b, "a")] : null;
  const [top, under] = flipped ?? [null, null];
  if (top && under && top.length === 2 && top[0] === 0 && under.length === 2 && under[0] !== 0) {
    const [p, m, s] = [top[1], under[1], under[0]];
    const [mult, add] = [s / p, m / p];
    if (Math.abs(first) < 1e-12) throw new NoWay("האיבר הראשון הוא אפס, ולכן כל האיברים אפס");
    notes.say("הופכים את שני האגפים", `\\frac{1}{a_{n+1}}=\\frac{${tex(substitute(fromPoly(under, "a"), "a", an))}}{${tex(scaled(p, an))}}=${Math.abs(mult - 1) < 1e-12 ? "" : `${W(mult)}\\cdot `}\\frac{1}{a_{n}}${add < 0 ? "-" : "+"}${W(Math.abs(add))}`);
    if (!close(mult, 1)) {
      throw new NoWay(`עבור b_n=1/a_n מתקבל הכלל b_{n+1}=(${plainNumber(mult)})b_n+(${plainNumber(add)}), עם b_1=${plainNumber(1 / first)}. אפשר להזין אותו כאן ולהמשיך ממנו`);
    }
    const b1 = 1 / first;
    notes.say("מגדירים סדרת עזר $b_n=\\frac{1}{a_n}$. ההפרש שלה קבוע, ולכן היא חשבונית", `b_{n+1}-b_{n}=${W(add)}=d`);
    const B = total([scaled(add, n), ...constantExpr(b1 - add)]);
    notes.say("האיבר הכללי של סדרת העזר", `b_{1}=${W(b1)},\\quad b_{n}=${tex(B)}`);
    const e = bin("/", num(1), B);
    notes.say("חוזרים ל-$a_n$", `a_{n}=\\frac{1}{b_{n}}=${tex(e)}`);
    return done(e, `${base0} הראה ש-$b_{n}=\\frac{1}{a_{n}}$ היא סדרה חשבונית, ומצא את $a_{n}$.`);
  }
  throw new NoWay("הכלי מטפל בכלל מהצורה a_{n+1}=p·a_n+r, או a_{n+1}=a_n/(1+k·a_n)");
}
const plainNumber = (v: number) => nice(v).text;
const constantExpr = (c: number): Expr[] => (Math.abs(c) < 1e-12 ? [num(0)] : [fromPoly([c], "n")]);
const fromTermsOf = (p: number, c: number, x: Expr) => total([scaled(p, x), ...constantExpr(c)]);
/** a·q^{n−1} */
function powerOf(a: number, q: number): Expr {
  const p = bin("^", q < 0 || Number.isInteger(q) ? num(q) : fromPoly([q], "n"), bin("-", n, num(1)));
  return Math.abs(a - 1) < 1e-12 ? p : bin("*", fromPoly([a], "n"), p);
}
