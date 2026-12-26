import type { Answer } from "../draw/answers";
import { bestLine, determinantByExpansion, type Step, type Worked } from "./answers";
import { setting, type El, type Setting } from "./cases";
import { discriminant, spectrum } from "./eigen";
import { numberOf } from "./eigenQuestions";
import { combination, compound, div, evaluate, Q, rat, realRoots, rootsOf, same, sub, surds, times1, toNumber, type Field, type Frac, type Poly, type Rat } from "./field";
import { determinant, equal, identity, matrixTex, multiply, rankOf, transpose, vectorTex, type Matrix } from "./matrix";
import { orthogonalDiagonalization, rootTex } from "./orthogonal";
import { plainMath, readValue, unknownsOf } from "./read";

/** Quadratic forms: the matrix, the sign (Sylvester's criterion), completing squares and the principal axes. */

type F_ = Field<El>;
export interface Form { s: Setting; names: string[]; M: El[][] }

/** x² + 4xy + ky² → its symmetric matrix. The coefficients are exact, and may have one parameter. */
export function readForm(source: string): Form {
  const text = plainMath(source.replace(/^\s*[qQf]\s*(?:(?:\\left)?\([^()=]*\))?\s*=/, ""));
  const names = unknownsOf([text]);
  if (!names.length) throw new Error("כותבים תבנית ריבועית במשתנים x, y, z, w, למשל x^2+4xy+y^2");
  if (names.length > 4) throw new Error("הכלי מתאים לעד 4 משתנים");
  const s = setting("R", [text], names);
  const { F } = s;
  const at = (point: readonly El[]) => readValue(F, text, { ...s.letters, ...Object.fromEntries(names.map((n, i) => [n, point[i]])) }) as El;
  const unit = (list: Record<number, bigint>) => names.map((_, i) => F.int(list[i] ?? 0n));
  const half = F.inv(F.int(2n));
  const M = names.map((_, i) => names.map((_, j) => (i === j ? at(unit({ [i]: 1n })) : F.mul(half, sub(F, sub(F, at(unit({ [i]: 1n, [j]: 1n })), at(unit({ [i]: 1n }))), at(unit({ [j]: 1n })))))));
  const spots = [names.map((_, i) => F.int(BigInt(2 + 3 * i))), names.map((_, i) => F.int(BigInt(5 - 4 * i))), names.map(() => F.zero)];
  if (spots.some((p) => !same(F, at(p), value(F, M, p)))) throw new Error("זו לא תבנית ריבועית: כל המחוברים צריכים להיות ממעלה שנייה, כמו x^2 או xy");
  if (M.every((row) => row.every(F.isZero))) throw new Error("התבנית היא 0");
  return { s, names, M };
}
const value = (F: F_, M: Matrix<El>, v: readonly El[]): El => M.reduce<El>((t, row, i) => row.reduce<El>((u, x, j) => F.add(u, F.mul(x, F.mul(v[i], v[j]))), t), F.zero);
export const formTex = (F: F_, M: Matrix<El>, names: readonly string[]) => {
  const ks: El[] = [];
  const ts: string[] = [];
  const sup = (n: string) => `${n}^{2}`;
  names.forEach((a, i) => { ks.push(M[i][i]); ts.push(sup(a)); });
  names.forEach((a, i) => names.slice(i + 1).forEach((b, k) => { ks.push(F.mul(F.int(2n), M[i][i + 1 + k])); ts.push(a + b); }));
  return combination(F, ks, ts);
};
export const nice = (names: readonly string[]) => names.map((n) => n.replace(/_(\d)/, "_{$1}"));
const head = (names: readonly string[]) => `q(${names.join(", ")})`;

// ---------- the sign ----------

type Kind = "positive" | "negative" | "indefinite" | "semipositive" | "seminegative";
export const KINDS: Record<Kind, string> = { positive: "חיובית לחלוטין", negative: "שלילית לחלוטין", indefinite: "לא מוגדרת (מקבלת גם ערכים חיוביים וגם שליליים)", semipositive: "חיובית למחצה, אבל לא לחלוטין", seminegative: "שלילית למחצה, אבל לא לחלוטין" };
const kindOf = (p: number, m: number, n: number): Kind => (p && m ? "indefinite" : p ? (p === n ? "positive" : "semipositive") : m === n ? "negative" : "seminegative");
const minors = (F: F_, M: Matrix<El>) => M.map((_, k) => determinant(F, M.slice(0, k + 1).map((row) => row.slice(0, k + 1))));
const sign = (x: Rat) => (x.n > 0n ? 1 : x.n < 0n ? -1 : 0);

/** q = Σ c·ℓ², by completing squares. Each ℓ is a list of coefficients. */
export interface Square { c: Rat; l: Rat[] }
export function squares(M: Matrix<Rat>, names: readonly string[]): { list: Square[]; steps: Step[] } {
  let rest = M.map((row) => [...row]);
  const list: Square[] = [];
  const steps: Step[] = [];
  const lin = (l: readonly Rat[]) => combination(Q, l, names);
  const less = (c: Rat, l: readonly Rat[]) => { rest = rest.map((row, i) => row.map((x, j) => sub(Q, x, Q.mul(c, Q.mul(l[i], l[j]))))); };
  const one = ({ c, l }: Square) => { const t = lin(l); return times1(Q.tex(c), compound(t) ? `\\left(${t}\\right)^{2}` : /^[a-z](_\{\d\})?$/.test(t) ? `${t}^{2}` : `\\left(${t}\\right)^{2}`); };
  const sum = () => { const parts = list.map(one); const left = rest.some((row) => row.some((x) => x.n)) ? formTex(Q, rest, names) : ""; return [...parts, ...(left ? [left] : [])].map((t, i) => (i && !t.startsWith("-") ? `+${t}` : t)).join(""); };
  while (rest.some((row) => row.some((x) => x.n))) {
    // a variable whose square is there; one with a small coefficient first
    const free = names.map((_, i) => i).filter((i) => rest[i][i].n).sort((a, b) => Math.abs(toNumber(rest[a][a]) ** 2 - 1) - Math.abs(toNumber(rest[b][b]) ** 2 - 1) || a - b);
    const i = free.find((k) => Math.abs(toNumber(rest[k][k])) === 1) ?? free.sort((a, b) => a - b)[0];
    if (i !== undefined) {
      const c = rest[i][i];
      const l = rest[i].map((x) => div(Q, x, c));
      const alone = l.every((x, j) => j === i || !x.n);
      list.push({ c, l });
      less(c, l);
      steps.push({ latex: `q = ${sum()}`, why: alone ? `$${names[i]}$ מופיע רק בריבוע, ואין מה להשלים` : `אוספים את כל המחוברים עם $${names[i]}$, ומשלימים לריבוע: $${one({ c, l })}$. את מה שנוסף מחסירים` });
      continue;
    }
    // only products are left: xy = ((x+y)² − (x−y)²)/4
    const a = names.findIndex((_, k) => rest[k].some((x) => x.n));
    const b = rest[a].findIndex((x) => x.n);
    const k = rest[a][b];
    const U = rest[b].map((x) => div(Q, x, k)); // x + L₂/k
    const W = rest[a].map((x) => div(Q, x, k)); // y + L₁/k
    const half = Q.mul(k, rat(1n, 2n));
    const [plus, minus] = [U.map((x, j) => Q.add(x, W[j])), U.map((x, j) => sub(Q, x, W[j]))];
    list.push({ c: half, l: plus }, { c: Q.neg(half), l: minus });
    less(half, plus);
    less(Q.neg(half), minus);
    const [u, w] = [lin(U), lin(W)];
    steps.push({ latex: `q = ${sum()}`, why: `אין ריבועים, רק מכפלות. משתמשים ב-$uv = \\frac{1}{4}\\left(u+v\\right)^{2}-\\frac{1}{4}\\left(u-v\\right)^{2}$ עם $u = ${u}$ ו-$v = ${w}$` });
  }
  return { list, steps };
}
const count = (list: readonly Square[]) => ({ p: list.filter((q) => sign(q.c) > 0).length, m: list.filter((q) => sign(q.c) < 0).length });

/** The roots of the polynomials on the line, from left to right, with a way to write them. */
function marks(polys: readonly Poly<Rat>[]): { x: number; tex: string; exact: Rat | null }[] {
  const out: { x: number; tex: string; exact: Rat | null }[] = [];
  const add = (x: number, tex: string, exact: Rat | null = null) => { if (!out.some((o) => Math.abs(o.x - x) < 1e-7)) out.push({ x, tex, exact }); };
  for (const p of polys) {
    if (p.length < 2) continue;
    const { roots, rest } = rootsOf(Q, p);
    roots.forEach((v) => add(toNumber(v), Q.tex(v), v));
    if (rest.length === 3) {
      const { d, k } = discriminant(rest);
      if (d > 0n) for (const e of [-1n, 1n]) { const v = { a: div(Q, Q.neg(rest[1]), rat(2n)), b: div(Q, Q.mul(k, rat(e)), rat(2n)) }; const F = surds(d); add(numberOf(F as F_, v), F.tex(v)); }
    } else if (rest.length > 3) realRoots(rest).forEach((x) => add(x, `${Number(x.toFixed(3))}`));
  }
  return out.sort((a, b) => a.x - b.x);
}
/** Where all the conditions hold, as k < 1 or −2 < k < 2. */
function where(letter: string, ms: ReturnType<typeof marks>, holds: (x: Rat) => boolean): string[] {
  const edges = [null, ...ms, null];
  const out: { from: (typeof ms)[number] | null; to: (typeof ms)[number] | null }[] = [];
  for (let i = 0; i + 1 < edges.length; i++) {
    const [a, b] = [edges[i], edges[i + 1]];
    const mid = a && b ? (a.x + b.x) / 2 : a ? a.x + 1 : b ? b.x - 1 : 0;
    if (!holds(rat(BigInt(Math.round(mid * 1e9)), 10n ** 9n))) continue;
    const last = out[out.length - 1];
    if (last && a && last.to === a && a.exact && holds(a.exact)) last.to = b;
    else out.push({ from: a, to: b });
  }
  return out.map(({ from, to }) => (from && to ? `${from.tex} < ${letter} < ${to.tex}` : from ? `${letter} > ${from.tex}` : to ? `${letter} < ${to.tex}` : ""));
}

export function classify({ s, names, M }: Form): Worked {
  const { F } = s;
  const show = nice(names);
  const n = names.length;
  const q = `${head(show)} = ${formTex(F, M, show)}`;
  const steps: Step[] = [
    { latex: `${q}\\quad\\longrightarrow\\quad A = ${matrixTex(F, M)}`, why: "המטריצה הסימטרית של התבנית: על האלכסון המקדמים של הריבועים, ובכל מקום אחר **חצי** מהמקדם של המכפלה. כך $q(v)=v^TAv$" },
  ];
  const answers: Answer[] = [{ id: "matrix", title: "המטריצה המייצגת", question: `רשום את המטריצה הסימטרית של $${q}$.`, answer: `$$A = ${matrixTex(F, M)}$$`, verified: true }];
  const ds = minors(F, M);
  steps.push({ text: "קריטריון סילבסטר: מחשבים את המינורים הראשיים המובילים $\\Delta_1,\\Delta_2,\\dots$ (הדטרמיננטות מהפינה השמאלית העליונה). אם כולם חיוביים, התבנית חיובית לחלוטין. אם הסימנים מתחלפים $-,+,-,\\dots$, היא שלילית לחלוטין." });
  ds.forEach((d, k) => {
    const B = M.slice(0, k + 1).map((row) => row.slice(0, k + 1));
    if (k < 2) steps.push(...determinantByExpansion(F, B, bestLine(F, B), `\\Delta_{${k + 1}}`).map((x) => ({ latex: x.latex })));
    else steps.push({ latex: `\\Delta_{${k + 1}} = ${matrixTex(F, B, [], "||")} = ${F.tex(d, true)}` });
  });
  const question = `קבע את הסימן של $${q}$.`;
  if (!s.letter) {
    const signs = ds.map((d) => sign(d as Rat));
    const { list, steps: more } = squares(M as Rat[][], show);
    const { p, m } = count(list);
    const kind = kindOf(p, m, n);
    let because: string;
    if (signs.every((x) => x > 0)) because = "כל המינורים המובילים חיוביים";
    else if (signs.every((x, i) => x === (i % 2 ? 1 : -1))) because = "הסימנים של המינורים מתחלפים ומתחילים בשלילי";
    else if (signs[n - 1]) because = "$\\det A\\ne0$, והמינורים לא מתאימים לאף אחת משתי האפשרויות";
    else {
      because = `$\\det A=0$, ולכן התבנית לא מוגדרת לחלוטין. המינורים המובילים לא מכריעים לבד, ומשלימים לריבועים: $q = ${list.map(({ c, l }, i) => { const t = combination(Q, l, show); const u = times1(Q.tex(c), `\\left(${t}\\right)^{2}`); return i && !u.startsWith("-") ? `+${u}` : u; }).join("")}$`;
      steps.push(...more);
    }
    const text = `התבנית ${KINDS[kind]}: ${because}.`;
    steps.push({ text });
    answers.push(
      { id: "sign", title: "הסימן של התבנית", question, answer: text, verified: agrees(M as Rat[][], kind) },
      { id: "signature", title: "הדרגה והסיגנטורה", question: "מצא את הדרגה ואת הסיגנטורה של התבנית.", answer: `$\\operatorname{rank} = ${p + m},\\quad (p, q) = (${p}, ${m})$\nמשפט ההתמדה: בכל הצגה כסכום ריבועים מספר המקדמים החיוביים הוא $${p}$ ומספר השליליים $${m}$.`, verified: rankOf(Q, M as Rat[][]) === p + m },
    );
    return { steps, answers };
  }
  const k = s.letter;
  const polys = ds.map((d) => (d as Frac<Rat>).n);
  const below = ds.map((d) => (d as Frac<Rat>).d);
  const ms = marks([...polys, ...below]);
  const at = (i: number, x: Rat) => { const e = evaluate(Q, below[i], x); return e.n ? sign(div(Q, evaluate(Q, polys[i], x), e)) : 0; };
  const cases: [string, Kind, (x: Rat) => boolean][] = [
    ["חיובית לחלוטין", "positive", (x) => ds.every((_, i) => at(i, x) > 0)],
    ["שלילית לחלוטין", "negative", (x) => ds.every((_, i) => at(i, x) === (i % 2 ? 1 : -1))],
  ];
  for (const [title, id, holds] of cases) {
    const found = where(k, ms, holds);
    const conditions = ds.map((d, i) => `${F.tex(d, true)} ${id === "positive" || i % 2 ? ">" : "<"} 0`).join(",\\quad ");
    const text = !found.length ? `אין ערך של $${k}$ שעבורו התבנית ${title}.` : found[0] === "" ? `התבנית ${title} לכל $${k}$.` : `$${found.join("$ או $")}$`;
    steps.push({ latex: conditions, why: `התנאים לכך שהתבנית ${title}` }, { text: found.length && found[0] ? `פותרים את כל האי-שוויונות יחד: ${text}` : text });
    const samples = [-7, -3, -2, -1, 0, 1, 2, 3, 5, 9].map((x) => rat(BigInt(x) * 100n + 37n, 100n));
    answers.push({ id, title: `מתי התבנית ${title}?`, question: `לאילו ערכים של $${k}$ התבנית $${q}$ ${title}?`, answer: text, verified: samples.every((x) => holds(x) === (signatureKind(M.map((row) => row.map((e) => div(Q, evaluate(Q, (e as Frac<Rat>).n, x), evaluate(Q, (e as Frac<Rat>).d, x)))), n) === id)) });
  }
  // the edges, where the determinant is 0
  const edges = ms.filter((x) => x.exact && !evaluate(Q, polys[n - 1], x.exact).n && below.every((d) => evaluate(Q, d, x.exact!).n));
  if (edges.length) {
    const lines = edges.map((x) => `כאשר $${k} = ${x.tex}$: התבנית ${KINDS[signatureKind(M.map((row) => row.map((e) => div(Q, evaluate(Q, (e as Frac<Rat>).n, x.exact!), evaluate(Q, (e as Frac<Rat>).d, x.exact!)))), n)]}.`);
    steps.push({ text: `בערכים שבהם $\\det A = 0$ בודקים בנפרד. ${lines.join(" ")}` });
    answers.push({ id: "edges", title: "הערכים שבהם הדטרמיננטה 0", question: `מה הסימן של התבנית כאשר $\\det A = 0$?`, answer: lines.join("\n") });
  }
  return { steps, answers };
}
const signatureKind = (M: Matrix<Rat>, n: number): Kind => { const { p, m } = count(squares(M, Array.from({ length: n }, (_, i) => `x_{${i + 1}}`)).list); return kindOf(p, m, n); };
/** The values on many vectors agree with the kind. */
function agrees(M: Matrix<Rat>, kind: Kind): boolean {
  const n = M.length;
  const N = M.map((row) => row.map(toNumber));
  let [up, down] = [false, false];
  for (let i = 1; i < 4000; i++) {
    const v = Array.from({ length: n }, (_, k) => Math.cos(i * [1, 1.618, 2.414, 3.303][k] + k));
    const x = N.reduce((s, row, a) => s + v[a] * row.reduce((t, y, b) => t + y * v[b], 0), 0);
    if (x > 1e-6) up = true;
    if (x < -1e-6) down = true;
  }
  return kind === "indefinite" ? up && down : kind.endsWith("positive") ? up && !down : down && !up;
}

// ---------- completing squares ----------

export function completing({ s, names, M }: Form): Worked {
  if (s.letter) throw new Error("כאן אפשר להכניס רק מספרים. פרמטר אפשרי בשאלה על הסימן של התבנית");
  const show = nice(names);
  const n = names.length;
  const { list, steps } = squares(M as Rat[][], show);
  const { p, m } = count(list);
  const sum = list.reduce<Rat[][]>((T, { c, l }) => T.map((row, i) => row.map((x, j) => Q.add(x, Q.mul(c, Q.mul(l[i], l[j]))))), M.map((row) => row.map(() => Q.zero)));
  const verified = equal(Q, sum, M as Rat[][]);
  // new coordinates: the ℓ's, and unit vectors for what is missing
  const rows = list.map((x) => x.l);
  for (const e of identity(Q, n)) if (rows.length < n && rankOf(Q, [...rows, e]) > rows.length) rows.push(e);
  const inverse = invert(rows);
  const D = identity(Q, n).map((row, i) => row.map((x, j) => (i === j && list[i] ? list[i].c : i === j ? Q.zero : x)));
  const u = rows.map((_, i) => `u_{${i + 1}}`);
  const diagonal = combination(Q, list.map((x) => x.c), list.map((_, i) => `u_{${i + 1}}^{2}`));
  const kind = kindOf(p, m, n);
  const canonical = [...Array<string>(p).fill("+"), ...Array<string>(m).fill("-")].map((t, i) => `${i || t === "-" ? t : ""}w_{${i + 1}}^{2}`).join("");
  const good = verified && equal(Q, multiply(Q, multiply(Q, transpose(inverse), M as Rat[][]), inverse), D);
  return {
    steps: [
      { latex: `q = ${formTex(Q, M as Rat[][], show)}`, why: "התבנית" }, ...steps,
      { latex: rows.map((l, i) => `${u[i]} = ${combination(Q, l, show)}`).join(",\\quad "), why: `מסמנים את הביטויים שבסוגריים כמשתנים חדשים${list.length < n ? ". הוספנו משתנה כדי שההחלפה תהיה הפיכה" : ""}` },
      { latex: `q = ${diagonal}`, why: "התבנית בצורה אלכסונית" },
      { latex: `P = ${matrixTex(Q, inverse)},\\quad P^TAP = ${matrixTex(Q, D)}`, why: "מבודדים את המשתנים המקוריים: $v = Pu$. העמודות של $P$ הן הבסיס המלכסן, ו-$A$ חופפת לאלכסונית" },
      { text: `מספר המקדמים החיוביים הוא $${p}$ ומספר השליליים $${m}$, ולכן הסיגנטורה היא $(${p}, ${m})$ והתבנית ${KINDS[kind]}.` },
    ],
    answers: [
      { id: "squares", title: "סכום של ריבועים", question: `הצג את $${head(show)} = ${formTex(Q, M as Rat[][], show)}$ כסכום של ריבועים.`, answer: `$${steps[steps.length - 1].latex}$`, verified },
      { id: "P", title: "החלפת המשתנים", question: "מצא $P$ הפיכה כך ש-$P^TAP$ אלכסונית.", answer: `$$P = ${matrixTex(Q, inverse)},\\quad P^TAP = ${matrixTex(Q, D)}$$`, verified: good },
      { id: "signature", title: "הסיגנטורה והצורה הקנונית", question: "מצא את הסיגנטורה ואת הצורה הקנונית מעל $\\mathbb{R}$.", answer: `$(p, q) = (${p}, ${m})$, והצורה הקנונית היא $${canonical}$. התבנית ${KINDS[kind]}.`, verified: agrees(M as Rat[][], kind) },
    ],
  };
}
function invert(M: Matrix<Rat>): Rat[][] {
  const n = M.length;
  const d = determinant(Q, M);
  return M.map((_, i) => M.map((_, j) => {
    const small = M.filter((_, a) => a !== j).map((row) => row.filter((_, b) => b !== i));
    const c = n === 1 ? Q.one : determinant(Q, small);
    return div(Q, (i + j) % 2 ? Q.neg(c) : c, d);
  }));
}

// ---------- the principal axes ----------

export function axes({ s, names, M }: Form, level: string): Worked {
  if (s.letter) throw new Error("כאן אפשר להכניס רק מספרים. פרמטר אפשרי בשאלה על הסימן של התבנית");
  const show = nice(names);
  const n = names.length;
  const { steps, answers } = orthogonalDiagonalization(M);
  const sp = spectrum(Q, M);
  const F = sp.F;
  const all = sp.values.flatMap((v) => v.space.map(() => v.x as El));
  const u = all.map((_, i) => `u_{${i + 1}}`);
  const diagonal = combination(F, all, u.map((x) => `${x}^{2}`));
  const numbers = all.map((x) => numberOf(F, x));
  const [lo, hi] = [sp.values[0], sp.values[sp.values.length - 1]];
  const out: Step[] = [
    { latex: `q = ${formTex(Q, M as Rat[][], show)}\\quad\\longrightarrow\\quad A = ${matrixTex(Q, M as Rat[][])}`, why: "מחוץ לאלכסון רושמים חצי מהמקדם של המכפלה" },
    ...steps,
    { latex: `v = Qu\\ \\Rightarrow\\ q = v^TAv = u^TDu = ${diagonal}`, why: "בצירים החדשים אין מכפלות מעורבות. הצירים הם הווקטורים העצמיים, והם מאונכים זה לזה" },
  ];
  const more: Answer[] = [
    { id: "form", title: "התבנית בצירים הראשיים", question: `לכסן אורתוגונלית את התבנית $${head(show)} = ${formTex(Q, M as Rat[][], show)}$.`, answer: `$q = ${diagonal}$` },
    { id: "extreme", title: "המקסימום והמינימום על כדור היחידה", question: `מצא את הערך הגדול ביותר והקטן ביותר של $q$ כאשר $${show.map((x) => `${x}^2`).join("+")} = 1$.`, answer: `המקסימום הוא $${F.tex(hi.x)}$ בכיוון $${vectorTex(F, hi.space[0])}$, והמינימום הוא $${F.tex(lo.x)}$ בכיוון $${vectorTex(F, lo.space[0])}$. אלה הערך העצמי הגדול והקטן.`, verified: extremes(M as Rat[][], Math.min(...numbers), Math.max(...numbers)) },
  ];
  out.push({ text: `על כדור היחידה $q = ${diagonal}$ עם $${u.map((x) => `${x}^2`).join("+")}=1$, ולכן $${F.tex(lo.x)}\\le q\\le ${F.tex(hi.x)}$.` });
  if (level.trim() && n >= 2 && n <= 3) {
    const c = readValue(Q, level) as Rat;
    const { name, half } = shape(F, all, numbers, c);
    out.push({ latex: `${diagonal} = ${Q.tex(c)}`, why: `המשוואה $q = ${Q.tex(c)}$ בצירים החדשים` }, { text: `קיבלנו: ${name}.${half ? ` ${half}` : ""}` });
    more.push({ id: "curve", title: n === 2 ? "איזו עקומה מתקבלת?" : "איזה משטח מתקבל?", question: `זהה את ${n === 2 ? "העקומה" : "המשטח"} $${formTex(Q, M as Rat[][], show)} = ${Q.tex(c)}$.`, answer: `${name}.${half ? `\n${half}` : ""}` });
  }
  return { steps: out, answers: [...more, ...answers] };
}
function extremes(M: Matrix<Rat>, lo: number, hi: number): boolean {
  const N = M.map((row) => row.map(toNumber));
  let [a, b] = [Infinity, -Infinity];
  for (let i = 1; i < 6000; i++) {
    const v = M.map((_, k) => Math.cos(i * [1, 1.618, 2.414, 3.303][k] + k));
    const d = v.reduce((s, x) => s + x * x, 0);
    if (d < 1e-6) continue;
    const x = N.reduce((s, row, p) => s + v[p] * row.reduce((t, y, q) => t + y * v[q], 0), 0) / d;
    [a, b] = [Math.min(a, x), Math.max(b, x)];
  }
  const room = 0.12 * (hi - lo) + 1e-9;
  return a >= lo - 1e-9 && b <= hi + 1e-9 && a - lo < room && hi - b < room;
}
/** What q = c is, by the signs of the eigenvalues. */
function shape(F: F_, all: readonly El[], numbers: readonly number[], c: Rat): { name: string; half: string } {
  const v = toNumber(c);
  const n = all.length;
  const s = v < 0 ? -1 : 1;
  const p = numbers.filter((x) => x * s > 1e-12).length;
  const m = numbers.filter((x) => x * s < -1e-12).length;
  const key = `${p}${m}`;
  const axis = (x: El) => { const t = F === (Q as F_) ? rootTex(div(Q, c, x as Rat)) : `\\sqrt{${F.tex(div(F, { a: c, b: Q.zero }, x))}}`; return t; };
  const half = () => { const list = all.filter((_, i) => numbers[i] * s > 1e-12).map((x) => `$${axis(x)}$`); return list.length > 1 ? `חצאי הצירים בכיוונים של הווקטורים העצמיים: ${list.join(", ")}.` : ""; };
  if (!v) {
    if (n === 2) return { name: { "11": "זוג ישרים שנחתכים בראשית", "20": "נקודה אחת, הראשית", "02": "נקודה אחת, הראשית" }[key] ?? "ישר אחד דרך הראשית", half: "" };
    return { name: { "30": "נקודה אחת, הראשית", "03": "נקודה אחת, הראשית", "21": "חרוט (אליפטי) שקודקודו בראשית", "12": "חרוט (אליפטי) שקודקודו בראשית", "11": "זוג מישורים שנחתכים בישר", "20": "ישר אחד", "02": "ישר אחד" }[key] ?? "מישור אחד", half: "" };
  }
  if (!p) return { name: "קבוצה ריקה, כי שני האגפים בסימן הפוך", half: "" };
  if (n === 2) return key === "20" ? { name: same(F, all[0], all[1]) ? "מעגל" : "אליפסה", half: half() } : key === "11" ? { name: "היפרבולה", half: `חצי המרחק בין הקודקודים הוא $${axis(all[numbers.findIndex((x) => x * s > 0)])}$, בכיוון של הווקטור העצמי עם $\\lambda = ${F.tex(all[numbers.findIndex((x) => x * s > 0)])}$.` } : { name: "זוג ישרים מקבילים", half: "" };
  return { name: { "30": new Set(numbers.map((x) => x.toFixed(9))).size === 1 ? "ספירה" : "אליפסואיד", "21": "היפרבולואיד חד-יריעתי", "12": "היפרבולואיד דו-יריעתי", "20": "גליל אליפטי", "11": "גליל היפרבולי" }[key] ?? "זוג מישורים מקבילים", half: key === "30" ? half() : "" };
}
