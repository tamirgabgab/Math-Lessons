import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { parseParagraph } from "../para/parse";
import type { Worked } from "./answers";
import { casesOf, setting, type El, type Numbers } from "./cases";
import { caseLine, characteristic, diagonalizable, diagonalize, generalValues, inverseOf, pair, powers, recurrence, shifted, spectrum, works } from "./eigen";
import { Q, rat, sub, surds, type Rat } from "./field";
import { readVectors } from "./input";
import { jordan, jordanMatrix, jordanParts } from "./jordan";
import { multiply, vectorTex } from "./matrix";
import { gramSchmidtAnswers, integral, orthogonalDiagonalization, overRoot, polynomialTex, rootTex, standard } from "./orthogonal";

const r = String.raw;
function load(text: string, numbers: Numbers = "R") {
  const cells = text.split(";").map((l) => l.trim().split(/\s+/));
  const s = setting(numbers, cells.flat());
  return { s, F: s.F, A: cells.map((row) => row.map(s.read)) as El[][] };
}
const draw = (f: string) => expect(() => latexToSvg(f, { fontSize: 20, color: "#000", pixelScale: 1 }), f).not.toThrow();
/** Everything that would reach the board has to be drawn, and every check has to agree. */
function good(w: Worked): Worked {
  for (const s of w.steps) if (s.latex) draw(s.latex);
  for (const t of [...w.steps.flatMap((s) => [s.text ?? "", s.why ?? ""]), ...w.answers.flatMap((a) => [a.answer, a.question ?? ""])]) {
    expect(t).not.toMatch(/undefined|NaN|\[object/);
    expect((t.match(/\$/g) ?? []).length % 2, t).toBe(0);
    parseParagraph(t);
    for (const [, f] of t.replace(/\$\$/g, "$").matchAll(/\$([^$]+)\$/g)) draw(f);
  }
  for (const a of w.answers) expect(a.verified, a.id).not.toBe(false);
  return w;
}
const answer = (w: Worked, id: string) => w.answers.find((a) => a.id === id)?.answer ?? "";
const latex = (w: Worked) => w.steps.map((s) => s.latex ?? s.text).join("\n");
const diag = (text: string, numbers?: Numbers) => { const { F, A } = load(text, numbers); return good(diagonalize(F, A)); };

describe("numbers with one square root", () => {
  const F = surds(5n);
  const golden = { a: rat(1n, 2n), b: rat(1n, 2n) };
  it("calculates and writes", () => {
    expect(F.tex(golden)).toBe(r`\frac{1+\sqrt{5}}{2}`);
    expect(F.isZero(F.add(F.mul(golden, golden), F.neg(F.add(golden, F.one))))).toBe(true);
    expect(F.tex(F.inv(golden))).toBe(r`\frac{-1+\sqrt{5}}{2}`);
    expect(F.tex(F.neg(golden))).toBe(r`-\frac{1+\sqrt{5}}{2}`);
    expect(F.tex({ a: rat(0n), b: rat(1n, 5n) })).toBe(r`\frac{1}{\sqrt{5}}`);
    expect(F.tex({ a: rat(1n), b: rat(-2n) })).toBe(r`1-2\sqrt{5}`);
    expect(surds(-3n).tex({ a: rat(1n), b: rat(1n) })).toBe(r`1+\sqrt{3}i`);
  });
  it.each([[8n, 1n, r`2\sqrt{2}`], [1n, 3n, r`\frac{1}{\sqrt{3}}`], [9n, 4n, r`\frac{3}{2}`], [3n, 2n, r`\frac{\sqrt{6}}{2}`]])("√(%s/%s)", (n, d, tex) => expect(rootTex(rat(n, d))).toBe(tex));
  it.each([[1n, 2n, r`\frac{1}{\sqrt{2}}`], [-2n, 6n, r`-\frac{2}{\sqrt{6}}`], [6n, 6n, r`\sqrt{6}`], [2n, 4n, "1"], [2n, 8n, r`\frac{1}{\sqrt{2}}`], [0n, 3n, "0"]])("%s/√%s", (x, n, tex) => expect(overRoot(rat(x), rat(n))).toBe(tex));
});

describe("diagonalization", () => {
  it("two different eigenvalues", () => {
    const w = diag("4 1; 2 3");
    expect(answer(w, "poly")).toContain(r`\lambda^{2}-7\lambda+10 = (\lambda-2)(\lambda-5)`.replace(/\((\\lambda-\d)\)/g, r`\left($1\right)`));
    expect(answer(w, "values")).toBe(r`$\lambda_{1} = 2$, $\lambda_{2} = 5$`);
    expect(answer(w, "diagonal")).toContain("ערכים עצמיים שונים");
  });
  it("a multiple eigenvalue with enough eigenvectors, and one without", () => {
    expect(answer(diag("2 1 1; 1 2 1; 1 1 2"), "diagonal")).toContain("לכל ערך עצמי הריבוי הגיאומטרי שווה");
    const w = diag("1 1; 0 1");
    expect(answer(w, "diagonal")).toContain("לא לכסינה");
    expect(answer(w, "pd")).toBe("");
    expect(latex(w)).toContain(r`p_A(\lambda) = \left(1-\lambda\right)\left(1-\lambda\right)`);
  });
  it("the field matters", () => {
    expect(answer(diag("0 -1; 1 0"), "diagonal")).toContain(r`לא לכסינה מעל $\mathbb{R}$`);
    expect(answer(diag("0 -1; 1 0", "C"), "values")).toBe(r`$\lambda_{1} = -i$, $\lambda_{2} = i$`);
    expect(answer(diag("0 0 1; 1 0 0; 0 1 0", "C"), "values")).toContain(r`\sqrt{3}i`);
    expect(answer(diag("0 0 1; 1 0 0; 0 1 0"), "poly")).toContain(r`-(\lambda-1)(\lambda^{2}+\lambda+1)`);
    expect(answer(diag("2 1; 1 1", "Z3"), "diagonal")).toContain(r`\mathbb{Z}_{3}`);
    expect(answer(diag("0 1; 1 0", "Z5"), "pd")).not.toBe("");
  });
  it("irrational eigenvalues", () => {
    expect(answer(diag("1 1; 1 0"), "values")).toContain(r`\frac{1+\sqrt{5}}{2}`);
    // four of them, from two quadratics
    expect(answer(diag("0 1 0 0; 1 0 1 0; 0 1 0 1; 0 0 1 0"), "pd")).toContain(r`\sqrt{5}`);
    // no nice way to write them, but there are three
    const w = diag("1 2 3; 4 5 6; 7 8 10");
    expect(answer(w, "values")).toContain("-0.9057");
    expect(answer(w, "diagonal")).toContain("$A$ לכסינה");
    expect(answer(diag("0 0 2; 1 0 0; 0 1 0"), "diagonal")).toContain("לא לכסינה");
  });
  it.each([
    ["1 a; 0 1", [["a \\ne 0", false], ["a = 0", true]]],
    ["a 1; 0 2", [["a \\ne 2", true], ["a = 2", false]]],
    ["a 1; 1 a", [["", true]]],
    ["1 a 0; 0 1 0; 0 0 a", [["a \\ne 0,\\ a \\ne 1", false], ["a = 0", true], ["a = 1", false]]],
    ["a^2 1; 0 a", [["a \\ne 0,\\ a \\ne 1", true], ["a = 0", false], ["a = 1", false]]],
  ] as [string, [string, boolean][]][])("a parameter: %s", (text, expected) => {
    const { s, F, A } = load(text);
    const known = generalValues(s, A)!;
    const cores = [...known.map((x) => shifted(F, A, x)), ...known.flatMap((x, i) => known.slice(0, i).map((y) => [[sub(F, x, y)]]))];
    const { list } = casesOf(s, cores);
    expect(list.map((c) => [c.label, !caseLine(c, A, known).includes("לא לכסינה")])).toEqual(expected);
    for (const c of list) good(diagonalize(c.F, A.map((row) => row.map(c.value)), known.map(c.value)));
  });
  it("a parameter inside a root is refused with a reason", () => {
    const { s, A } = load("0 a; 1 0");
    expect(() => generalValues(s, A)).toThrow("פרמטר");
  });
});

describe("powers and recurrences", () => {
  it("a formula for every n", () => {
    const { F, A } = load("4 1; 2 3");
    const w = good(powers(F, A, 5));
    expect(answer(w, "formula")).toContain(r`\frac{1}{3}`);
    expect(answer(w, "formula")).toContain(r`5^{n}-2^{n}`);
    expect(answer(w, "chosen")).toContain("2094");
  });
  it("signs, zeros and what isn't diagonalizable", () => {
    const at = (t: string, n: number | null) => { const { F, A } = load(t); return good(powers(F, A, n)); };
    expect(answer(at("-1 2; 0 1", 4), "formula")).toContain(r`1-\left(-1\right)^{n}`);
    expect(answer(at("1 0; 0 0", null), "formula")).toContain(r`n \ge 1`);
    const w = at("1 1; 0 1", 7);
    expect(answer(w, "formula")).toContain("לא לכסינה");
    expect(answer(w, "chosen")).toContain("7");
    good(powers(...(({ F, A }) => [F, A] as const)(load("1 1; 1 0")), 10));
  });
  const rule = (p: number[], a: number[]) => good(recurrence(p.map((x) => rat(BigInt(x))), a.map((x) => rat(BigInt(x)))));
  it("closed forms", () => {
    expect(answer(rule([1, 1], [0, 1]), "closed")).toBe(r`$$a_n = \frac{1}{\sqrt{5}}\cdot \left(\frac{1+\sqrt{5}}{2}\right)^{n}-\frac{1}{\sqrt{5}}\cdot \left(\frac{1-\sqrt{5}}{2}\right)^{n}$$`);
    expect(answer(rule([1, 1], [0, 1]), "terms")).toContain("13,\\ 21,\\ 34");
    expect(answer(rule([5, -6], [0, 1]), "closed")).toBe("$$a_n = 3^{n}-2^{n}$$");
    expect(answer(rule([4, -4], [1, 6]), "closed")).toBe(r`$$a_n = 2^{n}+2n\cdot 2^{n}$$`);
    expect(answer(rule([2, -1], [3, 5]), "closed")).toBe("$$a_n = 3+2n$$");
    rule([6, -11, 6], [0, 1, 5]);
    rule([3, -3, 1], [0, 1, 4]);
  });
  it("what can't be a rule", () => {
    expect(() => recurrence([rat(1n)], [rat(1n)])).toThrow("2 או 3");
    expect(() => recurrence([rat(1n), rat(0n)], [rat(1n), rat(1n)])).toThrow("0");
    expect(() => recurrence([rat(1n), rat(1n)], [rat(1n)])).toThrow("איברים");
  });
});

describe("Jordan form", () => {
  const blocks = (text: string, numbers?: Numbers) => { const { F, A } = load(text, numbers); good(jordan(F, A)); const s = spectrum(F, A); return jordanParts(s).map((p) => [s.F.tex(p.x), ...p.blocks]); };
  it.each([
    ["3 1 0; -1 1 0; 1 1 2", [["2", 2, 1]]],
    ["0 1 0 0; 0 0 1 0; 0 0 0 1; 0 0 0 0", [["0", 4]]],
    ["2 1 0 0; 0 2 0 0; 0 0 2 1; 0 0 0 2", [["2", 2, 2]]],
    ["5 4 2 1; 0 1 -1 -1; -1 -1 3 0; 1 1 -1 2", [["1", 1], ["2", 1], ["4", 2]]],
    ["1 0; 0 2", [["1", 1], ["2", 1]]],
    ["3 0; 0 3", [["3", 1, 1]]],
  ])("%s", (text, expected) => expect(blocks(text)).toEqual(expected));
  it("needs all the eigenvalues", () => {
    const { F, A } = load("0 -1; 1 0");
    expect(answer(good(jordan(F, A)), "form")).toContain(r`\mathbb{C}`);
    expect(blocks("0 -1; 1 0", "C")).toHaveLength(2);
  });

  // matrices that are made from a known form: the form has to come back
  let seed = 7;
  const random = (n: number) => { seed = (seed * 16807) % 2147483647; return seed % n; };
  const mix = (n: number): Rat[][] => {
    let P: Rat[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => rat(i === j ? 1n : 0n)));
    for (let k = 0; k < 6; k++) {
      const [i, j, m] = [random(n), random(n), rat(BigInt(random(3) - 1))];
      if (i !== j) P = P.map((row, a) => (a === i ? row.map((x, b) => Q.add(x, Q.mul(m, P[j][b]))) : row));
    }
    return P;
  };
  it.each(Array.from({ length: 40 }, (_, i) => i))("made from a known form %s", () => {
    const parts = Array.from({ length: 1 + random(3) }, () => ({ x: rat(BigInt(random(5) - 2)), size: 1 + random(2) }));
    const sizes = new Map<string, number[]>();
    for (const p of parts) sizes.set(Q.tex(p.x), [...(sizes.get(Q.tex(p.x)) ?? []), p.size].sort((a, b) => b - a));
    const J = jordanMatrix(Q, parts.map((p) => ({ x: p.x, blocks: [p.size], times: p.size, ranks: [], chains: [] })));
    const P = mix(J.length);
    const A = multiply(Q, multiply(Q, P, J), inverseOf(Q, P)) as Rat[][];
    const s = spectrum(Q, A);
    expect(Object.fromEntries(jordanParts(s).map((p) => [Q.tex(p.x), p.blocks]))).toEqual(Object.fromEntries(sizes));
    for (const w of [jordan(Q, A), diagonalize(Q, A), powers(Q, A, 5)]) for (const a of w.answers) expect(a.verified, a.id).not.toBe(false);
    expect(diagonalizable(s)).toBe(parts.every((p) => p.size === 1));
    if (diagonalizable(s)) expect(works(s, pair(s).P, pair(s).D)).toBe(true);
    expect(characteristic(Q, A)).toHaveLength(J.length + 1);
  });
});

describe("Gram–Schmidt and symmetric matrices", () => {
  const vectors = (text: string) => readVectors("R", "tuple", [text], ["v"]).sets[0] as Rat[][];
  const gs = (text: string) => good(gramSchmidtAnswers(vectors(text), standard(Q), (v) => vectorTex(Q, v), null));
  it("vectors", () => {
    const w = gs("1, 1, 0\n1, 0, 1\n0, 1, 1");
    expect(answer(w, "orthonormal")).toContain(r`e_{2} = \frac{1}{\sqrt{6}}\left(1, -1, 2\right)`);
    // roots only at the end
    expect(w.steps.findIndex((s) => s.latex?.includes("\\sqrt"))).toBeGreaterThanOrEqual(w.steps.length - 4);
  });
  it("a vector that depends on the others is skipped", () => {
    expect(answer(gs("1, 2\n2, 4\n1, 0"), "dependent")).toContain("v_{2}");
    expect(answer(gs("0, 0\n1, 0"), "dependent")).toContain("v_{1}");
    expect(() => gs("0, 0")).toThrow("וקטור האפס");
  });
  const legendre = (a: bigint, b: bigint) => {
    const vs = readVectors("R", "poly", ["1\nx\nx^2"], ["v"]).sets[0] as Rat[][];
    return good(gramSchmidtAnswers(vs, integral(rat(a), rat(b), polynomialTex), polynomialTex, "\\int"));
  };
  it("polynomials", () => {
    expect(answer(legendre(-1n, 1n), "orthogonal")).toContain("w_{3} = 3x^{2}-1");
    expect(answer(legendre(0n, 1n), "orthonormal")).toContain(r`e_{2} = \sqrt{3}\left(2x-1\right)`);
    expect(latex(legendre(0n, 1n))).toContain(r`x-\frac{1}{2}`);
  });
  it("orthogonal diagonalization", () => {
    const w = good(orthogonalDiagonalization(load("2 1 1; 1 2 1; 1 1 2").A));
    expect(latex(w)).toContain("גרם-שמידט ב-");
    expect(answer(w, "qd")).toContain(r`\frac{2}{\sqrt{6}}`);
    expect(answer(good(orthogonalDiagonalization(load("3 4; 4 -3").A)), "qd")).toContain(r`\frac{2}{\sqrt{5}}`);
    good(orthogonalDiagonalization(load("1 1; 1 0").A));
    expect(answer(good(orthogonalDiagonalization(load("1 0; 0 2").A)), "basis")).toBe(r`$\left(1, 0\right)$, $\left(0, 1\right)$`);
    expect(answer(good(orthogonalDiagonalization(load("1 2; 0 1").A)), "possible")).toContain("לא סימטרית");
  });
  it("the columns really have length 1", () => {
    // Q as numbers, from the LaTeX
    const text = answer(orthogonalDiagonalization(load("2 1 1; 1 2 1; 1 1 2").A), "qd");
    const body = /\{ccc\} ([\s\S]*?) \\end/.exec(text)![1];
    const number = (t: string) => Number(new Function(`return ${t.replace(/\\frac\{(\d+)\}\{\\sqrt\{(\d+)\}\}/g, "$1/Math.sqrt($2)")}`)());
    const M = body.split(/\\\\\[6pt\]/).map((row) => row.split("&").map((x) => number(x.trim())));
    for (const j of [0, 1, 2]) for (const k of [0, 1, 2]) expect(M.reduce((t, row) => t + row[j] * row[k], 0)).toBeCloseTo(Number(j === k), 10);
  });
});
