import { bin, evaluate, num, substitute, type Expr } from "../investigate/expr";
import { constant, fromPoly, hasVariable, scaled, termsOf, toPoly, total } from "../analysis/poly";
import { collect, factorsOf } from "../analysis/factors";
import { expand } from "../analysis/simplify";
import { close, fraction, gcd, Notes, NoWay, parts, replacePart, rounded, surd, tex, whole, type Solved } from "./common";
import { ALL, baseOf, exponentOf, isPower, solveIt } from "./equation";
import { holdsPowers, plainRow } from "./rows";
import type { Root } from "./sets";

export type Pair = [Expr, Expr];
const names = (e: Expr, out = new Set<string>()): Set<string> => {
  if (e.t === "var") out.add(e.name);
  else if (e.t === "neg") names(e.a, out);
  else if (e.t === "bin") { names(e.a, out); names(e.b, out); }
  else if (e.t === "call") e.args.forEach((x) => names(x, out));
  return out;
};
const has = (e: Expr, v: string) => names(e).has(v);
const eq = ([L, R]: Pair) => `${tex(L)}=${tex(R)}`;
const flat = (e: Expr) => collect(total(expand(e)), true);

/** e = a·v + b, where a and b don't hold v. */
function linearIn(e: Expr, v: string): { a: Expr; b: Expr } | null {
  const a: Expr[] = [];
  const b: Expr[] = [];
  for (const t of expand(e)) {
    if (!has(t, v)) {
      b.push(t);
      continue;
    }
    const f = factorsOf(t);
    const own = f.items.filter((i) => has(i.base, v));
    if (own.length !== 1 || own[0].base.t !== "var" || own[0].power !== 1) return null;
    a.push(f.items.filter((i) => i !== own[0]).reduce<Expr>((x, i) => bin("*", x, i.power === 1 ? i.base : bin("^", i.base, constant(i.power))), constant(f.c)));
  }
  return a.length ? { a: total(a), b: total(b.length ? b : [constant(0)]) } : null;
}

/** Two equations with two unknowns. */
export function solveSystem(given: readonly Pair[]): Solved {
  let pairs = given;
  if (pairs.length !== 2) throw new NoWay("הכלי פותר מערכת של שתי משוואות. למערכת לינארית גדולה יותר יש את הכלי \"דירוג מטריצות ומערכות\"");
  const all = [...new Set(pairs.flatMap(([L, R]) => [...names(L), ...names(R)]))].sort();
  if (all.length !== 2) throw new NoWay("במערכת צריכים להיות בדיוק שני נעלמים");
  const [x, y] = all;
  const notes = new Notes();
  notes.say("המערכת", `\\begin{cases} ${pairs.map(eq).join(" \\\\ ")} \\end{cases}`);
  // 2ˣ·4ʸ = 32 and ln x + ln y = 2 are written first without powers and logarithms
  if (pairs.some(holdsPowers)) {
    const plain = notes.attempt(() => {
      const rows = pairs.map((p, i) => (holdsPowers(p) ? plainRow(p, i ? "שנייה" : "ראשונה", notes) : p));
      return rows.every((p): p is Pair => p !== null) ? rows : null;
    });
    if (plain) {
      pairs = plain;
      notes.say("המערכת בלי חזקות ולוגריתמים", `\\begin{cases} ${pairs.map(eq).join(" \\\\ ")} \\end{cases}`);
    } else {
      const twice = hidden(given, all, notes);
      if (twice) return twice;
    }
  }
  const zero = pairs.map(([L, R]) => bin("-", L, R));
  const holds = (a: number, b: number) => given.every(([L, R]) => close2(evaluate(L, { [x]: a, [y]: b }), evaluate(R, { [x]: a, [y]: b })));

  const rows = zero.map((e) => linear2(e, x));
  if (rows[0] && rows[1]) return linear(rows[0], rows[1]);

  // one unknown from one equation, into the other
  const ways = [0, 1].flatMap((i) => [y, x].map((v) => ({ i, v, line: linearIn(zero[i], v) }))).filter((w) => w.line);
  const rank = (w: (typeof ways)[number]) => (hasVariable(w.line!.a) ? 4 : Math.abs(Math.abs(evaluate(w.line!.a, {})) - 1) < 1e-12 ? 0 : 2) + (rows[w.i] ? 0 : 1);
  ways.sort((a, b) => rank(a) - rank(b));
  // x² + y² = 5, x² − y² = 3
  const removed = eliminate();
  if (removed) return removed;
  for (const w of ways) {
    const { a, b } = w.line!;
    const other = w.v === y ? x : y;
    const one = !hasVariable(a) ? evaluate(a, {}) : null;
    // (x + 1)(y − 1) = 0
    const [c, d] = one === null ? [0.7318, 2.4142].map((t) => -evaluate(b, { [other]: t }) / evaluate(a, { [other]: t })) : [0, 1];
    const factored = Math.abs(c - d) < 1e-9;
    const value = one !== null ? flat(scaled(-1 / one, b)) : factored ? constant(c) : divided(b, a);
    const mark = notes.steps.length;
    // dividing by a loses the points where a = 0 and b = 0
    const special = hasVariable(a) ? vanishing(a, b, other) : [];
    if (factored) {
      notes.say(`מוציאים גורם משותף במשוואה ה${w.i ? "שנייה" : "ראשונה"}`, product(w.v, c, value, flat(a)));
      notes.say("מכפלה שווה לאפס כשאחד הגורמים שווה לאפס, ולכן יש שני מקרים", `${w.v}=${tex(value)}\\ \\lor\\ ${tex(flat(a))}=0`);
      notes.tell(`**מקרה ראשון:** $${w.v}=${tex(value)}$`);
    } else notes.say(`מבודדים את $${w.v}$ מהמשוואה ה${w.i ? "שנייה" : "ראשונה"}`, `${w.v}=${tex(value)}`);
    if (special.length && !factored) notes.tell(`חילקנו ב-$${tex(flat(a))}$, ולכן את המקרה שבו הוא 0 בודקים בנפרד בסוף.`);
    const rest = pairs[1 - w.i];
    const put = rest.map((e) => substitute(e, w.v, value)) as Pair;
    notes.say("מציבים במשוואה האחרת", eq(put));
    try {
      const found = solveIt(put[0], put[1], other, notes);
      if (found === ALL) return finish([], `${w.v}=${tex(value)}`, "שתי המשוואות אומרות אותו דבר, ולכן יש אינסוף פתרונות");
      const answers = found.filter((r) => factored || !special.some((s) => close2(s.value, r.value))).map((r) => {
        const second = evaluate(value, { [other]: r.value });
        const s = back(second, value, other, r);
        notes.say(`מוצאים את $${w.v}$`, `${other}=${tex(r.expr)}:\\quad ${w.v}=${tex(substitute(value, other, r.expr))}${tex(substitute(value, other, r.expr)) === tex(s) ? "" : `=${tex(s)}`}`);
        return w.v === y ? ([r, { expr: s, value: second }] as const) : ([{ expr: s, value: second }, r] as const);
      });
      for (const r of special) {
        notes.tell(`**${factored ? "מקרה שני" : "המקרה הנפרד"}:** $${other}=${tex(r.expr)}$`);
        const line = rest.map((e) => substitute(e, other, r.expr)) as Pair;
        notes.say("מציבים במשוואה האחרת", eq(line));
        const more = solveIt(line[0], line[1], w.v, notes);
        if (more === ALL) throw new NoWay(`כש-${other} קבוע, כל ${w.v} מתאים, ולכן יש אינסוף פתרונות`);
        if (!more.length) notes.tell("אין כאן פתרון ממשי.");
        answers.push(...more.map((m) => (w.v === y ? ([r, m] as const) : ([m, r] as const))));
      }
      return finish(answers);
    } catch (e) {
      if (!(e instanceof NoWay)) throw e;
      notes.steps.length = mark;
    }
  }
  throw new NoWay("לא מצאתי דרך פשוטה לבודד נעלם באחת המשוואות");

  /** The other unknown, by the root itself when the number has no simple form. */
  function back(c: number, value: Expr, v: string, r: Root): Expr {
    const simple = constant(c);
    if (simple.t !== "num" || Number.isInteger(simple.v) || r.approx) return simple;
    return throughRoot(value, v, r.expr) ?? flat(substitute(value, v, r.expr));
  }

  function finish(answers: readonly (readonly [Root, Root])[], free?: string, why?: string): Solved {
    if (free) {
      notes.say(why!, free);
      return { steps: notes.steps, answer: free, verified: true };
    }
    const good = answers.filter(([a, b]) => holds(a.value, b.value)).sort((p, q) => p[0].value - q[0].value);
    // xy = 6 has also pairs of negative numbers, and ln x doesn't
    const outside = answers.filter(([a, b]) => given.flat().some((e) => !Number.isFinite(evaluate(e, { [x]: a.value, [y]: b.value }))));
    for (const [a, b] of outside) notes.aside("הזוג הזה לא בתחום ההגדרה של המערכת המקורית, ולכן הוא נפסל", `\\left(${tex(a.expr)},\\ ${tex(b.expr)}\\right)\\ \\times`);
    const lost = answers.length - good.length - outside.length;
    if (!good.length) {
      notes.tell("**למערכת אין פתרון.**");
      return { steps: notes.steps, answer: "אין פתרון", verified: !lost && !answers.some(([a, b]) => a.approx || b.approx), solutions: [] };
    }
    const approx = good.flat().some((r) => r.approx);
    const latex = good.map(([a, b]) => `\\left(${tex(a.expr)},\\ ${tex(b.expr)}\\right)`).join(",\\quad ");
    notes.say(`התשובה, כזוגות $(${x},${y})$`, `(${x},${y})${approx ? "\\approx " : "="}${latex}`);
    return { steps: notes.steps, answer: rounded(`(${x},${y})=${latex}`), verified: !lost, solutions: good.map(([a, b]) => ({ [x]: a, [y]: b })), note: approx ? "הפתרונות מקורבים." : undefined };
  }

  function linear(p: [number, number, number], q: [number, number, number]): Solved {
    const write = ([a, b, c]: readonly number[]) => `${tex(total([scaled(a, { t: "var", name: x }), scaled(b, { t: "var", name: y })]))}=${tex(constant(c))}`;
    const [P, Q] = [p, q].map((r) => { const w = whole([r[2], r[1], r[0]].map((c) => c)); return [w[2] ?? 0, w[1] ?? 0, w[0]] as [number, number, number]; });
    const tidy = `\\begin{cases} ${write(P)} \\\\ ${write(Q)} \\end{cases}`;
    if (tidy !== notes.steps[0].latex) notes.say("מסדרים: נעלמים באגף שמאל ומספרים בימין", tidy);
    const det = P[0] * Q[1] - P[1] * Q[0];
    // the unknown that needs smaller multipliers goes
    const col = [0, 1].filter((k) => P[k] && Q[k]).sort((a, b) => lcm(P[a], Q[a]) - lcm(P[b], Q[b]))[0];
    let first: Root;
    let known: 0 | 1;
    if (col === undefined) {
      // one of the equations has a single unknown
      const single = [P, Q].find((r) => (r[0] === 0) !== (r[1] === 0));
      if (!single || Math.abs(det) < 1e-12) return parallel(0);
      known = single[0] ? 0 : 1;
      const c = constant(single[2] / single[known]);
      first = { expr: c, value: evaluate(c, {}) };
      notes.say("באחת המשוואות יש נעלם אחד", `${[x, y][known]}=${tex(c)}`);
    } else {
      const m = lcm(P[col], Q[col]);
      let [k, l] = [m / P[col], m / Q[col]];
      if (k < 0) [k, l] = [-k, -l];
      const [A, B] = [P.map((c) => c * k), Q.map((c) => c * l)] as [number, number, number][];
      if (k !== 1 || Math.abs(l) !== 1) notes.say(`משווים את המקדמים של $${[x, y][col]}$`, `\\begin{cases} ${write(A)} \\\\ ${write(B.map((c) => c * Math.sign(l)))} \\end{cases}`);
      const diff = A.map((c, i) => c - B[i]);
      if (Math.abs(det) < 1e-12) {
        notes.say(l > 0 ? "מחסרים את המשוואות" : "מחברים את המשוואות", `0=${tex(constant(diff[2]))}`);
        return parallel(diff[2]);
      }
      known = (1 - col) as 0 | 1;
      notes.say(l > 0 ? "מחסרים את המשוואות" : "מחברים את המשוואות", write(diff));
      const c = constant(diff[2] / diff[known]);
      first = { expr: c, value: evaluate(c, {}) };
      notes.say("מוצאים את הנעלם הראשון", `${[x, y][known]}=${tex(c)}`);
    }
    const o = 1 - known;
    const row = Math.abs(P[o]) && (!Q[o] || Math.abs(P[o]) <= Math.abs(Q[o])) ? P : Q;
    const value = (row[2] - row[known] * first.value) / row[o];
    const second = constant(value);
    const line = substitute(total([scaled(row[0], { t: "var", name: x }), scaled(row[1], { t: "var", name: y })]), [x, y][known], first.expr);
    if (row[known]) notes.say("מציבים באחת המשוואות", `${tex(line)}=${tex(constant(row[2]))}\\ \\Rightarrow\\ ${[x, y][o]}=${tex(second)}`);
    else notes.say("מהמשוואה האחרת", `${[x, y][o]}=${tex(second)}`);
    const other: Root = { expr: second, value };
    return finish([known === 0 ? [first, other] : [other, first]]);

    function parallel(c: number): Solved {
      if (Math.abs(c) > 1e-12) return finish([]);
      const v = P[1] ? y : x;
      const i = P[1] ? 1 : 0;
      const e = total([constant(P[2] / P[i]), scaled(-P[1 - i] / P[i], { t: "var", name: i ? x : y })]);
      return finish([], `${v}=${tex(e)},\\quad ${i ? x : y}\\in\\mathbb{R}`, "המשוואות תלויות, ולכן יש אינסוף פתרונות");
    }
  }

  /** The sum or the difference has a single unknown. */
  function eliminate(): Solved | null {
    if (ways.some((w) => rank(w) < 2)) return null;
    for (const k of [1, -1]) {
      const sum = flat(bin("+", zero[0], scaled(k, zero[1])));
      const left = [...names(sum)];
      if (left.length !== 1) continue;
      const v = left[0];
      const o = v === x ? y : x;
      const p = toPoly(sum, v);
      if (!p) continue;
      const w = whole(p);
      notes.say(k > 0 ? "מחברים את המשוואות" : "מחסרים את המשוואות", `${tex(fromPoly([0, ...w.slice(1)], v))}=${tex(constant(-w[0]))}`);
      const found = solveIt(fromPoly([0, ...w.slice(1)], v), constant(-w[0]), v, notes);
      if (found === ALL) return null;
      const answers: [Root, Root][] = [];
      const squares = new Map<string, Root[]>();
      for (const r of found) {
        const put = zero.map((e) => flat(substitute(e, v, r.expr))).find((e) => names(e).size) ?? null;
        if (!put) continue;
        // ±a give the same equation
        const id = JSON.stringify(put);
        let others = squares.get(id);
        if (!others) {
          const pair = pairs.find(([L, R]) => has(L, o) || has(R, o))!.map((e) => substitute(e, v, r.expr)) as Pair;
          const q = toPoly(put, o);
          notes.say(`מציבים $${v}=${found.length > 1 && close(found[0].value, -found[found.length - 1].value) ? "\\pm " : ""}${tex(found.length > 1 && close(found[0].value, -found[found.length - 1].value) ? found[found.length - 1].expr : r.expr)}$`, q ? `${tex(fromPoly([0, ...whole(q).slice(1)], o))}=${tex(constant(-whole(q)[0]))}` : eq(pair));
          const s = q ? solveIt(fromPoly([0, ...whole(q).slice(1)], o), constant(-whole(q)[0]), o, notes) : solveIt(pair[0], pair[1], o, notes);
          others = s === ALL ? [] : s;
          squares.set(id, others);
        }
        for (const s of others) answers.push(v === x ? [r, s] : [s, r]);
      }
      return finish(answers);
    }
    return null;
  }
}
/** (v − c)·a = 0 */
function product(v: string, c: number, value: Expr, a: Expr): string {
  const wrap = (e: Expr) => (e.t === "var" ? e.name : `\\left(${tex(e)}\\right)`);
  const own: Expr = c ? flat(bin("-", { t: "var", name: v }, value)) : { t: "var", name: v };
  return `${(a.t === "var" ? [a, own] : [own, a]).map(wrap).join("")}=0`;
}
/** Where both a and b are 0. */
function vanishing(a: Expr, b: Expr, v: string): Root[] {
  try {
    const roots = solveIt(a, constant(0), v, new Notes());
    return roots === ALL ? [] : roots.filter((r) => Math.abs(evaluate(b, { [v]: r.value })) < 1e-9);
  } catch (e) {
    if (e instanceof NoWay) return [];
    throw e;
  }
}
const close2 = (a: number, b: number) => Math.abs(a - b) < 1e-6 * (1 + Math.abs(a) + Math.abs(b));
const lcm = (a: number, b: number) => Math.abs(a * b) / (gcd(a, b) || 1);

/** ax + by = c */
function linear2(e: Expr, x: string): [number, number, number] | null {
  const out: [number, number, number] = [0, 0, 0];
  for (const t of termsOf(e).flatMap(expand)) {
    const f = factorsOf(t);
    if (!f.items.length) out[2] -= f.c;
    else if (f.items.length === 1 && f.items[0].power === 1 && f.items[0].base.t === "var") out[f.items[0].base.name === x ? 0 : 1] += f.c;
    else return null;
  }
  return out.every((c) => fraction(c)) ? out : null;
}

/** −b/a, where the sign goes to the numerator: (x² + 2)/x and not (−x² − 2)/(−x). */
function divided(b: Expr, a: Expr): Expr {
  const turn = factorsOf(a).c < 0;
  return bin("/", flat(turn ? b : { t: "neg", a: b }), flat(turn ? { t: "neg", a } : a));
}

/** y + 1 for y = (−1 + √(1 + 4e²))/2 is (1 + √(1 + 4e²))/2. */
function throughRoot(value: Expr, v: string, root: Expr): Expr | null {
  const p = toPoly(value, v);
  const [S, more] = parts(root, (x) => x.t === "call" && x.fn === "sqrt");
  if (!p || p.length !== 2 || !S || more) return null;
  const at = (k: number) => p[0] + p[1] * evaluate(replacePart(root, S, num(k)), {});
  const [a, b] = [fraction(at(0)), fraction(at(1) - at(0))];
  if (!a || !b) return null;
  const d = lcm(a[1], b[1]);
  // 7 stands for the inside of the root, and is replaced after the fraction is written
  return replacePart(surd((a[0] * d) / a[1], (b[0] * d) / b[1], 7, d), { t: "call", fn: "sqrt", args: [num(7)] }, S);
}

/** 2ˣ + 3ʸ = 17: each unknown is only inside one power, so the powers are the unknowns. */
function hidden(pairs: readonly Pair[], names2: readonly string[], notes: Notes): Solved | null {
  const zero = pairs.map(([L, R]) => bin("-", L, R));
  const letters = names2.includes("u") || names2.includes("w") ? ["a", "b"] : ["u", "w"];
  const units: Expr[] = [];
  let plain = zero;
  for (const [i, v] of names2.entries()) {
    const own = parts(bin("+", zero[0], zero[1]), (x) => (isPower(x) || (x.t === "call" && /^(ln|lg|log|sqrt)$/.test(x.fn))) && has(x, v));
    const [unit] = own.sort((a, b) => Math.abs(Math.log(evaluate(a, { [v]: 1.3 }))) - Math.abs(Math.log(evaluate(b, { [v]: 1.3 }))));
    if (!unit || names(unit).size > 1) return null;
    // 4ˣ is (2ˣ)²
    for (const x of own) {
      let k = 1;
      if (x !== unit) {
        if (!isPower(x) || !isPower(unit) || names(x).size > 1) return null;
        const rate = (t: number) => (evaluate(exponentOf(x), { [v]: t }) * Math.log(evaluate(baseOf(x), {}))) / (evaluate(exponentOf(unit), { [v]: t }) * Math.log(evaluate(baseOf(unit), {})));
        k = Math.round(rate(1.3));
        if (Math.abs(rate(1.3) - k) > 1e-9 || Math.abs(rate(2.7) - k) > 1e-9 || !k) return null;
      }
      const letter: Expr = { t: "var", name: letters[i] };
      plain = plain.map((e) => replacePart(e, x, k === 1 ? letter : bin("^", letter, num(k))));
    }
    if (plain.some((e) => has(e, v))) return null;
    units.push(unit);
  }
  const sides = plain.map((e): Pair => {
    const all = termsOf(flat(e));
    const free = all.filter((t) => !hasVariable(t));
    return [total(all.filter(hasVariable)), flat({ t: "neg", a: total(free.length ? free : [num(0)]) })];
  });
  notes.say(`מציבים $${letters[0]}=${tex(units[0])}$, $${letters[1]}=${tex(units[1])}$`, `\\begin{cases} ${sides.map(eq).join(" \\\\ ")} \\end{cases}`);
  let inner: Solved;
  try {
    inner = solveSystem(sides);
  } catch (e) {
    if (e instanceof NoWay) return null;
    throw e;
  }
  if (!inner.solutions || !inner.verified) return null;
  notes.steps.push(...inner.steps.slice(1));
  const answers: Record<string, Root>[] = [];
  for (const s of inner.solutions) {
    const bad = units.findIndex((u, i) => (isPower(u) && s[letters[i]].value <= 0) || (u.t === "call" && u.fn === "sqrt" && s[letters[i]].value < 0));
    if (bad >= 0) {
      notes.aside(`$${tex(units[bad])}$ לא יכול להיות ${isPower(units[bad]) ? "אפס או שלילי" : "שלילי"}, ולכן הזוג הזה נפסל`, `${letters[bad]}=${tex(s[letters[bad]].expr)}\\ \\times`);
      continue;
    }
    const roots = units.map((u, i) => {
      notes.say(`חוזרים מ-$${letters[i]}$ ל-$${names2[i]}$`, `${tex(u)}=${tex(s[letters[i]].expr)}`);
      return solveIt(u, s[letters[i]].expr, names2[i], notes);
    });
    if (roots.some((r) => r === ALL)) return null;
    for (const a of roots[0] as Root[]) for (const b of roots[1] as Root[]) answers.push({ [names2[0]]: a, [names2[1]]: b });
  }
  const [x, y] = names2;
  if (!answers.length) {
    notes.tell("**למערכת אין פתרון.**");
    return { steps: notes.steps, answer: "אין פתרון", verified: true, solutions: [] };
  }
  const fits = answers.every((s) => pairs.every(([L, R]) => close2(evaluate(L, { [x]: s[x].value, [y]: s[y].value }), evaluate(R, { [x]: s[x].value, [y]: s[y].value }))));
  const approx = answers.some((s) => s[x].approx || s[y].approx);
  const latex = answers.map((s) => `\\left(${tex(s[x].expr)},\\ ${tex(s[y].expr)}\\right)`).join(",\\quad ");
  notes.say(`התשובה, כזוגות $(${x},${y})$`, `(${x},${y})${approx ? "\\approx " : "="}${latex}`);
  return { steps: notes.steps, answer: rounded(`(${x},${y})=${latex}`), verified: fits, solutions: answers };
}
