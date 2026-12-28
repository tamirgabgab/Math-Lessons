import { describe, expect, it } from "vitest";
import { SIMS } from "./index";
import { fit, loss, pointsOf } from "./regression";
import { inBasis } from "./twoBases";
import { triangles } from "./twoTriangles";
import type { SimId, SimState } from "./types";

const clean = (t: string) => t.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
const draw = (id: SimId, s: SimState = {}) => SIMS[id].draw({ ...SIMS[id].initial, ...s }, () => true);
const facts = (id: SimId, s: SimState = {}) => Object.fromEntries(draw(id, s).facts.map((f) => [f.id, clean(f.value)]));
const NEW: SimId[] = ["two-triangles", "regression", "two-bases"];
const play = (id: SimId, s: SimState) => {
  const sim = SIMS[id];
  let state = sim.start!(s);
  for (let i = 0; i < 2000; i++) {
    const next = sim.step(state, 0.05);
    state = next.state;
    expect(draw(id, state).svg, id).not.toMatch(/NaN|undefined|Infinity/);
    if (next.done) return state;
  }
  throw new Error("never ends");
};

it("every choice of the new simulations draws, plays to the end, and has its handles inside the picture", () => {
  for (const id of NEW) {
    const sim = SIMS[id];
    for (const c of sim.controls(sim.initial)) {
      if (c.kind !== "choice") continue;
      for (const [value, title] of c.options) {
        const state = c.set(value);
        const v = sim.draw(state, () => true);
        expect(v.svg, title).not.toMatch(/NaN|undefined|Infinity/);
        for (const h of v.handles) expect(h.x > 0 && h.x < 640 && h.y > 0 && h.y < 380, `${title} ${h.id}`).toBe(true);
        // the choice is recognised as the one that is on
        expect((sim.controls(state).find((x) => x.label === c.label) as { value: string }).value, title).toBe(value);
        play(id, state);
      }
    }
  }
});

describe("two sides and an angle that isn't between them", () => {
  const s = (a: number, b: number, alpha: number) => ({ a, b, alpha, swing: 0 });
  it("finds none, one or two triangles", () => {
    expect([s(4, 6, 30), s(3, 6, 30), s(2, 6, 30), s(6, 6, 30), s(7, 6, 30), s(6, 4, 120), s(4, 4, 120), s(3, 4, 120), s(4, 4, 90), s(5, 4, 90)].map((x) => triangles(x).length)).toEqual([2, 1, 0, 1, 1, 1, 0, 0, 0, 1]);
  });
  it("the sides and the angles of every triangle fit each other", () => {
    for (let a = 0.5; a <= 7; a += 0.5) for (let b = 2; b <= 6.5; b += 0.5) for (let alpha = 15; alpha <= 130; alpha += 5) for (const t of triangles(s(a, b, alpha))) {
      const rad = Math.PI / 180;
      expect(t.gamma).toBeGreaterThan(0);
      expect(t.beta).toBeGreaterThan(0);
      expect(a * Math.sin(t.beta * rad)).toBeCloseTo(b * Math.sin(alpha * rad), 6);
      expect(t.c ** 2).toBeCloseTo(a * a + b * b - 2 * a * b * Math.cos(t.gamma * rad), 6);
    }
  });
  it("says why", () => {
    expect(facts("two-triangles")).toMatchObject({ height: "3", sine: "0.75", count: expect.stringMatching(/שניים/), first: "β ≈ 48.6°,  γ ≈ 101.4°,  c ≈ 7.8", second: "β ≈ 131.4°,  γ ≈ 18.6°,  c ≈ 2.6" });
    expect(facts("two-triangles", { a: 3 }).count).toMatch(/ישר זווית/);
    expect(facts("two-triangles", { a: 3 }).second).toBeUndefined();
    expect(facts("two-triangles", { a: 2 })).toMatchObject({ sine: "1.5 גדול מ-1, ולכן אין β כזאת" });
    expect(facts("two-triangles", { a: 7 }).second).toMatch(/154\.6.*180° או יותר/);
    expect(facts("two-triangles", { a: 3.8, b: 4, alpha: 120 })).toMatchObject({ count: expect.stringMatching(/אף אחד/), second: expect.stringMatching(/180° או יותר/) });
  });
  it("the slider of a passes the height and reaches b, and the arrows change b", () => {
    const sim = SIMS["two-triangles"];
    const to = (s: SimState, a: number) => (sim.controls({ ...sim.initial, ...s }).find((c) => c.label === "a") as { set: (a: number) => SimState }).set(a).a;
    for (let alpha = 15; alpha <= 130; alpha++) {
      const values = Array.from({ length: 66 }, (_, i) => to({ alpha }, Math.round(5 + i) / 10) as number);
      expect(new Set(values).size, String(alpha)).toBe(66);
      expect(values, String(alpha)).toContain(6);
    }
    expect(to({ alpha: 35 }, 3.4)).toBeCloseTo(3.4415, 4);
    const C = draw("two-triangles", { alpha: 90 }).handles[0];
    expect((sim.drag({ ...sim.initial, alpha: 90 }, "C", C.x, C.y + 7) as { b: number }).b).toBe(5.8);
  });
  it("dragging the side stops exactly at the height and at b", () => {
    const sim = SIMS["two-triangles"];
    const C = draw("two-triangles").handles[0];
    for (const [far, count] of [[3.05, 1], [5.95, 1], [4.5, 2]] as const) {
      const state = sim.drag(sim.initial, "D", C.x, C.y + 32 * far) as never;
      expect(triangles(state).length, String(far)).toBe(count);
    }
  });
  it("the end of the side never leaves the picture", () => {
    const sim = SIMS["two-triangles"];
    for (let x = 0; x <= 640; x += 40) for (let y = 0; y <= 380; y += 38) {
      expect(draw("two-triangles", sim.drag({ ...sim.initial, a: 7 }, "C", x, y)).handles.length, `${x},${y}`).toBe(2);
      expect(draw("two-triangles", sim.drag(sim.initial, "D", x, y)).handles.length, `${x},${y}`).toBe(2);
    }
  });
});

describe("the regression line", () => {
  it("agrees with an example that was calculated by hand", () => {
    const f = facts("regression", { points: "1,2;2,3;3,5;4,6" });
    expect(f).toMatchObject({ line: "y = 1.4x + 0.5", least: "0.2", r: "≈ 0.99", mean: "(2.5, 4)" });
  });
  it("no other line has a smaller sum of squares", () => {
    const ps = pointsOf({ points: "1,2;2,2.6;3,3.1;4,3.4;5,4.1;6,4.4;7,5;9,0.5" });
    const best = fit(ps) as { m: number; b: number };
    for (let m = -2; m <= 2; m += 0.25) for (let b = -2; b <= 10; b += 0.5) expect(loss(ps, m, b)).toBeGreaterThanOrEqual(loss(ps, best.m, best.b));
  });
  it("one point far away changes the sign or makes a connection", () => {
    const r = (points: string) => (fit(pointsOf({ points })) as { r: number }).r;
    expect(r("1,2;2,2.6;3,3.1;4,3.4;5,4.1;6,4.4;7,5")).toBeGreaterThan(0.98);
    expect(r("1,2;2,2.6;3,3.1;4,3.4;5,4.1;6,4.4;7,5;9,0.5")).toBeLessThan(0.1);
    expect(r("1,8;2,5.5;3,3.7;4,2.6;5,2.2;6,2.6;7,3.7;8,5.5;9,8")).toBeCloseTo(0, 10);
  });
  it("says what is missing instead of a line", () => {
    expect(draw("regression", { points: "1,2;3,4" }).note).toMatch(/שלוש/);
    expect(draw("regression", { points: "" }).note).toMatch(/שלוש/);
    expect(draw("regression", { points: "2,1;2,3;2,5" }).note).toMatch(/x שווים/);
    expect(draw("regression", { points: "1,4;2,4;5,4" })).toMatchObject({ note: expect.stringMatching(/ל-r אין ערך/), facts: expect.arrayContaining([expect.objectContaining({ id: "line" })]) });
    for (const points of ["", "1,2;3,4"]) play("regression", { ...SIMS.regression.initial, points, guess: true });
  });
  it("points are added on an empty place and deleted by a click", () => {
    const sim = SIMS.regression;
    const n = (s: SimState) => pointsOf(s as never).length;
    const [first] = draw("regression").handles;
    expect(sim.press!(sim.initial, first.x + 5, first.y)).toBeNull();
    expect(sim.press!(sim.initial, 630, 100)).toBeNull();
    expect(n(sim.press!(sim.initial, 200, 60)!)).toBe(9);
    expect(n(sim.tap!(sim.initial, "p0"))).toBe(8);
    const erase = { ...sim.initial, mode: "erase" };
    expect(sim.press!(erase, 200, 60)).toBeNull();
    expect(pointsOf(sim.tap!(erase, "p0") as never)[0]).toEqual([2, 2.6]);
  });
  it("in a guess the best line stays covered, and playing brings the guess to it", () => {
    const guess = { ...SIMS.regression.initial, guess: true };
    expect(SIMS.regression.draw(guess, () => false).svg).not.toContain("#1971c2");
    expect(draw("regression", guess).svg).toContain("#1971c2");
    const f = facts("regression", play("regression", guess));
    expect(f.mine).toBe(f.least);
    // a point that was moved by playing is back in its place
    expect(play("regression", SIMS.regression.initial).points).toBe(SIMS.regression.initial.points);
  });
  it("a point that was stopped on its way goes back before anything else changes", () => {
    const sim = SIMS.regression;
    const stopped = sim.step(sim.start!(sim.initial), 0.6).state;
    expect(pointsOf(stopped as never)[7]).not.toEqual([8, 7.4]);
    const guess = (sim.controls(stopped).find((c) => c.label === "נחש את הישר") as { set: (v: boolean) => SimState }).set(true);
    for (const s of [sim.press!(stopped, 200, 60)!, sim.drag(stopped, "p0", 60, 300), guess]) expect(pointsOf(s as never)[7]).toEqual([8, 7.4]);
    expect(pointsOf(sim.tap!({ ...stopped, mode: "erase" }, "p0") as never)[6]).toEqual([8, 7.4]);
    // the same play goes on after a pause
    expect(sim.start!(stopped)).toEqual(stopped);
  });
  it("the two ends of the guess never stand one over the other", () => {
    const s = SIMS.regression.drag({ ...SIMS.regression.initial, guess: true }, "a", 600, 100) as { ax: number; bx: number };
    expect(s.bx - s.ax).toBeCloseTo(0.5, 9);
  });
});

describe("two bases", () => {
  it("both lists of coordinates build the same vector", () => {
    const [b, c, v] = [[[1, 1], [1, -1]], [[2, 1], [1, 2]], [4, 2]] as const;
    for (const basis of [b, c]) {
      const [x, y] = inBasis(basis as never, v)!;
      expect([x * basis[0][0] + y * basis[1][0], x * basis[0][1] + y * basis[1][1]]).toEqual([4, 2]);
    }
  });
  it("P takes the coordinates by B to the coordinates by B'", () => {
    expect(facts("two-bases")).toEqual({ inB: "(3, 3)", inC: "(2, 1)", P: "(1/3, -1/3),  (1/3, 2/3)", back: "(2, 1),  (-1, 1)" });
  });
  it("rounded numbers are not written as an equality, and the grid of close vectors crosses the whole picture", () => {
    const formulas = (s: SimState) => draw("two-bases", s).svg;
    expect(formulas({ cx1: 2.75, cy1: 1.25, cx2: -1.25, cy2: 3.5 })).toContain("2248"); // ≈
    expect(formulas({})).not.toContain("2248");
    const grid = draw("two-bases", { show: "c", cx1: 0.25, cy1: 0, cx2: 7, cy2: 0.25 }).svg.split("<line").filter((l) => /stroke="#e03131"/.test(l) && /stroke-width="0.7"/.test(l)).map((l) => ["x1", "x2"].map((k) => Number(new RegExp(` ${k}="([^"]+)"`).exec(l)![1])));
    // the rows along b₁' are the ones that cross from side to side
    expect(grid.filter(([p, q]) => Math.min(p, q) < 24 && Math.max(p, q) > 616).length).toBeGreaterThan(30);
  });
  it("two vectors on one line are not a basis", () => {
    const v = draw("two-bases", { cx1: 2, cy1: 1, cx2: -4, cy2: -2 });
    expect(v.note).toMatch(/B' לא בסיס/);
    expect(v.facts.map((f) => f.id)).toEqual(["inB"]);
  });
  it("only one basis can be shown, and then only it is dragged", () => {
    expect(draw("two-bases", { show: "b" }).handles.map((h) => h.id)).toEqual(["b1", "b2", "v"]);
    expect(SIMS["two-bases"].drag(SIMS["two-bases"].initial, "c1", 320, 187)).toEqual(SIMS["two-bases"].initial);
  });
});
