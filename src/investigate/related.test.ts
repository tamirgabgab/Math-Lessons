import { describe, expect, it } from "vitest";
import { mathFragments, parseParagraph } from "../para/parse";
import { latexToSvg } from "../math/latexToSvg";
import { evaluate, parseExpr } from "./expr";
import { investigate, readFunction } from "./investigate";
import { graphSeed, plotGrid, windowFor } from "./plot";
import { distractors, RELATED, relatedById } from "./related";

const f = parseExpr("x²-4");
const at = (id: Parameters<typeof relatedById>[0], x: number, value = 2) => evaluate(relatedById(id).build(f, "x", value), { x });

describe("related functions", () => {
  it("builds each one", () => {
    expect(at("derivative", 3)).toBe(6);
    expect(at("negative", 3)).toBe(-5);
    expect(at("abs", 1)).toBe(3);
    expect(at("square", 1)).toBe(9);
    expect(at("reciprocal", 3)).toBeCloseTo(1 / 5);
    expect(at("ln", 1)).toBeNaN();
    expect(at("exp", 2)).toBeCloseTo(1);
    expect(at("up", 1)).toBe(-1);
    expect(at("stretch", 1)).toBe(0);
    expect(at("reflect", 3)).toBe(5);
  });

  it("every rule renders", () => {
    for (const r of RELATED) {
      for (const latex of [r.latex, ...r.rules.flatMap((x) => mathFragments(parseParagraph(x)))]) {
        expect(latexToSvg(latex, { fontSize: 20, color: "#000" }).svg, latex).toContain("<svg");
      }
    }
  });

  it("finds three wrong graphs that look different, also for an even function", () => {
    const xs = Array.from({ length: 80 }, (_, i) => -4 + i / 10);
    const wrong = distractors(f, "x", relatedById("derivative").build(f, "x", 1), (e, x) => evaluate(e, { x }), xs, { bottom: -8, top: 8 });
    expect(wrong).toHaveLength(3);
  });
});

describe("graphs", () => {
  const r = investigate(readFunction(String.raw`f(x)=\frac{x^2-4}{x-1}`), null, () => "?");
  it("the window contains the special points", () => {
    const b = windowFor(r);
    expect(b.left).toBeLessThan(-2);
    expect(b.right).toBeGreaterThan(2);
    expect(b.top).toBeGreaterThan(4);
  });
  it("the Desmos seed has the function, the asymptote and the points", () => {
    const seed = graphSeed(r);
    expect(seed.expressions[0].latex).toBe(String.raw`f\left(x\right)=\frac{x^{2}-4}{x-1}`);
    expect(seed.expressions.some((e) => e.latex === "x=1" && e.dashed)).toBe(true);
    expect(seed.expressions.some((e) => e.latex === String.raw`\left(-2,0\right)`)).toBe(true);
  });
  it("draws four labelled graphs", () => {
    const { svg } = plotGrid([Math.sin, Math.cos, Math.tan, Math.abs], { left: -4, right: 4, bottom: -2, top: 2 });
    expect(svg.match(/stroke="#1971c2"/g)).toHaveLength(4);
    expect(svg).not.toContain("NaN");
  });
});
