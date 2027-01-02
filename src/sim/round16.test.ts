import { describe, expect, it } from "vitest";
import { Q, toNumber, type Rat } from "../linalg/field";
import { dot, multiply } from "../linalg/matrix";
import { ALL, drawSim, SIMS } from "./index";
import { crossSim } from "./space/crossSim";
import { fourSim, spacesOf, stateOf, typedMatrix, workOf } from "./space/fourSim";
import { moveTip, tipHandles, viewOf } from "./space/view";
import type { Sim, SimId, SimState } from "./types";

const view = (id: SimId, state: SimState) => drawSim(id, state, [ALL]).view;
const facts = (id: SimId, state: SimState) => Object.fromEntries(view(id, state).facts.map((f) => [f.id, f.value.replace(/[\u2066\u2069]/g, "")]));
const examples = (id: SimId) => {
  const first = SIMS[id].controls(SIMS[id].initial)[0];
  if (first.kind !== "choice") throw new Error("no examples");
  return first.options.map(([value, title]) => [title.replace(/[\u2066\u2069]/g, ""), first.set(value)] as const);
};
const BROKEN = /NaN|undefined|Infinity|data-mjx-error/;

describe.each(["cross", "four-spaces"] as const)("%s", (id) => {
  it.each(examples(id))("draws, plays to the end and starts again: %s", (_, state) => {
    const sim = SIMS[id] as Sim<SimState>;
    let s = sim.start!(state);
    for (let i = 0; i < 300; i++) {
      if (i % 9 === 0) expect(view(id, s).svg).not.toMatch(BROKEN);
      const next = sim.step(s, 0.05);
      s = next.state;
      if (next.done) { expect(s).toEqual(state); return; }
    }
    throw new Error("never ends");
  });
  it("is drawn from every side, and every example is recognised", () => {
    for (const [, state] of examples(id)) for (const [az, el] of [[-90, 88], [-90, 0], [28, 0], [200, -88]]) expect(view(id, { ...state, az, el }).svg).not.toMatch(BROKEN);
    examples(id).forEach(([, state], i) => expect(SIMS[id].controls(state)[0]).toMatchObject({ value: String(i) }));
  });
});

describe("the end of a vector in space", () => {
  const cam = { az: 28, el: 24 };
  const v = viewOf(cam, [[3, 3, 3], [-3, -3, -3]], 200);
  it("goes along the floor, or only up, in half units", () => {
    for (const to of [[2, -1.5, 1], [-3, 0.5, 1], [0, 0, 1]] as const) expect(moveTip(v, [1, 1, 1], false, ...v.to(to), 3)).toEqual(to);
    const up = tipHandles(v, "a", "a", [1, 1, 2.5], "red")[1];
    expect(moveTip(v, [1, 1, 0], true, up.x + 40, up.y, 3)).toEqual([1, 1, 2.5]);
    expect(moveTip(v, [1, 1, 0], true, up.x, -900, 2)).toEqual([1, 1, 2]);
    // what was typed stays, when the point doesn't move it
    expect(moveTip(v, [1 / 3, 1, 0], true, up.x, up.y, 3).slice(0, 2)).toEqual([1 / 3, 1]);
    expect(moveTip(v, [1, 1, 0.25], false, ...v.to([2, 0, 0.25]), 3)).toEqual([2, 0, 0.25]);
  });
  it("from above there is no height, and from the side the floor is a line", () => {
    expect(tipHandles(viewOf({ az: -90, el: 88 }, [[0, 0, 0]], 100), "a", "a", [1, 1, 1], "red")).toHaveLength(1);
    const side = { az: -90, el: 0 };
    const w = viewOf(side, [[3, 3, 3], [-3, -3, -3]], 200);
    expect(moveTip(w, [1, 2, 1], false, ...w.to([-2, 2, 1]), 3)).toEqual([-2, 2, 1]);
  });
});

describe("the vector product", () => {
  const at = (more: object) => ({ ...crossSim.initial, ...more }) as typeof crossSim.initial;
  it("has the determinant, the area and the triangle", () => {
    expect(facts("cross", at({ a: "2, 0, 1", b: "0, 2, 1" }))).toMatchObject({
      i: "0·1 − 1·2 = −2", j: "−(2·1 − 1·0) = −2", k: "2·2 − 0·0 = 4", cross: "(−2, −2, 4)", area: "|a×b| = 2√6", triangle: "½·|a×b| = √6",
    });
    expect(facts("cross", at({ a: "1, -2, 0", b: "-3, 1, 0" })).k).toBe("1·1 − (−2)·(−3) = −5");
  });
  it("with c: the mixed product keeps its sign, and the volume doesn't", () => {
    const s = at({ a: "2, 0, 0", b: "0, 3, 0", c: "1, 1, -2", box: true });
    expect(facts("cross", s)).toMatchObject({ mixed: "c·(a×b) = −12", volume: "|c·(a×b)| = 12" });
    expect(view("cross", { ...s, c: "5, 1, 0" }).note).toMatch(/במישור/);
    // c belongs only to the mathematical picture
    expect(facts("cross", { ...s, mode: "charge" }).mixed).toBeUndefined();
  });
  it("a negative charge turns the force over, and the thumb still shows v×B", () => {
    const s = at({ mode: "charge", a: "2, 0, 0", b: "0, 2, 0", k: "-3" });
    expect(facts("cross", s)).toMatchObject({ cross: "(0, 0, 4)", out: "−3·(0, 0, 4) = (0, 0, −12) N", size: "|q|·|v|·|B|·sin α = 12 N" });
    expect(view("cross", s).hint).toMatch(/הפוך/);
    expect(view("cross", { ...s, k: "3" }).hint).toBeUndefined();
  });
  it("on one line there is no normal, in every mode", () => {
    for (const mode of ["math", "charge", "wire", "torque", "momentum"]) {
      const s = at({ mode, a: "1, 1, 0", b: "-2, -2, 0" });
      expect(view("cross", s).note).toBeTruthy();
      expect(view("cross", { ...s, b: "0, 0, 0" }).svg).not.toMatch(BROKEN);
    }
  });
  it("a dragged point changes only its vector, and the scale stays", () => {
    const s = at({ a: "3, 0, 0", b: "1, 2, 0" });
    const b = view("cross", s).handles.find((h) => h.id === "b-up")!;
    const next = crossSim.drag(s, "b-up", b.x, b.y - 60);
    expect(next).toEqual({ ...s, b: next.b });
    expect(next.b).toMatch(/^1, 2, (1|1\.5)$/);
    expect(facts("cross", at({ a: "1, 2", size: 3 }))).toEqual({});
    expect(view("cross", at({ a: "1, 2" })).note).toMatch(/שלושה מספרים/);
  });
  it("a real charge keeps its digits, and its arrow shows the direction", () => {
    const proton = at({ mode: "charge", a: "2, 0, 0", b: "0, 2, 0", k: "1.6*10^-19" });
    expect(facts("cross", proton)).toMatchObject({ out: "1.6·10⁻¹⁹·(0, 0, 4) = (0, 0, 6.4·10⁻¹⁹) N" });
    expect(facts("cross", { ...proton, k: "-0.004" }).out).toBe("−0.004·(0, 0, 4) = (0, 0, −0.016) N");
    expect(view("cross", proton).svg).toMatch(/רק את הכיוון/);
  });
  it("nothing that is dragged leaves the picture, and a run that stopped in the middle goes on from its end", () => {
    const s = at({ t: 0.5, a: "-3, -3, 0", b: "1, 2, 0" });
    const a = view("cross", s).handles.find((h) => h.id === "a-up")!;
    const next = crossSim.drag(s, "a-up", a.x, -500);
    expect(next.t).toBe(1);
    expect(view("cross", next).handles.find((h) => h.id === "a-up")!.y).toBeGreaterThan(0);
  });
  it("another meaning finds the scale again", () => {
    const mode = crossSim.controls(at({ mode: "charge", box: true, c: "0, 0, 8", size: 3 })).find((c) => c.label === "מה רואים")!;
    expect(mode.kind === "choice" && mode.set("math").size).toBe(8);
  });
  it("typing a longer vector makes room for it", () => {
    const field = crossSim.controls(crossSim.initial).find((c) => c.label === "a")!;
    expect(field.kind === "text" && field.set("7, 0, 0").size).toBe(8);
  });
});

describe("the four spaces", () => {
  const numbers = (v: readonly Rat[]) => v.map(toNumber);
  const MATRICES = ["1, 0, 1; 0, 1, 1; 1, 1, 2", "1, 2, 3; 4, 5, 6", "1, 0; 1, 1; 0, 1", "1, 2; 2, 4", "1, 1, 1", "2; 1", "3", "0, 0; 0, 0", "1/2, -1, 0; 0, 3, 1; 1, 1, 1"];
  it.each(MATRICES)("the spaces and the parts fit: %s", (A) => {
    const w = workOf(stateOf(A));
    expect([w.row.length + w.kernel.length, w.image.length + w.left.length]).toEqual([w.n, w.m]);
    for (const k of w.kernel) { expect(numbers(w.A.map((r) => dot(Q, r, k))).every((c) => c === 0)).toBe(true); expect(toNumber(dot(Q, k, w.inRow))).toBe(0); }
    for (const k of w.left) expect(toNumber(dot(Q, k, w.p))).toBe(0);
    // A takes x and its part in the rows to the same place, and the rest to 0
    const of = (v: Rat[]) => numbers(multiply(Q, w.A, v.map((c) => [c])).map((r) => r[0]));
    expect(of(w.inRow)).toEqual(numbers(w.Ax));
    expect(of(w.inKernel).every((c) => c === 0)).toBe(true);
    expect(of(w.best)).toEqual(numbers(w.p));
    expect(numbers(w.x).map((c, i) => c - toNumber(w.inRow[i]) - toNumber(w.inKernel[i])).every((c) => Math.abs(c) < 1e-12)).toBe(true);
    expect(view("four-spaces", stateOf(A)).note).toBeUndefined();
  });
  it("starts with an x that has two parts and a b outside the image, when there are such", () => {
    const w = workOf(stateOf(MATRICES[0]));
    expect([w.inRow, w.inKernel, w.rest].map((v) => v.some((c) => !Q.isZero(c)))).toEqual([true, true, true]);
  });
  it("says if there is a solution, and otherwise what is closest", () => {
    const s = { ...stateOf("1, 0; 0, 1; 0, 0"), b: "2, 1, 0" };
    expect(facts("four-spaces", s)).toMatchObject({ solve: "כן, כי b בתמונה", best: "(2, 1), והוא היחיד" });
    expect(facts("four-spaces", { ...s, b: "2, 1, 3" })).toMatchObject({ solve: "לא, כי b לא בתמונה", p: "(2, 1, 0)", best: "(2, 1), והוא היחיד" });
    expect(facts("four-spaces", { ...stateOf("1, 1, 1"), b: "3" }).best).toBe("(1, 1, 1), ועוד כל וקטור בגרעין");
    expect(facts("four-spaces", stateOf(MATRICES[0]))).toMatchObject({ row: "ממד 2, בסיס (1, 0, 1), (0, 1, 1)", kernel: "ממד 1, בסיס (−1, −1, 1)" });
    expect(facts("four-spaces", stateOf(MATRICES[0])).theorem).toMatch(/^3 = 1 \+ 2:/);
  });
  it("x and b are dragged, each on its side, and another matrix gets vectors of its size", () => {
    const s = stateOf("1, 1, 0; 0, 1, -1");
    const handles = view("four-spaces", s).handles;
    // the plane has no height
    expect(handles.map((h) => h.id)).toEqual(["x", "x-up", "b"]);
    const b = handles[2];
    const moved = fourSim.drag(s, "b", b.x + 200, b.y);
    expect(moved).toEqual({ ...s, b: `${s.out}, ${s.b.split(", ")[1]}` });
    const x = fourSim.drag(s, "x", handles[0].x + 30, handles[0].y);
    expect([x.x === s.x, x.b === s.b, x.out >= s.out]).toEqual([false, true, true]);
    const field = fourSim.controls(s).find((c) => c.kind === "text" && c.wide)!;
    expect(field.kind === "text" && field.set("1, 2; 3, 4; 5, 6")).toMatchObject({ x: expect.stringMatching(/^\S+, \S+$/), b: expect.stringMatching(/^\S+, \S+, \S+$/) });
    expect(field.kind === "text" && view("four-spaces", field.set("1, 2; 3")).note).toBeTruthy();
    // the same size: what was chosen stays
    expect(field.kind === "text" && field.set("1, 1, 0; 0, 1, 5")).toMatchObject({ x: s.x, b: s.b, az: s.az });
  });
  it("has no room for a bigger matrix or for a letter", () => {
    for (const A of ["1, 2, 3, 4", "1; 2; 3; 4", "a, 1; 0, 1", ""]) expect(() => stateOf(A)).toThrow(/[א-ת]/);
    expect(typedMatrix(spacesOf("1/2, 0; -1, 3").A)).toBe("1/2, 0; -1, 3");
  });
});
