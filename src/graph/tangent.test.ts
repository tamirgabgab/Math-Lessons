import { describe, expect, it } from "vitest";
import type { DesmosItem } from "./list";
import { listOf } from "./list";
import { boardLine, otherLine, tangentOn, tangentsOf, withoutTangent } from "./tangent";
import { boardRows } from "./toBoard";

const r = String.raw;
const view = { xmin: -10, xmax: 10, ymin: -10, ymax: 10 };
const rows = (...list: string[]): DesmosItem[] => list.map((latex, i) => ({ type: "expression", id: `e${i}`, latex }));
const flat = (s: string) => s.replace(/(\d) (?=[a-z])/g, "$1");
/** What the graph has after a seed. */
const after = (items: DesmosItem[], seed: ReturnType<typeof tangentOn>) => [...items.filter((e) => !seed.removed?.includes(e.id!) && !seed.expressions.some((x) => x.id === e.id)), ...seed.expressions.map(({ id, latex }) => ({ type: "expression", id, latex }))];
const line = (list: string[], x: number, y: number, normal = false) => { const items = after(rows(...list), tangentOn(rows(...list), view, { x, y }, normal)); return flat(boardLine(items, tangentsOf(items)[0])); };

describe("a tangent by a click on the graph", () => {
  it("goes on the nearest function, at a round x", () => {
    const seed = tangentOn(rows("y=x^2", "y=x+6"), view, { x: 1.03, y: 1.1 }, false);
    expect(seed.expressions.map((e) => e.latex)).toEqual(["F_{t1}(x)=x^2", "x_{t1}=1", r`\left(x_{t1},F_{t1}\left(x_{t1}\right)\right)`, r`y=F_{t1}'\left(x_{t1}\right)\left(x-x_{t1}\right)+F_{t1}\left(x_{t1}\right)`]);
    expect(tangentOn(rows("y=x^2", "y=x+6"), view, { x: 0, y: 6.1 }, false).expressions[0].latex).toBe("F_{t1}(x)=x+6");
    expect(tangentOn(rows(r`f\left(t\right)=t^2`), view, { x: 1, y: 1 }, false).expressions[0].latex).toBe("F_{t1}(t)=t^2");
  });
  it("the equation for the board, with the sliders as they are", () => {
    expect(line(["y=x^2"], 1, 1)).toBe("y=2x-1");
    expect(line(["a=3", "y=ax^2"], 1, 3)).toBe("y=6x-3");
    expect(line(["y=x^2"], 1, 1, true)).toBe(r`y=-\frac{1}{2} x+\frac{3}{2}`);
    expect(line(["y=x^2"], 0, 0, true)).toBe("x=0");
    expect(line(["y=x^2"], 0, 0)).toBe("y=0");
    expect(line([r`y=e^x`], 0, 1)).toBe("y=x+1");
    expect(line([r`y=\sin\left(x\right)`], 0, 0, true)).toBe("y=-x");
  });
  it("follows the point that was dragged", () => {
    const items = after(rows("y=x^2"), tangentOn(rows("y=x^2"), view, { x: 1, y: 1 }, false));
    const moved = items.map((e) => (e.id === "tangent:1:x" ? { ...e, latex: "x_{t1}=-2" } : e));
    expect(flat(boardLine(moved, tangentsOf(moved)[0]))).toBe("y=-4x-4");
  });
  it("there can be several, each one is changed and deleted alone", () => {
    let items = after(rows("y=x^2"), tangentOn(rows("y=x^2"), view, { x: 1, y: 1 }, false));
    items = after(items, tangentOn(items, view, { x: 2, y: 4 }, true));
    expect(tangentsOf(items)).toEqual([{ n: 1, normal: false, of: "y=x^2" }, { n: 2, normal: true, of: "y=x^2" }]);
    items = after(items, otherLine(tangentsOf(items)[0]));
    expect(tangentsOf(items).map((t) => t.normal).sort()).toEqual([true, true]);
    items = after(items, withoutTangent(tangentsOf(items).find((t) => t.n === 1)!));
    expect(tangentsOf(items).map((t) => t.n)).toEqual([2]);
    // they aren't functions of the graph
    expect(listOf(items).rows.map((x) => x.latex)).toEqual(["y=x^2"]);
    expect(boardRows(items).map((x) => x.letters)).toEqual(["y=x^2"]);
  });
  it("says why when there is nothing there", () => {
    expect(() => tangentOn(rows("y=x^2"), view, { x: 5, y: -5 }, false)).toThrow("אין כאן פונקציה");
    expect(() => tangentOn(rows(r`y=\left|x\right|`), view, { x: 0, y: 0 }, false)).toThrow("אין נגזרת");
    expect(() => tangentOn(rows("x^2+y^2=1"), view, { x: 1, y: 0 }, false)).toThrow("אין כאן פונקציה");
  });
  it("a row that can't be read doesn't stop the others", () => {
    expect(tangentOn(rows("f(x)=x^2", "g(x)=f(x)+1"), view, { x: 1, y: 1 }, false).expressions[0].latex).toBe("F_{t1}(x)=x^2");
  });
  it("only where the function is drawn", () => {
    const [closed, open] = [r`y=x^2\left\{0\le x\le2\right\}`, r`y=x^2\left\{x>1\right\}`];
    expect(() => tangentOn(rows(closed), view, { x: -1, y: 1 }, false)).toThrow("אין כאן פונקציה");
    expect(tangentOn(rows(closed), view, { x: 2, y: 4 }, false).expressions[1].latex).toBe("x_{t1}=2");
    expect(Number(tangentOn(rows(open), view, { x: 1.04, y: 1.08 }, false).expressions[1].latex.split("=")[1])).toBeGreaterThan(1);
  });
});
