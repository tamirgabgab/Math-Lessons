import { constant, polyDivide, polyMul, scaled, termsOf, total, trim, type Poly } from "../analysis/poly";
import { product } from "../analysis/factors";
import { variable, type Expr } from "../investigate/expr";
import { close, degreeOf, list, Notes, NoWay, polyGcd, tex, whole, type Solved } from "../steps/common";
import { ALL, solvePoly } from "../steps/equation";
import { degreeIn, plus, ring, stretch, termsOfRing, times, toRing, type Ring } from "../steps/ring";
import { solveSystem } from "../steps/system";
import { fitsBound, fromWhich, hasPlace, splitBounds } from "./from";
import { A1, base, eq, exact, inFormulas, namesOf, paren, readAsks, readGivens, show, STEP, valueOf, W, writeQ, type Given, type Kind } from "./givens";

const r = String.raw;
export interface Progression extends Solved { question: string; found: { a1: number; step: number; n?: number }[] }
interface Case { a1: number; step: number; n?: number }
const NAMES: Record<Kind, string> = { arith: "חשבונית", geo: "הנדסית", inf: "הנדסית אינסופית מתכנסת" };
const R2 = ring(2);
const ONE: Poly = [1];

// ---------- the equations ----------

/** S_k = a₁(1 + q + … + q^{k−1}) as a polynomial in a₁ and q; every infinite sum over 1 − q². */
function pair(e: Expr, kind: Kind): { n: Ring; d: Ring } | null {
  const one = R2.constant(1);
  const [a, s] = [R2.letter(0), R2.letter(1)];
  if (e.t === "var") {
    const m = /^([aS])_\{(\d+)\}$/.exec(e.name);
    if (m) {
      const k = Number(m[2]);
      if (kind === "arith") return { n: m[1] === "a" ? plus(a, s, k - 1) : plus(stretch(a, k), s, (k * (k - 1)) / 2), d: one };
      const powers = m[1] === "a" ? [k - 1] : Array.from({ length: k }, (_, i) => i);
      return { n: times(a, new Map(powers.map((p) => [`0,${p}`, 1]))), d: one };
    }
    if (e.name === STEP[kind]) return { n: s, d: one };
    const under = plus(one, R2.letter(1, 2), -1);
    if (e.name === "S") return { n: a, d: plus(one, s, -1) };
    if (e.name === "O") return { n: a, d: under };
    if (e.name === "E") return { n: times(a, s), d: under };
    if (e.name === "R") return { n: R2.letter(0, 2), d: under };
    return null;
  }
  if (e.t === "neg") { const x = pair(e.a, kind); return x && { n: stretch(x.n, -1), d: x.d }; }
  if (e.t === "bin" && e.op !== "^") {
    const [x, y] = [pair(e.a, kind), pair(e.b, kind)];
    if (!x || !y) return null;
    if (e.op === "*") return { n: times(x.n, y.n), d: times(x.d, y.d) };
    if (e.op === "/") return y.n.size ? { n: times(x.n, y.d), d: times(x.d, y.n) } : null;
    const same = !plus(x.d, y.d, -1).size;
    return same ? { n: plus(x.n, y.n, e.op === "+" ? 1 : -1), d: x.d } : { n: plus(times(x.n, y.d), times(y.n, x.d), e.op === "+" ? 1 : -1), d: times(x.d, y.d) };
  }
  const n = toRing(e, 2, (x) => (x.t === "var" ? pair(x, kind)?.n ?? null : null));
  return n && { n, d: one };
}
/** a₁^m · P(q) = C(q). With m = 0: P(q) = 0. */
interface Shape { m: number; P: Poly; C: Poly }
function shapeOf(g: Given, kind: Kind): Shape | null {
  const [x, y] = [pair(g.L, kind), pair(g.R, kind)];
  if (!x || !y) return null;
  const F = plus(times(x.n, y.d), times(y.n, x.d), -1);
  const groups = new Map<number, Poly>();
  for (const t of termsOfRing(F)) {
    const p = groups.get(t.powers[0]) ?? Array.from({ length: degreeIn(F, 1) + 1 }, () => 0);
    p[t.powers[1]] += t.c;
    groups.set(t.powers[0], p);
  }
  const ms = [...groups.keys()].sort((a, b) => a - b);
  if (ms.length === 1) return { m: 0, P: trim(groups.get(ms[0])!), C: [0] };
  if (ms.length !== 2 || ms[0] !== 0) return null;
  const [P, C] = [trim(groups.get(ms[1])!), trim(groups.get(0)!.map((c) => -c + 0))];
  const g0 = polyGcd(P, C);
  const cut = (p: Poly) => tidy(polyDivide(p, g0).quotient);
  return { m: ms[1], P: cut(P), C: cut(C) };
}
const tidy = (p: Poly): Poly => trim(p.map((c) => (Math.abs(c - Math.round(c)) < 1e-9 ? Math.round(c) + 0 : c)));
const polyPower = (p: Poly, n: number): Poly => Array.from({ length: n }).reduce<Poly>((s) => polyMul(s, p), ONE);
const isPlain = (p: Poly) => degreeOf(p) < 1;

const hasN = (g: Given) => [...namesOf(g.L), ...namesOf(g.R)].some((v) => v === "n" || v.endsWith("_{n}"));
/** x = 5, when the given says just that. */
function direct(g: Given, name: string): number | null {
  const [a, b] = g.L.t === "var" ? [g.L, g.R] : [g.R, g.L];
  return a.t === "var" && a.name === name && !namesOf(b).size ? valueOf(b, "arith", 0, 0) : null;
}

/** From the data to a₁ and d or q, and then to whatever is asked. */
export function solveProgression(kind: Kind, text: string, asked: string): Progression {
  const [data, more] = [splitBounds(text, kind), splitBounds(asked, kind)];
  // S_n > 100 is a question wherever it was typed, and q > 0 is always something that is given
  const bounds = [...data.bounds, ...more.bounds];
  const [from_, limits] = [bounds.filter(hasPlace), bounds.filter((b) => !hasPlace(b))];
  const givens = readGivens(data.rest, kind);
  const asks = readAsks(more.rest, kind);
  const s = STEP[kind];
  const notes = new Notes();
  const plain = givens.filter((g) => !hasN(g));
  const withN = givens.filter(hasN);
  const wants = [...(givens.some((g) => direct(g, "a_{1}") !== null) ? [] : ["a_{1}"]), ...(givens.some((g) => direct(g, s) !== null) ? [] : [s]), ...(withN.length ? ["n"] : []), ...asks.map(show)];
  const question = `בסדרה ${NAMES[kind]} נתון: ${[...givens, ...limits].map((g) => `$${g.latex}$`).join(", ")}. ${wants.length ? `מצא את ${wants.map((x) => `$${x}$`).join(", ")}.` : ""}${from_.map((b) => ` עבור אילו ערכים של $n$ מתקיים $${b.latex}$?`).join("")}`.replace(/ +/g, " ").trim();
  if (from_.length && withN.length) throw new NoWay("הנתונים כבר קובעים את n, ולכן אי אפשר לשאול גם מאיזה n מתקיים אי־שוויון");

  notes.aside(kind === "arith" ? "הנוסחאות של סדרה חשבונית" : kind === "geo" ? "הנוסחאות של סדרה הנדסית" : r`סדרה הנדסית מתכנסת: $-1<q<1$`,
    kind === "arith" ? r`a_{n}=a_{1}+(n-1)d,\quad S_{n}=\frac{n\left(2a_{1}+(n-1)d\right)}{2}` : kind === "geo" ? r`a_{n}=a_{1}q^{n-1},\quad S_{n}=\frac{a_{1}\left(q^{n}-1\right)}{q-1}` : r`a_{n}=a_{1}q^{n-1},\quad S=\frac{a_{1}}{1-q}`);

  let cases: Case[];
  if (!withN.length && !bounds.length && plain.length === 1 && kind === "arith") {
    const only = proportional(plain[0], asks, notes);
    if (only) return { steps: notes.steps, answer: only.answer, verified: only.verified, question, found: [] };
  }
  if (plain.length >= 2) {
    cases = kind === "arith" ? arithmetic(plain, notes) : geometric(plain, kind, notes);
    if (withN.length) cases = cases.flatMap((c) => places(c, kind, withN, notes, cases.length > 1));
  } else if (withN.length) cases = together(kind, plain, withN, notes);
  else throw new NoWay(`חסר נתון: כדי למצוא את a₁ ואת ${s} צריך שני נתונים`);

  if (kind === "inf") {
    const out = cases.filter((c) => Math.abs(c.step) >= 1 - 1e-9);
    if (out.length) notes.tell(`${out.map((c) => `$q${eq(c.step)}$`).join(", ")} ${out.length > 1 ? "נפסלים" : "נפסל"}: בסדרה מתכנסת $-1<q<1$.`);
    cases = cases.filter((c) => !out.includes(c));
  }
  if (limits.length) {
    const out = cases.filter((c) => !limits.every((b) => fitsBound(b, kind, c.a1, c.step)));
    if (out.length) notes.tell(`נתון ש-${limits.map((b) => `$${b.latex}$`).join(", ")}, ולכן ${out.map((c) => `$a_{1}${eq(c.a1)},\\ ${s}${eq(c.step)}$`).join(" וגם ")} ${out.length > 1 ? "נפסלות" : "נפסלת"}.`);
    cases = cases.filter((c) => !out.includes(c));
  }
  const fits = (c: Case) => givens.every((g) => close(valueOf(g.L, kind, c.a1, c.step, c.n), valueOf(g.R, kind, c.a1, c.step, c.n)));
  let verified = cases.every(fits);
  if (!cases.length) {
    notes.tell("**אין סדרה כזאת.**");
    return { steps: notes.steps, answer: "אין סדרה כזאת", verified, question, found: [] };
  }
  const line = (c: Case) => [`a_{1}${eq(c.a1)}`, `${s}${eq(c.step)}`, ...(c.n ? [`n=${c.n}`] : [])].join(",\\ ");
  notes.aside(cases.length > 1 ? `יש ${cases.length} סדרות מתאימות` : "הסדרה", cases.map(line).join(r`\quad\lor\quad `));
  const answers: string[] = [];
  for (const c of cases) {
    if (cases.length > 1 && (asks.length || from_.length)) notes.tell(`**הסדרה שבה $${s}${eq(c.step)}$${cases.filter((x) => close(x.step, c.step)).length > 1 ? ` ו-$a_{1}${eq(c.a1)}$` : ""}:**`);
    for (const a of asks) answers.push(answerTo(a, c, kind, notes));
    for (const b of from_) {
      const x = fromWhich(b, kind, c.a1, c.step, notes);
      if (x.answer) answers.push(x.answer);
      verified &&= x.verified;
    }
  }
  const rounded = cases.some((c) => !exact(c.a1) || !exact(c.step));
  return { steps: notes.steps, answer: list([...cases.map(line), ...answers], ",\\ "), verified, question, found: cases, note: rounded ? "חלק מהערכים מעוגלים." : undefined };
}

// ---------- arithmetic ----------

/** One given is enough for S₉ when a₅ is known: both are a multiple of the same expression. */
function proportional(g: Given, asks: readonly Expr[], notes: Notes): { answer: string; verified: boolean } | null {
  const [L, R] = [pair(g.L, "arith"), pair(g.R, "arith")];
  if (!L || !R || !asks.length) return null;
  const F = plus(L.n, R.n, -1);
  const c = -(F.get("0,0") ?? 0);
  const form = plus(F, R2.constant(c));
  const parts = asks.map((a) => {
    const x = pair(a, "arith")?.n;
    const [key, k] = [...form][0] ?? [];
    if (!x || !key || degreeIn(form, 0) + degreeIn(form, 1) > 2) return null;
    const t = (x.get(key) ?? 0) / k;
    return plus(x, form, -t).size ? null : { a, t };
  });
  if (parts.some((p) => !p)) return null;
  const write = (x: Ring) => tex(total([scaled(x.get("1,0") ?? 0, A1), scaled(x.get("0,1") ?? 0, variable("d"))]));
  notes.say("כותבים את הנתון בעזרת $a_1$ ו-$d$", `${show(g.L)}=${show(g.R)}\\ \\Rightarrow\\ ${write(form)}=${W(c)}`);
  const out = (parts as { a: Expr; t: number }[]).map(({ a, t }) => {
    notes.say("גם מה שמחפשים הוא כפולה של אותו ביטוי, ולכן לא צריך למצוא את $a_1$ ואת $d$ בנפרד", `${show(a)}=${write(pair(a, "arith")!.n)}=${paren(t)}\\cdot\\left(${write(form)}\\right)=${paren(t)}\\cdot ${paren(c)}${eq(t * c)}`);
    return `${show(a)}${eq(t * c)}`;
  });
  // two different sequences that fit the given have to give the same value
  const [ka, kd] = [form.get("1,0") ?? 0, form.get("0,1") ?? 0];
  const verified = (parts as { a: Expr; t: number }[]).every(({ a, t }) => [1, -2.5].every((d) => (ka ? close(valueOf(a, "arith", (c - kd * d) / ka, d), t * c) : close(valueOf(a, "arith", d, c / kd), t * c))));
  return { answer: list(out, ",\\ "), verified };
}

function arithmetic(givens: readonly Given[], notes: Notes): Case[] {
  const used = givens.slice(0, 2);
  const eqs = used.map((g) => [inFormulas(g.L, "arith"), inFormulas(g.R, "arith")] as [Expr, Expr]);
  const a1 = used.map((g) => direct(g, "a_{1}")).find((x) => x !== null) ?? null;
  const d = used.map((g) => direct(g, "d")).find((x) => x !== null) ?? null;
  if (a1 !== null && d !== null) return check([{ a1, step: d }], givens, notes);
  eqs.forEach(([L, R], i) => { if (direct(used[i], "a_{1}") === null && direct(used[i], "d") === null) notes.say(`כותבים את הנתון $${used[i].latex}$ בעזרת $a_1$ ו-$d$`, `${tex(L)}=${tex(R)}`); });
  const open = used.map((g) => { const [x, y] = [pair(g.L, "arith"), pair(g.R, "arith")]; if (!x || !y) throw new NoWay(`לא הצלחתי להשתמש בנתון ${g.latex}`); return plus(times(x.n, y.d), times(y.n, x.d), -1); });
  if (a1 !== null || d !== null) {
    // one of them is known, so there is one unknown left
    const i = used.findIndex((g) => direct(g, "a_{1}") === null && direct(g, "d") === null);
    const known = a1 ?? d!;
    const at = a1 !== null ? 0 : 1;
    const v = at ? "a_{1}" : "d";
    const p: Poly = [];
    for (const t of termsOfRing(open[i])) p[t.powers[1 - at]] = (p[t.powers[1 - at]] ?? 0) + t.c * known ** t.powers[at];
    const poly = trim(Array.from({ length: p.length }, (_, j) => p[j] ?? 0));
    const c = -poly[0] + 0;
    const left = [0, ...poly.slice(1)];
    notes.say(`מציבים $${at ? "d" : "a_{1}"}=${W(known)}$ ומסדרים`, poly.length === 2 ? `${tex(scaled(left[1], variable(v)))}=${W(c)}` : `${tex(total(poly.map((k, j) => scaled(k, j ? (j === 1 ? variable(v) : { t: "bin", op: "^", a: variable(v), b: constant(j) }) : constant(1))).reverse()))}=0`);
    const roots = solvePoly(poly, v, notes);
    if (roots === ALL) throw new NoWay("הנתונים תלויים זה בזה, ולכן יש אינסוף סדרות");
    return check(roots.map((x) => (at ? { a1: x.value, step: known } : { a1: known, step: x.value })), givens, notes);
  }
  const write = (F: Ring): [Expr, Expr] => {
    const c = F.get("0,0") ?? 0;
    const lead = termsOfRing(F).filter((t) => t.powers[0] + t.powers[1] > 0).sort((a, b) => b.powers[0] - a.powers[0])[0];
    if (!lead) throw new NoWay("אחד הנתונים לא תלוי בסדרה");
    const k = lead.c < 0 ? -1 : 1;
    return [total(termsOfRing(F).filter((t) => t.powers[0] + t.powers[1] > 0).sort((a, b) => b.powers[0] - a.powers[0]).map((t) => scaled(k * t.c, t.powers.map((p, i) => (p ? pow(i ? variable("d") : A1, p) : null)).filter((x): x is Expr => !!x).reduce((x, y) => ({ t: "bin", op: "*", a: x, b: y }))))), constant(-k * c + 0)];
  };
  const solved = solveSystem(open.map(write));
  if (!solved.solutions) throw new NoWay("הנתונים תלויים זה בזה, ולכן יש אינסוף סדרות. צריך נתון נוסף");
  notes.steps.push(...solved.steps.map((x) => ({ ...x, why: x.why?.replace("המערכת", "מתקבלת מערכת של שתי משוואות") })));
  return check(solved.solutions.map((x) => ({ a1: x["a_{1}"].value, step: x.d.value })), givens, notes);
}
const pow = (e: Expr, n: number): Expr => (n === 1 ? e : { t: "bin", op: "^", a: e, b: constant(n) });

/** More than two data: the others have to fit too. */
function check(cases: Case[], givens: readonly Given[], notes: Notes, kind: Kind = "arith"): Case[] {
  const more = givens.slice(2);
  if (!more.length) return cases;
  const good = cases.filter((c) => more.every((g) => close(valueOf(g.L, kind, c.a1, c.step), valueOf(g.R, kind, c.a1, c.step))));
  notes.tell(good.length === cases.length ? "גם שאר הנתונים מתקיימים." : `רק ${good.length === 1 ? "אחת" : good.length} מהסדרות מקיימת גם את ${more.map((g) => `$${g.latex}$`).join(", ")}.`);
  return good;
}

// ---------- geometric ----------

function geometric(givens: readonly Given[], kind: Kind, notes: Notes): Case[] {
  const used = givens.slice(0, 2);
  const a1 = used.map((g) => direct(g, "a_{1}")).find((x) => x !== null) ?? null;
  const q = used.map((g) => direct(g, "q")).find((x) => x !== null) ?? null;
  if (a1 === 0 || q === 0) throw new NoWay("בסדרה הנדסית אין איבר שהוא אפס");
  if (a1 !== null && q !== null) return check([{ a1, step: q }], givens, notes, kind);
  const other = used.map((g) => direct(g, "a_{1}") === null && direct(g, "q") === null);
  used.forEach((g, i) => { if (other[i]) notes.say(`כותבים את הנתון $${g.latex}$ בעזרת $a_1$ ו-$q$`, `${gathered(g.L, kind)}=${gathered(g.R, kind)}`); });
  const shapes = used.map((g) => { const x = shapeOf(g, kind); if (!x) throw new NoWay(`בנתון $${g.latex}$ יש צירוף שהכלי לא יודע לפתור`.replace(/\$/g, "")); return x; });

  let qs: number[];
  const pure = shapes.find((x) => !x.m);
  if (q !== null) qs = [q];
  else if (pure) {
    let P = whole(pure.P);
    // S₆ = 9S₃: both sides hold q² + q + 1, which is never zero
    const g = used[shapes.indexOf(pure)];
    for (const v of [...namesOf(g.L), ...namesOf(g.R)]) {
      const k = Number(/^S_\{(\d+)\}$/.exec(v)?.[1] ?? 0);
      if (k < 3 || k % 2 === 0) continue;
      const { quotient, rest } = polyDivide(P, Array.from({ length: k }, () => 1));
      if (rest.every((c) => Math.abs(c) < 1e-9)) P = whole(quotient);
    }
    notes.say("מצמצמים את $a_1$ ואת מה שמשותף לשני האגפים (הם לא אפס)", `${writeQ(P)}=0`);
    qs = roots(P, notes);
  } else {
    const [x, y] = shapes;
    // a₁ is known, so it goes into the other equation
    if (a1 !== null) {
      const z = other[0] ? x : y;
      const p = whole(tidy(z.P.map((c) => c * a1 ** z.m).map((c, i) => c - (z.C[i] ?? 0)).concat(z.C.slice(z.P.length).map((c) => -c))));
      const lhs = isPlain(z.C) ? [writeQ(z.P), W(z.C[0] / a1 ** z.m)] : [writeQ(p), "0"];
      notes.say(`מציבים $a_{1}=${W(a1)}$${isPlain(z.C) ? " ומחלקים בו" : ", כופלים במכנה ומסדרים"}`, lhs.join("="));
      qs = roots(p, notes);
    } else {
      let [top, bottom] = [polyMul(polyPower(x.P, y.m), polyPower(y.C, x.m)), polyMul(polyPower(y.P, x.m), polyPower(x.C, y.m))];
      const g = polyGcd(top, bottom);
      [top, bottom] = [polyDivide(top, g).quotient, polyDivide(bottom, g).quotient];
      const powers = x.m !== y.m ? `מעלים את המשוואה ${x.m < y.m ? "הראשונה" : "השנייה"} בחזקה ${Math.max(x.m, y.m) / Math.min(x.m, y.m)}, ואז ` : "";
      if (isPlain(x.C) && isPlain(y.C)) {
        const c = polyGcd(polyPower(x.P, y.m), polyPower(y.P, x.m));
        let [t, b] = [polyPower(x.P, y.m), polyPower(y.P, x.m)].map((p) => tidy(polyDivide(p, c).quotient));
        let k = x.C[0] ** y.m / y.C[0] ** x.m;
        if (degreeOf(t) < degreeOf(b)) [t, b, k] = [b, t, 1 / k];
        notes.say(`${powers}מחלקים משוואה במשוואה, ו-$a_1$ מצטמצם`, isPlain(b) ? `${writeQ(t.map((v) => v / b[0]))}=${W(k)}` : `\\frac{${writeQ(t)}}{${writeQ(b)}}=${W(k)}`);
        [top, bottom] = isPlain(b) ? [t.map((v) => v / b[0]), [k]] : [t, b.map((v) => v * k)];
      } else {
        // both sides without a common number
        const joint = whole([...top, ...bottom]);
        const flip = joint[top.length - 1] < 0 ? -1 : 1;
        [top, bottom] = [joint.slice(0, top.length), joint.slice(top.length)].map((p) => trim(p.map((c) => flip * c + 0)));
        notes.say(`${powers}מחלקים משוואה במשוואה, ו-$a_1$ מצטמצם. מצמצמים וכופלים במכנה`, `${writeQ(tidy(top))}=${writeQ(tidy(bottom))}`);
      }
      const p = whole(tidy(Array.from({ length: Math.max(top.length, bottom.length) }, (_, i) => (top[i] ?? 0) - (bottom[i] ?? 0))));
      if (degreeOf(p) === 1) {
        const v = -p[0] / p[1] + 0;
        notes.say("מבודדים את $q$", `q${eq(v)}`);
        qs = [v];
      } else {
        if (p.filter(Boolean).length > 2) notes.say("מעבירים אגף", `${writeQ(p)}=0`);
        qs = roots(p, notes);
      }
    }
  }
  if (qs.some((v) => Math.abs(v) < 1e-12)) notes.tell("$q=0$ נפסל: בסדרה הנדסית $q\\ne 0$.");
  qs = qs.filter((v) => Math.abs(v) > 1e-12);
  const at = (p: Poly, x: number) => p.reduceRight((s, c) => s * x + c, 0);
  const out: Case[] = [];
  for (const v of qs) {
    if (kind === "inf" && Math.abs(v) >= 1 - 1e-9) { out.push({ a1: a1 ?? 1, step: v }); continue; }
    if (a1 !== null) { out.push({ a1, step: v }); continue; }
    const z = [...shapes].filter((x) => x.m).sort((x, y) => x.m - y.m || degreeOf(x.P) - degreeOf(y.P))[0];
    if (!z) throw new NoWay("מהנתונים אפשר למצוא רק את q. צריך נתון נוסף כדי למצוא את a₁");
    const [P, C] = [at(z.P, v), at(z.C, v)];
    if (Math.abs(P) < 1e-9) continue;
    const c = C / P;
    // q = 3 and q = −3 can give the same a₁
    const twins = qs.filter((u) => close(at(z.P, u), P) && close(at(z.C, u), C));
    if (z.m === 1) {
      notes.say(`מוצאים את $a_1$ כאשר ${twins.map((u) => `$q${eq(u)}$`).join(" או ")}`, Math.abs(P - 1) < 1e-12 ? `a_{1}${eq(c)}` : `${Math.abs(P + 1) < 1e-12 ? "-" : `${paren(P)}\\cdot `}a_{1}=${W(C)}\\ \\Rightarrow\\ a_{1}${eq(c)}`);
      out.push({ a1: c, step: v });
    } else if (z.m === 2) {
      notes.say(`מוצאים את $a_1$ כאשר $q${eq(v)}$`, `a_{1}^{2}=${W(c)}${c > 0 ? `\\ \\Rightarrow\\ a_{1}=\\pm ${W(Math.sqrt(c))}` : ""}`);
      if (c > 0) out.push({ a1: Math.sqrt(c), step: v }, { a1: -Math.sqrt(c), step: v });
      else notes.tell("ריבוע לא יכול להיות שלילי, ולכן הערך הזה של $q$ נפסל.");
    } else throw new NoWay("הנתונים כוללים מכפלה של יותר משני איברים, והכלי לא פותר אותם");
  }
  return check(out.filter((c) => Math.abs(c.a1) > 1e-12), givens, notes, kind);
}
/** a₁q·a₁q³ is written a₁²q⁴. */
const gathered = (e: Expr, kind: Kind) => { const f = inFormulas(e, kind); return tex([...namesOf(e)].some((v) => /^[SEOR]/.test(v)) ? f : total(termsOf(f).map(product))); };
function roots(p: Poly, notes: Notes): number[] {
  const x = solvePoly(p, "q", notes);
  if (x === ALL) throw new NoWay("הנתונים תלויים זה בזה, ולכן יש אינסוף סדרות. צריך נתון נוסף");
  return x.map((v) => v.value);
}

// ---------- the number of terms is not known ----------

const isPlace = (v: number) => v > 0.5 && Math.abs(v - Math.round(v)) < 1e-6 * v;

/** a₁ and d or q are known: which n fits a_n or S_n? */
function places(c: Case, kind: Kind, withN: readonly Given[], notes: Notes, many: boolean): Case[] {
  if (many) notes.tell(`**הסדרה שבה $${STEP[kind]}${eq(c.step)}$:**`);
  let found: number[] | null = null;
  for (const g of withN) {
    const [an, sn, nn] = [direct(g, "a_{n}"), direct(g, "S_{n}"), direct(g, "n")];
    let ns: number[];
    if (nn !== null) ns = [nn];
    else if (an === null && sn === null) throw new NoWay(`נתון עם n כותבים כמו a_n=83 או S_n=300, ולא ${g.latex}`);
    else if (kind === "arith") {
      const [a, d] = [c.a1, c.step];
      if (Math.abs(d) < 1e-12) throw new NoWay("ההפרש הוא אפס, ולכן כל האיברים שווים");
      const p = whole(an !== null ? [a - d - an, d] : [-2 * sn!, 2 * a - d, d]);
      notes.say(`מציבים בנוסחה של $${an !== null ? "a_{n}" : "S_{n}"}$`, an !== null ? `${W(a)}+(n-1)\\cdot ${paren(d)}=${W(an)}` : `\\frac{n\\left(2\\cdot ${paren(a)}+(n-1)\\cdot ${paren(d)}\\right)}{2}=${W(sn!)}`);
      notes.say("מסדרים", `${tex(total(p.map((k, i) => scaled(k, i ? pow(variable("n"), i) : constant(1))).reverse()))}=0`);
      const x = solvePoly(p, "n", notes);
      ns = x === ALL ? [] : x.map((v) => v.value);
    } else {
      const [a, q] = [c.a1, c.step];
      const right = an !== null ? an / a : 1 + (sn! * (q - 1)) / a;
      notes.say(`מציבים בנוסחה של $${an !== null ? "a_{n}" : "S_{n}"}$`, an !== null ? `${paren(a)}\\cdot ${base(q)}^{n-1}=${W(an)}` : `\\frac{${W(a)}\\left(${base(q)}^{n}-1\\right)}{${paren(q)}-1}=${W(sn!)}`);
      const k = Array.from({ length: 400 }, (_, i) => i).find((i) => close(q ** i, right) && Math.abs(q ** i / right - 1) < 1e-7);
      notes.say("מבודדים את החזקה", `${base(q)}^{${an !== null ? "n-1" : "n"}}=${W(right)}${k === undefined ? "" : `=${base(q)}^{${k}}`}`);
      ns = k === undefined ? [] : [an !== null ? k + 1 : k];
    }
    const good = ns.filter(isPlace).map(Math.round);
    const bad = ns.filter((v) => !isPlace(v));
    if (bad.length && good.length) notes.tell(`${bad.map((v) => `$n${eq(v)}$`).join(", ")} נפסל: מספר האיברים הוא מספר טבעי.`);
    if (good.length) notes.say("המשוואה מתקיימת כאשר", list(good.map((v) => `n=${v}`)));
    else notes.tell("אין $n$ טבעי שמתאים.");
    found = found ? found.filter((v) => good.includes(v)) : good;
  }
  return (found ?? []).map((n) => ({ ...c, n }));
}

/** One plain given, together with a_n and S_n. */
function together(kind: Kind, plain: readonly Given[], withN: readonly Given[], notes: Notes): Case[] {
  const value = (name: string) => [...plain, ...withN].map((g) => direct(g, name)).find((x) => x !== null) ?? null;
  const [an, sn, a1, step, n0] = [value("a_{n}"), value("S_{n}"), value("a_{1}"), value(STEP[kind]), value("n")];
  // the number of terms is given as a number
  if (n0 !== null) {
    if (!isPlace(n0) || n0 > 200) throw new NoWay("n צריך להיות מספר טבעי, עד 200");
    const put = (g: Given): Given => { const swap = (e: Expr) => rename(e, n0); return { L: swap(g.L), R: swap(g.R), latex: `${show(swap(g.L))}=${show(swap(g.R))}` }; };
    const all = [...plain, ...withN.filter((g) => direct(g, "n") === null).map(put)];
    if (all.length < 2) throw new NoWay("חסר נתון: צריך שני נתונים מלבד n");
    return (kind === "arith" ? arithmetic(all, notes) : geometric(all, kind, notes)).map((c) => ({ ...c, n: n0 }));
  }
  if (an === null || sn === null || (a1 === null && step === null)) throw new NoWay(`כש-n לא ידוע, הכלי צריך שלושה נתונים: את a_n ואת S_n, ובנוסף את a_1 או את ${STEP[kind]}`);
  if (kind === "arith") {
    if (a1 !== null) {
      notes.say("סכום לפי האיבר הראשון והאחרון", r`S_{n}=\frac{n\left(a_{1}+a_{n}\right)}{2}`);
      notes.say("מציבים", `\\frac{n\\left(${W(a1)}+${paren(an)}\\right)}{2}=${W(sn)}`);
      if (Math.abs(a1 + an) < 1e-12) throw new NoWay("הסכום של האיבר הראשון והאחרון הוא אפס, ולכן אי אפשר למצוא כך את n");
      const n = (2 * sn) / (a1 + an);
      notes.say("מבודדים את $n$", `n${eq(n)}`);
      if (!isPlace(n)) { notes.tell("מספר האיברים צריך להיות מספר טבעי."); return []; }
      if (Math.round(n) === 1) throw new NoWay("יוצא n=1, ואז אי אפשר למצוא את ההפרש");
      const d = (an - a1) / (n - 1);
      notes.say("מוצאים את ההפרש מהנוסחה של $a_n$", `${W(a1)}+${W(n - 1)}d=${W(an)}\\ \\Rightarrow\\ d${eq(d)}`);
      return [{ a1, step: d, n: Math.round(n) }];
    }
    const d = step!;
    notes.say("מהנוסחה של $a_n$ מבודדים את $a_1$", `a_{1}=${W(an)}-(n-1)\\cdot ${paren(d)}`);
    notes.say("מציבים ב-$S_n=\\frac{n(a_1+a_n)}{2}$", `\\frac{n\\left(${W(2 * an)}-(n-1)\\cdot ${paren(d)}\\right)}{2}=${W(sn)}`);
    const p: Poly = [2 * sn, -(2 * an + d), d];
    const up = d < 0 ? p.map((c) => -c + 0) : p;
    notes.say("מסדרים", `${tex(total(up.map((k, i) => scaled(k, i ? pow(variable("n"), i) : constant(1))).reverse()))}=0`);
    const x = solvePoly(up, "n", notes);
    const ns = x === ALL ? [] : x.map((v) => v.value).filter(isPlace).map(Math.round);
    if (x !== ALL && ns.length < x.length) notes.tell("מספר האיברים צריך להיות מספר טבעי, ולכן הערכים האחרים נפסלים.");
    ns.forEach((n) => notes.say(`מוצאים את $a_1$ כאשר $n=${n}$`, `a_{1}=${W(an)}-${n - 1}\\cdot ${paren(d)}${eq(an - (n - 1) * d)}`));
    return ns.map((n) => ({ a1: an - (n - 1) * d, step: d, n }));
  }
  notes.say("סכום לפי האיבר הראשון והאחרון, כי $a_1q^n=a_nq$", r`S_{n}=\frac{a_{n}q-a_{1}}{q-1}`);
  if (a1 !== null) {
    if (close(sn, an)) throw new NoWay("הסכום שווה לאיבר האחרון, ולכן אי אפשר למצוא כך את q");
    const q = (sn - a1) / (sn - an);
    notes.say("מציבים", `\\frac{${W(an)}q-${paren(a1)}}{q-1}=${W(sn)}`);
    notes.say("כופלים ב-$q-1$ ומבודדים את $q$", `${W(sn - an)}q=${W(sn - a1)}\\ \\Rightarrow\\ q${eq(q)}`);
    return places({ a1, step: q }, kind, withN.filter((g) => direct(g, "a_{n}") !== null), notes, false);
  }
  const q = step!;
  const first = an * q - sn * (q - 1);
  notes.say("מציבים", `\\frac{${W(an)}\\cdot ${paren(q)}-a_{1}}{${paren(q)}-1}=${W(sn)}`);
  notes.say("מבודדים את $a_1$", `a_{1}${eq(first)}`);
  return places({ a1: first, step: q }, kind, withN.filter((g) => direct(g, "a_{n}") !== null), notes, false);
}
function rename(e: Expr, n: number): Expr {
  if (e.t === "var") return e.name === "n" ? constant(n) : { t: "var", name: e.name.replace("_{n}", `_{${n}}`) };
  if (e.t === "neg") return { t: "neg", a: rename(e.a, n) };
  if (e.t === "bin") return { ...e, a: rename(e.a, n), b: rename(e.b, n) };
  return e;
}

// ---------- what is asked ----------

function answerTo(e: Expr, c: Case, kind: Kind, notes: Notes): string {
  const names = [...namesOf(e)];
  const [a, s] = [c.a1, c.step];
  // the general formula
  if (e.t === "var" && e.name === "a_{n}" && !c.n) {
    const line = kind === "arith" ? `a_{n}=${tex(total([scaled(s, variable("n")), constant(a - s)]))}` : `a_{n}=${Math.abs(a - 1) < 1e-12 ? "" : `${W(a)}\\cdot `}${base(s)}^{n-1}`;
    notes.aside("האיבר הכללי", line);
    return line;
  }
  if (e.t === "var" && e.name === "S_{n}" && !c.n) {
    const line = kind === "arith" ? `S_{n}=${tex(total([scaled(s / 2, pow(variable("n"), 2)), scaled(a - s / 2, variable("n"))]))}` : Math.abs(s - 1) < 1e-12 ? `S_{n}=${W(a)}n` : s === 2 ? `S_{n}=${W(a)}\\left(2^{n}-1\\right)` : `S_{n}=\\frac{${W(a)}\\left(${base(s)}^{n}-1\\right)}{${W(s - 1)}}`;
    notes.aside("הסכום של $n$ האיברים הראשונים", line);
    return line;
  }
  if (!c.n && names.some((v) => v === "n" || v.endsWith("_{n}"))) throw new NoWay("כדי לחשב ביטוי עם n צריך לדעת את n");
  const one = (v: string): string => {
    const m = /^([aS])_\{(\d+|n)\}$/.exec(v);
    if (!m) return v === "S" ? `\\frac{${W(a)}}{1-${paren(s)}}` : v === "O" ? `\\frac{${W(a)}}{1-${base(s)}^{2}}` : v === "E" ? `\\frac{${W(a)}\\cdot ${paren(s)}}{1-${base(s)}^{2}}` : v === "R" ? `\\frac{${base(a)}^{2}}{1-${base(s)}^{2}}` : "";
    const k = m[2] === "n" ? c.n! : Number(m[2]);
    if (m[1] === "a") return k === 1 ? "" : kind === "arith" ? `${W(a)}+${k - 1}\\cdot ${paren(s)}` : `${paren(a)}\\cdot ${base(s)}^{${k - 1}}`;
    return kind === "arith" ? `\\frac{${k}\\left(2\\cdot ${paren(a)}+${k - 1}\\cdot ${paren(s)}\\right)}{2}` : Math.abs(s - 1) < 1e-12 ? `${k}\\cdot ${paren(a)}` : `\\frac{${paren(a)}\\left(${base(s)}^{${k}}-1\\right)}{${paren(s)}-1}`;
  };
  if (e.t !== "var") for (const v of names) {
    const by = one(v);
    if (by) notes.aside("מציבים בנוסחה", `${show(variable(v))}=${by}${eq(valueOf(variable(v), kind, a, s, c.n))}`);
  }
  const value = valueOf(e, kind, a, s, c.n);
  const by = e.t === "var" ? one(e.name) : "";
  const line = `${show(e)}${by ? `=${by}` : ""}${eq(value)}`;
  notes.aside(e.t === "var" ? "מציבים בנוסחה" : "מחשבים", line);
  return `${show(e)}${eq(value)}`;
}
