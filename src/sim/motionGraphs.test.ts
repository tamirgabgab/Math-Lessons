import { describe, expect, it } from "vitest";
import { SIMS } from "./index";
import { motionGraphs as sim, motionOf, readPoints, ways } from "./motionGraphs";

type S = typeof sim.initial;
const state = (more: Partial<S>): S => ({ ...sim.initial, seeX: true, seeV: true, seeA: true, ...more });
const handle = (s: S, id: string) => sim.draw(s, () => true).handles.find((h) => h.id === id)!;
/** Moves a point by so much of the picture. */
const move = (s: S, id: string, dx: number, dy: number) => { const h = handle(s, id); return sim.drag(s, id, h.x + dx, h.y + dy); };
const trip = state({ points: "0,0; 2,4; 6,4; 8,0" });

describe("three graphs of one motion", () => {
  it("reads what is typed", () => {
    expect(readPoints("(0,0); (2, 4) ;6,−4;")).toEqual([{ t: 0, y: 0 }, { t: 2, y: 4 }, { t: 6, y: -4 }]);
    for (const bad of ["", "0,0", "1,0; 2,3", "0,0; 2,1; 2,3", "0,0; 3", "0,0; a,2", "0,0; 1,2,3", "0,;1,1"]) expect(readPoints(bad), bad).toBeNull();
  });
  it("the place is the area under the velocity, and the acceleration its slope", () => {
    const m = motionOf(trip);
    expect(m.places).toEqual([0, 4, 20, 24]);
    expect([m.x(1), m.x(4), m.x(8)]).toEqual([1, 12, 24]);
    expect([m.a(1), m.a(3), m.a(7.5)]).toEqual([2, 0, -2]);
    for (const t of [0.7, 3, 6.4, 7.9]) expect((m.x(t + 1e-5) - m.x(t - 1e-5)) / 2e-5).toBeCloseTo(m.v(t), 6);
  });
  it("a body that turns back: the distance isn't the displacement", () => {
    const back = { kind: "smooth", points: "0,6; 6,-6; 9,-6", x0: 0 };
    expect(ways(motionOf(back))).toEqual({ displacement: -18, distance: 36, turns: [3] });
    expect(sim.draw(state(back), () => true).facts.find((f) => f.id === "turns")!.value).toBe("t = 3");
    const steady = { kind: "steady", points: "0,0; 3,6; 5,6; 9,-2", x0: 0 };
    expect(ways(motionOf(steady))).toEqual({ displacement: -2, distance: 14, turns: [5] });
    expect(motionOf(steady).v(1)).toBe(2);
    expect(motionOf(steady).v(7)).toBe(-2);
  });
  it("standing for a while between two directions counts too", () => {
    const m = motionOf({ kind: "steady", points: "0,0; 2,4; 4,4; 6,0", x0: 0 });
    expect(ways(m)).toEqual({ displacement: 0, distance: 8, turns: [4] });
    expect(ways(motionOf({ kind: "smooth", points: "0,2; 2,0; 4,0; 6,-2", x0: 0 })).distance).toBeCloseTo(4, 9);
  });

  it("a point between two close ones keeps its time", () => {
    expect(move(state({ points: "0,0; 0.2,4; 0.4,0" }), "V1", 10, 0).points).toBe("0,0; 0.2,4; 0.4,0");
  });
  it("the axis of time doesn't move under the hand", () => {
    let s = state({ points: "0,0; 10,4; 20,0" });
    const { x, y } = handle(s, "V2");
    for (let d = 3; d <= 51; d += 3) s = sim.drag(s, "V2", x - d, y);
    expect(readPoints(s.points)![2].t).toBeCloseTo(18, 0);
    expect(readPoints(sim.drag(s, "V2", x, y).points)![2].t).toBe(20);
  });
  it("dragging the velocity changes the place, and dragging the place changes the velocity", () => {
    const up = move(trip, "V1", 0, -30);
    expect(motionOf(up).v(2)).toBeGreaterThan(4);
    expect(motionOf(up).places[3]).toBeGreaterThan(24);
    const lower = move(trip, "X1", 0, 20);
    expect(motionOf(lower).places[1]).toBeLessThan(4);
    expect(motionOf(lower).places[0]).toBe(0);
    expect(motionOf(lower).nodes[1].y).toBeLessThan(4);
    expect(motionOf(move(trip, "X0", 0, -20)).places[0]).toBeGreaterThan(0);
  });
  it("dragging the acceleration moves all the velocities after it", () => {
    const s = move(trip, "A0", 0, 12);
    const [before, after] = [motionOf(trip).nodes, motionOf(s).nodes];
    const by = after[1].y - before[1].y;
    expect(by).toBeLessThan(0);
    expect(after.slice(1).map((p, i) => p.y - before[i + 1].y)).toEqual([by, by, by]);
  });
  it("a point stays under the hand, and doesn't pass its neighbours", () => {
    let s = trip;
    for (const y of [40, 60, 20]) {
      const h = handle(s, "V1");
      s = sim.drag(s, "V1", h.x, 134 + y);
      expect(Math.abs(handle(s, "V1").y - 134 - y)).toBeLessThan(8);
    }
    expect(motionOf(sim.drag(trip, "V1", 640, 180)).nodes[1].t).toBe(5.5);
    expect(motionOf(sim.drag(trip, "V0", 300, 180)).nodes[0].t).toBe(0);
  });

  it("a covered graph has no points, and a click uncovers it", () => {
    const covered = sim.initial;
    expect(sim.draw(covered, () => true).handles.every((h) => h.id[0] === "V")).toBe(true);
    expect(sim.press!(covered, 300, 60)).toMatchObject({ seeX: true, seeA: false });
    expect(sim.press!(covered, 300, 320)).toMatchObject({ seeX: false, seeA: true });
    expect(sim.press!(covered, 300, 180)).toBeNull();
  });
  it("what can't be read is kept until it can, and the graphs stay", () => {
    const typed = sim.controls(trip).find((c) => c.kind === "text")!;
    if (typed.kind !== "text") return;
    const half = typed.set("0,0; 3,") as S;
    expect(half).toMatchObject({ points: trip.points, typed: "0,0; 3," });
    expect(sim.draw(half, () => true).note).toContain("זמן וערך");
    expect(typed.set("0,1; 3,50")).toMatchObject({ points: "0,1; 3,50", typed: "" });
  });
  it("every example and every choice draws, to the end", () => {
    for (const c of sim.controls(trip)) for (const [v] of c.kind === "choice" ? c.options : []) {
      const s = state((c as { set: (v: string) => S }).set(v));
      for (const t of [0, 0.37, 1]) expect(sim.draw({ ...s, seeX: true, seeV: true, seeA: true, help: true, t }, () => true).svg).not.toMatch(/NaN|undefined|Infinity/);
    }
    expect(SIMS["motion-graphs"].draw({ ...trip, points: "0,0; 1,9999", view: "x" }, () => true).svg).not.toMatch(/NaN|undefined/);
  });
});
