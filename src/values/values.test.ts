import { describe, expect, it } from "vitest";
import { columnsOf, pointsIn, readXs, tableOf } from "./values";

const plain = (latex: string, xs: string) => { const t = tableOf(latex, xs)!; return { xs: t.xs.join(" "), ys: t.ys.join(" ") }; };
const again = (latex: string, xs: string) => { const t = tableOf(latex, xs)!; return pointsIn(latex, t.xs.slice(1).map((x, i) => ({ x, y: t.ys[i + 1] }))); };

describe("a table of values", () => {
  it("has the values of the function under a list of x", () => {
    expect(plain("f(x)=x^{2}-4", "-2, -1, 0, 1, 2")).toEqual({ xs: "x -2 -1 0 1 2", ys: "f(x) 0 -3 -4 -3 0" });
    expect(plain("y=2t+1", "1 2").xs).toBe("t 1 2");
    expect(tableOf("y=x", " , ")).toBeNull();
  });
  it("writes exact values, and a decimal number when there isn't a short one", () => {
    expect(plain("f(x)=\\frac{1}{x}", "1/2, 3, √2")).toEqual({ xs: "x 1/2 3 √2", ys: "f(x) 2 1/3 √2/2" });
    expect(plain("f(x)=\\sin x", "0, π/6, π/2").ys).toBe("f(x) 0 1/2 1");
    expect(plain("f(x)=e^{x}+\\sin x", "1").ys).toBe("f(x) ≈3.56");
  });
  it("never writes a wrong value as an exact one", () => {
    expect(plain("f(x)=\\frac{1}{x^{2}}", "100, 1000").ys).toBe("f(x) 0.0001 0.000001");
    expect(plain("f(x)=e^{x}", "-10, -20").ys).toBe("f(x) ≈0.000045 ≈0");
    expect(plain("f(x)=x", "0.0001, 1.23456, 3.14159")).toEqual({ xs: "x 0.0001 1.23456 3.14159", ys: "f(x) 0.0001 1.23456 3.14159" });
    expect(again("f(x)=x", "1.23456, 0.0001")).toEqual([{ x: 1.23456, y: 1.23456 }, { x: 0.0001, y: 0.0001 }]);
  });
  it("can be shown without its answers", () => {
    const { full, blank } = tableOf("y=7x", "1, 2")!;
    expect([/14/.test(full), /14/.test(blank)]).toEqual([true, false]);
  });
  it("leaves a sign where the function isn't defined", () => {
    expect(plain("f(x)=\\sqrt{x}", "-1, 4").ys).toBe("f(x) — 2");
    expect(plain("f(x)=\\frac{1}{x}", "0, 1").ys).toBe("f(x) — 1");
    expect(plain("f(x)=\\ln x", "0, 1").ys).toBe("f(x) — 0");
  });
  it("says what it can't read", () => {
    expect(() => readXs("1, a")).toThrow("הערך a");
    expect(() => readXs(Array.from({ length: 16 }, (_, i) => i).join())).toThrow("עד 15");
  });
});

describe("the points of a table", () => {
  it("are read by the place of the texts, also in a table that was moved and written on", () => {
    const at = (x: number, y: number) => ({ x: 500 + x * 60, y: 90 + y * 40, width: 60, height: 40 });
    const text = (x: number, y: number, text: string) => ({ x: 520 + x * 60, y: 100 + y * 40, width: 20, height: 20, text });
    const cells = [at(2, 1), at(0, 0), at(1, 0), at(2, 0), at(0, 1), at(1, 1)];
    expect(columnsOf(cells, [text(0, 0, "x"), text(0, 1, "y"), text(2, 0, "3"), text(1, 0, "1"), text(1, 1, "5"), text(4, 0, "9")])).toEqual([{ x: "1", y: "5" }, { x: "3", y: "" }]);
  });
  it.each([["f(x)=x^{2}-4", "-2, 1/2, √2, 2√3"], ["f(x)=\\ln x", "2, e, e^2"], ["f(x)=e^{x}", "-2, -1, 0, 2"], ["f(x)=\\sin x", "π/3, 2π, 1"], ["f(x)=\\frac{x}{1+\\sqrt{x}}", "2, 3, 16"]])("come back from its cells exactly: %s", (latex, typed) => {
    const [points, xs] = [again(latex, typed), readXs(typed)];
    expect(points.map((p) => p.x)).toEqual(xs.map((x) => expect.closeTo(x.value, 9)));
    const f = { "f(x)=x^{2}-4": (x: number) => x * x - 4, "f(x)=\\ln x": Math.log, "f(x)=e^{x}": Math.exp, "f(x)=\\sin x": Math.sin }[latex] ?? ((x: number) => x / (1 + Math.sqrt(x)));
    for (const p of points) expect(p.y).toBeCloseTo(f(p.x), 9);
  });
  it("are what is written in the table now, and an empty cell is calculated", () => {
    const f = "f(x)=x^{2}";
    expect(pointsIn(f, [{ x: "3", y: "" }, { x: "−2", y: "5" }, { x: "1", y: "—" }, { x: "", y: "4" }, { x: "?", y: "" }, { x: "1/2", y: "√3/2" }])).toEqual([{ x: 3, y: 9 }, { x: -2, y: 5 }, { x: 0.5, y: expect.closeTo(Math.sqrt(3) / 2) }]);
    expect(pointsIn("f(x)=\\sqrt{x}", [{ x: "-1", y: "" }])).toEqual([]);
  });
});
