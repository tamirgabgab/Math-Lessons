import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { proveClaim, proveDivisible, proveRule, type Proof } from "./prove";

const r = String.raw;
/** Every line is a formula that MathJax can draw, and the proof reaches its end. */
const valid = (p: Proof) => {
  expect(p.complete, p.question).toBe(true);
  for (const { latex = "", text = "", why = "" } of [{ text: p.question }, ...p.steps] as { latex?: string; text?: string; why?: string }[]) {
    expect(latex + text + why).not.toMatch(/NaN|undefined|Infinity|ℯ|\[object/);
    for (const m of [latex, ...mathFragments(parseParagraph(`${text} ${why}`))]) if (m) expect(() => latexToSvg(m, { fontSize: 20, color: "#000" }), m).not.toThrow();
  }
  return p;
};
const lines = (p: Proof) => p.steps.map((s) => s.latex ?? s.text!);

const SUMS: [string, number][] = [
  [r`1+2+3+\dots+n=\frac{n(n+1)}{2}`, 1],
  [r`\sum_{i=1}^{n} i^2=\frac{n(n+1)(2n+1)}{6}`, 1],
  [r`\sum^{n}_{k=1} k^2=\frac{n(n+1)(2n+1)}{6}`, 1],
  [r`\frac{n(n+1)(n+2)}{3}=1\cdot 2+2\cdot 3+\ldots+n(n+1)`, 1],
  [r`\frac{1}{1\cdot 2}+\frac{1}{2\cdot 3}+\dots+\frac{1}{n(n+1)}=\frac{n}{n+1}`, 1],
  [r`1+2+4+\dots+2^{n-1}=2^n-1`, 1],
  [r`1\cdot 1!+2\cdot 2!+\dots+n\cdot n!=(n+1)!-1`, 1],
  [r`\sum_{i=1}^{n}\frac{i}{2^i}=2-\frac{n+2}{2^n}`, 1],
  [r`\sum_{i=n+1}^{2n} i=\frac{n(3n+1)}{2}`, 1],
  [r`1-2+3-4+\dots+(-1)^{n+1}n=\frac{1-(-1)^n(2n+1)}{4}`, 1],
  [r`1+2+3+\dots+2n=n(2n+1)`, 1],
  [r`1+3+5+\dots+(2n-1)=n^2`, 1],
  [r`1^3+2^3+\dots+n^3=\left(\frac{n(n+1)}{2}\right)^2`, 1],
  [r`\sum_{i=0}^{n}3^i=\frac{3^{n+1}-1}{2}`, 0],
];
const INEQUALITIES: [string, number][] = [
  [r`2^n>n^2`, 5],
  [r`n!>2^n`, 4],
  [r`2^n\ge n+1`, 1],
  [r`n<2^n`, 1],
  [r`n^2>2n+1`, 3],
  [r`3^n>n\cdot 2^n`, 1],
  [r`3^n\ge 2^n+n`, 1],
  [r`\sum_{i=1}^{n}\frac{1}{i^2}\le 2-\frac{1}{n}`, 1],
  [r`\frac{1}{n+1}+\frac{1}{n+2}+\dots+\frac{1}{2n}>\frac{1}{2}`, 2],
  [r`5^n>4^n+3^n`, 3],
];
const DIVISIONS: [string, number, number][] = [
  ["8^n-1", 7, 1],
  ["n^3-n", 6, 1],
  ["n^3+2n", 3, 1],
  ["4^n+15n-1", 9, 1],
  ["3^{2n+2}-8n-9", 64, 1],
  ["11^{n+2}+12^{2n+1}", 133, 0],
  ["n^2+n", 2, 1],
  ["3^{2n-1}+2^{n+1}", 7, 1],
  ["5^n-2^n", 3, 1],
  ["n^5-n", 30, 1],
  ["n(n+1)(2n+1)", 6, 1],
  [r`10^n+3\cdot 4^{n+2}+5`, 9, 1],
];

describe("induction", () => {
  it.each([...SUMS, ...INEQUALITIES])("proves %s from %i", (claim, from) => { valid(proveClaim(claim, from)); });
  it.each(DIVISIONS)("proves that %s is divisible by %i", (e, m, from) => { valid(proveDivisible(e, m, from)); });

  it("adds the last term to the sum of the hypothesis", () => {
    const p = lines(proveClaim(SUMS[0][0], 1));
    expect(p).toContain(r`=\frac{k \left(k+1\right)}{2}+\left(k+1\right)`);
    expect(p).toContain(r`=\frac{k \left(k+1\right)+2 \left(k+1\right)}{2}`);
    expect(p[p.length - 2]).toBe(r`=\frac{\left(k+1\right) \left(k+2\right)}{2}`);
  });
  it("adds and takes away when both bounds move", () => {
    expect(lines(proveClaim(r`\sum_{i=n+1}^{2n} i=\frac{n(3n+1)}{2}`, 1))).toContain(r`\sum_{i=k+2}^{2 k+2} i=\sum_{i=k+1}^{2 k} i+\left(2 k+1\right)+\left(2 k+2\right)-\left(k+1\right)`);
  });
  it("checks more numbers when the step works only later", () => {
    const p = proveClaim(r`3^n>n\cdot 2^n`, 1);
    expect(p.steps.some((s) => s.why?.includes("בודקים גם עבור $n=2$"))).toBe(true);
    expect(p.steps[p.steps.length - 1].text).toContain("$n=1,2$");
  });
  it("proves a formula of a sequence", () => {
    valid(proveRule("a_{n+1}=2a_n+1", "a_1=1", "a_n=2^n-1", 1));
    valid(proveRule(r`\frac{a_n}{1+a_n}`, "1", r`\frac{1}{n}`, 1));
    valid(proveRule("a_n+2n+1", "1", "n^2", 1));
    expect(() => proveRule("2a_n+1", "1", "2^n", 1)).toThrow("לא נכונה");
  });

  it("finds a counterexample instead of a proof", () => {
    expect(() => proveClaim(r`1+2+\dots+n=n^2`, 1)).toThrow("n=2");
    expect(() => proveClaim("2^n>n^2", 1)).toThrow("החל מ-n=5");
    expect(() => proveDivisible("7^n+1", 8, 1)).toThrow("50");
    expect(() => proveDivisible("n^2+1", 2, 1)).toThrow("לא נכונה");
  });
  it("says what it can't read", () => {
    expect(() => proveClaim(r`1+5+\dots+n=n`, 1)).toThrow("לא מתאים לאיברים הראשונים");
    expect(() => proveClaim("n+1", 1)).toThrow("שוויון או אי־שוויון");
    expect(() => proveClaim("n^2=n^2", 1)).toThrow("סכום");
    expect(() => proveClaim("n!<n^n", 2)).toThrow("הבסיס צריך להיות מספר");
    expect(() => proveClaim(r`1+2+\dots+n=\frac{n(n+1)}{2}`, 0.5)).toThrow("מספר שלם");
  });
  it("is honest when it can't finish", () => {
    const p = proveClaim(r`2^n\ge n^2-1`, 1);
    if (!p.complete) expect(p.note).toContain("לא מצא דרך");
    else valid(p);
  });
});
