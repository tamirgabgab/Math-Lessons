import { factorsOf, product } from "../analysis/factors";
import { constant, fromPoly, hasVariable, scaled, total, trim, type Poly } from "../analysis/poly";
import { bin, num, variable, type Expr } from "../investigate/expr";
import { isolate, list, Notes, NoWay, parts, replacePart, tex, type Solved } from "../steps/common";
import { ALL as EVERY, solveIt } from "../steps/equation";
import { written } from "../steps/radical";
import { asNumber, content, degreeIn, divideRing, evenIn, fromRing, nothing, plus, ring, stretch, termsOfRing, toRing, type Ring } from "../steps/ring";
import { Angles, hasWave, isWave, lettersOf, letterTex, near, plusArg, readSides, sameArg, splitRange, timesArg, trigTex, unitOf, type Arg, type Range, type Unit, type Wave } from "./angles";
import { denominator, toFrac } from "./fraction";
import { Basis, mapWaves, wavesOf, why } from "./prove";

/** x = at + every·k, for every whole k. */
export interface Family { at: number; every: number }
const ALL = "all";
export type Found = Family[] | typeof ALL;
const r = String.raw;

export interface TrigSolved extends Solved { families: Family[] | typeof ALL; question: string }

export class Solver {
  notes = new Notes();
  /** Parts that can't be zero: denominators, and cos x under tan x. */
  forbidden: Expr[] = [];
  private depth = 0;
  constructor(readonly angles: Angles, readonly v: string) {}

  private T = (v: number) => this.angles.tex(v);
  private W = (v: number) => tex(written(v).expr);
  private family(name: string, f: Family) {
    const step = `${this.T(f.every)} k`.replace("\\pi k", "\\pi k");
    const eq = this.angles.exact(f.at) ? "=" : r`\approx `;
    return `${name}${near(f.at) ? "=" : `${eq}${this.T(f.at)}+`}${step}`;
  }
  families = (fs: readonly Family[]) => {
    const name = letterTex(this.v);
    const done = new Set<Family>();
    return list(fs.flatMap((f) => {
      if (done.has(f)) return [];
      // x = ±60° + 360°k
      const twin = near(f.at) ? undefined : fs.find((g) => g !== f && near(g.at, -f.at) && near(g.every, f.every));
      if (!twin) return [this.family(name, f)];
      done.add(twin);
      const a = Math.abs(f.at);
      return [`${name}${this.angles.exact(a) ? "=" : r`\approx `}\\pm ${this.T(a)}+${this.T(f.every)} k`];
    }));
  };

  /** f(g) = a, for one function. */
  basic(w: Wave, a: number): Family[] {
    const { angles: A, notes } = this;
    const g = A.arg(w);
    const [G, F] = [A.argTex(g), trigTex(w)];
    const half = A.turn / 2;
    if (w.fn === "cot") {
      if (near(a)) return this.basic(A.wave("cos", g) as Wave, 0);
      notes.say(r`$\cot\alpha=\frac{1}{\tan\alpha}$`, `${trigTex(A.wave("tan", g))}=${this.W(1 / a)}`);
      return this.basic(A.wave("tan", g) as Wave, 1 / a);
    }
    if (w.fn !== "tan" && Math.abs(a) > 1 + 1e-9) {
      notes.tell(`הערך של $${F}$ הוא תמיד בין $-1$ ל-$1$, ולכן המשוואה $${F}${written(a).exact ? "=" : r`\approx `}${this.W(a)}$ **ללא פתרון**.`);
      return [];
    }
    const inverse = w.fn === "sin" ? Math.asin(Math.max(-1, Math.min(1, a))) : w.fn === "cos" ? Math.acos(Math.max(-1, Math.min(1, a))) : Math.atan(a);
    const alpha = A.fromRadians(inverse);
    let out: Family[];
    if (w.fn === "tan") out = [{ at: alpha, every: half }];
    else if (near(a)) out = [{ at: w.fn === "sin" ? 0 : half / 2, every: half }];
    else if (near(Math.abs(a), 1)) out = [{ at: alpha, every: 2 * half }];
    else out = w.fn === "sin" ? [{ at: alpha, every: 2 * half }, { at: half - alpha, every: 2 * half }] : [{ at: alpha, every: 2 * half }, { at: -alpha, every: 2 * half }];
    const special = w.fn !== "tan" && (near(a) || near(Math.abs(a), 1));
    const general = { sin: r`$\sin g=\sin\alpha$ כאשר $g=\alpha+360^{\circ}k$ או $g=180^{\circ}-\alpha+360^{\circ}k$`, cos: r`$\cos g=\cos\alpha$ כאשר $g=\pm\alpha+360^{\circ}k$`, tan: r`$\tan g=\tan\alpha$ כאשר $g=\alpha+180^{\circ}k$` }[w.fn as "sin"];
    const text = special ? `ערך מיוחד במעגל היחידה` : `הפתרון הכללי: ${A.unit === "deg" ? general : general.replace(/360\^\{\\circ\}/g, r`2\pi `).replace(/180\^\{\\circ\}/g, r`\pi `)}`;
    const both = w.fn === "cos" && out.length === 2;
    notes.say(text, both ? `${G}${A.exact(alpha) ? "=" : r`\approx `}\\pm ${this.T(alpha)}+${this.T(out[0].every)} k` : list(out.map((f) => this.family(G, f))));
    return this.free(g, out);
  }
  /** From the values of 2x + 30° to those of x. */
  private free(g: Arg, fs: readonly Family[]): Family[] {
    const m = g.of[this.v];
    const out = fs.map((f) => ({ at: (f.at - g.shift) / m, every: Math.abs(f.every / m) }));
    if (!near(m, 1) || !near(g.shift)) this.notes.say(`מבודדים את $${letterTex(this.v)}$`, this.families(out));
    return out;
  }
  /** A = B + turn·k, where both sides hold the unknown. */
  private equalArgs(pairs: readonly [Arg, Arg, number][]): Found {
    const { angles: A, notes } = this;
    notes.say("שתי הזוויות שוות, או משלימות לפי הנוסחה, עד כדי מחזור", list(pairs.map(([a, b, p]) => `${A.argTex(a)}=${A.argTex(b)}+${this.T(p)} k`)));
    const out: Family[] = [];
    for (const [a, b, p] of pairs) {
      const d = plusArg(a, b, -1);
      const m = d.of[this.v] ?? 0;
      if (near(m)) {
        // the unknown is gone: always, or never
        if (near(Math.cos((2 * Math.PI * d.shift) / p), 1)) return ALL;
        continue;
      }
      out.push({ at: -d.shift / m, every: Math.abs(p / m) });
    }
    if (out.length) notes.say(`מבודדים את $${letterTex(this.v)}$`, this.families(out));
    return out;
  }

  private union(list: readonly Found[]): Found {
    return list.includes(ALL) ? ALL : (list as Family[][]).flat();
  }
  /** Each factor on its own. */
  private each(factors: readonly Expr[]): Found {
    const { notes } = this;
    if (factors.length > 1) notes.say("מכפלה שווה לאפס כשאחד הגורמים שווה לאפס", list(factors.map((f) => `${trigTex(f)}=0`)));
    return this.union(factors.map((f) => {
      if (factors.length > 1) notes.say("פותרים כל גורם בנפרד", `${trigTex(f)}=0`);
      return this.solve(f, num(0));
    }));
  }

  solve(L: Expr, R: Expr): Found {
    if (++this.depth > 60) throw new NoWay("הכלי לא מצא דרך לפתור את המשוואה הזאת");
    const { angles: A, notes } = this;
    if (!hasWave(L) && !hasWave(R)) return near(A.at(L, {}), A.at(R, {})) ? ALL : [];
    if (!hasWave(L)) return this.solve(R, L);
    if (isWave(L) && !hasWave(R)) return this.basic(L as Wave, A.at(R, {}));
    if (!hasWave(R) && near(A.at(R, {}))) {
      const f = factorsOf(L).items;
      const up = f.filter((i) => i.power > 0 && hasWave(i.base));
      if (f.length > 1 || (up.length === 1 && up[0].power !== 1)) {
        if (up.length === 1 && f.length > 1) notes.say("שבר שווה לאפס כשהמונה שווה לאפס", `${trigTex(up[0].base)}=0`);
        else if (up.length === 1) notes.say("חזקה שווה לאפס כשהבסיס שווה לאפס", `${trigTex(up[0].base)}=0`);
        return up.length ? this.each(up.map((i) => i.base)) : [];
      }
    }
    const D = bin("-", L, R);
    const bars = parts(D, (x) => x.t === "call" && x.fn === "abs" && hasWave(x));
    if (bars.length) return this.absolute(D, bars);
    const waves = [...wavesOf(D).values()];
    if (waves.length === 1) return this.single(waves[0], L, R);
    const far = this.spread(waves);
    return this.way(() => this.pair(D)) ?? this.way(() => this.squares(D)) ?? (far ? this.way(() => this.sums(D)) ?? this.way(() => this.lower(D)) : null) ?? this.way(() => this.oneAngle(L, R)) ?? (far ? null : this.way(() => this.lower(D))) ?? this.never();
  }
  /** |sin x| = 1/2 is sin x = 1/2 or sin x = −1/2. */
  private absolute(D: Expr, bars: Expr[]): Found {
    const { angles: A, notes } = this;
    const inside = (e: Expr) => (e as Wave).args[0];
    const both = (a: Expr, b: Expr): Found => {
      notes.say("ערך מוחלט: מפרידים לשני מקרים", `${trigTex(a)}=${trigTex(b)}\\ \\lor\\ ${trigTex(a)}=${trigTex(turned(b))}`);
      return this.union([b, turned(b)].map((x, i) => {
        notes.say(i ? "המקרה השני" : "המקרה הראשון", `${trigTex(a)}=${trigTex(x)}`);
        return this.solve(a, x);
      }));
    };
    const [one, two] = bars.map((b) => isolate(D, b));
    if (bars.length === 2 && one && two && near(one.c, -two.c) && one.rest.length === 1) return both(inside(bars[0]), inside(bars[1]));
    if (bars.length > 1 || !one || one.rest.some(hasWave)) return this.never();
    const c = -one.rest.reduce((s, x) => s + A.at(x, {}), 0) / one.c;
    notes.say("מבודדים את הערך המוחלט", `${trigTex(bars[0])}${written(c).exact ? "=" : r`\approx `}${this.W(c)}`);
    if (c < -1e-12) {
      notes.tell("ערך מוחלט לא יכול להיות שלילי, ולכן **אין פתרון**.");
      return [];
    }
    if (near(c)) {
      notes.say("ערך מוחלט שווה לאפס כשמה שבתוכו שווה לאפס", `${trigTex(inside(bars[0]))}=0`);
      return this.solve(inside(bars[0]), num(0));
    }
    return both(inside(bars[0]), written(c).expr);
  }
  /** Tries a way. One that gives up, also deep inside, is taken back. */
  private way(run: () => Found | null): Found | null {
    return this.notes.attempt(() => {
      try {
        return run();
      } catch (e) {
        if (e instanceof NoWay) return null;
        throw e;
      }
    });
  }
  private never(): never {
    throw new NoWay("הכלי לא מצא דרך אלגברית לפתור את המשוואה הזאת. אפשר לראות את הפתרונות בגרף");
  }
  /** Three different angles, or more: a sum becomes a product before anything is developed. */
  private spread = (waves: readonly Wave[]) => new Set(waves.map((w) => this.angles.argTex(this.angles.arg(w)))).size > 2;

  /** Only sin 2x (for example) appears, so it is the unknown. */
  private single(w: Wave, L: Expr, R: Expr): Found {
    const { notes } = this;
    const t = this.v === "t" ? "u" : "t";
    const [l, x] = [replacePart(L, w, variable(t)), replacePart(R, w, variable(t))];
    const p = toRing(bin("-", l, x), 1, (e) => (e.t === "var" ? ring(1).letter(0) : null));
    const F = trigTex(w);
    if (p) {
      const raw: Poly = trim(Array.from({ length: degreeIn(p, 0) + 1 }, (_, i) => p.get(String(i)) ?? 0));
      const poly = raw.length > 2 && raw[raw.length - 1] < 0 ? raw.map((c) => -c + 0) : raw;
      if (poly.length === 1) return poly[0] === 0 ? ALL : [];
      if (poly.length === 2) {
        const a = -poly[0] / poly[1];
        notes.say(`מבודדים את $${F}$`, `${F}${written(a).exact ? "=" : r`\approx `}${this.W(a)}`);
        return this.basic(w, a);
      }
      if (poly.length === 3 && poly[1] === 0) {
        const c = -poly[0] / poly[2];
        const square = trigTex(bin("^", w, num(2)));
        notes.say(`מבודדים את $${square}$`, `${square}=${this.W(c)}`);
        if (c < -1e-12) { notes.tell("ריבוע לא יכול להיות שלילי, ולכן **אין פתרון**."); return []; }
        const a = Math.sqrt(Math.max(0, c));
        notes.say("מוציאים שורש, ויש שתי אפשרויות", near(a) ? `${F}=0` : list([a, -a].map((s) => `${F}=${this.W(s)}`)));
        return this.values(w, near(a) ? [0] : [a, -a]);
      }
      if (poly[0] === 0) {
        // t(at + b) = 0
        const n = poly.findIndex((c) => c !== 0);
        const rest = replacePart(fromPoly(poly.slice(n), t), variable(t), w);
        if (n === poly.length - 1) return this.each([w]);
        notes.say("מוציאים גורם משותף", `${trigTex(bin("*", bin("^", w, num(n)), rest))}=0`);
        return this.each([w, rest]);
      }
      notes.say(`מציבים $${t}=${F}$`, `${tex(fromPoly(poly, t))}=0`);
      const ts = solveIt(fromPoly(poly, t), num(0), t, notes);
      return ts === EVERY ? ALL : this.values(w, ts.map((s) => s.value), true);
    }
    notes.say(`מציבים $${t}=${F}$`, `${tex(l)}=${tex(x)}`);
    const ts = solveIt(l, x, t, notes);
    return ts === EVERY ? ALL : this.values(w, ts.map((s) => s.value), true);
  }
  private values(w: Wave, all: readonly number[], back = false): Found {
    const F = trigTex(w);
    return this.union(all.map((a) => {
      if (all.length > 1 || back) this.notes.say(back ? "חוזרים לזווית" : "פותרים כל אפשרות בנפרד", `${F}${written(a).exact ? "=" : r`\approx `}${this.W(a)}`);
      return this.basic(w, a);
    }));
  }

  /** The equation as a polynomial of its waves, just as they are. */
  private raw(D: Expr): { waves: Wave[]; p: Ring } | null {
    const waves = [...wavesOf(D).values()];
    const p = toRing(D, waves.length, (e) => { const i = waves.findIndex((w) => JSON.stringify(w) === JSON.stringify(e)); return i < 0 ? null : ring(waves.length).letter(i); });
    return p && { waves, p };
  }

  /** sin 3x = sin x, sin 2x = −cos x. */
  private pair(D: Expr): Found | null {
    const q = this.raw(D);
    if (!q || q.waves.length !== 2) return null;
    const ts = termsOfRing(q.p);
    if (ts.length !== 2 || ts.some((t) => t.powers.reduce((s, x) => s + x, 0) !== 1) || !near(Math.abs(ts[0].c), Math.abs(ts[1].c))) return null;
    const [w, z] = [q.waves[ts[0].powers.indexOf(1)], q.waves[ts[1].powers.indexOf(1)]];
    const { angles: A, notes } = this;
    const [a, b] = [A.arg(w), A.arg(z)];
    // sin x = cos x is an equation of tan x
    if (sameArg(a, b)) return null;
    const minus = near(ts[0].c, ts[1].c);
    const right: Arg = { of: {}, shift: A.turn / 4 };
    const flat: Arg = { of: {}, shift: A.turn / 2 };
    notes.say("מעבירים כך שבכל אגף תהיה פונקציה אחת", `${trigTex(w)}=${minus ? "-" : ""}${trigTex(z)}`);
    let [f, g] = [z.fn, b];
    if (minus && (z.fn === "sin" || z.fn === "tan" || z.fn === "cot")) {
      g = timesArg(g, -1);
      notes.say(`$-${"\\" + z.fn}\\alpha=${"\\" + z.fn}(-\\alpha)$`, `${trigTex(w)}=${trigTex(A.wave(f as "sin", g))}`);
    } else if (minus) {
      g = plusArg(flat, g, -1);
      notes.say(`$-\\cos\\alpha=\\cos(${this.T(flat.shift)}-\\alpha)$`, `${trigTex(w)}=${trigTex(A.wave("cos", g))}`);
    }
    if (w.fn !== f) {
      const kinds = [w.fn, f].sort().join();
      if (kinds !== "cos,sin" && kinds !== "cot,tan") return null;
      g = plusArg(right, g, -1);
      f = w.fn;
      notes.say(`עוברים לאותה פונקציה בעזרת הזווית המשלימה ל-$${this.T(right.shift)}$`, `${trigTex(w)}=${trigTex(A.wave(f as "sin", g))}`);
    }
    if (f === "sin") return this.equalArgs([[a, g, A.turn], [a, plusArg(flat, g, -1), A.turn]]);
    if (f === "cos") return this.equalArgs([[a, g, A.turn], [a, timesArg(g, -1), A.turn]]);
    return this.equalArgs([[a, g, A.turn / 2]]);
  }

  /** sin²3x = cos²x → sin 3x = ±cos x */
  private squares(D: Expr): Found | null {
    const q = this.raw(D);
    if (!q || q.waves.length !== 2) return null;
    const ts = termsOfRing(q.p);
    if (ts.length !== 2 || ts.some((t) => !t.powers.includes(2) || t.powers.reduce((s, x) => s + x, 0) !== 2) || !near(ts[0].c, -ts[1].c)) return null;
    const [w, z] = ts.map((t) => q.waves[t.powers.indexOf(2)]);
    if (sameArg(this.angles.arg(w), this.angles.arg(z))) return null;
    this.notes.say("מוציאים שורש משני האגפים, ויש שתי אפשרויות", list(["", "-"].map((s) => `${trigTex(w)}=${s}${trigTex(z)}`)));
    return this.union([-1, 1].map((s) => this.solve(bin(s < 0 ? "-" : "+", w, z), num(0))));
  }

  /** sin x + sin 2x + sin 3x = 0 → 2 sin 2x cos x + sin 2x = 0 */
  private sums(D: Expr): Found | null {
    const q = this.raw(D);
    if (!q || q.waves.length < 3) return null;
    const { angles: A, notes } = this;
    const ts = termsOfRing(q.p);
    if (ts.some((t) => t.powers.reduce((s, x) => s + x, 0) !== 1)) return null;
    const all = ts.map((t) => ({ c: t.c, w: q.waves[t.powers.indexOf(1)] }));
    const pairs = all.flatMap((a, i) => all.slice(i + 1).filter((b) => a.w.fn === b.w.fn && /sin|cos/.test(a.w.fn) && near(Math.abs(a.c), Math.abs(b.c))).map((b) => [a, b] as const));
    const joined = ([a, b]: readonly [(typeof all)[number], (typeof all)[number]]): Expr => {
      let [x, y] = [A.arg(a.w), A.arg(b.w)];
      let k = 2 * a.c;
      const minus = !near(a.c, b.c);
      const positive = (g: Arg) => (g.of[this.v] ?? g.shift) >= 0;
      if (minus && !positive(plusArg(x, y, -1))) { [x, y] = [y, x]; k = -k; }
      const m = timesArg(plusArg(x, y), 0.5);
      let d = timesArg(plusArg(x, y, -1), 0.5);
      if (!minus && !positive(d)) d = timesArg(d, -1);
      const [f, g] = a.w.fn === "sin" ? (minus ? ["cos", "sin"] : ["sin", "cos"]) : minus ? ["sin", "sin"] : ["cos", "cos"];
      return scaled(a.w.fn === "cos" && minus ? -k : k, bin("*", A.wave(f as "sin", m), A.wave(g as "sin", d)));
    };
    for (const p of pairs) {
      const others = all.filter((x) => !p.includes(x));
      const more = others.length === 2 ? pairs.filter((x) => x.every((y) => others.includes(y))) : [];
      const parts = [joined(p), ...(others.length === 1 ? [scaled(others[0].c, others[0].w)] : more.length ? [joined(more[0])] : [])];
      if (parts.length !== 2) continue;
      const [first, second] = parts.map((e) => factorsOf(e));
      const same = first.items.find((i) => second.items.some((j) => JSON.stringify(i.base) === JSON.stringify(j.base)));
      if (!same) continue;
      notes.say("סכום הופך למכפלה (הנוסחאות לסכום ולהפרש של סינוסים וקוסינוסים)", `${trigTex(total(parts))}=0`);
      const rest = total([first, second].map((f) => product(bin("/", f.items.reduce<Expr>((s, i) => bin("*", s, i.base), constant(f.c)), same.base))));
      notes.say("מוציאים גורם משותף", `${trigTex(bin("*", same.base, rest))}=0`);
      return this.each([same.base, rest]);
    }
    return null;
  }

  /** sin²x and products become functions of the double angle. */
  private lower(D: Expr): Found | null {
    const q = this.raw(D);
    if (!q) return null;
    const { angles: A, notes } = this;
    const ts = termsOfRing(q.p);
    if (!ts.some((t) => t.powers.reduce((s, x) => s + x, 0) === 2)) return null;
    const out: Expr[] = [];
    for (const t of ts) {
      const own = t.powers.flatMap((p, i) => Array.from({ length: p }, () => q.waves[i]));
      if (own.length < 2) { out.push(own.length ? scaled(t.c, own[0]) : constant(t.c)); continue; }
      if (own.length > 2 || own.some((w) => !/sin|cos/.test(w.fn))) return null;
      const [x, y] = own.map((w) => A.arg(w));
      const [plusG, minusG] = [plusArg(x, y), plusArg(x, y, -1)];
      const f = own.map((w) => w.fn).join();
      const part = (fn: "sin" | "cos", g: Arg, c: number) => {
        const m = g.of[this.v] ?? 0;
        const back = m < 0;
        out.push(near(m) ? constant(c * Math[fn](A.toRadians(g.shift))) : scaled(back && fn === "sin" ? -c : c, A.wave(fn, back ? timesArg(g, -1) : g)));
      };
      const h = t.c / 2;
      if (f === "sin,sin") { part("cos", minusG, h); part("cos", plusG, -h); }
      else if (f === "cos,cos") { part("cos", minusG, h); part("cos", plusG, h); }
      else { part("sin", plusG, h); part("sin", f === "sin,cos" ? minusG : timesArg(minusG, -1), h); }
    }
    const e = total(out);
    const next = this.raw(e);
    if (!next || termsOfRing(next.p).some((t) => t.powers.reduce((s, x) => s + x, 0) > 1)) return null;
    const clean = fromRing(positive(next.p), next.waves);
    const squares = ts.some((t) => t.powers.includes(2));
    notes.say(squares ? r`מורידים חזקה: $\sin^2\alpha=\frac{1-\cos 2\alpha}{2}$, $\cos^2\alpha=\frac{1+\cos 2\alpha}{2}$` : "מכפלה הופכת לסכום (הנוסחאות למכפלה של סינוסים וקוסינוסים)", `${trigTex(clean)}=0`);
    return this.solve(clean, num(0));
  }

  /** Everything with sin and cos of one angle. */
  private oneAngle(L: Expr, R: Expr): Found | null {
    const { angles: A, notes } = this;
    let [l, x] = [L, R];
    const quotient = [...wavesOf(bin("-", l, x)).values()].filter((w) => w.fn === "tan" || w.fn === "cot");
    if (quotient.length) {
      [l, x] = [l, x].map((e) => mapWaves(e, (w) => {
        const [s, c] = (["sin", "cos"] as const).map((f) => A.wave(f, A.arg(w)));
        return w.fn === "tan" ? bin("/", s, c) : w.fn === "cot" ? bin("/", c, s) : w;
      }));
      notes.say("עוברים לסינוס ולקוסינוס", `${trigTex(l)}=${trigTex(x)}`);
    }
    const waves = [...wavesOf(bin("-", l, x)).values()];
    let basis: Basis;
    try {
      basis = new Basis(A, waves.map((w) => A.arg(w)));
    } catch {
      return null;
    }
    if (basis.bases.length !== 1) return null;
    const far = waves.filter((w) => !basis.isBase(A.arg(w)));
    const [s, c] = basis.atoms as [Wave, Wave];
    if (far.length) {
      // cos 2x is written with the function that is already there
      const near2 = waves.filter((w) => basis.isBase(A.arg(w)));
      const doubled = far.filter((w) => w.fn === "sin").length > 0;
      const form = doubled || !near2.length ? "both" : near2.every((w) => w.fn === "sin") ? "sin" : near2.every((w) => w.fn === "cos") ? "cos" : "both";
      if (far.some((w) => Math.abs(Object.values(A.arg(w).of)[0] / Object.values(basis.bases[0].of)[0]) > 4)) return null;
      [l, x] = [l, x].map((e) => mapWaves(e, (w) => (basis.isBase(A.arg(w)) ? w : basis.write(basis.expand(w.fn as "sin", A.arg(w), form)))));
      notes.say(why(A, far, basis, form), `${trigTex(l)}=${trigTex(x)}`);
    }
    const f = toFrac(bin("-", l, x), basis.atoms, basis.atom);
    if (!f) return null;
    if (nothing(f.n)) return ALL;
    let p = f.n;
    if (f.d.length) notes.say(`כופלים במכנה המשותף $${trigTex(denominator(f.d))}$, ומעבירים אגף`, `${trigTex(basis.write(p))}=0`);
    const one = ring(2).constant(1);
    const say = (text: string, q: Ring) => notes.say(text, `${trigTex(basis.write(q))}=0`);

    // a common factor
    const low = content(p);
    if (low.powers.some((k) => k > 0)) {
      const rest = positive(divideRing(p, new Map([[low.powers.join(","), low.c]]))!);
      const letters = [s, c].filter((_, i) => low.powers[i] > 0);
      if (asNumber(rest) === null) {
        say("מעבירים הכול לאגף אחד", p);
        notes.say("מוציאים גורם משותף", `${trigTex(bin("*", basis.write(new Map([[low.powers.join(","), 1]])), basis.write(rest)))}=0`);
        return this.each([...letters, basis.write(rest)]);
      }
      return this.each(letters);
    }
    const whole = positive(low.c !== 1 && low.c !== 0 ? stretch(p, 1 / low.c) : p);
    p = basis.joined(whole);
    if (p.size !== whole.size) say(PYTHAGORAS, p);
    if (nothing(p)) return ALL;
    const total2 = (t: { powers: number[] }) => t.powers[0] + t.powers[1];
    const ts = termsOfRing(p);
    const at = (a: number, b: number) => p.get(`${a},${b}`) ?? 0;
    if (ts.every((t) => t.powers.every((k) => k === 0))) return [];
    if (ts.length > 1 && ts.every((t) => t.powers[1] === 0)) return this.solve(basis.write(p), num(0));
    if (ts.length > 1 && ts.every((t) => t.powers[0] === 0)) return this.solve(basis.write(p), num(0));

    // a sin x + b cos x = 0
    if (ts.length === 2 && ts.every((t) => total2(t) === 1)) {
      const [a, b] = [at(1, 0), at(0, 1)];
      say("מעבירים הכול לאגף אחד", p);
      notes.say(`מחלקים ב-$${trigTex(c)}$. הוא לא אפס, כי אז גם $${trigTex(s)}$ היה אפס`, `${trigTex(bin("+", scaled(a, A.wave("tan", basis.bases[0])), constant(b)))}=0`);
      return this.solve(bin("+", scaled(a, A.wave("tan", basis.bases[0])), constant(b)), num(0));
    }
    // only even powers of one of them
    const [forSin, forCos] = [evenIn(p, 1), evenIn(p, 0)];
    if (forSin || forCos) {
      const [a, b] = [forSin ? basis.only(p, "sin") : null, forCos ? basis.only(p, "cos") : null];
      const own = !!a && (!b || a.size <= b.size);
      const q = positive(own ? a : b!);
      say(`מציבים ${own ? `$${trigTex(bin("^", c, num(2)))}=1-${trigTex(bin("^", s, num(2)))}$` : `$${trigTex(bin("^", s, num(2)))}=1-${trigTex(bin("^", c, num(2)))}$`}`, q);
      if (nothing(q)) return ALL;
      return this.solve(basis.write(q), num(0));
    }
    const B0 = basis.bases[0];
    if (at(1, 1) && ts.every((t) => (t.powers[0] === 1 && t.powers[1] === 1) || total2(t) === 0)) {
      const w = A.wave("sin", timesArg(B0, 2));
      const e = total([scaled(Math.abs(at(1, 1)) / 2, w), constant(at(0, 0) * Math.sign(at(1, 1)))]);
      notes.say(`$2${trigTex(s)}${trigTex(c)}=${trigTex(w)}$`, `${trigTex(e)}=0`);
      return this.solve(e, num(0));
    }
    // a sin² + b sin cos + c cos² = d
    if (ts.every((t) => total2(t) === 2 || total2(t) === 0)) {
      const d = at(0, 0);
      let h = p;
      if (d) {
        h = plus(plus(plus(p, one, -d), ring(2).letter(0, 2), d), ring(2).letter(1, 2), d);
        say(`$1=${trigTex(bin("^", s, num(2)))}+${trigTex(bin("^", c, num(2)))}$, וכך כל האיברים ממעלה שנייה`, h);
      } else say("מעבירים הכול לאגף אחד", h);
      const [a, b, e] = [h.get("2,0") ?? 0, h.get("1,1") ?? 0, h.get("0,2") ?? 0];
      if (!a || !e) return this.solve(basis.write(h), num(0));
      const T = A.wave("tan", basis.bases[0]);
      const q = total([scaled(a, bin("^", T, num(2))), scaled(b, T), constant(e)]);
      notes.say(`מחלקים ב-$${trigTex(bin("^", c, num(2)))}$. הוא לא אפס, כי אז גם $${trigTex(s)}$ היה אפס`, `${trigTex(q)}=0`);
      return this.solve(q, num(0));
    }
    // sin x − cos x and the like as a factor
    const R2 = ring(2);
    for (const [u, k] of [[s, 1], [s, -1], [c, 1], [c, -1], [null, 1], [null, -1]] as const) {
      const f1 = u ? plus(R2.letter(u === s ? 0 : 1), R2.constant(k)) : plus(R2.letter(0), R2.letter(1), k);
      for (const form of [p, basis.only(p, "sin"), basis.only(p, "cos")]) {
        const rest = divideRing(form, f1);
        if (!rest || asNumber(rest) !== null) continue;
        say("מעבירים הכול לאגף אחד", p);
        notes.say("מפרקים לגורמים", `${trigTex(bin("*", basis.write(f1), basis.write(rest)))}=0`);
        return this.each([basis.write(f1), basis.write(rest)]);
      }
    }
    // sin x ± cos x and sin x cos x: the square of the first gives the second
    const [m, a1, b1] = [at(1, 1), at(1, 0), at(0, 1)];
    if (m && a1 && near(Math.abs(a1), Math.abs(b1)) && ts.every((t) => total2(t) <= 1 || (t.powers[0] === 1 && t.powers[1] === 1))) {
      const sign = near(a1, b1) ? 1 : -1;
      const t = this.v === "t" ? "u" : "t";
      const sumOf = basis.write(plus(R2.letter(0), R2.letter(1), sign));
      const poly: Poly = [at(0, 0) - (sign * m) / 2, a1, (sign * m) / 2];
      const up = poly[2] < 0 ? poly.map((x) => -x) : poly;
      notes.say(`מציבים $${t}=${trigTex(sumOf)}$. מעלים בריבוע: $${t}^2=1${sign > 0 ? "+" : "-"}2${trigTex(s)}${trigTex(c)}$, ולכן $${trigTex(s)}${trigTex(c)}=\\frac{${sign > 0 ? `${t}^2-1` : `1-${t}^2`}}{2}$`, `${tex(fromPoly(up, t))}=0`);
      const roots = solveIt(fromPoly(up, t), num(0), t, notes);
      if (roots === EVERY) return ALL;
      return this.union(roots.map((q) => {
        notes.say("חוזרים לזווית", `${trigTex(sumOf)}=${tex(q.expr)}`);
        return this.solve(sumOf, constant(q.value));
      }));
    }
    // a sin x + b cos x = c
    if (ts.every((t) => total2(t) <= 1)) {
      const [a, b, d] = [at(1, 0), at(0, 1), -at(0, 0)];
      const flip = a < 0 ? -1 : 1;
      const size = Math.hypot(a, b);
      const phi = A.fromRadians(Math.atan2(b * flip, a * flip));
      const left = (k: number) => trigTex(total([scaled((a * flip) / k, s), scaled((b * flip) / k, c)]));
      notes.say("מעבירים את המספר לאגף השני", `${left(1)}=${this.W(d * flip)}`);
      notes.say(`מחלקים ב-$\\sqrt{a^2+b^2}=${this.W(size)}$`, `${left(size)}=${this.W((d * flip) / size)}`);
      const g = plusArg(basis.bases[0], { of: {}, shift: phi });
      const w = A.wave("sin", g) as Wave;
      const e = A.exact(phi) ? "=" : r`\approx `;
      notes.say(`זווית עזר: $\\cos\\varphi=${this.W((a * flip) / size)}$ ו-$\\sin\\varphi=${this.W((b * flip) / size)}$, כלומר $\\varphi${e}${this.T(phi)}$. לפי הנוסחה לסינוס של סכום`, `${trigTex(w)}=${this.W((d * flip) / size)}`);
      return this.basic(w, (d * flip) / size);
    }
    return null;
  }
}
/** The same equation, with a positive leading term. */
const positive = (p: Ring): Ring => {
  const ts = termsOfRing(p);
  const size = (t: { powers: readonly number[] }) => t.powers.reduce((a, b) => a + b, 0);
  const top = Math.max(...ts.map(size));
  const first = ts.filter((t) => size(t) === top).sort((a, b) => b.powers[0] - a.powers[0])[0];
  return first && first.c < 0 ? stretch(p, -1) : p;
};
const PYTHAGORAS = r`משתמשים בזהות $\sin^2\alpha+\cos^2\alpha=1$`;

const turned = (e: Expr): Expr => (e.t === "neg" ? e.a : e.t === "num" ? num(-e.v) : { t: "neg", a: e });

/** The parts that can't be zero, from the denominators and from tan and cot. */
export function conditions(e: Expr, A: Angles, out: Expr[] = []): Expr[] {
  const push = (x: Expr) => { if (hasWave(x) && !out.some((y) => JSON.stringify(y) === JSON.stringify(x))) out.push(x); };
  if (isWave(e)) {
    const w = e as Wave;
    if (w.fn === "tan") push(A.wave("cos", A.arg(w)));
    if (w.fn === "cot") push(A.wave("sin", A.arg(w)));
  } else if (e.t === "neg") conditions(e.a, A, out);
  else if (e.t === "bin") {
    conditions(e.a, A, out);
    conditions(e.b, A, out);
    if (e.op === "/" && hasVariable(e.b)) factorsOf(e.b).items.forEach((i) => push(i.base));
  } else if (e.t === "call") e.args.forEach((x) => conditions(x, A, out));
  return out;
}

const mod = (x: number, m: number) => ((x % m) + m) % m;
const same = (x: number, m: number) => { const r0 = mod(x, m); return Math.min(r0, m - r0) < 1e-7 * m; };
/** Fewer families that say the same: 0° + 360°k and 180° + 360°k are 180°k. */
export function mergeFamilies(all: readonly Family[]): Family[] {
  const middle = (f: Family): Family => { const a = mod(f.at, f.every); const x = a > f.every / 2 + 1e-9 * f.every ? a - f.every : a; return { ...f, at: Math.abs(x) < 1e-9 * f.every ? 0 : x }; };
  let out = [...all].sort((a, b) => a.every - b.every).reduce<Family[]>((s, f) => (s.some((g) => same(f.every, g.every) && same(f.at - g.at, g.every)) ? s : [...s, middle(f)]), []);
  for (let again = true; again; ) {
    again = false;
    search: for (const f of out) for (const n of [2, 3, 4, 5, 6]) {
      const every = f.every / n;
      const group = Array.from({ length: n }, (_, j) => out.find((g) => near(g.every, f.every) && same(g.at - f.at - j * every, f.every)));
      if (group.some((g) => !g)) continue;
      out = [...out.filter((g) => !group.includes(g)), middle({ at: f.at, every })];
      again = true;
      break search;
    }
  }
  return out.sort((a, b) => a.every - b.every || Math.abs(a.at) - Math.abs(b.at) || b.at - a.at);
}

/** The solutions of an equation in sin, cos and tan of the unknown. */
export function solveTrig(latex: string, chosen: Unit = "deg", range: ((unit: Unit) => Range) | null = null): TrigSolved {
  const unit = unitOf(latex, chosen);
  const A = new Angles(unit);
  A.absolute = true;
  const [L0, R0] = readSides(latex);
  if (!hasWave(L0) && !hasWave(R0)) throw new NoWay("אין כאן פונקציה טריגונומטרית");
  const letters = [...new Set([...lettersOf(L0), ...lettersOf(R0)])];
  if (!letters.length) throw new NoWay("אין כאן נעלם");
  if (letters.length > 1) throw new NoWay(`יש כאן כמה אותיות (${letters.map(letterTex).join(", ")}). במשוואה צריך להיות נעלם אחד. להוכחת זהות בוחרים "הוכחת זהות"`);
  const v = letters[0];
  const [L, R] = [A.read(L0), A.read(R0)];
  const s = new Solver(A, v);
  const { notes } = s;
  const name = letterTex(v);
  const eq = `${trigTex(L)}=${trigTex(R)}`;
  // a range that was typed after the equation comes first
  const inside = splitRange(latex.trim().replace(/[.,;]\s*$/, "")).range ?? range?.(unit) ?? null;
  const rangeTex = inside && `${A.tex(inside.lo)}${inside.open[0] ? "<" : r`\le `} ${name}${inside.open[1] ? "<" : r`\le `} ${A.tex(inside.hi)}`;
  const question = `פתור את המשוואה: $\\displaystyle ${eq}$${rangeTex ? ` בתחום $${rangeTex}$` : ""}`;
  notes.say("המשוואה", eq);
  const banned = [L, R].reduce<Expr[]>((out, e) => conditions(e, A, out), []);
  if (banned.length) notes.aside("תחום ההגדרה", banned.map((e) => `${trigTex(e)}\\ne 0`).join(",\\ "));
  const found = s.solve(L, R);

  const D = (x: number) => A.at(L, { [v]: x }) - A.at(R, { [v]: x });
  const size = (x: number) => 1 + Math.abs(A.at(L, { [v]: x })) + Math.abs(A.at(R, { [v]: x }));
  const allowed = (x: number) => banned.every((e) => Math.abs(A.at(e, { [v]: x })) > 1e-9);
  const fits = (x: number) => allowed(x) && Math.abs(D(x)) < 1e-7 * size(x);
  if (found === ALL) {
    notes.tell(banned.length ? "המשוואה נכונה **לכל זווית בתחום ההגדרה**." : "המשוואה נכונה **לכל זווית**: זו זהות.");
    return { steps: notes.steps, answer: `${name}\\in\\mathbb{R}`, verified: [0.13, 0.31, 0.57, 0.83].every((t) => !allowed(t * A.turn) || fits(t * A.turn)), families: ALL, question };
  }

  // a family can be partly outside the domain
  let dropped = false;
  const good = mergeFamilies(found).flatMap((f) => {
    const n = [1, 2, 3, 4, 6, 8, 12].find((m) => Array.from({ length: 24 }, (_, k) => allowed(f.at + k * f.every) === allowed(f.at + (k % m) * f.every)).every(Boolean)) ?? 24;
    const parts = Array.from({ length: n }, (_, k) => ({ at: f.at + k * f.every, every: n * f.every }));
    const left = parts.filter((p) => allowed(p.at));
    if (left.length < parts.length) dropped = true;
    return left.length === parts.length ? [f] : left;
  });
  const families = mergeFamilies(good);
  if (dropped) notes.tell(families.length ? "חלק מהזוויות מאפסות מכנה, ולכן הן **נפסלות**." : "כל הזוויות האלה מאפסות מכנה, ולכן הן **נפסלות**.");
  const answer = families.length ? s.families(families) : "אין פתרון";
  const last = notes.steps[notes.steps.length - 1];
  if (families.length && last.latex === answer) last.why = `${last.why} (לכל $k$ שלם)`;
  else if (families.length) notes.aside("הפתרון הכללי, לכל $k$ שלם", answer);
  else notes.tell("**אין פתרון.**");

  // nothing that numbers find may be missing
  const covered = (x: number) => families.some((f) => Math.abs(mod(x - f.at + f.every / 2, f.every) - f.every / 2) < 1e-5 * A.turn);
  const period = 2 * A.turn;
  const verified = families.every((f) => [-3, -2, -1, 0, 1, 2, 3].every((k) => fits(f.at + k * f.every))) && scan(D, size, period).filter(allowed).every(covered);
  const approx = families.some((f) => !A.exact(f.at));
  let note = approx ? "חלק מהזוויות מעוגלות, כי אין להן ערך פשוט." : undefined;

  if (inside && families.length) {
    const { lo, hi, open } = inside;
    const eps = 1e-9 * A.turn;
    const inRange = (x: number) => (open[0] ? x > lo + eps : x >= lo - eps) && (open[1] ? x < hi - eps : x <= hi + eps);
    const hits: number[] = [];
    for (const f of families) {
      const ks: number[] = [];
      for (let k = Math.ceil((lo - f.at) / f.every - 1e-9); f.at + k * f.every <= hi + eps && ks.length < 60; k++) if (inRange(f.at + k * f.every)) ks.push(k);
      const xs = ks.map((k) => f.at + k * f.every);
      hits.push(...xs);
      const line = xs.length && xs.length <= 8 ? ks.map((k, i) => `k=${k}:\\ ${A.tex(xs[i])}`).join(",\\quad ") : "";
      if (line) notes.aside(`הפתרונות בתחום מתוך $${s.families([f])}$`, line);
      else if (!xs.length) notes.tell(`ל-$${s.families([f])}$ אין פתרון בתחום.`);
    }
    const xs = hits.sort((a, b) => a - b).filter((x, i, all) => !i || x - all[i - 1] > eps);
    if (xs.length > 40) throw new NoWay("יש בתחום הזה יותר מ-40 פתרונות. צריך לבחור תחום קטן יותר");
    if (xs.length) notes.aside(`הפתרונות בתחום $${rangeTex}$`, `${name}${xs.every((x) => A.exact(x)) ? "=" : r`\approx `}${xs.map((x) => A.tex(x)).join(",\\ ")}`);
    else notes.tell(`**אין פתרון בתחום** $${rangeTex}$.`);
    note = note && xs.every((x) => A.exact(x)) ? undefined : note;
  }
  return { steps: notes.steps, answer, verified, families, question, note };
}

/** Where a function is zero, by its sign and by its low points. */
function scan(f: (x: number) => number, size: (x: number) => number, end: number): number[] {
  const n = 2880;
  const out: number[] = [];
  const small = (x: number) => Math.abs(f(x)) < 1e-7 * size(x);
  const at = (i: number) => ((i + 0.123) * end) / n;
  const ys = Array.from({ length: n + 1 }, (_, i) => f(at(i)));
  for (let i = 0; i < n; i++) {
    let [a, b] = [at(i), at(i + 1)];
    if (ys[i] * ys[i + 1] < 0) {
      for (let j = 0; j < 60; j++) { const m = (a + b) / 2; if (f(a) * f(m) <= 0) b = m; else a = m; }
      if (small((a + b) / 2)) out.push((a + b) / 2);
    } else if (i > 0 && Math.abs(ys[i]) <= Math.abs(ys[i - 1]) && Math.abs(ys[i]) <= Math.abs(ys[i + 1])) {
      a = at(i - 1);
      for (let j = 0; j < 100; j++) { const [p, q] = [a + (b - a) / 3, b - (b - a) / 3]; if (Math.abs(f(p)) < Math.abs(f(q))) b = q; else a = p; }
      if (small((a + b) / 2)) out.push((a + b) / 2);
    }
  }
  return out;
}
