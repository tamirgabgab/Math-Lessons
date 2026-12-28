import { equalsTo, exact } from "../analysis/exact";
import { clean } from "../analysis/improper";
import { quad } from "../analysis/quadrature";
import { constant, fromPoly, toPoly } from "../analysis/poly";
import { cancel, simplify } from "../analysis/simplify";
import type { Answer } from "../draw/answers";
import { grid } from "../draw/grid";
import { decimal, nice } from "../draw/nice";
import { bin, evaluate, num, substitute, toNotebook as tex, variable, type Expr } from "../investigate/expr";
import { line, text, type Skeleton } from "../probability/shapes";
import { path } from "./chart";
import { between, checkRegion, innerOf, partialIntegral, sideAt, sideTex, swap, type Region, type Zone } from "./region";
import { evaluateText } from "./transform";

/* ---------- a table ---------- */

export interface JointTable {
  xs: number[];
  ys: number[];
  /** p[i][j] = P(X = xs[i], Y = ys[j]); null for the one cell that is left empty. */
  p: (number | null)[][];
  /** Write fractions rather than decimals. */
  fractions: boolean;
}

export function jointTable({ xs, ys, p: raw, fractions }: JointTable): { answers: Answer[]; picture: Skeleton[]; p: number[][]; cov: number; rho: number | null; independent: boolean } {
  if (new Set(xs).size !== xs.length || new Set(ys).size !== ys.length) throw new Error("כל ערך של X ושל Y צריך להופיע פעם אחת");
  const show = (v: number) => (fractions ? nice(v) : decimal(v)).latex;
  const square = (v: number) => (v < 0 || /frac/.test(show(v)) ? `\\left(${show(v)}\\right)^2` : `${show(v)}^2`);
  const eq = (v: number) => {
    const d = fractions ? nice(v) : decimal(v);
    return `${d.exact ? "=" : "\\approx "}${d.latex}`;
  };
  const plain = (v: number) => (fractions ? evaluateText(v) : String(Number(v.toFixed(4))));
  const given = raw.flat().filter((v): v is number => v !== null);
  const missing = raw.flat().length - given.length;
  if (missing > 1) throw new Error("אפשר להשאיר תא ריק אחד לכל היותר, והוא יושלם כך שהסכום יהיה 1");
  const filled = 1 - given.reduce((s, v) => s + v, 0);
  if (given.some((v) => v < 0) || (missing && filled < -1e-9)) throw new Error("הסתברות לא יכולה להיות שלילית, והסכום לא יכול לעבור 1");
  if (!missing && Math.abs(filled) > 1e-6) throw new Error(`סכום ההסתברויות הוא ${plain(1 - filled)} ולא 1`);
  const p = raw.map((r) => r.map((v) => v ?? Math.max(0, filled)));
  const px = p.map((r) => r.reduce((s, v) => s + v, 0));
  const py = ys.map((_, j) => p.reduce((s, r) => s + r[j], 0));
  const mean = (v: number[], q: number[], k = 1) => v.reduce((s, x, i) => s + x ** k * q[i], 0);
  const [ex, ey] = [mean(xs, px), mean(ys, py)];
  const [vx, vy] = [mean(xs, px, 2) - ex * ex, mean(ys, py, 2) - ey * ey];
  const exy = p.reduce((s, r, i) => s + r.reduce((t, v, j) => t + xs[i] * ys[j] * v, 0), 0);
  const cov = clean(exy - ex * ey);
  const rho = vx > 1e-12 && vy > 1e-12 ? cov / Math.sqrt(vx * vy) : null;
  let bad: [number, number] | null = null;
  p.forEach((r, i) => r.forEach((v, j) => {
    if (!bad && Math.abs(v - px[i] * py[j]) > 1e-9) bad = [i, j];
  }));
  const law = (name: string, v: number[], q: number[]) => v.map((x, i) => `$P(${name}=${show(x)})${eq(q[i])}$`).join(", ");
  const moments = (name: string, v: number[], q: number[], m: number, s: number) => `$E(${name})=${v.map((x, i) => `${x < 0 && i ? `(${show(x)})` : show(x)} \\cdot ${show(q[i])}`).join("+")}${eq(m)}$\n$V(${name})=E(${name}^2)-E^2(${name})=${show(mean(v, q, 2))}-${square(m)}${eq(clean(s))}$`;
  const cells = p.flatMap((r, i) => r.map((v, j) => ({ v, x: xs[i], y: ys[j] }))).filter((c) => c.v > 0 && c.x !== 0 && c.y !== 0);
  const condition = (name: string, other: string, v: number[], q: number[], w: number[], at: (i: number, j: number) => number) =>
    v.map((x, i) => (q[i] < 1e-12 ? null : `$${name}=${show(x)}$: ${w.map((y, j) => `$P(${other}=${show(y)}\\mid ${name}=${show(x)})${eq(at(i, j) / q[i])}$`).join(", ")}\n$E(${other}\\mid ${name}=${show(x)})${eq(clean(w.reduce((s, y, j) => s + (y * at(i, j)) / q[i], 0)))}$`)).filter(Boolean).join("\n");
  /** E(other | name) as a random variable, and what it says about the mean and the variance of the other one. */
  const whole = (name: string, other: string, v: number[], q: number[], w: number[], at: (i: number, j: number) => number, m: number, s: number): Answer[] => {
    const rows = v.flatMap((x, i) => {
      if (q[i] < 1e-12) return [];
      const law = w.map((_, j) => at(i, j) / q[i]);
      const [e, e2] = [clean(mean(w, law)), clean(mean(w, law, 2))];
      return [{ x: `${name}=${show(x)}`, q: q[i], e, e2, s: clean(e2 - e * e) }];
    });
    const [E, S] = [`E(${other}\\mid ${name})`, `V(${other}\\mid ${name})`];
    const [within, among] = [clean(rows.reduce((t, r) => t + r.s * r.q, 0)), clean(rows.reduce((t, r) => t + r.e ** 2 * r.q, 0) - m * m)];
    const sum = (f: (r: (typeof rows)[number]) => string) => rows.map((r) => `${f(r)} \\cdot ${show(r.q)}`).join("+");
    const par = (x: number) => (x < 0 ? `\\left(${show(x)}\\right)` : show(x));
    return [
      { id: `mean-of-${other}`, title: `E(${other}|${name}) ונוסחת התוחלת השלמה`, question: `מצא את ההתפלגות של $${E}$, וחשב בעזרתה את $E(${other})$.`, answer: `$${E}$ הוא משתנה מקרי, כי הוא תלוי בערך ש-$${name}$ קיבל:\n${rows.map((r) => `כש-$${r.x}$, בהסתברות $${show(r.q)}$, הערך הוא $${show(r.e)}$`).join("\n")}\nהתוחלת שלו היא התוחלת של $${other}$:\n$E(${other})=E\\left(${E}\\right)=${sum((r) => par(r.e))}${eq(m)}$`, verified: Math.abs(rows.reduce((t, r) => t + r.e * r.q, 0) - m) < 1e-9 },
      { id: `parts-of-V${other}`, title: `פירוק השונות של ${other}`, question: `חשב את $V(${other})$ בעזרת $${E}$ ו-$${S}$.`, answer: `$V(${other})=E\\left(${S}\\right)+V\\left(${E}\\right)$\n${rows.map((r) => `$V(${other}\\mid ${r.x})=${show(r.e2)}-${square(r.e)}${eq(r.s)}$`).join("\n")}\nבתוך הקבוצות: $E\\left(${S}\\right)=${sum((r) => show(r.s))}${eq(within)}$\nבין הקבוצות: $V\\left(${E}\\right)=${sum((r) => square(r.e))}-${square(m)}${eq(among)}$\nביחד: $V(${other})=${show(within)}+${show(among)}${eq(clean(s))}$`, verified: Math.abs(within + among - s) < 1e-9 },
    ];
  };
  const answers: Answer[] = [
    ...(missing ? [{ id: "missing", title: "התא החסר", answer: `סכום כל התאים הוא 1, ולכן התא החסר הוא $${show(filled)}$.` }] : []),
    { id: "marginals", title: "ההתפלגויות השוליות", answer: `**X** (סכום כל שורה): ${law("X", xs, px)}\n**Y** (סכום כל עמודה): ${law("Y", ys, py)}` },
    { id: "independent", title: "האם בלתי תלויים", answer: bad ? `**תלויים.** מספיק תא אחד שבו אין שוויון:\n$P(X=${show(xs[bad[0]])},\\ Y=${show(ys[bad[1]])})=${show(p[bad[0]][bad[1]])}$, אבל $P(X=${show(xs[bad[0]])}) \\cdot P(Y=${show(ys[bad[1]])})=${show(px[bad[0]])} \\cdot ${show(py[bad[1]])}${eq(px[bad[0]] * py[bad[1]])}$` : "**בלתי תלויים.** בכל תא מתקיים $P(X=x,\\ Y=y)=P(X=x) \\cdot P(Y=y)$." },
    { id: "moments", title: "תוחלת ושונות", answer: `${moments("X", xs, px, ex, vx)}\n${moments("Y", ys, py, ey, vy)}` },
    { id: "cov", title: "שונות משותפת ומתאם", answer: `$E(XY)=${cells.length ? cells.map((c) => `${show(c.x)} \\cdot ${c.y < 0 ? `(${show(c.y)})` : show(c.y)} \\cdot ${show(c.v)}`).join("+") : "0"}${cells.length ? eq(clean(exy)) : ""}$\n$\\operatorname{Cov}(X,Y)=E(XY)-E(X)E(Y)${eq(cov)}$\n${rho === null ? "אחד המשתנים קבוע, ולכן $\\rho$ לא מוגדר." : `$\\rho=\\frac{\\operatorname{Cov}(X,Y)}{\\sigma_X\\sigma_Y}${equalsTo(clean(rho))}$`}${!bad || Math.abs(cov) > 1e-9 ? "" : "\nהשונות המשותפת 0, ובכל זאת המשתנים תלויים."}` },
    { id: "given-x", title: "ההתפלגות של Y בהינתן X", answer: condition("X", "Y", xs, px, ys, (i, j) => p[i][j]) },
    { id: "given-y", title: "ההתפלגות של X בהינתן Y", answer: condition("Y", "X", ys, py, xs, (i, j) => p[j][i]) },
    ...whole("X", "Y", xs, px, ys, (i, j) => p[i][j], ey, vy),
    ...whole("Y", "X", ys, py, xs, (i, j) => p[j][i], ex, vx),
  ];
  const picture = grid([["X \\ Y", ...ys.map(plain), "P(X=x)"], ...p.map((r, i) => [plain(xs[i]), ...r.map(plain), plain(px[i])]), ["P(Y=y)", ...py.map(plain), "1"]], { headerColumn: true });
  return { answers, picture, p, cov, rho, independent: !bad };
}

/* ---------- a density over a region ---------- */

const L = (v: number) => exact(v).latex;
const strip = (v: string, from: string, to: string) => (from === "-\\infty" && to === "\\infty" ? `-\\infty<${v}<\\infty` : from === "-\\infty" ? `${v}<${to}` : to === "\\infty" ? `${v}>${from}` : `${from}<${v}<${to}`);

export interface JointResult {
  answers: Answer[];
  picture: Skeleton[];
  f: Expr;
  fx: Marginal;
  fy: Marginal;
  ex: number;
  ey: number;
  cov: number;
  rho: number;
  independent: boolean;
}
/** For the values between `from` and `to`: the mean and the variance of the other variable, and the density of this one. */
interface Known { from: number; to: number; e: Expr; s: Expr; f: Expr }
interface Marginal {
  /** The formula in every part of the range, null when none was found. */
  zones: { from: number; to: number; f: Expr }[] | null;
  at: (v: number) => number;
  from: number;
  to: number;
  cuts: number[];
}

/** `unknown` is the letter of a constant to find, such as c. */
export function jointDensity(raw: Expr, R: Region, unknown: string | null = null): JointResult {
  checkRegion(R);
  const { outer: u, a, b, low, high } = R;
  const w = innerOf(u);
  const at = (e: Expr, U: number, W: number) => evaluate(e, { [u]: U, [w]: W });
  const other = swap(R);
  const own: Zone[] = [{ from: a, to: b, parts: [{ low, high }] }];
  const inner = (e: Expr, U: number) => quad((W) => at(e, U, W), sideAt(low, u, U), sideAt(high, u, U));

  /** ∫∫ g·f, exact inside when a formula exists. */
  const expectation = (e: Expr): number => {
    const mid = between(a, b, 0.4);
    const point = { [u]: mid, [w]: between(sideAt(low, u, mid), sideAt(high, u, mid), 0.5) };
    const F = partialIntegral(e, w, low, high, point);
    const good = F && [0.2, 0.6, 0.85].every((t) => {
      const U = between(a, b, t);
      return Math.abs(evaluate(F, { [u]: U }) - inner(e, U)) < 1e-7 * (1 + Math.abs(inner(e, U)));
    });
    return clean(quad(good ? (U) => evaluate(F, { [u]: U }) : (U) => inner(e, U), a, b));
  };

  let f = raw;
  const answers: Answer[] = [];
  if (unknown) {
    const one = substitute(raw, unknown, num(1));
    const [area, twice] = [expectation(one), expectation(substitute(raw, unknown, num(2)))];
    if (!(area > 0) || !Number.isFinite(area) || Math.abs(twice - 2 * area) > 1e-6 * twice) throw new Error(`לא הצלחתי למצוא את ${unknown}. הוא צריך לכפול את כל הצפיפות`);
    const c = clean(1 / area);
    f = simplify(substitute(raw, unknown, constant(c)), {});
    answers.push({ id: "constant", title: `הקבוע ${unknown}`, question: `מצא את $${tex(variable(unknown))}$ כך ש-$f(x,y)=${tex(raw)}$ תהיה צפיפות.`, answer: `$\\iint f\\,dx\\,dy=1$, והאינטגרל בלי הקבוע הוא $${L(area)}$. לכן $${tex(variable(unknown))}${equalsTo(c)}$.` });
  }
  for (let i = 1; i < 24; i++) for (const t of [0.03, 0.3, 0.6, 0.97]) {
    const U = between(a, b, i / 24);
    if (!(at(f, U, between(sideAt(low, u, U), sideAt(high, u, U), t)) >= 0)) throw new Error("הצפיפות צריכה להיות מוגדרת ולא שלילית בכל התחום");
  }
  if (!unknown) {
    const area = expectation(f);
    if (!(Math.abs(area - 1) < 1e-6)) throw new Error(`האינטגרל על התחום הוא ${Number.isFinite(area) ? evaluateText(area) : "אינסופי"} ולא 1${Number.isFinite(area) && area > 0 ? `. כדי שיצא 1 צריך לכפול ב-${evaluateText(1 / area)}. אפשר גם לכתוב c בצפיפות, והכלי ימצא אותו` : ""}`);
  }

  const marginal = (v: "x" | "y", zones: Zone[] | null): Marginal => {
    const z = innerOf(v);
    if (!zones) {
      // no formula for the boundary: cut the region numerically
      const inside = (V: number, U: number) => sideAt(low, u, U) < V && V < sideAt(high, u, U);
      const step = 1 / 400;
      const slice = (V: number) => {
        let s = 0;
        for (let t = step / 2; t < 1; t += step) {
          const [p, q] = [between(a, b, Math.max(1e-9, t - step / 2)), between(a, b, Math.min(1 - 1e-9, t + step / 2))];
          const m = between(a, b, t);
          if (inside(V, m)) s += at(f, m, V) * (q - p);
        }
        return s;
      };
      return { zones: null, at: slice, from: NaN, to: NaN, cuts: [] };
    }
    const direct = (V: number) => {
      const k = zones.find((x) => V > x.from && V < x.to);
      return k ? k.parts.reduce((s, p) => s + quad((Z) => evaluate(f, { [v]: V, [z]: Z }), sideAt(p.low, v, V), sideAt(p.high, v, V)), 0) : 0;
    };
    const found = zones.map((k) => {
      const V = between(k.from, k.to, 0.4);
      const parts = k.parts.map((p) => partialIntegral(f, z, p.low, p.high, { [v]: V, [z]: between(sideAt(p.low, v, V), sideAt(p.high, v, V), 0.5) }));
      if (parts.some((p) => !p)) return null;
      const e = parts.length === 1 ? parts[0]! : simplify(parts.map((p) => p!).reduce((p, q) => bin("+", p, q)), { [v]: V });
      return [0.15, 0.5, 0.8].every((t) => Math.abs(evaluate(e, { [v]: between(k.from, k.to, t) }) - direct(between(k.from, k.to, t))) < 1e-7) ? { from: k.from, to: k.to, f: e } : null;
    });
    const all = found.every(Boolean) ? (found as { from: number; to: number; f: Expr }[]) : null;
    return {
      zones: all,
      at: all ? (V) => { const k = all.find((x) => V >= x.from && V <= x.to); return k ? evaluate(k.f, { [v]: V }) : 0; } : direct,
      from: zones[0].from,
      to: zones[zones.length - 1].to,
      cuts: [zones[0].from, ...zones.map((k) => k.to)],
    };
  };
  const zx = u === "x" ? own : other;
  const zy = u === "y" ? own : other;
  const [fx, fy] = [marginal("x", zx), marginal("y", zy)];

  const times = (e: Expr) => expectation(bin("*", e, f));
  const [X, Y] = [variable("x"), variable("y")];
  const [ex, ey, ex2, ey2, exy] = [X, Y, bin("^", X, num(2)), bin("^", Y, num(2)), bin("*", X, Y)].map(times);
  const [vx, vy] = [clean(ex2 - ex * ex), clean(ey2 - ey * ey)];
  const cov = clean(exy - ex * ey);
  const rho = clean(cov / Math.sqrt(vx * vy));

  const box = (["low", "high"] as const).every((k) => { const s = R[k]; return typeof s === "number" || [0.2, 0.5, 0.8].every((t) => Math.abs(sideAt(s, u, between(a, b, t)) - sideAt(s, u, between(a, b, 0.4))) < 1e-9); });
  const [fu, fw] = u === "x" ? [fx, fy] : [fy, fx];
  let witness = false;
  if (box) for (const s of [0.2, 0.5, 0.8]) for (const t of [0.25, 0.55, 0.85]) {
    const U = between(a, b, s);
    const W = between(sideAt(low, u, U), sideAt(high, u, U), t);
    if (Math.abs(at(f, U, W) - fu.at(U) * fw.at(W)) > 1e-6) witness = true;
  }
  const independent = box && !witness;

  const F = tex(f);
  const order = (o: "x" | "y", zones: Zone[]) => zones.flatMap((z) => z.parts.map((p) => `\\int_{${L(z.from)}}^{${L(z.to)}}\\int_{${sideTex(p.low)}}^{${sideTex(p.high)}}f\\,d${innerOf(o)}\\,d${o}`)).join("+");
  const domain = `$${strip(u, L(a), L(b))}$, $${strip(w, sideTex(low), sideTex(high))}$`;
  const law = (v: "x" | "y", m: Marginal, zones: Zone[] | null) => {
    const V = v.toUpperCase();
    if (!zones || !m.zones) return `$f_${V}(${v})=\\int f(x,y)\\,d${innerOf(v)}$\nלא נמצאה לה נוסחה סגורה.`;
    return m.zones.map((k, i) => `$$f_${V}(${v})=${zones[i].parts.map((p) => `\\int_{${sideTex(p.low)}}^{${sideTex(p.high)}}${/^[^+]*$/.test(F) && !/^-|[^{(]-/.test(F) ? F : `\\left(${F}\\right)`}\\,d${innerOf(v)}`).join("+")}=${tex(k.f)}\\qquad ${strip(v, L(k.from), L(k.to))}$$`).join("\n");
  };
  const conditional = (v: "x" | "y", m: Marginal, zones: Zone[] | null) => {
    // the law of the other variable, given v
    const z = innerOf(v);
    const [V, Z] = [v.toUpperCase(), z.toUpperCase()];
    if (!zones || !m.zones) return null;
    const known: Known[] = [];
    const answer = m.zones.map((k, i) => {
      const p = zones[i].parts;
      const c = between(k.from, k.to, 0.4);
      const point = { [v]: c, [z]: between(sideAt(p[0].low, v, c), sideAt(p[0].high, v, c), 0.5) };
      const q = simplify(bin("/", f, k.f), point);
      /** The formula of E(g(Z) | V=v), null when none was found. */
      const moment = (g: Expr) => {
        const whole = p.length === 1 ? partialIntegral(bin("*", g, q), z, p[0].low, p[0].high, point) : null;
        const e = whole && cancel(whole, v);
        return e && [0.2, 0.7].every((t) => {
          const at0 = between(k.from, k.to, t);
          return Math.abs(evaluate(e, { [v]: at0 }) - quad((s) => evaluate(g, { [z]: s }) * evaluate(q, { [v]: at0, [z]: s }), sideAt(p[0].low, v, at0), sideAt(p[0].high, v, at0))) < 1e-7;
        }) ? e : null;
      };
      const [e, second] = [moment(variable(z)), moment(bin("^", variable(z), num(2)))];
      if (e && second) {
        const s = bin("-", second, bin("^", e, num(2)));
        const p = toPoly(s, v);
        known.push({ from: k.from, to: k.to, e, s: p ? fromPoly(p, v) : cancel(simplify(s, point), v), f: k.f });
      }
      return `עבור $${strip(v, L(k.from), L(k.to))}$:\n$f_{${Z}\\mid ${V}}(${z}\\mid ${v})=\\frac{f(x,y)}{f_${V}(${v})}=${tex(q)}$, $${p.map((s) => strip(z, sideTex(s.low), sideTex(s.high))).join("$ או $")}$${e ? `\n$E(${Z}\\mid ${V}=${v})=${tex(e)}$` : ""}`;
    }).join("\n");
    return { answer, more: known.length === m.zones.length ? whole(V, Z, v, known, Z === "Y" ? ey : ex, Z === "Y" ? vy : vx) : [] };
  };
  /** The mean and the variance of the other variable, from its law given this one. */
  const whole = (V: string, Z: string, v: string, known: readonly Known[], m: number, s: number): Answer[] => {
    const [E, S] = [`E(${Z}\\mid ${V})`, `V(${Z}\\mid ${V})`];
    const over = (g: (k: Known) => Expr) => clean(known.reduce((t, k) => t + quad((x) => evaluate(g(k), { [v]: x }) * evaluate(k.f, { [v]: x }), k.from, k.to), 0));
    const factor = (e: Expr) => { const t = tex(e); return /^[^+-]*$/.test(t) ? t : `\\left(${t}\\right)`; };
    const written = (g: (k: Known) => Expr) => known.map((k) => `\\int_{${L(k.from)}}^{${L(k.to)}}${factor(g(k))}\\cdot ${factor(k.f)}\\,d${v}`).join("+");
    const [mean, squares, within] = [over((k) => k.e), over((k) => bin("^", k.e, num(2))), over((k) => k.s)];
    const among = clean(squares - m * m);
    if (![mean, squares, within, s].every(Number.isFinite)) return [];
    const variableOf = (g: (k: Known) => Expr) => known.map((k) => `${tex(substitute(g(k), v, variable(V)))}${known.length > 1 ? `\\quad (${strip(V, L(k.from), L(k.to))})` : ""}`).join(",\\ ");
    return [
      { id: `mean-of-${Z}`, title: `E(${Z}|${V}) ונוסחת התוחלת השלמה`, question: `מצא את המשתנה המקרי $${E}$, וחשב בעזרתו את $E(${Z})$.`, answer: `$${E}=${variableOf((k) => k.e)}$\nזה משתנה מקרי, כי הוא תלוי בערך ש-$${V}$ קיבל. התוחלת שלו היא התוחלת של $${Z}$:\n$$E(${Z})=E\\left(${E}\\right)=${written((k) => k.e)}${equalsTo(m)}$$`, verified: Math.abs(mean - m) < 1e-7 * (1 + Math.abs(m)) },
      { id: `parts-of-V${Z}`, title: `פירוק השונות של ${Z}`, question: `חשב את $V(${Z})$ בעזרת $${E}$ ו-$${S}$.`, answer: `$V(${Z})=E\\left(${S}\\right)+V\\left(${E}\\right)$\n$${S}=${variableOf((k) => k.s)}$\nבתוך הקבוצות:\n$$E\\left(${S}\\right)=${written((k) => k.s)}${equalsTo(within)}$$\nבין הקבוצות:\n$$V\\left(${E}\\right)=E\\left(${E}^2\\right)-E^2(${Z})${equalsTo(among)}$$\nביחד: $V(${Z})${equalsTo(s)}$`, verified: Math.abs(within + among - s) < 1e-7 * (1 + s) },
    ];
  };

  answers.push(
    { id: "bounds", title: "גבולות האינטגרציה בשני הסדרים", question: `נתונה צפיפות משותפת $f(x,y)=${F}$ בתחום ${domain}. מצא את גבולות האינטגרציה בשני הסדרים.`, answer: `הפנימי $${w}$, החיצוני $${u}$:\n$$\\iint f=${order(u, own)}$$\nהפנימי $${u}$, החיצוני $${w}$:\n${other ? `$$\\iint f=${order(w, other)}$$` : "לא הצלחתי לבודד את המשתנה מגבולות התחום."}`, ...(other ? {} : { verified: false }) },
    { id: "fx", title: "הצפיפות השולית של X", answer: law("x", fx, zx), ...(fx.zones ? {} : { verified: false }) },
    { id: "fy", title: "הצפיפות השולית של Y", answer: law("y", fy, zy), ...(fy.zones ? {} : { verified: false }) },
    { id: "independent", title: "האם בלתי תלויים", answer: independent ? "**בלתי תלויים.** התחום הוא מלבן, ובכל התחום $f(x,y)=f_X(x) \\cdot f_Y(y)$." : box ? "**תלויים.** התחום אמנם מלבן, אבל $f(x,y)\\ne f_X(x) \\cdot f_Y(y)$: הצפיפות לא מתפרקת למכפלה." : `**תלויים.** התחום אינו מלבן: הגבולות של $${w}$ תלויים ב-$${u}$. יש נקודות שבהן $f(x,y)=0$ אבל $f_X(x) \\cdot f_Y(y)>0$.` },
    { id: "moments", title: "תוחלת ושונות", ...([ex2, ey2].every(Number.isFinite) ? {} : { verified: false }), answer: ([["X", ex, ex2, vx], ["Y", ey, ey2, vy]] as const).map(([n, m, m2, s]) => (Number.isFinite(m) ? `$E(${n})${equalsTo(m)}$${Number.isFinite(m2) ? `, $E(${n}^2)${equalsTo(m2)}$, $V(${n})${equalsTo(s)}$` : `, והאינטגרל של $E(${n}^2)$ לא התכנס`}` : `האינטגרל של $E(${n})$ לא התכנס, ולכן כנראה אין ל-$${n}$ תוחלת סופית.`)).join("\n") },
    Number.isFinite(rho) ? { id: "cov", title: "שונות משותפת ומתאם", answer: `$E(XY)=\\iint xy \\cdot f(x,y)\\,dx\\,dy${equalsTo(exy)}$\n$\\operatorname{Cov}(X,Y)=E(XY)-E(X)E(Y)${equalsTo(cov)}$\n$\\rho=\\frac{\\operatorname{Cov}(X,Y)}{\\sigma_X\\sigma_Y}${equalsTo(rho)}$` } : { id: "cov", title: "שונות משותפת ומתאם", verified: false, answer: "אחת התוחלות או השונויות לא סופית, ולכן $\\rho$ לא חושב." },
  );
  const [cy, cx] = [conditional("x", fx, zx), conditional("y", fy, zy)];
  if (cy) answers.push({ id: "given-x", title: "הצפיפות של Y בהינתן X", answer: cy.answer });
  if (cx) answers.push({ id: "given-y", title: "הצפיפות של X בהינתן Y", answer: cx.answer });
  answers.push(...(cy?.more ?? []), ...(cx?.more ?? []));
  return { answers, picture: regionPicture(R, other), f, fx, fy, ex, ey, cov, rho, independent };
}

/** The region, with one strip for each order of integration. */
export function regionPicture(R: Region, other: Zone[] | null): Skeleton[] {
  const { outer: u, low, high } = R;
  const SIZE = 340;
  const clip = (p: number, q: number, room: number): [number, number] => [Number.isFinite(p) ? p : Number.isFinite(q) ? q - room : -room, Number.isFinite(q) ? q : Number.isFinite(p) ? p + room : room];
  const [ua, ub] = clip(R.a, R.b, 3);
  const us = Array.from({ length: 81 }, (_, i) => ua + ((ub - ua) * (0.0005 + (0.999 * i) / 80)));
  const finite = [low, high].flatMap((s) => (typeof s === "number" ? [] : us.map((x) => sideAt(s, u, x)))).filter((v) => Number.isFinite(v) && Math.abs(v) < 50);
  const [wa, wb] = clip(low === -Infinity ? -Infinity : Math.min(...finite), high === Infinity ? Infinity : Math.max(...finite), 3);
  const window = (p: number, q: number): [number, number] => [Math.min(0, p) - (q - p) * 0.1, Math.max(0, q) + (q - p) * 0.1];
  const [u0, u1] = window(ua, ub);
  const [w0, w1] = window(wa, wb);
  /** outer and inner values → the page, with x always to the right. */
  const at = (U: number, W: number): [number, number] => {
    const [x, y] = [((U - u0) / (u1 - u0)) * SIZE, ((W - w0) / (w1 - w0)) * SIZE];
    return u === "x" ? [x, SIZE - y] : [y, SIZE - x];
  };
  const inWindow = (v: number) => Math.min(wb, Math.max(wa, v));
  const lows = us.map((x) => at(x, inWindow(sideAt(low, u, x))));
  const highs = us.map((x) => at(x, inWindow(sideAt(high, u, x))));
  const [ox, oy] = at(0, 0);
  const out: Skeleton[] = [
    path([...lows, ...[...highs].reverse(), lows[0]], { color: "transparent", fill: "#a5d8ff", width: 1 }),
    line(-14, oy, SIZE + 14, oy, { width: 1 }),
    line(ox, SIZE + 14, ox, -14, { width: 1 }),
    text(SIZE + 28, oy, "x", { size: 18 }),
    text(ox, -28, "y", { size: 18 }),
  ];
  if (typeof low !== "number") out.push(path(lows, { width: 2 }));
  if (typeof high !== "number") out.push(path(highs, { width: 2 }));
  if (Number.isFinite(R.a)) out.push(path([lows[0], highs[0]], { width: 2 }));
  if (Number.isFinite(R.b)) out.push(path([lows[80], highs[80]], { width: 2 }));
  // the strips: a fixed outer value, and then the other order
  const U = ua + (ub - ua) * 0.4;
  out.push(path([at(U, inWindow(sideAt(low, u, U))), at(U, inWindow(sideAt(high, u, U)))], { color: "#e03131", width: 4 }));
  const zone = other?.[Math.floor(other.length / 2)];
  if (zone) {
    const [z0, z1] = clip(zone.from, zone.to, 3);
    const W = z0 + (z1 - z0) * 0.6;
    const into = (v: number) => Math.min(ub, Math.max(ua, v));
    for (const p of zone.parts) out.push(path([at(into(sideAt(p.low, innerOf(u), W)), W), at(into(sideAt(p.high, innerOf(u), W)), W)], { color: "#2f9e44", width: 4 }));
  }
  const tick = (v: number) => decimal(v, 3).text;
  const marks = (vs: number[]) => [...new Set(vs)].filter((v) => Number.isFinite(v) && v !== 0);
  const [xMarks, yMarks] = u === "x" ? [marks([R.a, R.b]), marks(other?.flatMap((z) => [z.from, z.to]) ?? [wa, wb])] : [marks(other?.flatMap((z) => [z.from, z.to]) ?? [wa, wb]), marks([R.a, R.b])];
  for (const v of xMarks) {
    const [x] = u === "x" ? at(v, 0) : at(0, v);
    out.push(line(x, oy - 4, x, oy + 4, { width: 1 }), text(x, oy + 18, tick(v), { size: 16 }));
  }
  for (const v of yMarks) {
    const [, y] = u === "x" ? at(0, v) : at(v, 0);
    out.push(line(ox - 4, y, ox + 4, y, { width: 1 }), text(ox - 10, y, tick(v), { size: 16, anchor: "right" }));
  }
  return out;
}
