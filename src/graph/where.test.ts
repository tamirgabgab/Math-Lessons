import { describe, expect, it } from "vitest";
import { listOf, type DesmosItem } from "./list";
import { functionsOf } from "./points";
import type { GraphSeed } from "./seed";
import { AXIS, changedWhere, compareOn, graphAt, solvedWhere, wheresOn, withoutWhere, type Relation } from "./where";

const r = String.raw;
const view = { xmin: -10, xmax: 10, ymin: -10, ymax: 10 };
const rows = (...list: string[]): DesmosItem[] => list.map((latex, i) => ({ type: "expression", id: `e${i}`, latex }));
const put = (items: DesmosItem[], seed: GraphSeed): DesmosItem[] => [...items.filter((e) => !seed.removed?.includes(e.id!) && !seed.expressions.some((x) => x.id === e.id)), ...seed.expressions.map(({ id, latex }) => ({ type: "expression", id, latex }))];
/** The first function against the second one, or against the axis. */
const compared = (list: string[], rel: Relation = ">") => {
  const items = rows(...list);
  const [f, g = AXIS] = functionsOf(items, view).read;
  const [w] = wheresOn(put(items, compareOn(items, f, g)));
  return solvedWhere({ ...w, rel });
};
const answer = (list: string[], rel?: Relation) => { const { answer, verified } = compared(list, rel); return verified ? answer : `? ${answer}`; };

describe("where one graph is above another", () => {
  it("a range with one end, constants with a range, and an end that isn't included", () => {
    expect(answer([r`y=x^2\left\{x>0\right\}`, "y=4"])).toBe("x>2");
    expect(answer([r`y=x^2\left\{x\ge 1\right\}`, "y=400"])).toBe("x>20");
    expect(answer([r`y=x^2\left\{x<0\right\}`, "y=4"], "<")).toBe("-2<x<0");
    expect(answer([r`y=x^2\left\{x>0\right\}`, r`y=x\left\{x<5\right\}`])).toBe("1<x<5");
    expect(answer([r`y=3\left\{0\le x\le 5\right\}`, "y=1"])).toBe(r`0\le x\le 5`);
    expect(answer([r`y=3\left\{x>1\right\}`, "y=1"])).toBe("x>1");
    const cut = compared([r`y=x^2\left\{-1\le x<3\right\}`, "y=9"], "<");
    expect(cut.meet).toEqual([]);
    expect(cut.answer).toBe(r`-1\le x<3`);
  });

  it("between the points where they meet", () => {
    expect(answer(["y=x^2", "y=x+2"])).toBe(r`x<-1\ \lor\ x>2`);
    expect(answer(["y=x^2", "y=x+2"], "<")).toBe("-1<x<2");
    expect(answer(["y=x^2", "y=x+2"], "\\le ")).toBe(r`-1\le x\le 2`);
    expect(answer(["y=x^2-2"], "<")).toBe(r`-\sqrt{2}<x<\sqrt{2}`);
  });
  it("a graph that only touches, never meets, or is the same line", () => {
    expect(answer(["y=x^2"])).toBe(r`x\ne 0`);
    expect(answer(["y=x^2"], "\\ge ")).toBe(r`x\in\mathbb{R}`);
    expect(answer(["y=x^2"], "\\le ")).toBe("x=0");
    expect(answer(["y=x^2+1"], "<")).toBe(r`\text{אין פתרון}`);
    expect(answer(["y=3", "y=1"])).toBe(r`x\in\mathbb{R}`);
    expect(() => compared(["y=x+1", "y=1+x"])).toThrow();
  });
  it("the domain and the asymptotes cut the answer too", () => {
    expect(answer([r`y=\frac{1}{x}`, "y=x"])).toBe(r`x<-1\ \lor\ 0<x<1`);
    expect(answer([r`y=\sqrt{x}`, "y=x-2"], "\\ge ")).toBe(r`0\le x\le 4`);
    expect(answer([r`y=\ln\left(x\right)`], "<")).toBe("0<x<1");
    expect(answer([r`y=\frac{x-1}{x+2}`, "y=1"])).toBe("x<-2");
  });
  it("only where the graphs are drawn, and a wave where it's seen", () => {
    expect(answer([r`y=x^2\left\{-1\le x<3\right\}`, "y=1"], "\\ge ")).toBe(r`x=-1\ \lor\ 1\le x<3`);
    expect(answer([r`y=\sin\left(x\right)\left\{0\le x\le2\pi\right\}`])).toBe(r`0<x<\pi`);
    expect(compared([r`y=\cos\left(x\right)`]).question).toContain("-10");
    expect(() => compared([r`y=x\left\{0<x<1\right\}`, r`y=x^2\left\{2<x<3\right\}`])).toThrow("משותף");
  });
  it("points without an algebraic way are written as numbers, with a word about it", () => {
    const s = compared([r`y=e^{x}`, "y=3-x"]);
    expect([s.answer, s.approx, s.verified]).toEqual(["x>0.792", true, true]);
  });
  it("the way has the equation, its solutions and the answer", () => {
    expect(compared(["y=x^2", "y=x+2"]).way).toEqual(["x^{2}=x+2", r`x=-1,\quad x=2`, r`x^{2}>x+2\ \Rightarrow\ x<-1\ \lor\ x>2`]);
    expect(compared([r`y=\frac{1}{x}`, "y=x"]).way[0]).toContain(r`x\ne 0`);
  });
});

describe("on the graph", () => {
  const items = rows("y=x^2", "y=x+2", "a=3");
  it("a click finds the graph that is near it, or the axis", () => {
    expect(graphAt(items, view, { x: 2.1, y: 4.2 }).id).toBe("e0");
    expect(graphAt(items, view, { x: -5, y: -3.2 }).id).toBe("e1");
    expect(graphAt(items, view, { x: 7, y: 0.1 }).id).toBe("axis");
    expect(() => graphAt(items, view, { x: 0, y: -8 })).toThrow("הקו");
  });
  it("covered it has nothing but hidden rows, and one change uncovers everything", () => {
    const [f, g] = functionsOf(items, view).read;
    expect(compareOn(items, f, g).expressions.every((e) => e.hidden)).toBe(true);
    expect(() => compareOn(items, f, f)).toThrow("שונים");
    const covered = put(items, compareOn(items, f, g));
    const [w] = wheresOn(covered);
    const seed = changedWhere(covered, { ...w, open: true });
    const shown = put(covered, seed);
    expect(seed.expressions.filter((e) => !e.hidden).map((e) => [e.latex, e.open])).toEqual([
      [r`F_{w1}\left(x\right)\left\{F_{w1}\left(x\right)>G_{w1}\left(x\right)\right\}`, undefined],
      [r`y=0\left\{F_{w1}\left(x\right)>G_{w1}\left(x\right)\right\}`, undefined],
      [r`\left(-1,1\right)`, undefined], [r`\left(2,4\right)`, undefined],
      [r`\left(-1,0\right)`, true], [r`\left(2,0\right)`, true],
    ]);
    expect(wheresOn(shown)).toEqual([{ ...w, open: true }]);
    // another sign keeps nothing of the old one
    const other = put(shown, changedWhere(shown, { ...w, rel: "\\le ", open: true }));
    expect(wheresOn(other)).toEqual([{ ...w, rel: "\\le ", open: true }]);
    expect(changedWhere(shown, { ...w, rel: "\\le ", open: true }).expressions.at(-1)!.open).toBe(false);
    expect(put(other, changedWhere(other, { ...w, open: false })).map((e) => e.id)).toEqual(["e0", "e1", "e2", "where:1:f", "where:1:g", "where:1:r"]);
    // and none of it is a function of the graph
    expect(listOf(shown).rows).toHaveLength(2);
    expect(put(shown, withoutWhere(shown, 1))).toEqual(items);
  });
  it("a meeting point on the axis is drawn once, hollow when it isn't in the answer", () => {
    const marksOf = (latex: string, rel: Relation) => {
      const one = rows(latex);
      const seed = put(one, compareOn(one, functionsOf(one, view).read[0], AXIS));
      return changedWhere(seed, { ...wheresOn(seed)[0], rel, open: true }).expressions.filter((e) => /:[pe]\d$/.test(e.id!)).map((e) => [e.latex, !!e.open]);
    };
    expect(marksOf("y=x^2-1", ">")).toEqual([[r`\left(-1,0\right)`, true], [r`\left(1,0\right)`, true]]);
    expect(marksOf("y=x^2-1", "\\le ")).toEqual([[r`\left(-1,0\right)`, false], [r`\left(1,0\right)`, false]]);
    // an asymptote is an end without a meeting
    expect(marksOf(r`y=\frac{x-1}{x}`, "<")).toEqual([[r`\left(1,0\right)`, true], [r`\left(0,0\right)`, true]]);
  });
  it("several of them, each one is deleted alone", () => {
    const [f, g] = functionsOf(items, view).read;
    const one = put(items, compareOn(items, f, g));
    const two = put(one, compareOn(one, g, AXIS));
    expect(wheresOn(two).map((w) => [w.n, w.g])).toEqual([[1, "x+2"], [2, "0"]]);
    expect(wheresOn(put(two, withoutWhere(two, 1))).map((w) => w.n)).toEqual([2]);
  });
});
