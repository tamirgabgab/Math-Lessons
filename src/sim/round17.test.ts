import { describe, expect, it } from "vitest";
import { solveProblem, type Problem } from "../words/model";
import { TEMPLATES } from "../words/templates";
import { ALL, drawSim, SIMS } from "./index";
import { fociOf, lightAt, linesTex, rayAt } from "./reflect";
import { motionCard, numbersOf, problemOf, stateOf } from "./wordMotion";
import type { Sim, SimId, SimState } from "./types";

const view = (id: SimId, state: SimState, shown = [ALL]) => drawSim(id, state, shown).view;
const clean = (s: string) => s.replace(/[\u2066\u2069]/g, "");
const facts = (id: SimId, state: SimState) => Object.fromEntries(view(id, state).facts.map((f) => [f.id, clean(f.value)]));
const examples = (id: SimId, more = {}) => {
  const first = SIMS[id].controls({ ...SIMS[id].initial, ...more })[0];
  if (first.kind !== "choice") throw new Error("no examples");
  return first.options.map(([value, title]) => [clean(title), first.set(value)] as const);
};
const control = (id: SimId, state: SimState, label: string) => {
  const c = SIMS[id].controls(state).find((x) => "label" in x && x.label === label);
  if (!c) throw new Error(`no ${label}`);
  return c;
};
const slide = (id: SimId, state: SimState, label: string, v: number): SimState => { const c = control(id, state, label); if (c.kind !== "slider") throw new Error("not a slider"); return c.set(v); };
const BROKEN = /NaN|undefined|Infinity|data-mjx-error/;

describe.each([["word-motion", {}], ["reflect", { more: true }]] as const)("%s", (id, more) => {
  it.each(examples(id, more))("draws, plays to the end, and is recognised: %s", (title, state) => {
    const sim = SIMS[id] as Sim<SimState>;
    const list = sim.controls(state)[0];
    expect(list.kind === "choice" && clean(list.options.find(([v]) => v === list.value)![1])).toBe(title);
    let s = sim.start!({ ...state, ...("graph" in state ? { graph: true } : {}) });
    for (let i = 0; i < 300; i++) {
      if (i % 9 === 0) expect(view(id, s).svg).not.toMatch(BROKEN);
      const next = sim.step(s, 0.05);
      s = next.state;
      if (next.done) return expect(s.t).toBe(1);
    }
    throw new Error("never ends");
  });
});

describe("a motion problem that runs", () => {
  const at = (id: string, more: Partial<SimState> = {}) => ({ ...SIMS["word-motion"].initial, ...motionCard(id), ...more }) as SimState;
  const text = (state: SimState, shown: string[] = []) => clean(view("word-motion", state, shown).svg.replace(/<[^>]+>/g, " "));
  it("finds x, the meeting, and the whole way", () => {
    expect(facts("word-motion", at("meeting"))).toEqual({ x: "50", time: "שעתיים ו-30 דקות", place: "125 ק״מ" });
    expect(facts("word-motion", at("pursuit"))).toEqual({ x: "1", time: "שעתיים ו-30 דקות", place: "50 ק״מ" });
    // they left together, and never meet
    expect(facts("word-motion", at("faster"))).toEqual({ x: "60", time0: "אחרי 4 שעות", time1: "אחרי 3 שעות" });
    expect(facts("word-motion", at("round"))).toEqual({ x: "24", time: "4 שעות", place: "48 ק״מ" });
    expect(facts("word-motion", at("corner"))).toEqual({ x: "3", place: "10 ק״מ" });
    expect(facts("word-motion", at("two"))).toEqual({ x: "18", y: "12", time: "שעתיים", place: "36 ק״מ" });
  });
  it("keeps the answer out of the picture until it is uncovered", () => {
    const covered = text(at("meeting", { t: 1 }));
    expect(covered).toContain("v = x+20, t = 2:30");
    expect(covered).toContain("s₁ + s₂ = 300");
    expect(covered).not.toMatch(/50|70|125|175|ו-30/);
    expect(covered).toContain("לחיצה מציגה את הגרף");
    const open = text(at("meeting", { t: 1, graph: true }), ["x", "time", "place"]);
    expect(open).toContain("v = 70, t = 2.5, s = 175");
    expect(open).not.toContain("לחיצה");
  });
  it("uncovers the graph with a click on it, and only there", () => {
    const { press } = SIMS["word-motion"];
    expect(press!(at("meeting"), 320, 280)).toMatchObject({ graph: true });
    expect(press!(at("meeting"), 320, 60)).toBeNull();
    expect(press!(at("meeting", { graph: true }), 320, 280)).toBeNull();
  });
  it("says how much is missing with a guess, and takes the exact answer when the slider is near it", () => {
    const guess = at("meeting", { guess: true, t: 1, x: 40 });
    expect(text(guess)).toContain("s₁ + s₂ = 300: יוצא 250, חסרים 50 ק״מ");
    expect(text({ ...guess, x: 60 })).toContain("יוצא 350, עודף של 50 ק״מ");
    expect(text(slide("word-motion", guess, "הניחוש של x", 50))).toContain("✓ מתקיים");
    // x = 4/3 is between the steps
    const thirds = { ...at("pursuit"), ...stateOf({ ...JSON.parse(at("pursuit").problem as string) as Problem, rows: [{ name: "א", rate: "20", time: "x+2", amount: "" }, { name: "ב", rate: "50", time: "x", amount: "" }] }), guess: true };
    const near = slide("word-motion", thirds, "הניחוש של x", 1.34);
    expect(near.x).toBeCloseTo(4 / 3, 9);
    expect(text(near)).toContain("✓ מתקיים");
    expect(text(at("pursuit", { guess: true, t: 1, x: 0.5 }))).toContain("40 מול 25, הפרש של 15 ק״מ");
    expect(text(at("two", { guess: true, x: 18, y: 12 })).match(/✓/g)).toHaveLength(2);
    expect(view("word-motion", at("river", { guess: true, x: 1 })).note).toContain("נגד הזרם");
  });
  it("changes the numbers of the problem, and solves it again", () => {
    expect(numbersOf(TEMPLATES[0])).toEqual([2.5, 20, 2.5, 300]);
    const far = slide("word-motion", at("meeting"), "המשוואה", 400);
    expect(problemOf(far as never).relations).toEqual(["s1+s2=400"]);
    expect(facts("word-motion", far).x).toBe("70");
    const late = slide("word-motion", at("meeting"), "משאית: זמן", 3);
    expect(problemOf(late as never).rows[0].time).toBe("3:00");
    expect(SIMS["word-motion"].controls(late)[0]).toMatchObject({ value: "-1" });
    // now one of them left before the other, and that can be chosen
    expect(control("word-motion", late, "מתי יצאו")).toMatchObject({ value: "end" });
    expect(facts("word-motion", late).time).toBe("3 שעות");
    // the end of a slider doesn't move with it
    expect(control("word-motion", far, "המשוואה")).toMatchObject({ max: (control("word-motion", at("meeting"), "המשוואה") as { max: number }).max });
  });
  it("reads an equation with x and y themselves, and keeps the sliders with a 0 in the problem", () => {
    const row = (name: string, rate: string, time: string) => ({ name, rate, time, amount: "" });
    const two = { ...SIMS["word-motion"].initial, ...stateOf({ ...TEMPLATES[7], rows: [row("א", "x", "3"), row("ב", "y", "2")], relations: ["s1+s2=300", "x=y+10"] }), guess: true };
    expect(text({ ...two, x: 64, y: 54 }).match(/✓/g)).toHaveLength(2);
    expect(text({ ...two, x: 50, y: 54 })).toContain("50 מול 64, הפרש של 14");
    const zero = { ...SIMS["word-motion"].initial, ...stateOf({ ...TEMPLATES[1], relations: ["s1-s2=0"] }) } as SimState;
    expect(facts("word-motion", slide("word-motion", zero, "אופנוע: מהירות", 35)).x).toBe("2");
    expect(SIMS["word-motion"].controls(zero).filter((c) => "label" in c && c.label === "המשוואה")).toHaveLength(0);
  });
  it("makes room for the answer when it grows", () => {
    const slow = slide("word-motion", at("pursuit", { guess: true }), "אופנוע: מהירות", 25);
    expect(facts("word-motion", slow).x).toBe("6");
    expect((control("word-motion", slow, "הניחוש של x") as { max: number }).max).toBeGreaterThan(6);
  });
  it("says so when there is no answer, and a state that can't be read is the first example", () => {
    const slow = slide("word-motion", at("round"), "המשוואה", 0.05);
    expect(view("word-motion", slow).svg).not.toMatch(BROKEN);
    const none = { ...SIMS["word-motion"].initial, ...stateOf({ ...TEMPLATES[2], relations: ["t2=t1+1"] }) };
    expect(solveProblem({ ...TEMPLATES[2], relations: ["t2=t1+1"] }).values).toBeNull();
    expect(view("word-motion", none)).toMatchObject({ facts: [], note: expect.stringContaining("אין פתרון") });
    expect(view("word-motion", { ...none, guess: true, x: 30 }).svg).toContain("מול");
    expect(facts("word-motion", { ...none, problem: "{oops" })).toMatchObject({ x: "50" });
  });
});

describe("the reflection", () => {
  const state = (more: Partial<SimState>) => ({ ...SIMS.reflect.initial, ...more }) as never;
  const us = [-5, -3, -1.5, 0, 0.5, 2, 4];
  const near = (a: readonly number[], b: readonly number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 7));
  it("goes from one focus of the ellipse to the other, all the rays at the same moment", () => {
    const s = state({ kind: "ellipse", a: 5, b: 3 });
    for (const u of [0, 20, 77, 130, 200, 310]) near(lightAt(rayAt(s, u), 10), fociOf(s)[1]);
  });
  it("leaves the parabola parallel to the axis in one front, and comes back to the focus", () => {
    for (const p of [1, 4, 8]) {
      const [lamp, dish] = [state({ kind: "parabola", p }), state({ kind: "parabola", p, far: true })];
      const fronts = us.map((u) => { const r = rayAt(lamp, u); near(r.out, [1, 0]); return lightAt(r, 15)[0]; });
      fronts.forEach((x) => expect(x).toBeCloseTo(fronts[0], 7));
      const whole = us.map((u) => rayAt(dish, u)).map((r) => Math.hypot(r.from[0] - r.at[0], r.from[1] - r.at[1]) + Math.hypot(r.at[0] - p / 2, r.at[1]));
      us.forEach((u, i) => near(lightAt(rayAt(dish, u), whole[0]), [p / 2, whole[i] - whole[0]]));
    }
  });
  it("leaves the hyperbola as if it came from the other focus", () => {
    const s = state({ kind: "hyperbola", a: 3, b: 4 });
    for (const u of us) { const { at, out } = rayAt(s, u); expect((at[0] + 5) * out[1] - at[1] * out[0]).toBeCloseTo(0, 7); }
  });
  it("doesn't meet when the source has moved, and stops at the mirror", () => {
    const s = state({ kind: "ellipse", a: 5, b: 3, dx: 1.5, dy: 1 });
    const ends = [20, 77, 130, 200].map((u) => lightAt(rayAt(s, u), 10));
    expect(Math.max(...ends.map((e) => Math.hypot(e[0] - 4, e[1])))).toBeGreaterThan(0.5);
    for (const [x, y] of [...ends, lightAt(rayAt(s, 77), 100)]) expect((x / 5) ** 2 + (y / 3) ** 2).toBeLessThanOrEqual(1 + 1e-9);
    expect(view("reflect", s).note).toContain("לא במוקד");
  });
  it("never goes through the mirror, also when the light is tilted or the source has moved", () => {
    const moved = state({ kind: "hyperbola", a: 3, b: 4, dx: -1.7, dy: 1 });
    for (const u of [-3, 0, 2]) { const [x, y] = lightAt(rayAt(moved, u), 100); if (Math.abs(x) < 50) expect((x / 3) ** 2 - (y / 4) ** 2).toBeGreaterThan(1 - 1e-9); }
    const r = rayAt(moved, 0);
    expect(Number.isFinite(r.room)).toBe(true);
    const narrow = slide("reflect", state({ kind: "parabola", p: 4, far: true, tilt: 20 }), "p", 1) as never as { tilt: number };
    expect(narrow.tilt).toBe(10);
    for (const u of [-5.5, 5.5]) { const { from, at, normal } = rayAt(narrow as never, u); expect((at[0] - from[0]) * normal[0] + (at[1] - from[1]) * normal[1]).toBeLessThan(0); }
  });
  it("keeps the point of a flat hyperbola in the picture", () => {
    for (const [a, b] of [[3, 1], [8, 1], [1, 8]]) {
      const s = slide("reflect", slide("reflect", state({ kind: "hyperbola", a: 3, b: 4, u: 4 }), "a", a), "b", b);
      const { x, y } = view("reflect", s).handles[0];
      expect([x > 0, x < 640, y > 0, y < 380]).toEqual([true, true, true, true]);
    }
  });
  it("writes exact numbers, and ≈ when they are only rounded", () => {
    const at = (x: number) => linesTex(state({ kind: "ellipse", a: 5, b: 3, u: (Math.acos(x / 5) * 180) / Math.PI }))[0].replace(/\s/g, "");
    expect(at(2)).toBe(String.raw`y=-\frac{2\sqrt{21}}{35}x+\frac{5\sqrt{21}}{7}`);
    expect(at(1.5)).toMatch(/^y=-\\frac\{9\\sqrt\{91\}\}\{455\}x/);
    expect(at(1.234567)).toMatch(/^y\\approx/);
  });
  it("writes the tangent and the normal, also at a vertex", () => {
    expect(facts("reflect", state({ kind: "parabola", p: 4, u: 4 }))).toMatchObject({ tangent: "y = x + 2", normal: "y = -x + 6", angle: "45°", focus: "(2, 0)" });
    expect(linesTex(state({ kind: "parabola", p: 4, u: 4 })).map((t) => t.replace(/\s/g, ""))).toEqual(["y=x+2", "y=-x+6"]);
    expect(facts("reflect", state({ kind: "parabola", u: 0 }))).toMatchObject({ tangent: "x = 0", normal: "y = 0", angle: "0°" });
    expect(facts("reflect", state({ kind: "ellipse", a: 5, b: 3, u: 90 }))).toMatchObject({ tangent: "y = 3", normal: "x = 0", sum: "2a = 10", focus: "(-4, 0) , (4, 0)" });
  });
  it("drags the point to a round place, and the source only inside the mirror", () => {
    const { drag } = SIMS.reflect;
    const s = state({ kind: "ellipse", a: 5, b: 4, u: 60 });
    const moved = drag(s, "point", 320 + 3.1 * 41.5, 40) as never as { u: number };
    expect(5 * Math.cos((moved.u * Math.PI) / 180)).toBeCloseTo(3, 6);
    expect(facts("reflect", moved as never).tangent).toBe("y = -(3/5)x + 5");
    expect(drag(s, "source", 320, 190)).toMatchObject({ dx: 3, dy: 0 });
    expect(drag(s, "source", 320 - 3 * 41.5 + 4, 192)).toMatchObject({ dx: 0, dy: 0 });
    expect(drag(s, "source", 5, 5)).toBe(s);
  });
  it("keeps the source inside when the curve gets smaller, and the hyperbola out of the school", () => {
    const s = slide("reflect", state({ kind: "ellipse", a: 8, b: 6, dx: 0, dy: 5 }), "b", 2);
    expect(s).toMatchObject({ b: 2, dx: 0, dy: 0 });
    expect(slide("reflect", state({ kind: "ellipse", a: 5, b: 4 }), "a", 3)).toMatchObject({ a: 3, b: 3 });
    expect(examples("reflect").some(([t]) => t.includes("היפרבולה"))).toBe(false);
    expect(examples("reflect", { more: true }).some(([t]) => t.includes("היפרבולה"))).toBe(true);
  });
});
