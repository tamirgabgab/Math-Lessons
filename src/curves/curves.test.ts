import { describe, expect, it } from "vitest";
import { broken } from "../steps/broken";
import { area, cartesian, curvature, flat, length, readParam, tangent } from "./parametric";
import { between, polarArea, polarCartesian, polarLength, polarTable, polarTangent, readPolar } from "./polar";

const r = String.raw;
const TAU = 2 * Math.PI;
type Solved = { steps: { latex?: string; text?: string; why?: string }[]; verified: boolean; question: string };
const last = (a: Solved) => a.steps.filter((s) => s.latex).at(-1)!.latex!.replace(/\s+/g, "");
const all = (a: Solved) => a.steps.map((s) => s.latex ?? "").join("\n").replace(/[ \t]+/g, "");
const curve = (l: string, from: number, to: number) => readParam(l, { from, to });

describe("parametric curves", () => {
  const cycloid = curve(r`(t-\sin t,1-\cos t)`, 0, TAU);
  const astroid = curve(r`(\cos^3 t,\sin^3 t)`, 0, TAU);
  it("known lengths and areas", () => {
    expect(all(length(cycloid))).toContain("8");
    expect(last(length(astroid))).toContain("6");
    expect(last(area(cycloid))).toContain(r`3\pi`);
    expect(last(area(astroid))).toContain(r`\frac{3\pi}{8}`);
    for (const a of [length(cycloid), length(astroid), area(cycloid), area(astroid)]) expect(a.verified, a.question).toBe(true);
  });
  it("tangent, flat points, curvature and the equation in x and y", () => {
    const e = curve(r`(3\cos t,2\sin t)`, 0, TAU);
    for (const a of [tangent(e, Math.PI / 3), flat(e), curvature(e, 0), cartesian(e), tangent(cycloid, Math.PI / 2)]) expect(a.verified, a.question).toBe(true);
    expect(all(cartesian(e))).toMatch(/x\^\{?2\}?/);
  });
  it("every line can be drawn", () => {
    for (const p of [cycloid, astroid, curve("(t^2,t^3-3t)", 0, 1), curve(r`(e^t\cos t,e^t\sin t)`, 0, Math.PI)]) for (const a of [tangent(p, 1), flat(p), length(p), curvature(p, 1)]) expect(broken(a), a.question).toEqual([]);
  });
});
describe("polar curves", () => {
  const heart = readPolar(r`r=1+\cos\theta`);
  it("known lengths and areas", () => {
    expect(all(polarArea(heart, { from: 0, to: TAU }))).toContain(r`\frac{3\pi}{2}`);
    expect(all(polarLength(heart, { from: 0, to: TAU }))).toContain("8");
    expect(polarArea(readPolar(r`r=1+2\cos\theta`), { from: 0, to: TAU }).verified).toBe(true);
  });
  it("the area between two curves", () => {
    const a = between(readPolar(r`r=3\sin\theta`), readPolar(r`r=1+\sin\theta`), false);
    expect(a.verified).toBe(true);
    expect(last(a)).toMatch(/\\pi$/);
    expect(last(between(readPolar(r`r=3\sin\theta`), readPolar(r`r=1+\sin\theta`), true))).toContain(r`\frac{5\pi}{4}`);
  });
  it("tangent, table and the equation in x and y", () => {
    for (const a of [polarTangent(heart, Math.PI / 3), polarTable(heart), polarCartesian(readPolar(r`r=4\sin\theta`)), polarCartesian(readPolar(r`r=\frac{2}{1+\cos\theta}`)), polarLength(readPolar(r`r=\theta`), { from: 0, to: TAU })]) {
      expect(a.verified, a.question).toBe(true);
      expect(broken(a), a.question).toEqual([]);
    }
  });
});

it("a polar curve can be written with t", () => {
  for (const [t, theta] of [[r`r=1+\cos t`, r`r=1+\cos\theta`], [r`r=\sqrt{t}+2t`, r`r=\sqrt{\theta}+2\theta`]]) expect(readPolar(t)).toEqual(readPolar(theta));
});
