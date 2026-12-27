import { describe, expect, it } from "vitest";
import type { VectorSpec } from "./components";
import { forceEquations, type Motions } from "./forces";

const r = String.raw;
const force = (at: number, more: Partial<VectorSpec>) => ({ tail: { x: 0, y: 0 }, tip: { x: 100 * Math.cos((at * Math.PI) / 180), y: -100 * Math.sin((at * Math.PI) / 180) }, spec: { name: "F", size: "", angle: "", from: "x" as const, tilt: "", ...more } });
const still: Motions = { x: 0, y: 0 };

describe("equations of forces", () => {
  const plane = [force(-90, { name: "mg", angle: "30", from: "y", tilt: "30" }), force(120, { name: "N", tilt: "30" }), force(30, { name: "f_k", tilt: "30" })];
  it("balance on an inclined plane", () => {
    expect(forceEquations(plane, still)).toEqual({ lines: [r`\Sigma F_{x}=f_{k}-mg\sin 30^{\circ}=0`, r`\Sigma F_{y}=N-mg\cos 30^{\circ}=0`], notes: [] });
  });
  it("the acceleration says which side is positive", () => {
    expect(forceEquations(plane, { x: -1, y: 0 }).lines[0]).toBe(r`\Sigma F_{x}=mg\sin 30^{\circ}-f_{k}=ma`);
    expect(forceEquations([force(40, { name: "F_1" }), force(180, { name: "T" })], { x: 1, y: 1 }).lines).toEqual([r`\Sigma F_{x}=F_{1}\cos \alpha -T=ma_{x}`, r`\Sigma F_{y}=F_{1}\sin \alpha =ma_{y}`]);
  });
  it("names", () => {
    expect(forceEquations([force(0, { name: "μN" }), force(180, { name: "F_net" })], still).lines).toEqual([r`\Sigma F_{x}=\mu N-F_{\text{net}}=0`]);
  });
  it("a name and an angle as they were typed", () => {
    const x = (...arrows: Parameters<typeof forceEquations>[0]) => forceEquations(arrows, still).lines[0];
    expect(x(force(0, { name: "m_1g" }), force(180, { name: "T" }))).toBe(r`\Sigma F_{x}=m_{1}g-T=0`);
    expect(x(force(40, { angle: "90-α" }), force(180, { name: "T" }))).toBe(r`\Sigma F_{x}=F\cos \left(90-\alpha \right)-T=0`);
    expect(x(force(40, { name: "T_1", angle: "θ_1" }), force(150, { name: "T_2", angle: "θ2" }))).toBe(r`\Sigma F_{x}=T_{1}\cos \theta _{1}-T_{2}\cos \theta _{2}=0`);
  });
  it("two different angles aren't both α", () => {
    const [a, b] = [force(40, { name: "T_1" }), force(150, { name: "T_2" })];
    expect(() => forceEquations([a, b], still)).toThrow("זוויות שונות");
    expect(forceEquations([a, force(140, { name: "T_2" })], still).lines[0]).toContain(r`-T_{2}\cos \alpha`);
  });
  it("says what is wrong", () => {
    const { spec: _, ...bare } = force(0, {});
    expect(() => forceEquations([force(0, {}), bare], still)).toThrow("בלי שם");
    expect(() => forceEquations([force(0, {}), force(90, { tilt: "20" })], still)).toThrow("הטיית הצירים");
    expect(() => forceEquations([force(0, {}), force(180, {})], { x: 0, y: 1 })).toThrow("אין כוחות על ציר y");
    expect(forceEquations([force(0, {}), force(20, {})], still).notes.join()).toContain("באותו כיוון");
    expect(forceEquations([force(0, {}), force(20, {})], { x: -1, y: 0 }).notes.join()).toContain("הפוכים");
  });
});
