import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { chainRule, type ChainAsk } from "./chain";
import { chainTex, drawTree, toggledPath } from "./chainTree";

const r = String.raw;
const ask = (f: string, inner: string[], two = false): ChainAsk => ({ f, inner, two });
const last = (a: ChainAsk) => chainRule(a).steps.at(-1)!.latex!.replace(/\s/g, "");

describe("the chain rule", () => {
  it.each<[string, ChainAsk, string]>([
    ["products of powers", ask("xy", ["t^2", "t^3"]), r`\frac{dz}{dt}=5t^{4}`],
    ["a circle", ask("x^2+y^2", [r`\cos t`, r`\sin t`]), r`\frac{dz}{dt}=0`],
    ["typed with names", ask("z=x^2+w", ["x=t", "y=t", "w=3t"]), r`\frac{dz}{dt}=2t+3`],
    ["polar", ask("x^2+y^2", [r`u\cos v`, r`u\sin v`], true), r`\frac{\partialz}{\partialv}=0`],
    ["two", ask("xy", ["u+v", "u-v"], true), r`\frac{\partialz}{\partialv}=-2v`],
  ])("%s", (_, a, want) => {
    expect(last(a)).toBe(want);
    expect(chainRule(a).verified).toBe(true);
  });
  it("joins equal terms of two paths", () => {
    expect(last(ask("xy+x^2", ["\\sin t", "\\cos t"]))).toContain("2\\sint\\cost");
  });
  it("is the same as putting everything in first, also where the answer is long", () => {
    for (const a of [ask("x^2y", [r`\cos t`, r`\sin t`]), ask(r`e^{xy}\ln(w)`, ["t", "t^2", "t^2+1"]), ask(r`\frac{x}{y}`, ["uv", "u^2+v^2"], true), ask(r`\sin(xy)+w`, ["u", "v", "uv"], true)]) {
      const s = chainRule(a);
      expect(s.verified).toBe(true);
      for (const { latex } of s.steps) expect(latexToSvg(latex!, { fontSize: 20, color: "#000" }).svg).not.toContain("merror");
    }
  });
  it("a general function is written with letters", () => {
    const all = (a: ChainAsk) => chainTex(chainRule(a).branches, a.inner.map((_, i) => `${i}.0`));
    expect(all(ask("", ["", ""]))).toBe(r`\frac{dz}{dt}=\frac{\partial z}{\partial x}\cdot \frac{dx}{dt}+\frac{\partial z}{\partial y}\cdot \frac{dy}{dt}=f_{x}\cdot x'(t)+f_{y}\cdot y'(t)`);
    expect(all(ask("", ["u^2-v^2", ""], true))).toMatch(/=f_\{x\}\\cdot 2 ?u\+f_\{y\}\\cdot y_\{u\}$/);
    expect(chainRule(ask("xy", ["", ""])).steps.at(-1)!.latex).toMatch(/=y\\cdot x'\(t\)\+x\\cdot y'\(t\)$/);
  });
  it("a click takes one path, and another variable begins again", () => {
    expect(toggledPath(["1.0"], "0.0")).toEqual(["0.0", "1.0"]);
    expect(toggledPath(["0.0", "1.0"], "0.1")).toEqual(["0.1"]);
    expect(toggledPath(["0.0", "1.0"], "0.0")).toEqual(["1.0"]);
    const { branches } = chainRule(ask("x-y", ["1-t", r`-\sin t`]));
    expect(chainTex(branches, ["0.0"])).toBe(r`\frac{\partial z}{\partial x}\cdot \frac{dx}{dt}=1\cdot \left(-1\right)`);
    expect(chainTex(branches, ["0.0", "1.0"])).toMatch(/^\\frac\{dz\}\{dt\}=.*=1\\cdot \\left\(-1\\right\)-1\\cdot \\left\(-\\cos t\\right\)$/);
  });
  it("draws a tree without branches that cross", () => {
    for (const a of [ask("", ["", ""]), ask("", ["", "", ""]), ask("", ["", ""], true), ask("", ["", "", ""], true)]) {
      const { branches } = chainRule(a);
      const tree = drawTree(branches);
      const lines = tree.filter((s) => s.type === "line");
      expect(lines).toHaveLength(branches.length);
      const ends = lines.filter((_, i) => branches[i].path.includes(".")).map((l) => l.x! + (l as unknown as { points: number[][] }).points[1][0]);
      expect(ends).toEqual([...ends].sort((p, q) => p - q));
      expect(new Set(ends).size).toBe(ends.length);
      expect(ends[0]).toBeCloseTo(-ends[ends.length - 1]);
      expect(tree.flatMap((s) => (s.type === "text" ? [s.text] : []))).toContain(a.two ? "∂x/∂u" : "dx/dt");
    }
  });
  it("a power of a sum with many terms doesn't freeze the page", () => {
    const from = performance.now();
    expect(chainRule(ask("(x+y)^6w", ["u^2+v^2+1", "u-v+uv", "u+v"], true)).verified).toBe(true);
    expect(performance.now() - from).toBeLessThan(3000);
  });
  it("says what can't be read", () => {
    expect(() => chainRule(ask("xw", ["t", "t"]))).toThrow("w");
    expect(() => chainRule(ask("x", ["u", "t"]))).toThrow("u");
    expect(() => chainRule(ask("x=y=1", ["t", "t"]))).toThrow("סימן שוויון");
  });
});
