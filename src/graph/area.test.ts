import { describe, expect, it } from "vitest";
import { areaAt, areasOn, solved, withoutArea, volumeOf } from "./area";
import { listOf, type DesmosItem } from "./list";

const r = String.raw;
const view = { xmin: -10, xmax: 10, ymin: -10, ymax: 10 };
const rows = (...list: string[]): DesmosItem[] => list.map((latex, i) => ({ type: "expression", id: `e${i}`, latex }));
const open = { from: "", to: "" };
type Click = Parameters<typeof areaAt>;
/** What the graph has after a click. */
const after = (items: DesmosItem[], at: Click[2], between: Click[3], ends = open): DesmosItem[] => [...items, ...areaAt(items, view, at, between, ends).expressions.map(({ id, latex }) => ({ type: "expression", id, latex }))];
const area = (list: string[], x: number, y: number, between: Click[3], ends = open) => { const { integral, answer, verified } = solved(areasOn(after(rows(...list), { x, y }, between, ends)).at(-1)!); return [integral, answer, verified]; };

describe("an area by a click on the graph", () => {
  it("between a graph and the axis, up to the points where they meet", () => {
    expect(area(["y=x^2-4"], 0, -1, "axis")[1]).toBe(r`\frac{32}{3}`);
    expect(area(["y=4-x^2", "y=x+20"], 0, 1, "axis")).toEqual([r`S=\int_{-2}^{2}\left(4-x^{2}\right)\,dx`, r`\frac{32}{3}`, true]);
    // only the part that was clicked
    expect(area(["y=x^3-x"], 0.5, -0.1, "axis")[1]).toBe(r`\frac{1}{4}`);
    expect(area([r`y=\sin\left(x\right)`], 1, 0.4, "axis")).toEqual([r`S=\int_{0}^{\pi}\sin x\,dx`, "2", true]);
  });
  it("between two graphs, those above and under the click", () => {
    expect(area(["y=x^2", "y=x+2", "y=9"], 0, 1, "graphs")).toEqual([r`S=\int_{-1}^{2}\left(\left(x+2\right)-x^{2}\right)\,dx=\int_{-1}^{2}\left(x+2-x^{2}\right)\,dx`, r`\frac{9}{2}`, true]);
    expect(area(["y=3", "y=x^2"], 0, 1, "graphs")[1]).toBe(r`4\sqrt{3}`);
    // an end that is only known as a number
    expect(area([r`y=e^{x}`, "y=3-x"], 0.2, 2, "graphs", { from: "0", to: "" }).slice(1)).toEqual(["0.8546", true]);
  });
  it("what is typed for an end comes first", () => {
    expect(area(["y=x^2"], 1, 0.5, "axis", { from: "", to: "2" })[1]).toBe(r`\frac{8}{3}`);
    expect(area(["y=x^2+1"], 1, 0.5, "axis", { from: "0", to: "1" })[1]).toBe(r`\frac{4}{3}`);
    // over a place where they meet: the parts are added
    expect(area(["y=x^3-x"], 0.5, -0.1, "axis", { from: "-1", to: "1" })).toEqual([r`S=\int_{-1}^{0}\left(x^{3}-x\right)\,dx+\int_{0}^{1}\left(-x^{3}+x\right)\,dx`, r`\frac{1}{2}`, true]);
    expect(area(["y=3"], 1, 1, "axis", { from: "0", to: "2" })).toEqual([r`S=\int_{0}^{2}3\,dx`, "6", true]);
  });
  it("the sliders have the values that they have now", () => {
    expect(area(["a=4", "y=a-x^2"], 0, 1, "axis")[1]).toBe(r`\frac{32}{3}`);
  });
  it("a corner of an absolute value divides the area", () => {
    expect(area([r`y=\left|x\right|-2`], 0, -1, "axis").slice(1)).toEqual(["4", true]);
    expect(area([r`y=\left|x\right|`, "y=2-x^2"], 0.1, 1, "graphs").slice(1)).toEqual([r`\frac{7}{3}`, true]);
    expect(area([r`y=\left|x-1\right|`], 2, 0.5, "axis", { from: "", to: "3" })).toEqual([r`S=\int_{1}^{3}\left(x-1\right)\,dx`, "2", true]);
  });
  it("what is left after the shading was deleted in the graph isn't read as another area", () => {
    const left = after(rows("y=x^2", "y=x+2"), { x: 0, y: 1 }, "graphs").filter((e) => e.id !== "area:1:s");
    expect(areasOn(after(left, { x: 0.5, y: 0.1 }, "axis", { from: "0", to: "1" }))).toMatchObject([{ n: 2, g: null }]);
  });
  it("says why there is no area", () => {
    for (const [list, x, y, between, ends, text] of [
      [["y=x^2+1"], 0, 0.5, "axis", open, "משני הצדדים"],
      [["y=x^2"], 1, 0.5, "axis", open, "מימין"],
      [["y=x^2+1"], 0, 8, "axis", open, "לציר x"],
      [["y=x^2"], 0, 3, "graphs", open, "שני גרפים"],
      [["y=x^2"], 1, 0.5, "axis", { from: "2", to: "1" }, "קטן"],
      [["y=x^2"], 1, 0.5, "axis", { from: "0", to: "z" }, "עד"],
      [[r`y=\frac{1}{x}`], 1, 0.5, "axis", { from: "0", to: "1" }, "אינסופי"],
      [[r`y=x^2\left\{0<x<2\right\}`], 1, 0.5, "axis", { from: "-1", to: "1" }, "מצוירת"],
    ] as const) expect(() => area([...list], x, y, between, ends)).toThrow(text);
  });
  it("several areas, each one is deleted alone, and they aren't rows of the graph", () => {
    let items = after(rows("y=x^2-4"), { x: 0, y: -1 }, "axis");
    items = after(items, { x: 3, y: 1 }, "axis", { from: "", to: "3" });
    expect(areasOn(items).map((a) => a.n)).toEqual([1, 2]);
    expect(items.at(-1)!.latex).toBe(r`\min\left(F_{s2}\left(x\right),0\right)\le y\le \max\left(F_{s2}\left(x\right),0\right)\left\{2\le x\le 3\right\}`);
    expect(listOf(items).rows).toHaveLength(1);
    const { removed } = withoutArea(1);
    expect(areasOn(items.filter((e) => !removed!.includes(e.id!))).map((a) => a.n)).toEqual([2]);
  });
  it("the way has the antiderivative, the limits and the value", () => {
    const [a] = areasOn(after(rows("y=x^2-4"), { x: 0, y: -1 }, "axis"));
    expect(solved(a).way).toHaveLength(2);
    expect(solved(a).way[1]).toContain(r`\left[`);
  });
});

describe("the body of an area that turns around the x-axis", () => {
  const area = (f: string, g: string | null, from: string, to: string) => volumeOf({ n: 1, f, g, from, to });
  it("has one line with the integral, and the whole way", () => {
    const v = area("\\sqrt{x}", null, "0", "4");
    expect(v.integral).toBe(String.raw`V=\pi \int_{0}^{4}\left(\sqrt{x}\right)^{2}\,dx`);
    expect(v.way.at(-1)).toContain(String.raw`8\pi`);
    expect(v.verified).toBe(true);
    expect(v.body.length).toBeGreaterThan(3);
  });
  it("is a ring between two graphs, and a sum where the edges change", () => {
    expect(area("2x", "x^{2}", "0", "2").integral).toBe(String.raw`V=\pi \int_{0}^{2}\left(\left(2 x\right)^{2}-\left(x^{2}\right)^{2}\right)\,dx`);
    expect(area("x", "x^{2}-2", "-1", "2").integral.split("\\int").length).toBeGreaterThan(2);
  });
  it("opens again in its own tool", () => expect(area("x^{2}", null, "0", "1").ask).toEqual({ kind: "axis", f: "f(x)=x^{2}", g: "", from: "0", to: "1" }));
});
