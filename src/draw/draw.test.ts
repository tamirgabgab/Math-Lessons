import { describe, expect, it } from "vitest";
import { algebraic, buildGauss, parseComplex, polarForm, roots } from "./complex";
import { binomial, conditional, inRange, probability } from "./binomial";
import { completeTable } from "./completeTable";
import { buildGeometry, GEOMETRY } from "./geometry";
import { solveGrowth, UNITS } from "./growth";
import { decimal, nice, readNumber } from "./nice";
import { sequenceFormulas, terms } from "./sequence";
import { buildSolid, SOLIDS } from "./solids";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { triangleSteps } from "./triangleSteps";
import { buildTriangle, solveTriangle, triangleFacts } from "./triangle";
import { buildUnitCircle, generalSolution, partner } from "./unitCircle";

const finite = (xs: unknown) => expect(JSON.stringify(xs)).not.toMatch(/null|NaN/);

describe("numbers", () => {
  it("reads what a teacher types", () => {
    expect(readNumber("1/2")).toBe(0.5);
    expect(readNumber("√3")).toBeCloseTo(1.7320508);
    expect(readNumber("3√2")).toBeCloseTo(4.2426407);
    expect(readNumber("30°")).toBe(30);
    expect(readNumber("abc")).toBeNull();
    expect(readNumber("")).toBeNull();
  });
  it("keeps short decimals when asked", () => {
    expect([decimal(1.05).text, decimal(0.3).text, decimal(1 / 3).text]).toEqual(["1.05", "0.3", "1/3"]);
  });
  it("shows exact values", () => {
    expect(nice(0.75).text).toBe("3/4");
    expect(nice(Math.sqrt(12)).text).toBe("2√3");
    expect(nice(-Math.sqrt(3) / 2).text).toBe("-√3/2");
    expect(nice(1.23456789)).toMatchObject({ text: "1.235", exact: false });
  });
});

describe("triangle", () => {
  it("SSS, SAS, ASA", () => {
    expect(solveTriangle({ a: 3, b: 4, c: 5 })[0].C).toBeCloseTo(90);
    expect(solveTriangle({ a: 5, b: 8, C: 60 })[0].c).toBeCloseTo(7);
    expect(solveTriangle({ A: 30, B: 60, c: 10 })[0].a).toBeCloseTo(5);
  });
  it("writes the way by what is given", () => {
    const text = (g: Parameters<typeof triangleSteps>[0]) => {
      const steps = triangleSteps(g);
      for (const { latex, why, text: t } of steps) {
        expect(`${latex}${why}${t}`).not.toMatch(/NaN|Infinity/);
        for (const m of [latex ?? "", ...mathFragments(parseParagraph(`${why ?? ""} ${t ?? ""}`))]) if (m) expect(() => latexToSvg(m, { fontSize: 20, color: "#000" }), m).not.toThrow();
      }
      return steps.map((s) => s.latex ?? s.text).join("\n");
    };
    expect(text({ a: 5, b: 8, C: 60 })).toContain(String.raw`\cos 60^{\circ}=49`);
    expect(text({ a: 3, b: 4, c: 5 })).toContain(String.raw`\gamma=90^{\circ}`);
    expect(text({ A: 30, B: 60, c: 10 })).toContain(String.raw`\gamma=180^{\circ}-30^{\circ}-60^{\circ}=90^{\circ}`);
    const two = text({ a: 6, b: 8, A: 40 });
    expect(two).toContain("שני משולשים");
    expect(two).toContain(String.raw`\beta_2=180^{\circ}-58.99^{\circ}\approx 121.01^{\circ}`);
    expect(text({ a: 10, b: 8, A: 40 })).toContain(String.raw`\ge 180^{\circ}\ \times`);
    expect(text({ a: 5, b: 10, A: 30 })).toContain(String.raw`\beta=90^{\circ}`);
  });
  it("two sides and an angle opposite: two, one or no triangles", () => {
    const two = solveTriangle({ a: 6, b: 8, A: 40 });
    expect(two).toHaveLength(2);
    for (const t of two) {
      expect(t.A + t.B + t.C).toBeCloseTo(180);
      expect(t.a / Math.sin((t.A * Math.PI) / 180)).toBeCloseTo(t.c / Math.sin((t.C * Math.PI) / 180));
    }
    expect(solveTriangle({ a: 10, b: 8, A: 40 })).toHaveLength(1);
    expect(solveTriangle({ a: 5, b: 10, A: 30 })).toHaveLength(1);
    expect(() => solveTriangle({ a: 2, b: 8, A: 40 })).toThrow();
  });
  it("rejects impossible data", () => {
    expect(() => solveTriangle({ a: 1, b: 2, c: 5 })).toThrow();
    expect(() => solveTriangle({ A: 60, B: 60, C: 60 })).toThrow();
    expect(() => solveTriangle({ a: 1, b: 2 })).toThrow();
  });
  it("area and radii", () => {
    const f = triangleFacts(solveTriangle({ a: 3, b: 4, c: 5 })[0]);
    expect([f.area, f.R, f.r].map((x) => Number(x.toFixed(6)))).toEqual([6, 2.5, 1]);
    finite(buildTriangle(solveTriangle({ a: 3, b: 4, c: 5 })[0], ["A", "B", "C"], () => true));
  });
});

describe("complex numbers", () => {
  it("reads algebraic and polar input", () => {
    expect(parseComplex("3+2i")).toEqual({ re: 3, im: 2 });
    expect(parseComplex("-i")).toEqual({ re: -0, im: -1 });
    const z = parseComplex("(1+i)^4/2");
    expect(z.re).toBeCloseTo(-2);
    expect(z.im).toBeCloseTo(0);
    expect(algebraic(parseComplex("2cis60"))).toBe(String.raw`1 + \sqrt{3}i`);
    expect(polarForm(parseComplex("1+√3i"))).toContain("60^");
    expect(() => parseComplex("hello")).toThrow();
  });
  it("roots", () => {
    const r = roots(parseComplex("-8"), 3).map(algebraic);
    expect(r).toEqual([String.raw`1 + \sqrt{3}i`, "-2", String.raw`1 - \sqrt{3}i`]);
  });
  it("draws", () => {
    finite(buildGauss({ points: roots(parseComplex("16"), 4).map((z, i) => ({ label: `z${i}`, z })), vectors: true, conjugates: true, polygon: true, circles: [{ centre: { re: 1, im: 1 }, r: 2 }] }));
    finite(buildGauss({ points: [{ label: "z", z: { re: 0, im: 0 } }], vectors: true, conjugates: true, polygon: false, circles: [] }));
  });
});

describe("unit circle", () => {
  it("angles with the same value", () => {
    expect([partner(30, "sin"), partner(30, "cos"), partner(30, "tan")]).toEqual([150, 330, 210]);
    expect(generalSolution(90, "sin")).toBe(String.raw`x = 90^{\circ} + 360^{\circ} k`);
    for (const deg of [0, 45, 90, 180, 200, 270, -30]) finite(buildUnitCircle({ deg, same: "sin", values: true }));
  });
});

describe("sequences", () => {
  const base = { first: 3, step: 2, formula: "", count: 5 };
  it("arithmetic, geometric, formula and recursion", () => {
    expect(terms({ ...base, kind: "arithmetic" }).at(-1)).toEqual({ n: 5, a: 11, sum: 35 });
    expect(terms({ ...base, kind: "geometric" }).at(-1)).toEqual({ n: 5, a: 48, sum: 93 });
    expect(terms({ ...base, kind: "formula", formula: "n^2+1" }).map((t) => t.a)).toEqual([2, 5, 10, 17, 26]);
    expect(terms({ ...base, kind: "recursion", formula: "2a+n" }).map((t) => t.a)).toEqual([3, 7, 16, 35, 74]);
    expect(() => terms({ ...base, kind: "formula", formula: "1/(n-2)" })).toThrow();
  });
  it("infinite sum only when |q| < 1", () => {
    expect(sequenceFormulas({ ...base, kind: "geometric", first: 4, step: 0.5 })[2]).toContain("= 8");
    expect(sequenceFormulas({ ...base, kind: "geometric" })).toHaveLength(2);
  });
});

describe("binomial", () => {
  const d = binomial(5, 0.3);
  it("distribution", () => {
    expect(d.reduce((a, b) => a + b)).toBeCloseTo(1);
    expect(d[2]).toBeCloseTo(0.3087);
    expect(probability(d, inRange(1, 5))).toBeCloseTo(1 - 0.7 ** 5);
    expect(conditional(d, inRange(3, 5), inRange(1, 5))).toBeCloseTo(0.16308 / 0.83193, 4);
    expect(binomial(200, 0.5).reduce((a, b) => a + b)).toBeCloseTo(1);
    expect(() => binomial(5, 1.2)).toThrow();
  });
});

describe("two-way table completion", () => {
  it("fills from totals", () => {
    const t = completeTable([["0.2", "", "0.5"], ["", "", ""], ["0.6", "", ""]]);
    expect(t.cells).toEqual([["0.2", "0.3", "0.5"], ["0.4", "0.1", "0.5"], ["0.6", "0.4", "1"]]);
    expect(t.complete).toBe(true);
  });
  it("solves for the unknown", () => {
    const t = completeTable([["x", "2x", ""], ["0.1", "0.3", ""], ["", "", ""]]);
    expect(t.x).toEqual({ name: "x", value: "0.2" });
    expect(t.cells[0]).toEqual(["0.2", "0.4", "0.6"]);
  });
  it("keeps symbols when the data isn't enough, and finds contradictions", () => {
    const t = completeTable([["x", "", "0.5"], ["", "", ""], ["0.6", "", ""]]);
    expect(t.complete).toBe(false);
    expect(t.cells[0][1]).toBe("0.5-x");
    expect(() => completeTable([["0.2", "0.2", "0.5"], ["", "", ""], ["", "", ""]])).toThrow();
    expect(() => completeTable([["0.6", "", "0.5"], ["", "", ""], ["", "", ""]])).toThrow();
  });
});

describe("growth", () => {
  const find = (id: string, x: Parameters<typeof solveGrowth>[0]) => solveGrowth(x).find((a) => a.id === id)!.answer;
  it("solves for each of the four values", () => {
    expect(find("mt", { m0: 100, q: 2, t: 3, mt: null, unit: UNITS.year })).toContain("800");
    expect(find("m0", { m0: null, q: 2, t: 3, mt: 800, unit: UNITS.year })).toContain("100");
    expect(find("q", { m0: 100, q: null, t: 3, mt: 800, unit: UNITS.year })).toContain("= 2");
    expect(find("t", { m0: 100, q: 2, t: null, mt: 800, unit: UNITS.year })).toContain("= 3");
    expect(() => solveGrowth({ m0: 1, q: 2, t: 3, mt: 9, unit: UNITS.year })).toThrow();
    expect(() => solveGrowth({ m0: null, q: null, t: 3, mt: 9, unit: UNITS.year })).toThrow();
  });
});

describe("figures", () => {
  it("every template draws finite shapes", () => {
    for (const g of GEOMETRY) finite(buildGeometry(g.id, "", true));
    for (const s of SOLIDS) finite(buildSolid({ kind: s.kind, letters: "", vectors: true, height: true, size: { w: 100, d: 100, h: 100 } }));
  });
});
