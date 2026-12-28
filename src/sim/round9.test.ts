import { describe, expect, it } from "vitest";
import { quad } from "../analysis/quadrature";
import { density, lawOf, ownDensity, typedLaw } from "./density";
import { fieldsOf } from "./edit";
import { areaTo, endsOf, improper, ownImproper } from "./improper";
import { drawSim, SIMS } from "./index";
import { directional } from "./space/directional";
import type { SimId, SimState } from "./types";

const r = String.raw;
const clean = (t: string) => t.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
const draw = (id: SimId, s: SimState = {}) => SIMS[id].draw({ ...SIMS[id].initial, ...s }, () => true);
const facts = (id: SimId, s: SimState = {}) => Object.fromEntries(draw(id, s).facts.map((f) => [f.id, clean(f.value)]));
const good = (id: SimId, state: SimState, title: string) => {
  const v = draw(id, state);
  expect(v.svg, title).not.toMatch(/NaN|undefined|Infinity/);
  for (const h of v.handles) expect(h.x > 0 && h.x < 640 && h.y > 0 && h.y < 380, `${title} ${h.id} ${h.x} ${h.y}`).toBe(true);
};
const play = (id: SimId, s: SimState, title: string) => {
  const sim = SIMS[id];
  let state = sim.start!(s);
  for (let i = 0; i < 2000; i++) {
    const next = sim.step(state, 0.1);
    state = next.state;
    good(id, state, title);
    if (next.done) return state;
  }
  throw new Error("never ends");
};

it("every example draws, plays to the end, and has its handles inside the picture", () => {
  for (const id of ["improper", "directional", "density"] as const) {
    const sim = SIMS[id];
    for (const c of sim.controls(sim.initial)) {
      if (c.kind !== "choice") continue;
      for (const [value, title] of c.options) {
        const state = c.set(value);
        expect((sim.controls(state).find((x) => x.label === c.label) as { value: string }).value, title).toBe(value);
        good(id, state, title);
        const end = play(id, state, title);
        // a second click on play starts again
        expect(sim.step(sim.start!(end), 0.01).done, title).toBe(false);
      }
    }
  }
});

describe("an improper integral", () => {
  const at = (latex: string, from: string, to: string) => ({ ...improper.initial, latex, from, to, b: 2, zoom: 0 });
  it("the area below is the integral up to b, at every distance", () => {
    for (const [latex, from, to, F] of [
      [r`\frac{1}{x^2}`, "1", "∞", (b: number) => 1 - 1 / b],
      [r`\frac{1}{1+x^2}`, "-∞", "0", (b: number) => -Math.atan(b)],
      [r`\frac{1}{\sqrt{x}}`, "0", "1", (b: number) => 2 - 2 * Math.sqrt(b)],
      [r`\ln x`, "0", "1", (b: number) => -1 - b * Math.log(b) + b],
      [r`\frac{1}{3-x}`, "1", "3", (b: number) => Math.log(2) - Math.log(3 - b)],
    ] as const) for (const zoom of [0, 1, 2]) {
      const s = { ...at(latex, from, to), zoom };
      const { a, p, dir } = endsOf(s);
      for (const part of [0.05, 0.3, 0.9]) {
        const b = Number.isFinite(p) ? p - dir * Math.abs(a - p) * part * 10 ** -zoom : a + dir * 10 ** (zoom + 1) * part;
        expect(areaTo(s)(b), `${latex} ${zoom} ${b}`).toBeCloseTo(F(b), 5);
      }
    }
  });
  it("says where it goes, and only when it's uncovered", () => {
    expect(facts("improper", at(r`\frac{1}{x^2}`, "1", "∞"))).toEqual({ result: "מתכנס ל-1" });
    expect(facts("improper", at(r`\frac{1}{x}`, "1", "∞"))).toEqual({ result: "מתבדר" });
    expect(facts("improper", at(r`\frac{1}{x}`, "0", "1"))).toEqual({ result: "מתבדר" });
    expect(facts("improper", at(r`\sin x`, "0", "∞"))).toEqual({ result: "לא הוכרע" });
    const s = { ...improper.initial };
    expect(improper.draw(s, () => false).svg).not.toBe(improper.draw(s, () => true).svg);
  });
  it("doesn't take an integral that isn't one improper end", () => {
    expect(() => endsOf(at("x^2", "0", "2"))).toThrow("אינטגרל רגיל");
    expect(() => endsOf(at(r`\frac{1}{x^2}`, "0", "∞"))).toThrow("שני הקצוות");
    expect(() => endsOf(at(r`\frac{1}{x-2}`, "1", "∞"))).toThrow("בתוך הקטע");
    expect(() => endsOf(at("e^{-x}", "∞", "0"))).toThrow("קטן מהשני");
  });
  it("b is held inside the picture, and closer pictures bring it closer", () => {
    const s = ownImproper(r`\frac{1}{\sqrt{x}}`, "0", "1");
    const near = improper.drag(s, "b", 0, 0);
    expect(near.b).toBeGreaterThan(0);
    expect(near.b).toBeLessThan(0.02);
    const zoom = improper.controls(s)[1];
    if (zoom.kind !== "tools") throw new Error("tools expected");
    expect(zoom.set("2").b).toBeLessThanOrEqual(0.01);
    expect(fieldsOf("improper", s)).toEqual({ "sims.id": "improper", "sims.f": s.latex, "sims.from": "0", "sims.to": "1" });
  });
});

describe("a directional derivative", () => {
  it("the slope is the gradient times u, and the greatest one is its length", () => {
    for (const deg of [0, 37, 143, 260]) {
      const u = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
      const f = facts("directional", { f: "x^2-y^2", x: 1, y: 0.5, deg });
      expect(Number(f.slope.replace(/[^\d.-]/g, ""))).toBeCloseTo(2 * u[0] - u[1], 2);
      expect(f).toMatchObject({ grad: "(2, -1)", most: "√5" });
    }
  });
  it("has no gradient at the tip of a cone, and says that a critical point is flat", () => {
    expect(draw("directional", { f: r`\sqrt{x^2+y^2}`, x: 0, y: 0 }).note).toContain("אין גרדיאנט");
    expect(draw("directional", { x: 0, y: 0 }).hint).toContain("קריטית");
  });
  it("draws a surface that isn't defined everywhere, or runs off to infinity", () => {
    good("directional", { f: r`\sqrt{4-x^2-y^2}`, x: 1, y: 0.5 }, "half a ball");
    good("directional", { f: r`\frac{1}{x^2+y^2}`, x: 1, y: 0.5 }, "a pole");
    good("directional", { f: "3" }, "flat");
    expect(directional.drag({ ...directional.initial, f: r`\sqrt{1-x^2-y^2}`, x: 0, y: 0 }, "p", 630, 10)).toMatchObject({ x: 0, y: 0 });
  });
  it("keeps the field of a surface that can't be read", () => {
    const { view, controls } = drawSim("directional", { f: "x^2+" }, []);
    expect(view.note).toBeTruthy();
    expect(controls.some((c) => c.kind === "text" && c.value === "x^2+")).toBe(true);
  });
});

describe("a density and its cumulative distribution", () => {
  const kinds = density.controls(density.initial)[0];
  if (kinds.kind !== "choice") throw new Error("examples expected");
  const states = kinds.options.map(([v]) => kinds.set(v));
  it("the height below is the area above, and the inverse goes back", () => {
    for (const s of states) {
      const { f, F, back, left, right } = lawOf(s);
      const steps = ["die", "binomial", "geometric"].includes(s.kind);
      for (const part of [0.2, 0.45, 0.8]) {
        const x = left + part * (right - left);
        const cuts = [Math.max(left, -50), ...(s.points && s.kind === "points" ? [0, 2, 4, 6, 8] : []), s.p1, s.p2, s.p3, 0, 3].filter((c) => c < x && c >= left).sort((a, b) => a - b);
        const area = steps ? Array.from({ length: Math.floor(x) + 1 }, (_, k) => f(k)).reduce((a, b) => a + b, 0) : [...cuts, x].slice(1).reduce((sum, to, i) => sum + quad(f, cuts[i], to), 0) + (s.kind === "normal" ? F(left) : 0);
        expect(F(x), `${s.kind} ${x}`).toBeCloseTo(area, 6);
      }
      for (const q of [0.1, 0.5, 0.9]) expect(F(back(q)), `${s.kind} ${q}`)[steps ? "toBeGreaterThanOrEqual" : "toBeCloseTo"](steps ? q - 1e-9 : q, 8);
    }
  });
  it("finds the constant of a typed density, and covers it", () => {
    expect(facts("density", { kind: "typed", t: 2 })).toMatchObject({ c: "1/9", p: "≈ 0.2963" });
    expect(typedLaw("cxe^{-x}", "0", "∞").c).toBeCloseTo(1, 8);
    expect(typedLaw(r`\frac{c}{x^3}`, "1", "∞").c).toBeCloseTo(2, 6);
    expect(typedLaw(r`\frac{c}{\sqrt{x}}`, "0", "1").c).toBeCloseTo(0.5, 6);
    // without a letter, the whole of it is multiplied
    expect(typedLaw("2x", "0", "1").c).toBeCloseTo(1, 8);
    for (const [latex, lo, hi, message] of [["cx", "-1", "2", "מחליפה סימן"], [r`\frac{c}{x}`, "1", "∞", "אינסופי"], ["x+c", "0", "1", "לכפול"], ["ax+b", "0", "1", "יותר מקבוע"]]) expect(() => typedLaw(latex, lo, hi), latex).toThrow(message);
    expect(fieldsOf("density", { ...density.initial, ...ownDensity("cx", "0", "2") })).toEqual({ "sims.id": "density", "sims.density": "cx", "sims.from": "0", "sims.to": "2" });
  });
  it("an interval is a difference, and a discrete one doesn't count its beginning", () => {
    expect(facts("density", { mode: "interval", t: 3, u: 5 })).toEqual({ Fb: "0.8", Fa: "0.4", p: "0.4" });
    expect(facts("density", { kind: "die", p1: 6, mode: "interval", t: 2, u: 4 }).p).toBe("≈ 0.3333");
    expect(facts("density", { mode: "inverse", q: 0.5 })).toEqual({ x: "3.5" });
    expect(facts("density", { kind: "die", p1: 6, mode: "inverse", q: 0.51 })).toEqual({ x: "4" });
  });
  it("the area stays 1 while a point of the broken line is dragged", () => {
    const start = states.find((s) => s.kind === "points")!;
    let s = start;
    for (const [id, x, y] of [["n1", 200, 30], ["n1", 90, 170], ["n4", 40, 100], ["n0", 600, 20], ["n2", 300, 169], ["n3", 300, 169]] as const) {
      s = density.drag(s, id, x, y);
      const { F, f, left, right } = lawOf(s);
      expect(F(right)).toBe(1);
      expect(F(left)).toBe(0);
      expect(Array.from({ length: 4000 }, (_, i) => f(left + ((i + 0.5) * (right - left)) / 4000)).reduce((a, b) => a + b) * (right - left) / 4000).toBeCloseTo(1, 3);
      good("density", s, `${id} ${s.points}`);
    }
    // the point stays under the mouse
    const top = density.draw(start, () => true).handles.find((h) => h.id === "n2")!;
    const moved = density.draw(density.drag(start, "n2", top.x, top.y - 30), () => true).handles.find((h) => h.id === "n2")!;
    expect(moved.y).toBeCloseTo(top.y - 30, 0);
  });
  it("the shape is dragged only as far as it stays a density", () => {
    for (const s of states) for (const h of density.draw(s, () => true).handles) for (const [x, y] of [[0, 0], [640, 380], [320, 100]]) good("density", density.drag(s, h.id, x, y), `${s.kind} ${h.id} ${x}`);
  });
});

describe("the edges of the three simulations", () => {
  const all = () => true;
  const own = (f: string, lo: string, hi: string) => ({ ...density.initial, ...ownDensity(`f(x)=${f}`, lo, hi) }) as typeof density.initial;
  const fact = (sim: { facts: { id: string; value: string }[] }, id: string) => sim.facts.find((x) => x.id === id)?.value;

  it("a density may have a corner, or be narrow and far", () => {
    const constant = (f: string, lo: string, hi: string) => fact(density.draw(own(f, lo, hi), all), "c");
    expect(constant("c(1-|x|)", "-1", "1")).toBe("1");
    expect(constant("c|x-1|", "0", "3")).toBe("2/5");
    expect(constant("ce^{-(x-50)^2}", "-∞", "∞")).toBe("≈ 0.5642");
    expect(constant("cx^2", "0", "30")).toBe("1/9000");
    expect(constant("cx^3", "0", "100")).toBe("1/25000000");
    for (const [f, lo, hi] of [["\\frac{c}{x}", "0", "1"], ["\\frac{c}{x^2}", "-1", "1"], ["\\frac{c}{x}", "1", "∞"]]) expect(() => ownDensity(f, lo, hi)).toThrow(/אינסופי/);
    const far = own("cx", "100", "101");
    expect([far.t, far.u]).toEqual([100.5, 100.8]);
  });

  it("a percentile outside the picture keeps its value", () => {
    const at = (s: Partial<typeof density.initial>) => density.draw({ ...density.initial, mode: "inverse", ...s }, all);
    expect(fact(at({ kind: "geometric", p1: 0.05, q: 0.75 }), "x")).toBe("28");
    expect(fact(at({ kind: "exponential", p1: 0.2, q: 0.9 }), "x")).toBe("≈ 11.513");
    expect(at({ kind: "exponential", p1: 0.2, q: 0.9 }).hint).toMatch(/מחוץ לתמונה/);
    expect(at({ kind: "exponential", p1: 0.5, q: 0.5 }).hint).toBeUndefined();
  });

  it("b doesn't pass the fixed end, and a point inside is found also when it's far", () => {
    for (const to of ["2/3", "e"]) expect(improper.draw({ ...ownImproper("\\frac{1}{\\sqrt{x}}", "0", to), b: 5 }, all).svg).not.toMatch(/NaN/);
    expect(() => endsOf({ latex: "\\frac{1}{x^2}", from: "-1", to: "1" })).toThrow(/בתוך הקטע/);
    expect(() => endsOf({ latex: "\\frac{1}{(x-300)^2}", from: "0", to: "∞" })).toThrow(/בתוך הקטע/);
  });

  it("the area of a fast wave is the same from every distance, or isn't written", () => {
    const wave = { latex: "\\sin(x^2)", from: "0", to: "∞" };
    const at97 = areaTo({ ...wave, zoom: 1 })(97);
    expect(at97).toBeCloseTo(0.6318, 3);
    expect(areaTo({ ...wave, zoom: 2 })(97)).toBeCloseTo(at97, 5);
    const far = improper.draw({ ...wave, zoom: 2, b: 970 }, all);
    expect(far.note).toMatch(/מתנדנדת/);
    expect(far.svg).not.toMatch(/NaN/);
  });

  it("a direction where the gradient doesn't give the slope, or where there is none", () => {
    const at = (s: Partial<typeof directional.initial>) => directional.draw({ ...directional.initial, x: 0, y: 0, ...s }, all);
    const root = at({ f: "\\sqrt{|xy|}", deg: 45 });
    expect(fact(root, "slope")).toBe("≈ 0.707");
    expect(root.note).toMatch(/לא דיפרנציאבילית/);
    const edge = at({ f: "\\sqrt{x}", deg: 180 });
    expect(fact(edge, "slope")).toMatch(/לא מוגדרת/);
    expect(edge.svg).not.toMatch(/NaN|Infinity/);
    expect(fact(at({ f: "\\sqrt{x}", deg: 0 }), "slope")).toBe("אינסופית");
    const hole = at({ f: "\\frac{1}{x^2+y^2}" });
    expect(hole.handles).toHaveLength(2);
    expect(hole.note).toMatch(/לא מוגדרת בנקודה P/);
  });
});
