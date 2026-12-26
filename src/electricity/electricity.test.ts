import { describe, expect, it } from "vitest";
import { allExamples } from "../physics/check";
import { beamAt, fieldLines, fieldOf, lampCircuit, potentialOf, rcAt, readCharges } from "../sim/electricity";
import { abs, arg, cx, div, gauss, mul, polar, rect } from "./complex";
import { cyclotron, deflect, faraday, gaussLaw, generator, pointCharges, readSources, rod, selector, transformer, transmission, wiresField, zeroField } from "./fields";
import { capacitors, elements, impedances, readNet, resistors } from "./network";
import { nodal, readBranches, readItem, twoNodes, wave } from "./nodal";
import { battery, firstOrder, lamps, plates, powerFactor, rlc, seriesAc } from "./single";
import { CIRCUITS, FIELDS } from "./subjects";

const re = (list: { re: number }[]) => list.map((z) => z.re);
const latex = (a: { steps: { latex?: string }[] }) => a.steps.map((s) => s.latex ?? "").join("\n");

describe("every example is solved, verified and can be drawn", () => {
  it("fields", () => allExamples(FIELDS), 60_000);
  it("circuits", () => allExamples(CIRCUITS), 60_000);
});

describe("complex numbers in circuits", () => {
  it("are written with j", () => {
    expect([rect(cx(3, 4)), rect(cx(0, -1)), rect(cx(2, -0.5)), rect(cx(5)), rect(cx(1, 1e-14))]).toEqual(["3+j4", "-j", "2-j0.5", "5", "1"]);
    expect(abs(div(mul(polar(2, 30), polar(3, 40)), polar(6, 10)))).toBeCloseTo(1);
    expect(arg(mul(polar(2, 30), polar(3, 40)))).toBeCloseTo(70);
    expect(wave(polar(5, -30), 100, "V")).toBe("5\\cos\\left(100t-30^{\\circ}\\right)\\,\\mathrm{V}");
  });
  it("solves a system, and says when it can't", () => {
    expect(re(gauss([[cx(0), cx(2)], [cx(1), cx(1)]], [cx(4), cx(5)])!)).toEqual([3, 2]);
    expect(gauss([[cx(1), cx(2)], [cx(2), cx(4)]], [cx(1), cx(2)])).toBeNull();
  });
});

describe("networks", () => {
  it("reads + and || with brackets, and refuses the rest", () => {
    expect(elements(readNet("2.2k+(1k||470)", "R")).map((e) => e.item.value)).toEqual([2200, 1000, 470]);
    // || is stronger than +
    expect(resistors("10+20||20", null, 0).value.re).toBeCloseTo(20);
    for (const bad of ["", "10+", "(10", "10 20", "10|20", "-5", "5mH", "abc"]) expect(() => readNet(bad, "R"), bad).toThrow();
  });
  it("resistors", () => {
    const a = resistors("4+(6||3)", 12, 0);
    expect(a.value.re).toBeCloseTo(6);
    expect(re(a.I)).toEqual([2, expect.closeTo(2 / 3), expect.closeTo(4 / 3)]);
    expect(re(a.V)).toEqual([8, 4, 4]);
    const b = resistors("5+(20||(10+10))", 24, 1);
    expect(re(b.I)).toEqual([1.5, 0.75, 0.75, 0.75].map((x) => expect.closeTo(x)));
    expect(b.verified).toBe(true);
  });
  it("capacitors", () => {
    const a = capacitors("3u+(4u||2u)", 12);
    expect(a.C).toBeCloseTo(2e-6, 12);
    expect(a.V).toEqual([expect.closeTo(8), expect.closeTo(4), expect.closeTo(4)]);
    expect(a.Q.map((q) => q * 1e6)).toEqual([expect.closeTo(24), expect.closeTo(16), expect.closeTo(8)]);
    expect(capacitors("2u+3u+6u", 30)).toMatchObject({ C: expect.closeTo(1e-6, 12), verified: true });
  });
  it("impedances", () => {
    // j6 || −j3 = −j6, so Z = 4 − j6
    const a = impedances("4+(j6||-j3)", 10, 1);
    expect([a.value.re, a.value.im]).toEqual([4, expect.closeTo(-6)]);
    expect(abs(a.I[0])).toBeCloseTo(10 / Math.sqrt(52));
    expect(a.verified).toBe(true);
    expect(() => impedances("j6||-j6", 10, 1)).toThrow(/תהודה/);
    expect(() => impedances("j6+(-j6)", 10, 1)).toThrow(/תהודה/);
    expect(() => impedances("10+5mH", 10, 0)).toThrow(/תדירות/);
  });
});

describe("nodes", () => {
  const dc = (net: string, o = {}) => nodal(readBranches(net), { w: 0, ...o });
  it("reads components and branches", () => {
    expect([readItem("12V"), readItem("2.2k"), readItem("5mH"), readItem("100uF"), readItem("10V<-30"), readItem("-j5").z]).toEqual([
      { kind: "V", value: 12 }, { kind: "R", value: 2200 }, { kind: "L", value: 0.005 }, { kind: "C", value: 1e-4 }, { kind: "V", value: 10, phase: -30 }, { re: 0, im: -5 },
    ]);
    for (const bad of ["12W", "R", "", "5<30", "-3"]) expect(() => readItem(bad), bad).toThrow();
    expect(() => readBranches("A-B: 5")).toThrow(/אדמה/);
    expect(() => readBranches("A-A: 5")).toThrow(/אותו צומת/);
  });
  it("finds the voltages", () => {
    const a = dc("A-0: 12V, 2; A-B: 4; B-0: 6; 0-B: 1A");
    // (V−12)/2 + (V−U)/4 = 0, (U−V)/4 + U/6 = 1
    expect(a.V.A.re).toBeCloseTo(11);
    expect(a.V.B.re).toBeCloseTo(9);
    expect(a.I[0].re).toBeCloseTo(-0.5);
    // a source between two nodes that aren't the ground
    const b = dc("A-0: 4; A-B: 6V; B-0: 8; 0-A: 3A");
    expect(b.V.A.re - b.V.B.re).toBeCloseTo(6);
    expect(b.V.A.re / 4 + b.V.B.re / 8).toBeCloseTo(3);
    expect(latex(b)).toContain("V_A-V_B=6");
    // a balanced bridge has no current in the middle
    const c = dc("A-0: 12V; A-B: 10; A-C: 20; B-C: 30; B-0: 20; C-0: 40");
    expect(c.I[3].re).toBeCloseTo(0);
    expect([a, b, c].every((x) => x.verified)).toBe(true);
  });
  it("a capacitor is open and a coil is a wire in a steady direct current", () => {
    const a = dc("A-0: 12V, 2; A-B: 4, 5mH; B-0: 6; B-0: 10, 100uF");
    expect(a.V.B.re).toBeCloseTo(6);
    expect(a.I[3].re).toBe(0);
    expect(latex(a)).toContain("V_C=6");
    expect(dc("A-0: 12V, 2; A-B: 5mH; B-0: 4").V.B.re).toBeCloseTo(8);
  });
  it("says when there is no single solution", () => {
    expect(() => dc("A-0: 12V; A-0: 10V")).toThrow();
    expect(() => dc("A-0: 12V, 2; B-C: 4")).toThrow();
    expect(() => dc("A-0: 2A; A-0: 3A")).toThrow();
    expect(() => dc("A-0: 12V, j2")).toThrow(/חילופין/);
  });
  it("Thévenin and Norton", () => {
    const a = dc("A-0: 24V, 6; A-0: 3; A-B: 4", { a: "B", load: 6 });
    expect([a.Vth!.re, a.Zth!.re]).toEqual([expect.closeTo(8), expect.closeTo(6)]);
    expect(latex(a)).toMatch(/P_\{\\max\}.*2\.667/);
    // between two nodes of a bridge
    const b = dc("A-0: 12V; A-B: 10; A-C: 20; B-0: 20; C-0: 10", { a: "B", b: "C" });
    expect([b.Vth!.re, b.Zth!.re]).toEqual([expect.closeTo(4), expect.closeTo(20 / 3 + 20 / 3)]);
    const c = dc("A-0: 10V, 5; A-B: 5; 0-B: 2A; B-0: 20", { a: "B" });
    // with nothing connected: (10 + 2·10)/... from the node equation U/20 + (U−10)/10 = 2
    expect(c.Vth!.re).toBeCloseTo(20);
    expect(c.Zth!.re).toBeCloseTo(20 / 3);
    expect([a, b, c].every((x) => x.verified)).toBe(true);
    expect(() => dc("0-A: 2A; A-0: 5; 0-B: 1A; B-0: 2", { a: "D" })).toThrow(/לא מופיע/);
    expect(() => dc("0-A: 2A; 0-B: 1A; B-0: 2; A-B: 1A", { a: "A" })).toThrow();
  });
  it("phasors", () => {
    const a = nodal(readBranches("A-0: 10V, j5; A-0: 5"), { w: 1 });
    // a divider: 10·5/(5+j5)
    expect([a.V.A.re, a.V.A.im]).toEqual([expect.closeTo(5), expect.closeTo(-5)]);
    const b = nodal(readBranches("A-0: 20V<30, 4; A-0: -j8; A-B: j3"), { w: 1, a: "B", load: 5 });
    const Z = div(mul(cx(4), cx(0, -8)), cx(4, -8));
    expect([b.Zth!.re, b.Zth!.im]).toEqual([expect.closeTo(Z.re), expect.closeTo(Z.im + 3)]);
    expect(a.verified && b.verified).toBe(true);
  });
  it("two nodes by Kirchhoff's laws", () => {
    const a = twoNodes([[12, 2], [6, 1], [0, 4]]);
    expect(a.U).toBeCloseTo(12 / 1.75);
    expect(a.I.reduce((s, i) => s + i, 0)).toBeCloseTo(0);
    expect(twoNodes([[14, 1], [12, 0.5]]).I).toEqual([expect.closeTo(4 / 3), expect.closeTo(-4 / 3)]);
  });
});

describe("single circuits", () => {
  it("battery, lamps and plates", () => {
    expect(battery(1, 11, 4, 8, 5)).toMatchObject({ emf: 12, r: 1 });
    expect(() => battery(1, 8, 4, 11, null)).toThrow();
    const s = lamps([[60, 220], [100, 220]], "series", 220).P;
    expect(s[0]).toBeGreaterThan(s[1]);
    expect(1 / s.reduce((a, b) => a + b, 0)).toBeCloseTo(1 / 60 + 1 / 100);
    expect(lamps([[100, 220]], "parallel", 110).P[0]).toBeCloseTo(25);
    const off = plates({ A: 0.02, d: 0.002, er: 1, V: 100, d2: 0.004, er2: 1, joined: false });
    expect(off.U[1] / off.U[0]).toBeCloseTo(2);
    expect(off.E[1]).toBeCloseTo(off.E[0]);
    const on = plates({ A: 0.02, d: 0.002, er: 1, V: 100, d2: 0.004, er2: 1, joined: true });
    expect(on.U[1] / on.U[0]).toBeCloseTo(0.5);
  });
  it("first order", () => {
    const a = firstOrder({ kind: "RC", mode: "charge", V: 12, R: 1e4, X: 1e-4, t: 1, goal: 6 });
    expect([a.tau, a.when]).toEqual([1, expect.closeTo(Math.LN2)]);
    expect(firstOrder({ kind: "RL", mode: "charge", V: 24, R: 8, X: 0.4, t: null, goal: null })).toMatchObject({ tau: 0.05, end: 3, verified: true });
    expect(() => firstOrder({ kind: "RC", mode: "charge", V: 12, R: 1, X: 1, t: null, goal: 12 })).toThrow();
  });
  it("RLC in the three cases", () => {
    const type = (R: number, C: number) => { const a = rlc({ R, L: 0.1, C, V0: 50, E: 0 }); expect(a.verified).toBe(true); expect(a.v(0)).toBeCloseTo(50); return a.type; };
    expect([type(20, 1e-4), type(200, 1e-5), type(300, 1e-5), type(0, 1e-5), type(1e5, 1e-5)]).toEqual(["under", "critical", "over", "none", "over"]);
    expect(rlc({ R: 300, L: 0.1, C: 1e-5, V0: 0, E: 24 }).v(10)).toBeCloseTo(24);
  });
  it("alternating current", () => {
    const f0 = 1 / (2 * Math.PI * Math.sqrt(0.1 * 5e-5));
    expect(seriesAc({ R: 20, L: 0.1, C: 5e-5, V: 100, f: f0 })).toMatchObject({ Z: expect.closeTo(20), I: expect.closeTo(5), phi: expect.closeTo(0), P: expect.closeTo(500) });
    const a = seriesAc({ R: 40, L: 0.1, C: null, V: 230, f: 50 });
    expect(a.phi).toBeCloseTo((Math.atan((2 * Math.PI * 5) / 40) * 180) / Math.PI);
    expect(seriesAc({ R: 0, L: 0.1, C: null, V: 230, f: 50 }).P).toBe(0);
    const c = powerFactor(4000, 230, 50, 0.7, 0.95);
    expect(c.C * 1e6).toBeCloseTo((4000 * (Math.tan(Math.acos(0.7)) - Math.tan(Math.acos(0.95)))) / (100 * Math.PI * 230 ** 2) * 1e6);
    expect(powerFactor(1000, 230, 50, 0.6, 1).verified).toBe(true);
  });
});

describe("fields", () => {
  it("charges", () => {
    const a = pointCharges(readSources("2u,0,0; -2u,0.4,0", "מטען"), [0.2, 0.2], null);
    expect(a.V).toBe(0);
    expect(a.E[1]).toBe(0);
    expect(a.E[0]).toBeCloseTo((2 * 9e9 * 2e-6 * 0.2) / (0.08 ** 1.5));
    expect(pointCharges(readSources("4u,0,0; 4u,1,0", "מטען"), [0.5, 0], 2e-6).E).toEqual([0, 0]);
    expect(zeroField(4e-6, 1e-6, 0.6).x).toBeCloseTo(0.4);
    expect(zeroField(-9e-6, 4e-6, 0.5).x).toBeCloseTo(1.5);
    expect(zeroField(1e-6, -4e-6, 0.5).x).toBeCloseTo(-0.5);
    expect(() => zeroField(1e-6, -1e-6, 0.5)).toThrow();
    expect(gaussLaw("shell", 6e-9, 0.1, 0.05).E).toBe(0);
    expect(gaussLaw("ball", 6e-9, 0.1, 0.05).E / gaussLaw("ball", 6e-9, 0.1, 0.1).E).toBeCloseTo(0.5);
  });
  it("particles", () => {
    const e = { q: -1.6e-19, m: 9.11e-31 };
    // y = V L² / (4 d V_a)
    expect(deflect({ ...e, v: null, acc: 2000, V: 100, d: 0.02, L: 0.06, D: null }).y).toBeCloseTo((100 * 0.06 ** 2) / (4 * 0.02 * 2000), 9);
    expect(deflect({ ...e, v: null, acc: 500, V: 200, d: 0.02, L: 0.08, D: null }).hits).toBe(true);
    const p = cyclotron({ q: 1.6e-19, m: 1.67e-27, v: 1e6, acc: null, B: 0.2, angle: 90, m2: null });
    expect(p.R).toBeCloseTo((1.67e-27 * 1e6) / (1.6e-19 * 0.2), 9);
    expect(cyclotron({ ...e, v: 2e6, acc: null, B: 0.01, angle: 60, m2: null }).pitch).toBeCloseTo((2e6 * 0.5 * 2 * Math.PI * 9.11e-31) / (1.6e-19 * 0.01), 9);
    expect(selector(2e4, 0.1, 3e5, 1.6e-19, 1.67e-27)).toMatchObject({ pass: 2e5, verified: true });
  });
  it("currents and induction", () => {
    const a = wiresField(readSources("10,0,0", "זרם"), [0.04, 0], 5);
    expect(a.B[1] * 1e6).toBeCloseTo(50);
    // currents in the same direction attract: the force points back to the first wire
    expect(latex(a)).toMatch(/\\theta_F=180/);
    expect(rod({ B: 0.5, L: 0.4, R: 2, v: 6, F: null, m: null }).I).toBeCloseTo(0.6);
    expect(rod({ B: 0.8, L: 0.5, R: 1.6, v: null, F: 0.4, m: 0.1 }).end).toBeCloseTo(4);
    expect(faraday(200, 0.01, 0.1, 0.5, 0.2, 0, 10).emf).toBeCloseTo(4);
    expect(generator(100, 0.2, 0.03, 50, 20).peak).toBeCloseTo(60 * Math.PI);
    expect(transformer(230, 1150, 60, 6)).toMatchObject({ V2: expect.closeTo(12), I1: expect.closeTo(24 / 230) });
    expect(transmission(2e6, 5, 2e4, 2e5).loss).toEqual([expect.closeTo(5e4), expect.closeTo(500)]);
  });
});

describe("the simulations of electricity", () => {
  it("the field is minus the slope of the potential, and the lines end on the other charge", () => {
    const list = readCharges("3,-2,0;-3,2,0");
    const h = 1e-5;
    expect(fieldOf(list, 0.7, 1.1)[0]).toBeCloseTo(-(potentialOf(list, 0.7 + h, 1.1) - potentialOf(list, 0.7 - h, 1.1)) / (2 * h), 4);
    const lines = fieldLines(list);
    expect(lines).toHaveLength(12);
    const arrived = lines.filter((l) => Math.hypot(l[l.length - 1][0] - 2, l[l.length - 1][1]) < 0.2).length;
    // the others leave the picture on their way
    expect(arrived).toBeGreaterThanOrEqual(8);
  });
  it("lamps, a capacitor and a beam", () => {
    const on = lampCircuit({ E: 12, r: 0, R1: 6, R2: 6, R3: 6, on: true });
    const off = lampCircuit({ E: 12, r: 0, R1: 6, R2: 6, R3: 6, on: false });
    expect([on.I, on.I2]).toEqual([expect.closeTo(4 / 3), expect.closeTo(2 / 3)]);
    // when the switch opens the first lamp gets weaker and the second stronger
    expect(off.P[0]).toBeLessThan(on.P[0]);
    expect(off.P[1]).toBeGreaterThan(on.P[1]);
    expect(rcAt({ R: 1e4, C: 1e-4, V: 12, up: true }, 1).v).toBeCloseTo(12 * (1 - Math.exp(-1)));
    expect(beamAt({ sign: true, B: 1, E: 2, v: 2 }, 1.7).p[1]).toBeCloseTo(0);
    const half = beamAt({ sign: true, B: 1, E: 0, v: 2 }, Math.PI).p;
    expect(half).toEqual([expect.closeTo(0), expect.closeTo(4)]);
    expect(beamAt({ sign: false, B: 1, E: 0, v: 2 }, Math.PI).p[1]).toBeCloseTo(-4);
  });
});
