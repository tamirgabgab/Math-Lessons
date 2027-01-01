import { describe, expect, it } from "vitest";
import { ALL, drawSim, SIMS } from "./index";
import { gridPaths, pathOf, valueAt } from "./gridPaths";
import { arrowsOf, checksOf, mapping } from "./mapping";
import type { Sim, SimId, SimState } from "./types";

const facts = (id: SimId, state: SimState) => Object.fromEntries(drawSim(id, state, [ALL]).view.facts.map((f) => [f.id, f.value]));
/** Plays it to the end, and returns where it stopped. */
function played(id: SimId, state: SimState): SimState {
  const sim = SIMS[id] as Sim<SimState>;
  let s = sim.start!(state);
  for (let i = 0; i < 3000; i++) {
    if (i % 20 === 0) expect(drawSim(id, s, [ALL]).view.svg).not.toMatch(/NaN|undefined|Infinity|data-mjx-error/);
    const next = sim.step(s, 0.05);
    s = next.state;
    if (next.done) return s;
  }
  throw new Error("never ends");
}

describe("a function as arrows", () => {
  const at = (A: string, B: string, arrows: string) => ({ ...mapping.initial, A, B, arrows });
  const first = mapping.controls(mapping.initial)[0];
  const examples = first.kind === "choice" ? first.options.map(([value, title]) => [title.replace(/[\u2066\u2069]/g, ""), first.set(value)] as const) : [];
  const is = (s: SimState) => { const f = facts("mapping", s); return ["function", "one", "onto"].map((k) => f[k].startsWith("כן")); };

  it.each([
    ["x → x + 1", [true, true, true]], ["x → x²", [true, false, false]], ["x → 2x", [true, true, false]], ["x → |x|", [true, false, true]],
    ["x → y, כאשר y² = x", [false, false, false]], ["x → 1/x", [false, false, false]], ["בלי חיצים", [false, false, false]],
  ])("%s", (title, want) => {
    const state = examples.find(([t]) => t === title)![1];
    expect(is(state)).toEqual(want);
    played("mapping", state);
  });
  it("says what breaks it, and colours it only when the answer is open", () => {
    const s = at("1, 2, 3", "a, b, c", "1:a, 1:b, 2:b");
    expect(facts("mapping", s).function).toBe("לא. לא יוצא חץ מ-\u20663\u2069, ויוצא יותר מחץ אחד מ-\u20661\u2069");
    expect(checksOf(at("1, 2, 3", "a, b, c", "1:a, 2:a, 3:b"))).toMatchObject({ none: [], many: [], shared: [0], missed: [2] });
    const red = (shown: string[]) => drawSim("mapping", s, shown).view.svg.includes("#e03131");
    expect([red([]), red(["one", "onto"]), red(["function"])]).toEqual([false, false, true]);
  });
  it("an arrow is added by dragging from A to B, and goes with a click", () => {
    const empty = at("1, 2", "a, b", "");
    const pen = (s: typeof empty, ...line: [number, number][]) => mapping.pen!.add(s, line);
    // two elements are at a quarter and at three quarters of the height
    const one = pen(empty, [195, 130], [300, 200], [452, 275]);
    expect(one.arrows).toBe("1:b");
    expect(pen(one, [190, 134], [450, 278])).toBe(one);
    expect(pen(one, [450, 134], [190, 134])).toBe(one);
    expect(pen(pen(one, [190, 278], [450, 134]), [320, 206]).arrows).toMatch(/^(1:b|2:a)$/);
    expect(pen(one, [320, 206]).arrows).toBe("");
    expect(pen(one, [320, 120])).toBe(one);
  });
  it("reads what is typed, and an arrow to nowhere is left out", () => {
    expect(arrowsOf(at("-1, 1/2, 1/2", "x,y", "-1→y, 1/2 : x, 7:x, -1"))).toEqual([[0, 1], [1, 0]]);
    expect(arrowsOf(at("1, 2", "1, 2", "1:1, 1 : 1, 1→1, 2:2"))).toEqual([[0, 0], [1, 1]]);
    expect(drawSim("mapping", at("", "a", ""), []).view.note).toContain("לפחות");
    expect(drawSim("mapping", at("1,2,3,4,5,6,7,8,9", "a", ""), []).view.note).toContain("8");
  });
});

describe("paths in a grid", () => {
  const s = gridPaths.initial;
  /** All the paths, one by one. */
  const all = (w: number, h: number): boolean[][] => (w + h === 0 ? [[]] : [...(w ? all(w - 1, h).map((p) => [true, ...p]) : []), ...(h ? all(w, h - 1).map((p) => [false, ...p]) : [])]);
  const passes = (path: boolean[], x: number, y: number) => { const head = path.slice(0, x + y); return head.length === x + y && head.filter(Boolean).length === x; };

  it("the numbers are the real number of paths", () => {
    const paths = all(4, 3);
    for (let x = 0; x <= 4; x++) for (let y = 0; y <= 3; y++) expect(valueAt(s, x, y)).toBe(all(x, y).length);
    expect(valueAt(s, 4, 3)).toBe(paths.length);
    for (const [mx, my] of [[2, 1], [0, 3], [4, 3], [0, 0]]) expect(valueAt({ ...s, through: true, mx, my }, 4, 3)).toBe(paths.filter((p) => passes(p, mx, my)).length);
    expect(valueAt({ ...s, w: 7, h: 6 }, 7, 6)).toBe(1716);
    expect(facts("grid-paths", { ...s, through: true })).toEqual({ first: "3", second: "6", total: "18" });
  });
  it("the probability is the sum over the paths", () => {
    const t = { ...s, what: "chance" as const, p: 0.3 };
    const sum = (test: (p: boolean[]) => boolean) => all(4, 3).filter(test).reduce((q, path) => q + path.reduce((k, right) => k * (right ? 0.3 : 0.7), 1), 0);
    expect(valueAt(t, 4, 3)).toBeCloseTo(sum(() => true), 12);
    expect(valueAt({ ...t, through: true }, 4, 3)).toBeCloseTo(sum((p) => passes(p, 2, 1)), 12);
  });
  it("says when a random path isn't counted", () => {
    for (let seed = 1; seed < 60; seed++) {
      const t = { ...s, what: "chance" as const, p: 0.5, through: true, mx: 0, my: 3, seed, t: 1 };
      const path = pathOf(t);
      const reaches = path.length === 7 && path.filter(Boolean).length === 4;
      expect(drawSim("grid-paths", t, []).view.hint).toMatch(reaches && !passes(path, 0, 3) ? /לא עבר ב-P/ : reaches ? /^(?!.*לא נספר)/ : /לא נספר/);
    }
  });
  it("a random path ends at B and passes P, and with a probability it may leave", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 400; seed++) {
      const path = pathOf({ ...s, seed });
      expect([path.filter(Boolean).length, path.length]).toEqual([4, 7]);
      seen.add(path.map(Number).join(""));
      expect(passes(pathOf({ ...s, seed, through: true }), 2, 1)).toBe(true);
    }
    expect(seen.size).toBe(35);
    const reached = Array.from({ length: 4000 }, (_, seed) => pathOf({ ...s, what: "chance", p: 0.6, seed })).filter((p) => p.filter(Boolean).length === 4 && p.length === 7).length / 4000;
    expect(Math.abs(reached - valueAt({ ...s, what: "chance", p: 0.6 }, 4, 3))).toBeLessThan(0.03);
  });
  it("a click on a node shows the two that it comes from, and B stays covered", () => {
    const { svg } = drawSim("grid-paths", s, []).view;
    expect(svg).not.toContain("35");
    const node = gridPaths.press!(s, 467, 89)!;
    expect([node.x, node.y]).toEqual([4, 3]);
    expect(drawSim("grid-paths", node, []).view.svg).toContain("? = 20 + 15");
    expect(drawSim("grid-paths", node, [ALL]).view.svg).toContain("35 = 20 + 15");
    expect(gridPaths.press!(node, 464, 92)).toMatchObject({ x: -1 });
    expect(gridPaths.press!(s, 2, 2)).toBeNull();
  });
  it("plays in every kind, and the point stays in the grid", () => {
    for (const state of [s, { ...s, through: true }, { ...s, what: "chance" as const, p: 0.9 }, { ...s, w: 1, h: 1 }, { ...s, w: 7, h: 6 }]) played("grid-paths", state);
    expect(gridPaths.drag({ ...s, through: true }, "P", 5000, -5000)).toMatchObject({ mx: 4, my: 3 });
  });
});
