import { describe, expect, it } from "vitest";
import { boardRows } from "./toBoard";
import { drawnFor, pointsOf } from "./points";

const graph = (...rows: string[]) => rows.map((latex, i) => ({ type: "expression", id: `r${i}`, latex }));
const VIEW = { xmin: -10, xmax: 10 };
const say = (rows: string[], inflections = true) => pointsOf(graph(...rows), VIEW, inflections).groups.map((g) => g.points.map((p) => `${p.what} ${p.id.slice(6)}`));

describe("the points of a graph", () => {
  it("axes, extrema and inflections of one function", () => {
    expect(say([String.raw`y=x^{3}-3x`])).toEqual([["חיתוך עם ציר x -1.732051,0", "מקסימום -1,2", "נקודת פיתול, חיתוך עם ציר x, חיתוך עם ציר y 0,0", "מינימום 1,-2", "חיתוך עם ציר x 1.732051,0"]]);
    expect(say([String.raw`f\left(x\right)=x^{3}-3x`], false)[0]).not.toContain("פיתול");
  });
  it("two functions, with the values of the sliders", () => {
    const { groups } = pointsOf(graph("y=x^{2}", "y=x+a", "a=2"), VIEW, true);
    expect(groups[2]).toMatchObject({ of: ["y=x^{2}", "y=x+2"], points: [{ id: "point:-1,1" }, { id: "point:2,4", tex: String.raw`\left(2,\ 4\right)` }] });
    expect(say(["y=x^{2}", "y=3"])[2]).toEqual(["נקודת חיתוך -1.732051,3", "נקודת חיתוך 1.732051,3"]);
  });
  it("only where both functions are defined", () => {
    expect(say([String.raw`y=\sqrt{x}`, "y=x-2"])[2]).toEqual(["נקודת חיתוך 4,2"]);
  });
  it("any name of a function, and one with a range", () => {
    expect(say(["F\\left(x\\right)=x^{2}-1", "f_{1}\\left(x\\right)=x^{2}-1"]).map((g) => g.length).slice(0, 2)).toEqual([3, 3]);
    expect(say(["y=x^{2}\\left\\{0<x\\le2\\right\\}", "y=1", "y=9"])).toEqual([["מקסימום בקצה 2,4"], ["חיתוך עם ציר y 0,1"], ["חיתוך עם ציר y 0,9"], ["נקודת חיתוך 1,1"]]);
    expect(say(["y=x^{2}-1\\left\\{x\\ge0\\right\\}"])[0].join()).not.toContain("-1,0");
    expect(say(["y=3\\left\\{x>1\\right\\}"])).toEqual([[]]);
  });
  it("a place that is in two groups is covered in each of them alone", () => {
    const { groups } = pointsOf(graph("y=4-x^{2}", "y=x+4"), VIEW, true);
    const all = groups.flatMap((g) => g.points);
    const here = all.filter((p) => p.id === "point:0,4").map((p) => p.key);
    expect(new Set(here).size).toBe(3);
    expect(drawnFor(all, new Set([here[2]])).get("point:0,4")!.label).not.toContain("max");
    expect(drawnFor(all, new Set(here)).get("point:0,4")!.label).toContain("max");
  });
  it("a wave only in what is seen, and its ends aren't extrema", () => {
    const [points] = say([String.raw`y=\sin\left(x\right)`]);
    expect(points.filter((p) => p.startsWith("מקסימום"))).toHaveLength(3);
    expect(points.join()).not.toContain("בקצה");
  });
  it("keeps exact values, and writes the kind on the graph", () => {
    const [{ points }] = pointsOf(graph("y=2-x^{2}"), VIEW, true).groups;
    expect(points[0].tex).toBe(String.raw`\left(-\sqrt{2},\ 0\right)`);
    expect(points[1].expression.label).toBe("`\\max:\\left(0,2\\right)`");
  });
  it("what isn't a function is told, and marks aren't functions", () => {
    const rows = [...graph(String.raw`x^{2}+y^{2}=4`, "x=2", String.raw`\left(1,2\right)`, "y=x"), { type: "expression", id: "point:1,1", latex: String.raw`\left(1,1\right)` }];
    const { groups, skipped } = pointsOf(rows, VIEW, true);
    expect(skipped).toEqual(["x^{2}+y^{2}=4"]);
    expect(groups).toHaveLength(1);
    expect(boardRows(rows)).toHaveLength(4);
  });
});
