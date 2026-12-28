import { describe, expect, it } from "vitest";
import { dice } from "../exercises/similar/make";
import { drawGraph, limitFigure } from "./figure";
import { curvesOf, FAR, FEATURES, isFar, randomGraph, readingOf, tableOf, VIEW, type Feature, type LimitGraph } from "./graph";

const all = Object.keys(FEATURES) as Feature[];
/** The same numbers in every run. */
const seeded = (seed: number) => dice(() => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; });
const many = Array.from({ length: 300 }, (_, i) => randomGraph(seeded(i + 1), all.filter((_, k) => ((i % 15) + 1) & (1 << k)), (i % 4) + 1));
const graph: LimitGraph = {
  places: [
    { x: -4, kind: "hole", left: 2, right: 2, value: -1 },
    { x: 0, kind: "jump", left: 3, right: -2, value: 3 },
    { x: 4, kind: "pole", left: FAR, right: -FAR, value: null },
  ],
  ends: [1, -FAR],
  bends: [0, 0],
};

describe("a graph to read limits from", () => {
  it("has every kind that was asked for, and room between the places", () => {
    many.forEach((g, i) => {
      const wanted = all.filter((_, k) => ((i % 15) + 1) & (1 << k));
      expect(new Set(g.places.map((p) => p.kind))).toEqual(new Set(wanted));
      expect(g.places.length).toBe(Math.max(wanted.length, (i % 4) + 1));
      g.places.forEach((p, k) => { expect(Math.abs(p.x)).toBeLessThanOrEqual(6); if (k) expect(p.x - g.places[k - 1].x).toBeGreaterThanOrEqual(3); });
    });
    expect(() => randomGraph(seeded(1), [], 2)).toThrow("לפחות סוג אחד");
  });
  it("the drawing really has the limits that the table says", () => {
    const near = (v: number, y: number, x: number) => (isFar(v) ? expect(y * Math.sign(v), `${x}`).toBeGreaterThan(1000) : expect(Math.abs(y - v), `${x}`).toBeLessThan(0.01));
    for (const g of many) {
      const curves = curvesOf(g);
      g.places.forEach((p, i) => { near(p.left, curves[i].f(p.x - 1e-4), p.x); near(p.right, curves[i + 1].f(p.x + 1e-4), p.x); });
      // at the side of the picture an asymptote is already close, and what runs to infinity is already out
      g.ends.forEach((v, i) => { const y = curves[i ? curves.length - 1 : 0].f(i ? VIEW.x : -VIEW.x); if (isFar(v)) expect(y * Math.sign(v)).toBeGreaterThan(VIEW.y); else expect(Math.abs(y - v)).toBeLessThan(0.1); });
      // between the places it's inside the picture, so nothing looks like another asymptote
      curves.slice(1, -1).forEach(({ from, to, f }) => { for (let t = 0.3; t < 0.8; t += 0.1) expect(Math.abs(f(from + (to - from) * t))).toBeLessThan(VIEW.y); });
    }
  });
  it("reads each kind of place", () => {
    expect(readingOf(graph.places[0])).toEqual({ left: "2", right: "2", value: "−1", limit: "2", continuous: "לא", kind: "סליקה" });
    expect(readingOf(graph.places[1])).toEqual({ left: "3", right: "−2", value: "3", limit: "אין גבול", continuous: "לא", kind: "קפיצה (מין ראשון)" });
    expect(readingOf(graph.places[2])).toEqual({ left: "∞", right: "−∞", value: "לא מוגדרת", limit: "אין גבול", continuous: "לא", kind: "עיקרית (מין שני)" });
    expect(readingOf({ x: 1, kind: "pole", left: FAR, right: FAR, value: null })).toMatchObject({ limit: "∞", kind: "עיקרית (מין שני)" });
    expect(readingOf({ x: 1, kind: "smooth", left: 0, right: 0, value: 0 })).toEqual({ left: "0", right: "0", value: "0", limit: "0", continuous: "כן", kind: "—" });
    expect(readingOf({ x: 1, kind: "hole", left: 0, right: 0, value: null })).toMatchObject({ value: "לא מוגדרת", continuous: "לא", kind: "סליקה" });
  });
  it("every kind is what its name says", () => {
    const says: Record<Feature, string> = { hole: "סליקה", jump: "קפיצה (מין ראשון)", pole: "עיקרית (מין שני)", smooth: "—" };
    for (const p of many.flatMap((g) => g.places)) expect(readingOf(p).kind).toBe(says[p.kind]);
  });
  it("the table goes like the x-axis, and at infinity only the limit is asked", () => {
    const { head, rows } = tableOf(graph);
    expect(head).toEqual(["x → −∞", "x = −4", "x = 0", "x = 4", "x → ∞"]);
    expect(rows[3]).toEqual(["1", "2", "אין גבול", "אין גבול", "−∞"]);
    expect(rows[0]).toEqual([null, "2", "3", "∞", null]);
  });
  it("on the board every answer waits under a question mark, in its own cell", () => {
    const at = (hidden: boolean) => limitFigure(graph, hidden).filter((s) => s.type === "text").map((s) => ({ x: s.x, y: s.y, text: s.customData?.cover ?? s.text }));
    expect(at(true)).toEqual(at(false));
    const covered = limitFigure(graph, true).filter((s) => s.customData?.cover);
    expect(covered).toHaveLength(6 * 3 + 2);
    // the leftmost cell of the row of limits is the one at minus infinity
    const row = covered.filter((s) => s.y === covered.find((c) => c.customData!.cover === "1")!.y).sort((a, b) => a.x! - b.x!);
    expect(row.map((s) => s.customData!.cover)).toEqual(["1", "2", "אין גבול", "אין גבול", "−∞"]);
    expect(limitFigure(graph, false).some((s) => s.customData?.cover)).toBe(false);
  });
  it("nothing is drawn outside of the picture", () => {
    for (const g of many.slice(0, 60)) for (const s of drawGraph(g)) if (s.type === "line") for (const [, y] of s.points as [number, number][]) { const v = s.y! + y; expect(v).toBeGreaterThan(-1); expect(v).toBeLessThan((460 * 12) / 18 + 1); }
  });
});
