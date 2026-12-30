import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { claimTex, flipped, hasQuantifier, negation, readClaim, type Claim } from "./claim";
import { DEFINITION_LIST } from "./definitions";

const r = String.raw;
const SIGNS: Record<string, (a: number, b: number) => boolean> = { "<": (a, b) => a < b, ">": (a, b) => a > b, "=": (a, b) => a === b, "\\le": (a, b) => a <= b, "\\ge": (a, b) => a >= b, "\\ne": (a, b) => a !== b };
/** Whether a claim about the numbers 0, 1 and 2 is true. */
function holds(c: Claim, env: Record<string, number> = {}): boolean {
  switch (c.k) {
    case "atom": {
      const at = c.sides.map((s) => env[s.trim()] ?? Number(s));
      return c.signs.every((sign, i) => SIGNS[sign.trim()](at[i], at[i + 1]));
    }
    case "not": return !holds(c.of, env);
    case "and": return c.of.every((x) => holds(x, env));
    case "or": return c.of.some((x) => holds(x, env));
    case "then": return !holds(c.a, env) || holds(c.b, env);
    case "iff": return holds(c.a, env) === holds(c.b, env);
    default: {
      const all = [0, 1, 2].map((v) => holds(c.of, { ...env, [c.head.trim()]: v }));
      return c.k === "all" ? all.every(Boolean) : all.some(Boolean);
    }
  }
}

describe("the negation of a claim", () => {
  it("goes through every quantifier, and then the condition", () => {
    const { lines, result } = negation(r`\forall\varepsilon>0\ \exists N\in\mathbb{N}\ \forall n>N:\ |a_n-L|<\varepsilon`);
    expect(lines).toHaveLength(5);
    expect(lines[0]).toMatch(/^\\neg/);
    expect(result).toBe(r`\exists \varepsilon>0\ \forall N\in\mathbb{N}\ \exists n>N:\ |a_{n}-L|\ge \varepsilon`);
  });
  it.each([
    r`\forall x\exists y: x<y`, r`\exists y\forall x: x\le y`, r`\forall x: x>0\Rightarrow x\ge 1`, r`\forall x\exists y: x=y\wedge x\ne 2`, r`\exists x: x>0\vee x=2`,
    r`\forall x: x>1\iff x=2`, r`\nexists x: x>2`, r`(\forall x: x>0)\vee(\exists y: y<1)`, r`\exists x: 0<x<2`, r`\forall x: \neg(x=1)\Rightarrow x\ne 1`,
    r`\exists x\exists y\forall z: x<y\Rightarrow z\ge x`, r`\forall x: (\exists y: y>x)\Rightarrow x<2`, "∀x∃y: x≤y", "∀x: 0≤x<1", "∀x: x≥1 → x≠2",
    r`\forall x: x>0\to x\ge 1`, r`\forall x: \text{אם } x>0 \text{ אז } x\ge 1`, r`\forall x\forall y: x,y>0\Rightarrow x=y`, r`\forall x,\ x>0\Rightarrow x\ge 1`, r`\forall x,\ x>0,\ x<2`,
  ])("%s: every line says the opposite", (latex) => {
    const truth = holds(readClaim(latex));
    for (const line of negation(latex).lines) expect(holds(readClaim(line)), line).toBe(!truth);
    // and the negation of the negation is the claim again
    expect(holds(readClaim(negation(negation(latex).result).result))).toBe(truth);
  });
  it.each([
    [r`\forall x: x>0\to x^2>0`, r`\exists x:\ x>0\ \wedge\ x^{2}\le 0`],
    [r`\exists N: n,m>N\Rightarrow |a_n-a_m|<1`, r`\forall N:\ n>N\ \wedge\ m>N\ \wedge\ |a_{n}-a_{m}|\ge 1`],
    [r`\forall n,\ a_n\le a_{n+1}`, r`\exists n:\ a_{n}> a_{n+1}`],
    [r`\forall x,y\in A,\ x<y`, r`\exists x,y\in A:\ x\ge y`],
    [r`\forall x_1,x_2\in A\ \exists y: y>x_1`, r`\exists x_{1},x_{2}\in A\ \forall y:\ y\le x_{1}`],
    [r`\exists L: a_n\to L`, r`\forall L:\ a_{n}\not\to L`],
  ])("%s", (latex, result) => expect(negation(latex).result.replace(/\s/g, "")).toBe(result.replace(/\s/g, "")));
  it("turns every sign to its opposite and back", () => {
    for (const s of ["<", ">", "=", r`\le`, r`\ge`, r`\ne`, r`\in`, r`\notin`, r`\subseteq`]) expect(flipped(flipped(s)).trim(), s).toBe(s);
  });
  it("says it in words", () => {
    const { words, claimWords } = negation(r`\forall M>0\ \exists x\in A:\ f(x)>M`);
    expect(claimWords).toBe(r`לכל $M>0$ קיים $x\in A$ כך ש-$f(x)>M$`);
    expect(words).toBe(r`קיים $M>0$ כך שלכל $x\in A$ מתקיים $f(x)\le M$`);
  });
  it.each([[r`\exists!x: x=1`, /ויחיד/], [r`|x|<1\ \forall x`, /לפני הטענה/], [r`\forall x`, /חסרה/], [r`\forall x:`, /./], ["", /./], [r`\forall : x>0`, /./], [r`\forall x: x>0\Leftarrow x>1`, /משמאל לימין/]])("explains what is wrong with %s", (latex, why) => expect(() => negation(latex)).toThrow(why));
  it("knows an equation without quantifiers", () => {
    expect(hasQuantifier(r`x^2=4`)).toBe(false);
    expect(hasQuantifier(r`\foralls`)).toBe(false);
    expect(hasQuantifier(r`\nexists x`)).toBe(true);
  });
});

describe("the ready definitions", () => {
  it("have ids of their own", () => expect(new Set(DEFINITION_LIST.map((d) => d.id)).size).toBe(DEFINITION_LIST.length));
  it.each(DEFINITION_LIST.map((d) => [d.title, d.latex]))("%s", (_, latex) => {
    const { claim, lines, result, words } = negation(latex);
    expect(claimTex(readClaim(claim))).toBe(claim);
    // the negation of "A and not B" comes out as "not A or B", which is the same as "if A then B"
    if (!claim.includes("\\Rightarrow")) expect(negation(result).result).toBe(claim);
    expect(result).not.toMatch(/\\neg/);
    expect(words).not.toMatch(/undefined|לא נכון/);
    for (const l of [claim, ...lines]) expect(latexToSvg(l, { fontSize: 20, color: "#000" }).svg, l).not.toMatch(/data-mjx-error|merror/);
  });
});
