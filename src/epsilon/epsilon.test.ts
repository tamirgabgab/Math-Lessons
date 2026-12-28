import { describe, expect, it } from "vitest";
import { evaluate } from "../investigate/expr";
import { broken } from "../steps/broken";
import { bestOf } from "./measure";
import { decide } from "./prove";
import { isFar, readClaim, sidesOf, type Question } from "./question";

const r = String.raw;
/** Straight from the definition, without the engine: how many of the places that the rule promises aren't in the strip. */
function outside(q: Question, t: number, found: number): number {
  const far = !Number.isFinite(q.L);
  const ok = (x: number) => { const y = evaluate(q.f, { [q.v]: x }); return Number.isNaN(y) ? !q.whole : far ? Math.sign(q.L) * y > t * (1 - 1e-9) : Math.abs(y - q.L) < t * (1 + 1e-9); };
  const places = Array.from({ length: 4000 }, (_, i) => (i + 1) / 4001);
  if (!isFar(q)) return sidesOf(q).flatMap((s) => places.map((p) => q.a + s * found * p)).filter((x) => !ok(x)).length;
  if (q.whole) return Array.from({ length: 4000 }, (_, i) => Math.floor(found) + 1 + i).filter((n) => n >= 1 && !ok(n)).length;
  return places.map((p) => Math.sign(q.a) * (found + 1e-9) / p).filter((x) => !ok(x)).length;
}
const HOLD = [
  r`\lim_{x\to2}x^2=4`, r`\lim_{x\to3}(2x+1)=7`, r`\lim_{x\to2}\frac1x`, r`\lim_{x\to-1}(x^3+2x)`, r`\lim_{x\to2}\frac{x^2-4}{x-2}=4`, r`\lim_{x\to4}\sqrt{x}`, r`\lim_{x\to0^+}\sqrt{x}`,
  r`\lim_{x\to0}x\sin\frac1x`, r`\lim_{x\to0}\frac{\sin 3x}{x}`, r`\lim_{x\to1}\ln x`, r`\lim_{x\to2}e^x`, r`\lim_{x\to-2}|x|`, r`\lim_{x\to2}\frac{x+1}{x-1}`,
  r`\lim_{n\to\infty}\frac{2n+1}{n+3}`, r`\lim_{n\to\infty}\frac{n^2+1}{2n^2-5n+1}`, r`\lim_{n\to\infty}\frac{(-1)^n}{\sqrt n}`, r`\lim_{n\to\infty}\frac{\sin n}{n}`, r`\lim_{n\to\infty}(\sqrt{n+1}-\sqrt n)`, r`\lim_{n\to\infty}\left(\frac12\right)^n`,
  r`\lim_{x\to\infty}\frac{3x-1}{x+2}`, r`\lim_{x\to-\infty}\frac{1}{x^2+x}`, r`\lim_{x\to\infty}\arctan x`, r`\lim_{x\to\infty}e^{-2x}`,
  r`\lim_{x\to0}\frac{1}{x^2}`, r`\lim_{x\to1^-}\frac{x}{x-1}`, r`\lim_{x\to0^+}\ln x`, r`\lim_{n\to\infty}(n^2-3n)`, r`\lim_{n\to\infty}2^n`, r`\lim_{x\to-\infty}x^3`, r`\lim_{x\to\infty}\sqrt{x+1}`,
  r`\lim_{t\to\infty}\frac{1}{\sqrt{t}}`, r`\lim_{t\to0^+}\sqrt{t}`, r`\lim_{r\to\infty}\frac{3r-1}{r+2}`, r`\lim_{x\to\sqrt2}x^2=2`, r`\lim_{n\to\infty}n^2`, r`\lim_{x\to\infty}\sqrt{x}`,
];
const FAIL = [
  r`\lim_{x\to2}x^2=5`, r`\lim_{x\to0}\frac{|x|}{x}=1`, r`\lim_{x\to0}\sin\frac1x=0`, r`\lim_{n\to\infty}(-1)^n=1`, r`\lim_{x\to0}\frac1{x^2}=3`, r`\lim_{x\to0}\frac1x=\infty`, r`\lim_{n\to\infty}\frac1n=\infty`,
];

describe("a limit by its definition", () => {
  it.each(HOLD)("proves %s, and its δ or N keeps f in the strip", (latex) => {
    const q = readClaim(latex);
    const o = decide(q);
    expect(o.holds && o.verified).toBe(true);
    expect(broken(o)).toEqual([]);
    for (const t of Number.isFinite(q.L) ? [2, 0.5, 0.03] : [3, 20, 500]) {
      const found = o.rule!.at(t);
      expect(found).toBeGreaterThanOrEqual(0);
      expect(outside(q, t, found), `${t} → ${found}`).toBe(0);
      // the drawing shows the best one (up to 2 from the point), and the one of the proof is never better than it
      const best = bestOf(q).at(t);
      if (best !== null && best !== 2) expect(isFar(q) ? found >= Math.floor(best) - 1e-6 : found <= best * (1 + 1e-6), `${t}: ${found}, ${best}`).toBe(true);
    }
  });
  it.each(FAIL)("refutes %s with an ε that nothing works for", (latex) => {
    const q = readClaim(latex);
    const o = decide(q);
    expect(o.holds).toBe(false);
    expect(broken(o)).toEqual([]);
    expect(o.against).toBeGreaterThan(0);
    for (const found of isFar(q) ? [10, 1000, 1e5] : [1, 0.01, 1e-4]) expect(outside(q, o.against!, found), String(found)).toBeGreaterThan(0);
    expect(bestOf(q).at(o.against!)).toBeNull();
  });
  it("writes the proof as it is written by hand", () => {
    const { steps, rule } = decide(readClaim(r`\lim_{x\to2}x^2=4`));
    expect(rule!.tex).toContain(r`\min`);
    expect([1, 0.1].map(rule!.at)).toEqual([0.2, 0.02]);
    const text = JSON.stringify(steps);
    expect(text).toContain("x+2");
    expect(text).toContain("delta");
  });
  it("keeps the last line right for every letter, constant and simple function", () => {
    const last = (latex: string) => { const { steps } = decide(readClaim(latex)); return steps.filter((x) => x.latex).pop()!.latex!.replace(/\s|\\,/g, ""); };
    expect(last(r`\lim_{r\to\infty}\frac{3r-1}{r+2}=3`)).toMatch(/\\frac\{7\}\{M\}\\le\\varepsilon$/);
    expect(last(r`\lim_{t\to0^+}\sqrt{t}=0`)).toMatch(/\\sqrt\{\\delta\}\\le\\varepsilon$/);
    expect(last(r`\lim_{x\to\sqrt2}x^2=2`)).toMatch(/\\left\([^=<]*\+[^=<]*\\right\)\\delta\\le\\varepsilon$/);
    expect(last(r`\lim_{n\to\infty}n^2=\infty`)).toBe(r`n^{2}>N^{2}\geK`);
  });
  it("covers the limit when nothing was claimed, and the right one when the claim is wrong", () => {
    const o = decide(readClaim(r`\lim_{x\to2}x^2`));
    expect(o.question).not.toContain("4");
    expect(o.steps[0].text).toContain("הגבול הוא $4$");
    const wrong = decide(readClaim(r`\lim_{x\to\infty}\frac1x=1`));
    expect(wrong).not.toHaveProperty("note");
    expect(wrong.steps[wrong.steps.length - 1].text).toContain("הגבול הנכון");
    expect(readClaim(r`\lim_{x\to0}\frac{1}{3+x}=\frac13\approx0.333`).L).toBeCloseTo(1 / 3);
  });
  it("takes the first limit of a line with a development", () => {
    expect(readClaim(r`\lim_{x\to2}\frac{x^2-4}{x-2}=\lim_{x\to2}(x+2)=4`)).toMatchObject({ a: 2, L: 4 });
    expect(readClaim(r`L=\lim_{x\to2}\frac{x^2-4}{x-2}=\lim_{x\to2}(x+2)`).L).toBeCloseTo(4);
  });
  it("says what is missing", () => {
    expect(() => readClaim("x^2=4")).toThrow("גבול");
    expect(() => readClaim(r`\lim_{x\to2}ax=4`)).toThrow("אות נוספת");
    expect(() => decide(readClaim(r`\lim_{n\to\infty}\sin n=0`))).toThrow();
  });
});
