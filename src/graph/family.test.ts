import { describe, expect, it } from "vitest";
import { familyOf, hasParameter, parametersOf, type FamilyInput } from "./family";

const r = String.raw;
const make = (latex: string, more: Partial<FamilyInput> = {}) => familyOf({ latex, letter: "a", values: "-2, 0, 3", min: "-5", max: "5", others: {}, ...more });
const row = (f: ReturnType<typeof make>, id: string) => f.seed.expressions.find((e) => e.id === id);

describe("a family of functions", () => {
  it("draws a graph for each value, and one that the slider moves", () => {
    const f = make("f(x)=x^2+a");
    expect([0, 1, 2].map((i) => row(f, `family${i}`)!.latex)).toEqual(["y=x^{2}-2", "y=x^{2}", "y=x^{2}+3"]);
    expect(new Set([0, 1, 2].map((i) => row(f, `family${i}`)!.color)).size).toBe(3);
    expect(row(f, "moving")!.latex).toBe("y=x^{2}+a");
    expect(row(f, "param")).toMatchObject({ latex: "a=1", slider: { min: -5, max: 5, step: 0.1, stops: [{ value: 0, text: "0" }] } });
  });

  it("writes each value on its own curve, in its colour", () => {
    const f = make("f(x)=x^2+a");
    [-2, 0, 3].forEach((a, i) => {
      const { latex, label, color } = row(f, `family:${i}`)!;
      const [x, y] = /\((.*?),(.*?)\\right/.exec(latex)!.slice(1).map(Number);
      expect(y).toBeCloseTo(x * x + a, 2);
      expect(label).toBe(`\`a=${a}\``);
      expect(color).toBe(row(f, `family${i}`)!.color);
    });
    const [x, y] = /\((.*?),(.*?)\\right/.exec(row(make("x^2+y^2=a^2", { values: "2" }), "family:0")!.latex)!.slice(1).map(Number);
    expect(Math.hypot(x, y)).toBeCloseTo(2, 1);
  });

  it("has three ways to look at it, and only the slider without values", () => {
    const { modes } = make("f(x)=x^2+a", { values: "1, 2" }).seed;
    expect(modes!.map((m) => [m.title, m.hidden, m.pale ?? []])).toEqual([
      ["יחד", ["moving", "param"], []],
      ["מחוון", ["family0", "family1", "family:0", "family:1"], []],
      ["שניהם", [], ["family0", "family1"]],
    ]);
    expect(make("f(x)=x^2+a", { values: "" }).seed.modes).toBeUndefined();
  });

  it("finds the special values inside the range only", () => {
    expect(make("f(x)=x^2-2ax+4").special.map((s) => s.text)).toEqual(["-2", "2"]);
    expect(make("f(x)=x^2-2ax+4", { min: "1", max: "5" }).special.map((s) => s.text)).toEqual(["2"]);
    // nothing is said about a function that can't be studied with letters
    expect(make(r`f(x)=a\sin x`).special).toEqual([]);
    // a slider with a wide range doesn't make other values special, or take long
    for (const max of ["100", "10000"]) expect(make("f(x)=x^2-2ax+4", { max }).special.map((s) => s.text)).toEqual(["-2", "2"]);
  });

  it("puts numbers in the other letters, and knows Greek ones", () => {
    const f = make("y=ax^2+bx", { others: { b: "3" }, values: r`\frac{1}{2}, -1` });
    expect(row(f, "family0")!.latex).toBe(r`y=\frac{1}{2} x^{2}+3 x`);
    expect(row(f, "moving")!.latex).toBe("y=a x^{2}+3 x");
    expect(parametersOf(r`f(t)=\mu t+b`)).toEqual([r`\mu`, "b"]);
    expect(row(make(r`f(x)=\mu x`, { letter: r`\mu`, values: "2" }), "param")!.latex).toBe(r`\mu=1`);
  });

  it("fits the step and the window to the numbers", () => {
    expect(row(make("f(x)=x^2+a", { min: "0", max: "1" }), "param")!.slider!.step).toBe(0.01);
    expect(make("f(x)=x^2+a", { values: "-20" }).seed.bounds!.top).toBe(30);
  });

  it("says what is wrong", () => {
    expect(() => make("f(x)=x^2")).toThrow("אות נוספת");
    expect(() => make("f(x)=x^2+a", { values: "1, 1" })).toThrow("פעמיים");
    expect(() => make("f(x)=x^2+a", { values: "1, b" })).toThrow("מספר");
    expect(() => make("f(x)=x^2+a", { min: "5", max: "-5" })).toThrow("תחילת הטווח");
    expect(() => make("f(x)=x^2+a", { values: "1,2,3,4,5,6,7,8,9" })).toThrow("עד 8");
    expect(["x^2+a=3", "y<ax", "(a,2)", "f(x)=x^2", "x^2+a"].map(hasParameter)).toEqual([false, false, false, false, true]);
  });
});
