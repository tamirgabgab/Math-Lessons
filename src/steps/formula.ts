import { samplesOf } from "../letters/cases";
import { byPower, factorRing, has, LETTERS, MOST, slotsOf, World, type Frac } from "../letters/world";
import { bin, call, evaluate, neg, num, variable, type Env, type Expr } from "../investigate/expr";
import { fraction, gcd, isSum, Notes, NoWay, parts, tex as plainTex, type Solved } from "./common";
import { asNumber, nothing, stretch, type Ring } from "./ring";

/** Isolating one letter of a formula: r from V = ⅓πr²h. The letters are taken as positive sizes unless `both` is asked for. */

const GREEK: Record<string, string> = { α: "alpha", β: "beta", γ: "gamma", δ: "delta", ε: "varepsilon", θ: "theta", λ: "lambda", μ: "mu", ν: "nu", ρ: "rho", σ: "sigma", τ: "tau", φ: "varphi", ω: "omega", Δ: "Delta", Φ: "Phi", Ω: "Omega" };
export const greek = (latex: string) => latex.replace(/[α-ωΔΦΩ]/g, (c) => (GREEK[c] ? `\\${GREEK[c]} ` : c)).replace(/ (?=[_^{}=+\-)]|$)/g, "");
const tex = (e: Expr) => greek(plainTex(e));

export const namesOf = (e: Expr): string[] => [...new Set(parts(e, (x) => x.t === "var").map((x) => (x as Extract<Expr, { t: "var" }>).name))];
const holds = (e: Expr, v: string): boolean => (e.t === "var" ? e.name === v : e.t === "neg" ? holds(e.a, v) : e.t === "bin" ? holds(e.a, v) || holds(e.b, v) : e.t === "call" && e.args.some((x) => holds(x, v)));
const times = (e: Expr, v: string): number => (e.t === "var" ? Number(e.name === v) : e.t === "neg" ? times(e.a, v) : e.t === "bin" ? times(e.a, v) + times(e.b, v) : e.t === "call" ? e.args.reduce((s, x) => s + times(x, v), 0) : 0);

/** The letters of a formula, the likely unknown first: x or y, and then one that isn't already alone. */
export function candidates(L: Expr, R: Expr): string[] {
  const all = [...new Set([...namesOf(L), ...namesOf(R)])];
  const alone = [L, R].flatMap((e, i) => (e.t === "var" && !holds(i ? L : R, e.name) ? [e.name] : []));
  // r in ⅓πr²h: the letter that is hard to get out is probably the one that is asked for
  const deep = [L, R].flatMap((e) => parts(e, (t) => (t.t === "bin" && t.op === "^") || (t.t === "call" && t.fn !== "abs"))).flatMap(namesOf);
  const rank = (v: string) => (alone.includes(v) ? 9 : v === "y" ? 0 : v === "x" ? 1 : deep.includes(v) ? 2 : 3);
  return [...all].sort((a, b) => rank(a) - rank(b));
}

const wrap = (e: Expr) => (isSum(e) || e.t === "neg" || (e.t === "num" && e.v < 0) ? `\\left(${tex(e)}\\right)` : tex(e));
const wrapped = (e: Expr) => (e.t === "var" || (e.t === "num" && e.v >= 0) ? tex(e) : `\\left(${tex(e)}\\right)`);

export function solveFormula(L0: Expr, R0: Expr, v: string, both = false): Solved & { squared: boolean; found: Expr[] } {
  const letters = [...new Set([...namesOf(L0), ...namesOf(R0)])].filter((x) => x !== v).sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
  if (!holds(L0, v) && !holds(R0, v)) throw new NoWay(`האות ${v} לא מופיעה בנוסחה`);
  if (letters.length > LETTERS) throw new NoWay(`יש בנוסחה יותר מ-${LETTERS} אותיות נוספות`);
  const notes = new Notes();
  const W = new World(v, letters, Math.max(0, letters.length - MOST));
  W.samples = samplesOf(letters.slice(0, 4), (env) => Object.values(env).every((x) => x > 0)).map((env) => ({ ...Object.fromEntries(letters.map((l, i) => [l, 1.3 + 0.37 * i])), ...env }));
  let squared = false;
  let onlyPositive = false;

  /** The same expression in its shortest form. Something that the exact calculation doesn't know stays as it is. */
  const tidy = (e: Expr): Expr => {
    try {
      const out = W.write(W.read(e));
      return plainTex(out).length <= plainTex(e).length + 4 ? out : e;
    } catch (error) {
      if (error instanceof NoWay) return e;
      throw error;
    }
  };
  const line = (l: Expr, r: Expr) => `${tex(l)}=${tex(r)}`;
  /** The factors of a product, above and below. */
  const flat = (e: Expr): { up: Expr[]; down: Expr[] } => {
    if (e.t === "neg") { const f = flat(e.a); return { up: [num(-1), ...f.up], down: f.down }; }
    if (e.t === "bin" && e.op === "*") { const [a, b] = [flat(e.a), flat(e.b)]; return { up: [...a.up, ...b.up], down: [...a.down, ...b.down] }; }
    if (e.t === "bin" && e.op === "/") { const [a, b] = [flat(e.a), flat(e.b)]; return { up: [...a.up, ...b.down], down: [...a.down, ...b.up] }; }
    return { up: [e], down: [] };
  };
  const product = (list: readonly Expr[]) => list.filter((x) => !(x.t === "num" && x.v === 1)).reduce<Expr>((a, b) => bin("*", a, b), num(1));
  /** c·√m taken out when the inside is a square, otherwise the root of one fraction. */
  const root = (e: Expr, n: number): Expr => {
    if (n !== 2) return call("nroot", e, num(n));
    try {
      const known = W.atoms.length;
      const s = W.sqrt(W.read(e));
      const fresh = W.atoms.slice(known).some((a) => a.kind === "sqrt") || slotsOf(s.n).concat(slotsOf(s.d)).some((i) => W.atomAt(i)?.kind === "sqrt");
      const [under, out] = [call("sqrt", tidy(e)), W.write(W.clean(s))];
      // (b/a)√(a² − x²) when it's shorter, and √(3V/πh) otherwise
      return fresh && plainTex(out).length > plainTex(under).length - 6 ? under : out;
    } catch (error) {
      if (error instanceof NoWay) return call("sqrt", e);
      throw error;
    }
  };

  /** l = r, where only l holds the letter. */
  const undo = (l: Expr, r: Expr): Expr[] => {
    if (l.t === "var") return [r];
    if (times(l, v) > 1) return gather(l, r);
    if (l.t === "neg") {
      const right = tidy(neg(r));
      notes.say("כופלים ב-$-1$", line(l.a, right));
      return undo(l.a, right);
    }
    if (isSum(l) && l.t === "bin") {
      const own = holds(l.a, v);
      const [mine, other] = own ? [l.a, l.b] : [l.b, l.a];
      const minus = l.op === "-";
      // a − bv = c is bv = a − c
      const right = tidy(own ? bin(minus ? "+" : "-", r, other) : minus ? bin("-", other, r) : bin("-", r, other));
      notes.say(`מעבירים אגף: $${tex(mine)}$ נשאר לבד`, line(mine, right));
      return undo(mine, right);
    }
    if (l.t === "bin" && (l.op === "*" || l.op === "/")) {
      const { up, down } = flat(l);
      const above = up.some((x) => holds(x, v));
      const own = (above ? up : down).find((x) => holds(x, v))!;
      const [others, below] = above ? [up.filter((x) => x !== own), down] : [up, down.filter((x) => x !== own)];
      if (above) {
        const [c, d] = [product(others), product(below)];
        const one = (e: Expr) => e.t === "num" && e.v === 1;
        let right = r;
        if (!one(d)) {
          right = tidy(bin("*", r, d));
          notes.say(`כופלים ב-$${tex(d)}$`, line(product([...others, own]), right));
        }
        if (!one(c)) {
          right = tidy(bin("/", right, c));
          notes.say(`מחלקים ב-$${tex(c)}$`, line(own, right));
        }
        return undo(own, right);
      }
      const top = product(others);
      const low = product(below);
      notes.say(`כופלים ב-$${tex(product([...below, own]))}$: הנעלם יוצא מהמכנה`, `${tex(top)}=${wrap(r)}\\cdot ${wrap(product([...below, own]))}`.replace(/^(.*)=1\\cdot /, "$1="));
      const right = tidy(bin("/", top, bin("*", r, low)));
      notes.say(`מחלקים ב-$${tex(tidy(bin("*", r, low)))}$`, line(own, right));
      return undo(own, right);
    }
    if (l.t === "bin" && l.op === "^") {
      if (!holds(l.b, v)) {
        const k = evaluate(l.b, {});
        const f = Number.isFinite(k) ? fraction(k, 12) : null;
        if (!f) {
          const right = bin("^", r, bin("/", num(1), l.b));
          notes.say(`מעלים בחזקת $\\frac{1}{${tex(l.b)}}$`, line(l.a, right));
          return undo(l.a, right);
        }
        if (f[1] !== 1 || f[0] < 0) {
          const right = tidy(bin("^", r, f[0] < 0 && f[0] === -1 ? num(-1) : bin("/", num(f[1]), num(f[0]))));
          notes.say(`מעלים בחזקת $${plainTex(bin("/", num(f[1]), num(f[0])))}$`, line(l.a, right));
          return undo(l.a, right);
        }
        const right = root(r, f[0]);
        if (f[0] % 2) {
          notes.say(`מוציאים שורש ${f[0] === 3 ? "שלישי" : `מסדר ${f[0]}`}`, line(l.a, right));
          return undo(l.a, right);
        }
        squared = true;
        if (both) {
          notes.say("מוציאים שורש. יש שתי אפשרויות", `${tex(l.a)}=\\pm ${wrap(right)}`);
          return l.a.t === "var" ? [right, neg(right)] : [...undo(l.a, right), ...undo(l.a, neg(right))];
        }
        onlyPositive = true;
        notes.say("מוציאים שורש. הגדלים חיוביים, ולכן לוקחים רק את השורש החיובי", line(l.a, right));
        return undo(l.a, right);
      }
      const e = l.a.t === "const" && l.a.name === "e";
      const log = (x: Expr) => call("ln", x);
      const right = e ? log(r) : bin("/", log(r), log(l.a));
      notes.say(e ? "מפעילים $\\ln$ על שני האגפים" : `מפעילים $\\ln$ על שני האגפים ומחלקים ב-$${tex(log(l.a))}$`, line(l.b, right));
      return undo(l.b, right);
    }
    if (l.t === "call") {
      const [x] = l.args;
      if (l.fn === "sqrt" || l.fn === "cbrt" || l.fn === "nroot") {
        const n = l.fn === "sqrt" ? 2 : l.fn === "cbrt" ? 3 : evaluate(l.args[1], {});
        const right = tidy(bin("^", r, num(n)));
        notes.say(n === 2 ? "מעלים בריבוע" : `מעלים בחזקת $${n}$`, line(x, right));
        return undo(x, right);
      }
      if (l.fn === "ln" || l.fn === "lg" || (l.fn === "log" && (l.args.length === 1 || !holds(x, v)))) {
        const base: Expr = l.fn === "lg" ? num(10) : l.fn === "log" && l.args.length > 1 ? x : { t: "const", name: "e" };
        const inside = l.args[l.args.length - 1];
        const right = bin("^", base, r);
        notes.say("לפי ההגדרה: $\\log_a b=c$ פירושו $b=a^c$", line(inside, right));
        return undo(inside, right);
      }
      if (l.fn === "exp") {
        notes.say("מפעילים $\\ln$ על שני האגפים", line(x, call("ln", r)));
        return undo(x, call("ln", r));
      }
      if (l.fn === "abs") {
        notes.say("ערך מוחלט: יש שתי אפשרויות", `${tex(x)}=\\pm ${wrap(r)}`);
        squared = true;
        return both ? [...undo(x, r), ...undo(x, neg(r))] : undo(x, r);
      }
      if (/^a(sin|cos|tan)$/.test(l.fn)) {
        const right = call(l.fn.slice(1), r);
        notes.say(`מפעילים $\\${l.fn.slice(1)}$ על שני האגפים`, line(x, right));
        return undo(x, right);
      }
      if (/^(sin|cos|tan)$/.test(l.fn)) {
        const right = call(`a${l.fn}`, r);
        notes.aside(both ? "מפעילים את הפונקציה הטריגונומטרית ההפוכה" : "מפעילים את הפונקציה ההפוכה (לזווית חדה)", line(x, right));
        return undo(x, right);
      }
    }
    throw new NoWay(`הכלי לא יודע לבודד את ${v} מהנוסחה הזאת`);
  };

  /** The letter is in several places: everything goes to one polynomial in it. */
  const gather = (l: Expr, r: Expr): Expr[] => {
    let [a, b]: Frac[] = [];
    try {
      [a, b] = [W.read(l), W.read(r)];
    } catch (error) {
      if (error instanceof NoWay) throw new NoWay(`${v} מופיע בנוסחה בכמה מקומות שאי אפשר לחבר, ולכן אי אפשר לבודד אותו`);
      throw error;
    }
    const D = W.sub(a, b);
    if ([...slotsOf(D.n), ...slotsOf(D.d)].some((s) => s && W.depends(s, 0))) throw new NoWay(`${v} מופיע בנוסחה בכמה מקומות שאי אפשר לחבר, ולכן אי אפשר לבודד אותו`);
    if ([a, b].some((f) => has(f.d, 0) || asNumber(f.d) === null)) {
      const side = (f: Frac, other: Frac) => { const d = W.div(W.make(D.d, W.one.d), { n: f.d, d: W.one.d }); return other && W.write(W.mul({ n: f.n, d: W.one.d }, d)); };
      notes.say(`כופלים במכנה המשותף $${tex(W.writeFactored(D.d))}$`, `${tex(side(a, b))}=${tex(side(b, a))}`);
    }
    const cs = byPower(D.n, 0);
    const n = cs.length - 1;
    if (n < 1) throw new NoWay(`${v} מצטמצם, ולכן אי אפשר לבודד אותו`);
    const write = (k: number, sign = 1) => W.write({ n: stretch(cs[k], sign), d: W.one.d });
    const x = variable(v);
    if (cs.slice(1, n).every(nothing)) {
      // a·vⁿ + c = 0
      const minus = write(n).t === "neg" ? -1 : 1;
      const [A, C] = [write(n, minus), write(0, -minus)];
      const own = n === 1 ? x : bin("^", x, num(n));
      const terms = W.writeRing(stretch(new Map([...D.n].filter(([k]) => k.split(",")[0] !== "0")), minus), []);
      notes.say(`כל האיברים עם $${tex(x)}$ באגף אחד`, `${tex(terms)}=${tex(C)}`);
      if (isSum(A)) notes.say(`מוציאים את $${tex(own)}$ מחוץ לסוגריים`, `${tex(own)}${wrap(A)}=${tex(C)}`);
      const right = tidy(bin("/", C, A));
      if (!(A.t === "num" && A.v === 1)) notes.say(`מחלקים ב-$${tex(A)}$`, line(own, right));
      return n === 1 ? [right] : undo(own, right);
    }
    if (n === 2) {
      const minus = write(2).t === "neg" ? -1 : 1;
      const [A, B, C] = [write(2, minus), write(1, minus), write(0, minus)];
      notes.say(`זו משוואה ריבועית ב-$${tex(x)}$. מעבירים הכול לאגף אחד`, `${tex(W.writeRing(stretch(D.n, minus)))}=0`);
      const f = (k: number) => ({ n: stretch(cs[k], minus), d: W.one.d });
      const inside = W.sub(W.mul(f(1), f(1)), W.times(W.mul(f(2), f(0)), 4));
      const under = W.write(inside);
      notes.say("נוסחת השורשים", `${tex(x)}=\\frac{-${wrap(B)}\\pm\\sqrt{${wrapped(B)}^2-4\\cdot ${wrap(A)}\\cdot ${wrap(C)}}}{2\\cdot ${wrap(A)}}`);
      // √(4π²h² + 8πS) = 2√(π²h² + 2πS), and then the 2 goes with the others
      const whole = (r: Ring) => Math.abs(factorRing(r).c);
      const inner = asNumber(inside.d) === 1 && inside.n.size > 1 ? Math.round(whole(inside.n)) : 1;
      let k = 1;
      for (let m = 2; m * m <= inner; m++) if (inner % (m * m) === 0) k = m;
      const [b0, a0] = [W.times(f(1), -1), W.times(f(2), 2)];
      const g = k > 1 && [b0, a0].every((z) => asNumber(z.d) === 1) ? gcd(gcd(k, Math.round(whole(b0.n))), Math.round(whole(a0.n))) : 1;
      const S = k > 1 ? bin("*", num(k / g), root(W.write(W.times(inside, 1 / (k * k))), 2)) : root(under, 2);
      const [start, low] = [W.write(W.times(b0, 1 / g)), W.write(W.times(a0, 1 / g))];
      const value = (s: number) => { const e = bin("/", bin(s > 0 ? "+" : "-", start, S), low); return S.t === "call" || k > 1 ? e : tidy(e); };
      squared = true;
      const all = [value(1), value(-1)];
      if (both) return all;
      const positive = all.filter((e) => W.samples.some((s) => evaluate(e, s) > 1e-9));
      if (positive.length !== 1) return all;
      onlyPositive = true;
      notes.aside("הגדלים חיוביים, ולכן לוקחים את הפתרון החיובי", `${tex(x)}=${tex(positive[0])}`);
      return positive;
    }
    throw new NoWay(`${v} מופיע כאן במשוואה ממעלה ${n}, ואין נוסחה פשוטה לבידוד שלו`);
  };

  notes.say("הנוסחה", `${tex(L0)}=${tex(R0)}`);
  const [inL, inR] = [holds(L0, v), holds(R0, v)];
  if (!inL) notes.say("מחליפים בין האגפים", `${tex(R0)}=${tex(L0)}`);
  const found = inL && inR ? gather(L0, R0) : inL ? undo(L0, R0) : undo(R0, L0);
  const x = tex(variable(v));
  const pair = found.length === 2 && found[1].t === "neg" && plainTex(found[1].a) === plainTex(found[0]);
  const latex = pair ? `${x}=\\pm ${wrap(found[0])}` : found.map((e) => `${x}=${tex(e)}`).join(",\\quad ");
  notes.aside("הנוסחה המבודדת", latex);

  // values are put in the other letters, and the formula has to hold
  const fits = found.map((e) => {
    const checks = W.samples.flatMap((s: Env) => {
      const y = evaluate(e, s);
      if (!Number.isFinite(y) || (onlyPositive && y <= 0)) return [];
      const [a, b] = [evaluate(L0, { ...s, [v]: y }), evaluate(R0, { ...s, [v]: y })];
      return Number.isFinite(a) && Number.isFinite(b) ? [Math.abs(a - b) < 1e-7 * (1 + Math.abs(a) + Math.abs(b))] : [];
    });
    return checks.length > 0 && checks.every(Boolean);
  });
  const divided = found.some((e) => parts(e, (t) => t.t === "bin" && t.op === "/" && namesOf(t.b).length > 0).length);
  return { steps: notes.steps, answer: latex, verified: fits.every(Boolean), squared, found, note: divided ? "הבידוד נכון כשהמכנה לא מתאפס." : undefined };
}
