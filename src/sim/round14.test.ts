import { describe, expect, it } from "vitest";
import { arcLength } from "./arcLength";
import { ALL, drawSim, SIMS } from "./index";
import { boxOf, sandwich } from "./sandwich";
import { slice } from "./space/slice";
import type { Sim, SimId, SimState } from "./types";

const NEW: SimId[] = ["sandwich", "arc-length", "slice"];
/** The states of the ready examples, with their names. */
const examples = (id: SimId) => {
  const sim = SIMS[id];
  const [first] = sim.controls(sim.initial);
  if (first.kind !== "choice") throw new Error("no examples");
  return first.options.map(([value, title]) => ({ title, state: first.set(value) }));
};
const facts = (id: SimId, state: SimState) => Object.fromEntries(drawSim(id, state, [ALL]).view.facts.map((f) => [f.id, f.value]));
const number = (v: string) => Number(v.replace("≈ ", ""));

describe.each(NEW)("%s", (id) => {
  it.each(examples(id).map(({ title, state }) => [title, state] as const))("draws and plays: %s", (_, state) => {
    const sim = SIMS[id] as Sim<SimState>;
    let s = sim.start?.(state) ?? state;
    for (let i = 0; i < 3000; i++) {
      if (i % 60 === 0) {
        const { view } = drawSim(id, s, [ALL]);
        expect(view.note).toBeUndefined();
        expect(view.svg).not.toMatch(/NaN|undefined|Infinity|data-mjx-error/);
      }
      const next = sim.step(s, 0.05);
      s = next.state;
      if (next.done) { expect(drawSim(id, s, []).view.note).toBeUndefined(); expect(sim.start!(s)).not.toEqual(s); return; }
    }
    throw new Error("never ends");
  });
  it("answers are covered in the picture too", () => {
    const [covered, open] = [drawSim(id, undefined, []), drawSim(id, undefined, [ALL])];
    if (id !== "sandwich") expect(covered.view.svg).not.toBe(open.view.svg);
    expect(open.view.facts.length).toBeGreaterThan(1);
  });
});

describe("sandwich", () => {
  const at = (low: string, mid: string, high: string, more = {}) => ({ ...sandwich.initial, low, mid, high, ...more });
  it("the box closes on the limit", () => {
    const sizes = [0.9, 0.5, 0.2, 0.05].map((t) => { const [lo, hi] = boxOf({ ...sandwich.initial, t }); return hi - lo; });
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
    expect(sizes[3]).toBeCloseTo(2 * 0.025 ** 2, 9);
  });
  it("needs both sides to have one finite limit", () => {
    expect(facts("sandwich", at("-1", "\\sin\\frac{1}{x}", "1")).result).toMatch(/לא עונה.*לא קיים/);
    expect(facts("sandwich", at("-1", "x", "1")).result).toMatch(/לא עונה.*0/);
    expect(facts("sandwich", at("\\frac{1}{x^2}", "\\frac{2}{x^2}", "\\frac{3}{x^2}")).result).toMatch(/סופי.*∞/);
  });
  it("checks that the one in the middle is between them", () => {
    expect(drawSim("sandwich", at("-x^2", "x", "x^2"), []).view.note).toMatch(/לא נכון/);
    expect(facts("sandwich", at("-x^2", "x", "x^2")).result).toMatch(/לא חל/);
    // it's enough near the point: x² ≤ |x| only up to 1
    const near = drawSim("sandwich", at("0", "x^2", "\\left|x\\right|", { reach: 3 }), [ALL]).view;
    expect(near.note).toBeUndefined();
    expect(near.hint).toMatch(/קטן מ-/);
    expect(near.facts[2].value).toMatch(/לפי המשפט/);
  });
  it("sequences, also when the numbers are too big to calculate", () => {
    expect(facts("sandwich", { ...sandwich.initial, kind: "seq", low: "3", mid: "\\sqrt[n]{2^n+3^n}", high: "3\\sqrt[n]{2}", t: 0.2 }).result).toMatch(/3.*לפי המשפט/);
    expect(drawSim("sandwich", { ...sandwich.initial, kind: "seq", low: "0", mid: "\\frac{1}{n}", high: "\\frac{2}{n^2}", t: 0.2 }, []).view.note).toMatch(/לא נכון/);
  });
  it("doesn't take two places that look alike for a limit", () => {
    expect(facts("sandwich", { ...sandwich.initial, kind: "seq", low: "0", mid: "\\frac{1+(-1)^n}{2}", high: "1", t: 0.2 }).result).not.toMatch(/: 1/);
  });
  it("it's enough very near the point, or very far on", () => {
    expect(facts("sandwich", at("0", "x^2", "\\frac{\\left|x\\right|}{100}")).result).toMatch(/לפי המשפט/);
    const far = drawSim("sandwich", { ...sandwich.initial, kind: "seq", low: "0", mid: "\\frac{2000}{n^2}", high: "\\frac{1}{n}", t: 0.2 }, [ALL]).view;
    expect(far.note).toBeUndefined();
    expect(far.hint).toMatch(/1999/);
    expect(far.facts[2].value).toMatch(/לפי המשפט/);
    // and a little too low everywhere is still wrong
    expect(facts("sandwich", at("0", "x^2", "0.99x^2")).result).toMatch(/לא חל/);
    expect(facts("sandwich", at("0", "\\frac{1-\\cos x}{x^2}", "\\frac{1}{2}")).result).toMatch(/לא עונה/);
  });
  it("says when the limit of a side wasn't found", () => {
    const { view } = drawSim("sandwich", { ...sandwich.initial, kind: "inf", low: "0", mid: "\\frac{1}{x}", high: "\\frac{2+\\sin x}{\\ln(x+2)}", t: 0.2 }, [ALL]);
    expect(view.hint).toMatch(/לא מצא את הגבול של הצד העליון/);
    expect(view.facts[2].value).toMatch(/לא הוכרע/);
  });
  it("a function on one side only", () => {
    expect(facts("sandwich", at("0", "\\sqrt{x}", "2\\sqrt{x}")).result).toMatch(/0.*לפי המשפט/);
  });
  it("dragging sets the distance", () => {
    const { handles } = sandwich.draw(sandwich.initial, () => true);
    expect(sandwich.drag(sandwich.initial, "e", handles[0].x, handles[0].y).t).toBeCloseTo(sandwich.initial.t, 6);
  });
});

describe("arc length", () => {
  const length = (state: SimState) => facts("arc-length", { ...arcLength.initial, ...state });
  it("the known lengths", () => {
    expect(length({ f: "f(x)=3x", from: "0", to: "2" })).toMatchObject({ length: "2√10", gap: "0" });
    expect(number(length({ f: "f(x)=x\\sqrt{x}", from: "0", to: "4" }).length)).toBeCloseTo((8 * (10 ** 1.5 - 1)) / 27, 2);
    expect(length({ f: "f(x)=\\sqrt{1-x^2}", from: "-1", to: "1" }).length).toBe("π");
    expect(length({ kind: "path", f: "(t-\\sin t,1-\\cos t)", from: "0", to: "2π" }).length).toBe("8");
  });
  it("more pieces are never shorter when the old points stay", () => {
    const gaps = [1, 2, 4, 8, 16, 32].map((n) => number(length({ n }).gap));
    expect(gaps).toEqual([...gaps].sort((a, b) => b - a));
    expect(gaps[5]).toBeLessThan(0.001);
  });
  it("a click on another piece enlarges it, and a piece that is gone is replaced", () => {
    const s = { ...arcLength.initial, n: 10, pick: 9 };
    const { handles } = arcLength.draw(s, () => true);
    expect(arcLength.drag({ ...s, pick: 0 }, "pick", handles[0].x, handles[0].y).pick).toBe(9);
    expect(drawSim("arc-length", { ...s, n: 3 }, []).view.svg).toContain("ה-");
  });
  it("sin² + cos² is written as 1", () => {
    const circle = { ...arcLength.initial, kind: "path", f: "(\\cos t,\\sin t)", to: "2π", stage: 2 };
    expect(drawSim("arc-length", circle, []).view.note).toBeUndefined();
  });
  it("says what is wrong", () => {
    expect(drawSim("arc-length", { from: "2", to: "1" }, []).view.note).toMatch(/מהקטן לגדול/);
    expect(drawSim("arc-length", { f: "f(x)=\\frac{1}{x}", from: "-1", to: "1" }, []).view.note).toMatch(/לא מוגדרת/);
    for (const [f, from, to] of [["\\frac{1}{x}", "-1", "2"], ["\\tan x", "0", "3"], ["\\ln\\left|x\\right|", "-1", "2"]]) expect(drawSim("arc-length", { f: `f(x)=${f}`, from, to }, []).view.note, f).toMatch(/לא מתייצב/);
  });
});

describe("conditional density", () => {
  const with_ = (state: SimState) => facts("slice", { ...slice.initial, ...state });
  it("2 on a triangle: f_X = 2(1−x), and Y given x is uniform on (x, 1)", () => {
    const s = { f: "2", low: "x", high: "1" };
    expect(with_({ ...s, part: 0.4 })).toEqual({ area: "6/5", mean: "7/10" });
    // the other way: f_Y = 2y and X given y is uniform on (0, y)
    expect(with_({ ...s, given: "y", part: 0.4 })).toEqual({ area: "4/5", mean: "1/5" });
  });
  it("the disc: the mean is always 0, though the range depends on x", () => {
    const s = { f: "\\frac{1}{\\pi}", a: "-1", b: "1", low: "-√(1-x^2)", high: "√(1-x^2)" };
    for (const given of ["x", "y"]) for (const part of [0.2, 0.5, 0.9]) {
      const { area, mean } = with_({ ...s, given, part });
      expect(number(mean)).toBeCloseTo(0, 6);
      expect(number(area === "2/π" ? String(2 / Math.PI) : area)).toBeCloseTo((2 / Math.PI) * Math.sqrt(1 - (2 * part - 1) ** 2), 2);
    }
  });
  it("two normals: E(Y | x) = ρx", () => {
    const view = drawSim("slice", { ...slice.initial, kind: "normal", rho: 0.5, part: 0.8 }, [ALL]).view;
    const x = Number(/X = (-?[\d.]+)/.exec(view.facts[1].label)![1]);
    expect(number(view.facts[1].value)).toBeCloseTo(0.5 * x, 2);
  });
  it("finds the constant, and multiplies a function that isn't a density yet", () => {
    expect(with_({ f: "cx^2y", part: 0.5 }).area).toBe("3/4");
    const view = drawSim("slice", { ...slice.initial, f: "x^2y", part: 0.5 }, [ALL]).view;
    expect(view.facts[0].value).toBe("3/4");
    expect(view.hint).toMatch(/1\/6/);
  });
  it("an endless region", () => {
    const s = { f: "e^{-y}", a: "0", b: "∞", low: "x", high: "∞" };
    const view = drawSim("slice", { ...slice.initial, ...s, given: "y", part: 0.3 }, [ALL]).view;
    const y = Number(/Y = ([\d.]+)/.exec(view.facts[1].label)![1]);
    expect(number(view.facts[0].value)).toBeCloseTo(y * Math.exp(-y), 2);
    expect(number(view.facts[1].value)).toBeCloseTo(y / 2, 2);
  });
  it("a constant that doesn't multiply everything", () => {
    expect(with_({ f: "x^2+cy", part: 0.5 }).area).toBe("11/12");
    expect(drawSim("slice", { ...slice.initial, f: "e^{-cx}" }, []).view.note).toMatch(/הקבוע c/);
  });
  it("a region with a corner", () => {
    expect(with_({ f: "c", a: "-1", b: "1", low: "0", high: "1-√(x^2)", part: 0.5 })).toEqual({ area: "1", mean: "1/2" });
    expect(with_({ f: "c", a: "-1", b: "2", low: "0", high: "1+√(x^2)", given: "y", part: 0.1 }).area).toMatch(/\d/);
  });
  it("an endless region whose side is a curve stops where almost nothing is left", () => {
    const view = drawSim("slice", { ...slice.initial, f: "e^{-x}", a: "0", b: "∞", low: "0", high: "x", given: "y", part: 0.3 }, [ALL]).view;
    const y = Number(/Y = ([\d.]+)/.exec(view.facts[1].label)![1]);
    expect(y).toBeLessThan(3);
    expect(number(view.facts[0].value)).toBeCloseTo(Math.exp(-y), 2);
  });
  it("a mean that is infinite", () => {
    const { view } = drawSim("slice", { ...slice.initial, f: "\\frac{1}{x^2y^2}", a: "1", b: "∞", low: "1", high: "∞" }, [ALL]);
    expect(view.facts[1].value).toMatch(/לא קיימת/);
    expect(view.svg).not.toMatch(/NaN|Infinity/);
  });
  it("says what is wrong", () => {
    for (const [state, why] of [[{ f: "x-y" }, /שלילית/], [{ f: "axby" }, /קבוע אחד/], [{ low: "1", high: "0" }, /גדול מהעליון/], [{ f: "1", b: "∞" }, /לא מספר/]] as const) expect(drawSim("slice", { ...slice.initial, ...state }, []).view.note, JSON.stringify(state)).toMatch(why);
  });
  it("dragging the cut stops at round values, in both directions", () => {
    for (const given of ["x", "y"]) {
      const s = { ...slice.initial, given, part: 0.5 };
      const [h] = slice.draw(s, () => true).handles;
      expect(slice.drag(s, "cut", h.x + 1, h.y + 1).part).toBeCloseTo(0.5, 1);
    }
  });
});
