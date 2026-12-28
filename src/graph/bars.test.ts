import { describe, expect, it } from "vitest";
import { withoutArea } from "./area";
import { barsIn, barsOf, kindsFor, turns, withoutBars } from "./bars";
import { listOf, type DesmosItem } from "./list";

const r = String.raw;
const area = { n: 1, f: "x^{2}-2x", g: null, from: "0", to: "3" };
const put = (items: DesmosItem[], seed: ReturnType<typeof barsIn>): DesmosItem[] => [...items.filter((e) => !seed.removed?.includes(e.id!) && !seed.expressions.some((x) => x.id === e.id)), ...seed.expressions.map(({ id, latex }) => ({ type: "expression", id, latex }))];
const latexOf = (items: DesmosItem[], id: string) => items.find((e) => e.id === id)?.latex;

// what Desmos draws and adds from these rows was checked in Desmos itself
describe("rectangles inside an area of a graph", () => {
  it("finds where the function turns", () => {
    expect(turns((x) => x * x - 2 * x, 0, 3)).toEqual([expect.closeTo(1, 6)]);
    expect(turns(Math.sin, 0, 7).map((x) => x / Math.PI)).toEqual([expect.closeTo(0.5, 6), expect.closeTo(1.5, 6)]);
    expect(turns(Math.abs, -1, 2)).toEqual([expect.closeTo(0, 6)]);
    expect(turns((x) => x ** 3, 0, 2)).toEqual([]);
    expect(turns(() => 3, 0, 2)).toEqual([]);
  });
  it("another kind takes the place of the one before it, and the number of rectangles stays", () => {
    let items = put([], barsIn([], area, "left"));
    expect(barsOf(items, 1)).toBe("left");
    expect(latexOf(items, "bars:1:left")).toBe(r`U_{s1}\left(x\right)=F_{s1}\left(\min\left(\max\left(L_{s1}\left(x\right),0\right),3\right)\right)`);
    items = items.map((e) => (e.id === "bars:1:n" ? { ...e, latex: "N_{s1}=25" } : e));
    items = put(items, barsIn(items, area, "upper"));
    expect(barsOf(items, 1)).toBe("upper");
    expect([latexOf(items, "bars:1:left"), latexOf(items, "bars:1:n")]).toEqual([undefined, "N_{s1}=25"]);
    // the place where it turns can be the highest one of a part
    expect(latexOf(items, "bars:1:upper")).toContain(r`\max\left(1,L_{s1}`);
    expect(barsOf(items, 2)).toBeNull();
  });
  it("they aren't rows of the graph, and go away alone or with the area", () => {
    const items = put([], barsIn([], area, "trapezoid"));
    expect(listOf(items)).toEqual({ rows: [], sliders: [], from: [] });
    const ids = items.map((e) => e.id);
    expect(withoutBars(1)).toEqual(expect.arrayContaining(ids as string[]));
    expect(withoutArea(1).removed).toEqual(expect.arrayContaining(ids as string[]));
  });
  it("a hole at an end has a height beside it, and where the function isn't bounded there is only the middle", () => {
    const at = (f: string) => ({ ...area, f, to: "1" });
    for (const f of [r`x\ln x`, r`\frac{x^{2}-1}{x-1}`, r`\sqrt{x}`]) expect(kindsFor(at(f)), f).toHaveLength(6);
    for (const f of [r`\ln x`, r`\frac{1}{\sqrt{x}}`]) expect(kindsFor(at(f)), f).toEqual(["mid"]);
    const heights = latexOf(put([], barsIn([], at(r`x\ln x`), "left")), "bars:1:left");
    expect(heights).toContain(r`,0.000001\right),1\right)`);
  });
  it("between two graphs there is no lower or upper sum, and the height is between them", () => {
    const two = { ...area, g: "x" };
    expect(kindsFor(area)).toHaveLength(6);
    expect(kindsFor(two)).toEqual(["left", "right", "mid", "trapezoid"]);
    expect(latexOf(put([], barsIn([], two, "right")), "bars:1:v")).toBe(r`V_{s1}\left(x\right)=G_{s1}\left(\min\left(\max\left(L_{s1}\left(x\right)+W_{s1},0\right),3\right)\right)`);
  });
});
