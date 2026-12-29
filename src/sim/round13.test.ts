import { toNumber } from "../linalg/field";
import { describe, expect, it } from "vitest";
import { chain, MOST, order, quality, seriesOf, sums, turned } from "./circles/series";
import { circles, ofLines, ofPhoto } from "./circles/circlesSim";
import { closed, curved, joined, outlines, readGrey, readLines, threshold, writeGrey, writeLines } from "./circles/trace";
import { asState, canDraw, gram, process as gramSteps } from "./space/gramSim";
import type { P } from "./svg";
import { drawSim, SIMS } from "./index";
import type { Sim, SimState } from "./types";
import { first, hull, LONG, nodes, second, waves } from "./waves";

const dot = (a: readonly number[], b: readonly number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
/** Plays to the end, with a picture at every step. */
function play<S extends SimState>(sim: Sim<S>, from: S): S {
  let s = sim.start?.(from) ?? from;
  for (let i = 0; i < 4000; i++) {
    const next = sim.step(s, 0.05);
    s = next.state;
    if (i % 100 === 0) expect(sim.draw(s, () => true).svg).not.toMatch(/NaN|undefined/);
    if (next.done) return s;
  }
  throw new Error("never ends");
}

describe("Gram–Schmidt", () => {
  it.each(["1,1,0; 1,0,1; 0,1,1", "2,0,0; 1,2,0; 1,1,2", "1,2; 3,1", "1,1,1; 1/2,-1,0; 0,3,1"])("makes %s orthogonal", (vs) => {
    const { ws } = gramSteps(vs);
    const all = ws.map((w) => w.map(toNumber));
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(dot(a, b)).toBeCloseTo(0, 9)));
    expect(all.every((w) => dot(w, w) > 0)).toBe(true);
  });
  it("says that a vector depends on those before it, and goes on", () => {
    const { ws } = gramSteps("1,2,1; 2,4,2; 0,1,2");
    expect(ws).toHaveLength(2);
    const view = gram.draw({ ...gram.initial, vs: "1,1,0; 0,1,1; 1,2,1", t: 3 }, () => true);
    expect(view.note).toMatch(/תלויים/);
  });
  it("reads the lines of the tool, and leaves out what can't be drawn", () => {
    expect(asState("1, 1, 0\n\n1, 0, 1 ")).toBe("1, 1, 0; 1, 0, 1");
    expect(canDraw("1, 1, 0\n1, 0, 1")).toBe(true);
    for (const bad of ["1,1,0,0\n1,0,1,0", "0,0,0", "", "1,0,0\n0,1,0\n0,0,1\n1,1,1"]) expect(canDraw(bad), bad).toBe(false);
  });
  it("plays from the vectors to the orthonormal basis", () => {
    expect(play(gram, { ...gram.initial, t: 0 }).t).toBe(4);
  });
});

describe("two waves", () => {
  const states = waves.controls(waves.initial).flatMap((c) => (c.kind === "choice" ? c.options.map(([value]) => c.set(value)) : []));
  it("has an example of every kind", () => expect(states.length).toBeGreaterThan(6));
  it("the sum never leaves its envelope, and touches it", () => {
    for (const s of states) for (const x of [0.13, 0.6, 1.7, 3.2]) {
      const top = hull(s, x, 0);
      if (top === null) continue;
      // over one period of the first wave the envelope of beats moves a little
      const heights = Array.from({ length: 400 }, (_, i) => { const t = i / 100; return Math.abs(first(s, x, t) + second(s, x, t)) - hull(s, x, t)!; });
      expect(Math.max(...heights)).toBeLessThan(1e-9);
      expect(Math.max(...heights)).toBeGreaterThan(-0.05);
    }
  });
  it("the nodes of a standing wave don't move", () => {
    const s = { ...waves.initial, f1: 1.5, f2: 1.5, p1: 30, p2: 75, back: true };
    const at = nodes(s);
    expect(at.length).toBeGreaterThan(10);
    for (const x of at) for (const t of [0.1, 0.37, 0.9]) expect(first(s, x, t) + second(s, x, t)).toBeCloseTo(0, 9);
    expect(at[1] - at[0]).toBeCloseTo(1 / 3, 9);
    // all along the picture, also when the waves are short
    const short = nodes({ ...s, f1: 8, f2: 8 });
    expect([short[0], LONG - short[short.length - 1]].every((gap) => gap < 1 / 16)).toBe(true);
    expect(nodes({ ...s, A2: 0.5 })).toEqual([]);
  });
  it("writes the sum as one wave", () => {
    const fact = (s: SimState, id: string) => drawSim("waves", s, ["*"]).view.facts.find((f) => f.id === id)?.value;
    expect(fact({ p2: 180 }, "top")).toBe("0");
    expect(fact({ p2: 90 }, "top")).toBe("√2");
    expect(fact({ f1: 5, f2: 6 }, "beats")).toContain("1 Hz");
    expect(fact({ back: true, f1: 2, f2: 2, p2: 0 }, "far")).toContain("1/4 m");
    // 2·sin(kx + (φ₁+φ₂)/2)·cos(ωt + (φ₂−φ₁)/2)
    const s = { ...waves.initial, back: true, p1: 30, p2: 90 };
    const w = 2 * Math.PI;
    expect(first(s, 0.3, 0.2) + second(s, 0.3, 0.2)).toBeCloseTo(2 * Math.sin(w * 0.3 + Math.PI / 3) * Math.cos(w * 0.2 + Math.PI / 6), 9);
    expect(fact({ back: true, p1: 30, p2: 90 }, "sum")).toContain("sin(kx + 60°)·cos(ωt + 30°)");
  });
  it("plays to the end", () => expect(play(waves, { ...waves.initial, t: 0 }).t).toBe(4));
});

const ring = (n = 200, r = 5): P[] => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n)]);
describe("a drawing from circles", () => {
  it("a circle is one term", () => {
    const { c } = seriesOf(ring());
    expect(c[MOST + 1][0]).toBeCloseTo(5, 2);
    c.forEach((v, i) => i !== MOST + 1 && expect(Math.hypot(...v)).toBeLessThan(0.01));
  });
  it("a square has only n = 1 − 4k, and |c_n| falls like 1/n²", () => {
    const { c } = seriesOf([[1, 1], [-1, 1], [-1, -1], [1, -1], [1, 1]]);
    const size = (n: number) => Math.hypot(...c[MOST + n]);
    for (const n of [0, 2, 3, -1, -2, 4, 7]) expect(size(n), String(n)).toBeLessThan(1e-3);
    expect(size(1) / size(-3)).toBeCloseTo(9, 1);
    expect(size(1) / size(5)).toBeCloseTo(25, 0);
  });
  it("the sum gets closer as terms are added", () => {
    const s = seriesOf(joined(readLines(circles.initial.lines)).path);
    const q = [1, 4, 16, 64, 150].map((N) => quality(s, N));
    q.slice(1).forEach((x, i) => { expect(x.far).toBeLessThan(q[i].far); expect(x.share).toBeGreaterThanOrEqual(q[i].share); });
    // on a scale of 999
    expect(q[4].far).toBeLessThan(5);
  });
  it("the last circle ends at the sum", () => {
    const s = seriesOf(joined(readLines("0,0 500,900|999,0 600,500")).path);
    const S = sums(s, 12);
    const end = chain(s, 12, 0.25).pop()!;
    expect(end[0]).toBeCloseTo(S[512][0], 6);
    expect(end[1]).toBeCloseTo(S[512][1], 6);
    // a bigger N goes on from the last one, and that isn't seen in the result
    sums(s, 3);
    sums(s, 12).forEach((q, j) => q.forEach((v, k) => expect(v).toBeCloseTo(S[j][k], 9)));
    expect(order(2)).toEqual([0, 1, -1, 2, -2]);
    expect(turned([1, 0], 1, 0.25)[1]).toBeCloseTo(1, 12);
  });
  it("an open line goes back the way it came, and a closed one is closed", () => {
    expect(closed([[0, 0], [10, 0], [10, 10]])).toEqual([[0, 0], [10, 0], [10, 10], [10, 0], [0, 0]]);
    expect(closed([[0, 0], [10, 0], [10, 10], [0, 10], [0, 0.5]]).pop()).toEqual([0, 0]);
  });
  it("joins all the lines into one, by the nearest places", () => {
    const { path, bridges } = joined([[[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]], [[120, 50], [200, 50]], [[210, 50], [300, 50]]]);
    expect(bridges).toHaveLength(2);
    bridges.forEach(([a, b]) => expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(23));
    expect(path[0]).toEqual(path[path.length - 1]);
    for (const [x, y] of [[300, 50], [0, 100], [120, 50]]) expect(Math.min(...path.map((p) => Math.hypot(p[0] - x, p[1] - y)))).toBeLessThan(9);
  });
  it("keeps the proportions of a drawing, and not too many points", () => {
    const [l] = readLines(writeLines([[[0, 0], [200, 0], [200, 100], [0, 100], [0, 0]]]));
    expect(l).toEqual([[0, 250], [999, 250], [999, 749], [0, 749], [0, 250]]);
    expect(readLines(writeLines([ring(5000)]))[0].length).toBeLessThan(710);
    expect(writeLines([[[3, 3], [3, 3]]])).toBe("");
    expect(readLines("1,2 x,4|5")).toEqual([]);
  });
  it("bends a line like the board does, through its points", () => {
    const l = curved([[0, 0], [10, 10], [20, 0]]);
    expect(l).toHaveLength(17);
    expect([l[8], l[16]]).toEqual([[10, 10], [20, 0]]);
  });

  const w = 60, h = 40;
  const picture = (dark: (x: number, y: number) => boolean, back = 0.9, ink = 0.2) => writeGrey(w, h, Array.from({ length: w * h }, (_, i) => (dark(i % w, Math.floor(i / w)) ? ink : back)));
  it("finds the outline of a picture, the largest first", () => {
    const text = picture((x, y) => Math.hypot(x - 20, y - 20) < 15 || Math.hypot(x - 48, y - 20) < 5);
    expect(readGrey(text)).toMatchObject({ w, h });
    const at = threshold(readGrey(text)!.grey);
    expect(at).toBeGreaterThan(0.45);
    expect(at).toBeLessThan(0.65);
    const found = outlines(text, at);
    expect(found).toHaveLength(2);
    found[0].forEach(([x, y]) => expect(Math.abs(Math.hypot(x - 20, y - 20) - 15)).toBeLessThan(1.1));
  });
  it("closes a shape that reaches the edge, also of a light one on dark", () => {
    const text = picture((x) => x > 30, 0.1, 0.9);
    const [l] = outlines(text, 0.5);
    expect(Math.max(...l.map((p) => p[0]))).toBeGreaterThan(w - 1);
    expect(readGrey("3x3:abc")).toBeNull();
  });
  it("says when there is nothing to draw, and the controls stay", () => {
    const empty = drawSim("circles", { ...ofPhoto(picture(() => false)) }, []);
    expect(empty.view.note).toMatch(/לא נמצא קו/);
    expect(empty.controls.some((c) => c.label === "מה נחשב כהה")).toBe(true);
  });
  it("is drawn by hand in the picture", () => {
    let s = { ...circles.initial, lines: "", pen: true };
    expect(circles.pen!.on(s)).toBe(true);
    expect(circles.pen!.add(s, [[100, 100]])).toBe(s);
    s = circles.pen!.add(s, [[30, 34], [342, 34], [342, 346]]);
    s = circles.pen!.add(s, [[100, 100], [900, 100]]);
    expect(s.lines).toBe("0,0 999,0 999,999|224,211 999,211");
    expect(circles.draw(s, () => true).hint).toMatch(/סיימתי/);
    // playing without finishing uses what was drawn
    expect(circles.start!(s)).toMatchObject({ pen: false, lines: s.lines });
  });
  it("picks a term in the table and in the bars", () => {
    const s = { ...circles.initial, n: 8, pick: 0 };
    expect(circles.press!(s, 450, 55)?.pick).toBe(-3);
    expect(circles.press!(s, 384 + 248 * (12.5 / 17), 300)?.pick).toBe(4);
    expect(circles.press!(s, 100, 100)).toBeNull();
  });
  it("plays both ways", () => {
    expect(play(circles, { ...circles.initial, t: 0 }).t).toBe(1);
    expect(play(circles, { ...circles.initial, go: "grow", n: 150 }).n).toBe(150);
  });
  it("takes lines from the board", () => {
    const view = drawSim("circles", ofLines([[[500, 700], [560, 700], [560, 760], [500, 700]]]), []).view;
    expect(view.note).toBeUndefined();
    expect(SIMS.circles.title).toContain("פורייה");
  });
});
