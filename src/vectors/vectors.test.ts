import { describe, expect, it } from "vitest";
import { partsOf, quantity, readSpec, shown, type VectorSpec } from "./components";
import { nextName, resultant } from "./resultant";

const r = String.raw;
const spec = (more: Partial<VectorSpec> = {}): VectorSpec => ({ name: "F", size: "", angle: "", from: "x", tilt: "", ...more });
const O = { x: 0, y: 0 };
/** The end of an arrow with this length and direction. */
const to = (length: number, degrees: number) => ({ x: length * Math.cos((degrees * Math.PI) / 180), y: -length * Math.sin((degrees * Math.PI) / 180) });
const texts = (s: VectorSpec, tip: { x: number; y: number }) => partsOf(s, O, tip).texts.map((t) => t.text);

describe("the components of an arrow", () => {
  it("letters, and numbers when they are known", () => {
    expect(texts(spec(), to(200, 40))).toEqual(["F", "α", "F cos α", "F sin α"]);
    expect(texts(spec({ size: "10 N", angle: "30" }), to(200, 40))).toEqual(["F = 10 N", "30°", "F cos 30° = 8.66 N", "F sin 30° = 5 N"]);
    expect(texts(spec({ size: "10", angle: "beta" }), to(200, 40))).toEqual(["F = 10", "β", "F cos β", "F sin β"]);
    expect(texts(spec({ name: "F_1", angle: "30" }), to(200, 40))[2]).toBe("F₁ cos 30°");
  });
  it("a typed angle turns the arrow, in the quarter where it was drawn", () => {
    for (const at of [40, 130, 220, 320]) {
      const { tip, arrows: [[, a], [, b]] } = partsOf(spec({ angle: "30" }), O, to(200, at));
      const right = to(200, at < 90 ? 30 : at < 180 ? 150 : at < 270 ? 210 : 330);
      expect(tip.x).toBeCloseTo(right.x);
      expect(tip.y).toBeCloseTo(right.y);
      expect([a.x, a.y, b.x, b.y].map((n) => Math.round(n) || 0)).toEqual([right.x, 0, 0, right.y].map((n) => Math.round(n) || 0));
    }
    const drawn = partsOf(spec(), O, to(200, 40)).tip;
    expect(drawn.x).toBeCloseTo(to(200, 40).x);
  });
  it("a weight on an inclined plane: the angle is with the y axis, and it doesn't turn", () => {
    const { tip, arrows: [[, along], [, across]], texts } = partsOf(spec({ name: "mg", angle: "30", from: "y", tilt: "30" }), O, to(200, -90));
    expect([tip.x, tip.y].map((n) => Math.round(n) || 0)).toEqual([0, 200]);
    // against the plane, and down along it
    expect(along.x).toBeCloseTo(to(200 * Math.cos(Math.PI / 6), -60).x);
    expect(across.y).toBeCloseTo(to(100, 210).y);
    expect(texts.map((t) => t.text).slice(2)).toEqual(["mg cos 30°", "mg sin 30°"]);
  });
  it("on an axis there is nothing to divide", () => {
    const parts = partsOf(spec({ size: "5 N" }), O, { x: 100, y: 0.4 });
    expect(parts.arrows).toEqual([]);
    expect(parts.texts.map((t) => t.text)).toEqual(["F = 5 N"]);
    expect(parts.tip.y).toBeCloseTo(0);
  });
  it("says what is wrong", () => {
    for (const [bad, text] of [[{ size: "גדול" }, "הגודל"], [{ angle: "120" }, "הזווית החדה"], [{ tilt: "a" }, "הטיית"], [{ name: " " }, "שם"]] as const) expect(() => readSpec(spec(bad), O, to(100, 20))).toThrow(text);
  });
  it("names", () => {
    expect([shown("F_{12}"), shown("theta"), nextName([]), nextName(["F"]), nextName(["F_1", "T"])]).toEqual(["F₁₂", "θ", "F", "F_1", "F_2"]);
  });
});

describe("the resultant", () => {
  const arrow = (length: number, at: number, more: Partial<VectorSpec>) => ({ tail: O, tip: to(length, at), spec: spec(more) });
  it("is calculated when everything is known, and all are drawn in one scale", () => {
    const sum = resultant([arrow(100, 0, { size: "3 N" }), arrow(100, 90, { size: "4 N" })]);
    expect(sum.lines).toEqual([r`R_x=3\,\text{N}`, r`R_y=4\,\text{N}`, r`R=\sqrt{R_x^2+R_y^2}=\sqrt{3^2+4^2}=5\,\text{N}`, r`\tan\theta=\left|\frac{R_y}{R_x}\right|=1.33\ \Rightarrow\ \theta=53.13^{\circ}`]);
    expect(Math.hypot(sum.tip.x, sum.tip.y)).toBeCloseTo((5 * 200) / 7);
    expect(sum.tips!.map((p) => Math.round(Math.hypot(p.x, p.y)))).toEqual([86, 114]);
    expect(sum.spec).toMatchObject({ name: "R", size: "5 N", angle: "53.13" });
  });
  it("writes each one with its angle and its sign", () => {
    const sum = resultant([arrow(100, 30, { size: "10", angle: "30" }), arrow(100, 180, { size: "5" })]);
    expect(sum.lines[0]).toBe(r`R_x=10\cos 30^{\circ}-5=3.66`);
    expect(sum.lines[1]).toBe(r`R_y=10\sin 30^{\circ}=5`);
    expect(sum.tip.x).toBeGreaterThan(0);
  });
  it("on tilted axes", () => {
    const sum = resultant([arrow(100, -90, { name: "mg", size: "20 N", angle: "30", from: "y", tilt: "30" }), arrow(80, 120, { name: "N", size: "17.32 N", tilt: "30" })]);
    expect(sum.lines[0]).toBe(r`R_x=-20\sin 30^{\circ}=-10\,\text{N}`);
    expect(sum.lines[1]).toBe(r`R_y=-20\cos 30^{\circ}+17.32=0\,\text{N}`);
    // down along the plane
    expect(sum.tip.y / sum.tip.x).toBeCloseTo(-Math.tan(Math.PI / 6), 2);
    expect(sum.tip.x).toBeLessThan(0);
  });
  it("is only drawn when something is missing", () => {
    const sum = resultant([arrow(100, 0, {}), { tail: { x: 50, y: 50 }, tip: { x: 50, y: 150 } }]);
    expect(sum.lines).toEqual([]);
    expect(sum.tip).toEqual({ x: 100, y: 100 });
    expect(sum.spec).toMatchObject({ size: "", angle: "θ" });
    expect(sum.tips).toBeUndefined();
  });
  it("nothing is left, or the units differ", () => {
    expect(() => resultant([arrow(100, 0, { size: "5" }), arrow(100, 180, { size: "5" })])).toThrow("מתאזנים");
    expect(() => resultant([arrow(100, 0, { size: "5 N" }), arrow(100, 90, { size: "5 kN" })])).toThrow("יחידות שונות");
  });
  it("small sizes are not zero, and what is left of rounding is", () => {
    expect(texts(spec({ size: "0.004 N", angle: "30" }), to(200, 30))[2]).toBe("F cos 30° = 0.00346 N");
    expect(resultant([arrow(100, 0, { size: "0.003" }), arrow(100, 90, { size: "0.004" })]).spec.size).toBe("0.005");
    expect([quantity("1,000 N")!.value, quantity("12,500")!.value, quantity("2,5")!.value, quantity("0,125")!.value]).toEqual([1000, 12500, 2.5, 0.125]);
  });
});
