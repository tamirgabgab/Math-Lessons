import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { parseParagraph } from "../para/parse";
import { bestLine, caseAnswers, conditioned, dependence, determinantAnswers, determinantByExpansion, determinantByReduction, inBases, inverseSteps, mapAnswers, membership, productSteps, systemAnswers, systemCase, twoSpaces, type Step, type Worked } from "./answers";
import { casesOf, setting, zerosOf, type El, type Numbers } from "./cases";
import { Q, Qi, realRoots, rat, rootsOf, Zp } from "./field";
import { applyOp, determinant, equal, identity, matrixTex, multiply, opTex, rankOf, readOp, reduceAll, rref, solve, VARIABLES, vectorTex } from "./matrix";
import { gridFrom, holdsMatrix, mapMatrix, readMap, readVectors, systemGrid, systemTex } from "./input";
import { equationsIn, gridFromText, gridsIn, lettersOf, linearForm, plainMath, readValue, unknownsOf } from "./read";

const r = String.raw;
const grid = (text: string) => text.split(";").map((l) => l.trim().split(/\s+/));
function load(text: string, numbers: Numbers = "R") {
  const cells = grid(text);
  const s = setting(numbers, cells.flat());
  return { s, F: s.F, M: cells.map((row) => row.map(s.read)) as El[][] };
}
const tex = (F: El, M: El[][]) => M.map((row) => row.map((x) => F.tex(x)).join(" ")).join("; ");

/** Everything that would reach the board has to be drawn. */
function renders({ steps, answers }: Partial<Worked>) {
  const texts = [...(steps ?? []).flatMap((s: Step) => [s.text ?? "", s.why ?? ""]), ...(answers ?? []).flatMap((a) => [a.answer, a.question ?? "", a.title])];
  for (const s of steps ?? []) if (s.latex) expect(() => latexToSvg(s.latex!, { fontSize: 20, color: "#000", pixelScale: 1 }), s.latex).not.toThrow();
  for (const t of texts) {
    expect(t).not.toMatch(/undefined|NaN|\[object/);
    expect((t.match(/\$/g) ?? []).length % 2, t).toBe(0);
    parseParagraph(t);
    for (const [, f] of t.replace(/\$\$/g, "$").matchAll(/\$([^$]+)\$/g)) expect(() => latexToSvg(f, { fontSize: 20, color: "#000", pixelScale: 1 }), f).not.toThrow();
  }
  for (const a of answers ?? []) expect(a.verified, a.id).not.toBe(false);
}

describe("reading", () => {
  it.each([["3/4", r`\frac{3}{4}`], ["-0.25", r`-\frac{1}{4}`], [r`\frac12`, r`\frac{1}{2}`], [r`-\frac{3}{2}+1`, r`-\frac{1}{2}`], ["2(3-1)^2", "8"], ["", "0"], ["2^-1", r`\frac{1}{2}`]])("%s", (a, b) => expect(Q.tex(readValue(Q, a))).toBe(b));
  it("complex and modular numbers", () => {
    expect(Qi.tex(readValue(Qi, "(1+2i)/(1-i)"))).toBe(r`-\frac{1}{2}+\frac{3}{2}i`);
    expect(Zp(5).tex(readValue(Zp(5), "3/4"))).toBe("2");
    expect(() => readValue(Zp(5), "1/5")).toThrow("אפס");
    expect(() => readValue(Q, "√2")).toThrow("שורשים");
    expect(() => readValue(Q, "2+")).toThrow();
  });
  it("matrices from LaTeX and from text", () => {
    expect(gridsIn(r`A=\begin{pmatrix}1&\frac{1}{2}\\-3&a\end{pmatrix}`)).toEqual([{ cells: [["1", "((1)/(2))"], ["-3", "a"]], bar: false }]);
    expect(gridsIn(r`\left(\begin{array}{cc|c}1&2&5\\3&4&6\end{array}\right)`)[0].bar).toBe(true);
    expect(gridsIn(r`\begin{pmatrix}1&2\end{pmatrix}\begin{pmatrix}1\\2\end{pmatrix}`)).toHaveLength(2);
    expect(gridFromText("1\t2\n3\t4")).toEqual({ cells: [["1", "2"], ["3", "4"]], bar: false });
    expect(gridFromText("5")).toBeNull();
  });
  it("equations", () => {
    const eq = equationsIn(r`\begin{cases}x+2y=3\\ax-y=1\end{cases}`);
    expect(eq).toEqual(["x+2y=3", "ax-y=1"]);
    expect(unknownsOf(eq)).toEqual(["x", "y"]);
    expect(unknownsOf(["x3+x_1"])).toEqual(["x_1", "x_2", "x_3"]);
    expect(lettersOf(plainMath("2x1+a"))).toEqual(["x_1", "a"]);
    expect(linearForm(Q, "2x-3(y-1)", ["x", "y"]).map((x) => Q.tex(x))).toEqual(["2", "-3", "3"]);
    expect(() => linearForm(Q, "xy", ["x", "y"])).toThrow("לינארי");
    expect(() => linearForm(Q, "x^2", ["x"])).toThrow("לינארי");
    expect(() => linearForm(Q, "x^3", ["x"])).toThrow("לינארי");
  });
});

describe("row operations", () => {
  const { F, M, s } = load("1 2; 3 4; 5 6");
  const op = (t: string) => readOp(F, t, 3, s.read);
  it.each([
    ["R2-3R1", "R_{2}-3R_{1}", "1 2; 0 -2; 5 6"],
    ["r1<->r3", r`R_{1}\leftrightarrow R_{3}`, "5 6; 3 4; 1 2"],
    ["R2/3", r`\frac{1}{3}R_{2}`, r`1 2; 1 \frac{4}{3}; 5 6`],
    ["2R2-3R1", "2R_{2}-3R_{1}", "1 2; 3 2; 5 6"],
    ["R3 -> -R3", "-R_{3}", "1 2; 3 4; -5 -6"],
    ["R1+(1/2)R2", r`R_{1}+\frac{1}{2}R_{2}`, r`\frac{5}{2} 4; 3 4; 5 6`],
    ["R1=R1-R2/3", r`R_{1}-\frac{1}{3}R_{2}`, r`0 \frac{2}{3}; 3 4; 5 6`],
  ])("%s", (text, name, result) => {
    expect(opTex(F, op(text))).toBe(name);
    expect(tex(F, applyOp(F, M, op(text)))).toBe(result);
  });
  it.each(["R4-R1", "0R2", "R1-R2-R3", "hello", "R1<->R1", "", "R2-R2"])("refuses %s", (t) => expect(() => op(t)).toThrow());
});

describe("acceptance cases of the plan", () => {
  it("a unique solution, without fractions on the way", () => {
    const { F, M } = load("1 2 1 4; 2 5 4 11; 1 1 0 2");
    const steps = reduceAll(F, M, "echelon", 3);
    expect(steps.flatMap((x) => x.ops)).toHaveLength(3);
    expect(steps.map((x) => matrixTex(F, x.matrix)).join()).not.toContain("frac");
    expect(systemAnswers(F, M, true, VARIABLES(3), null)[0].answer).toBe("פתרון יחיד: $x = 1,\\ y = 1,\\ z = 1$");
  });
  it("rank of (1 a; a 1)", () => {
    const { s, M } = load("1 a; a 1");
    const { list } = casesOf(s, [M]);
    expect(list.map((c) => [c.label, rankOf(c.F, M.map((x) => x.map(c.value)))])).toEqual([["a \\ne 1,\\ a \\ne -1", 2], ["a = 1", 1], ["a = -1", 1]]);
  });
  it("the 3×3 system with a on the diagonal", () => {
    const { s, M } = load("a 1 1 1; 1 a 1 1; 1 1 a 1");
    const cases = casesOf(s, [M, M.map((x) => x.slice(0, 3))]);
    const lines = cases.list.map((c) => [c.label, systemCase(c, M, true, VARIABLES(3))]);
    expect(lines).toEqual([
      ["a \\ne 1,\\ a \\ne -2", r`פתרון יחיד, $x = \frac{1}{a+2},\ y = \frac{1}{a+2},\ z = \frac{1}{a+2}$`],
      ["a = 1", "אינסוף פתרונות, 2 משתנים חופשיים (דרגה 1)"],
      ["a = -2", "אין פתרון (דרגה 2 מול 3 במורחבת)"],
    ]);
    const one = cases.list[1];
    const [solution] = systemAnswers(one.F, M.map((x) => x.map(one.value)), true, VARIABLES(3), "a");
    expect(solution.answer).toContain("x = 1-t-s,\\ y = t,\\ z = s");
    expect(conditioned([solution], one)[0].answer).toContain("כאשר $a = 1$");
    renders({ answers: [...conditioned([solution], one), ...caseAnswers(cases, (c) => systemCase(c, M, true, VARIABLES(3)))] });
  });
  it("ℤ5", () => {
    const { F, M } = load("1 2 3; 4 0 7; 2 2 1", "Z5");
    for (const x of reduceAll(F, M, "canonical").flatMap((q) => q.matrix.flat())) expect(x >= 0 && x < 5 && Number.isInteger(x)).toBe(true);
    expect(systemAnswers(F, load("1 1 2; 2 2 4", "Z5").M, true, ["x", "y"], null)[0].answer).toContain("$5^{1} = 5$ פתרונות");
  });
  it("5×5 with fractions is exact", () => {
    const M = Array.from({ length: 5 }, (_, i) => Array.from({ length: 5 }, (_, j) => rat(1n, BigInt(i + j + 1))));
    expect(Q.tex(determinant(Q, M))).toBe(r`\frac{1}{266716800000}`);
    renders(inverseSteps(Q, M));
  });
});

describe("the parameter", () => {
  it.each<[string, string[]]>([
    ["1 a; 2 3", ["a = \\frac{3}{2}"]],
    ["a 0; 0 a", ["a = 0"]],
    ["1 2; 0 a^2+1", []],
    ["1 0; 0 a^2-2", ["a = \\pm \\sqrt{2}"]],
    ["1 0; 0 a^2-2a-1", ["a = 1\\pm \\sqrt{2}"]],
    ["1 0; 0 2a^2-2a-1", ["a = \\frac{1\\pm \\sqrt{3}}{2}"]],
    ["1 0; 0 a^3-2", ["a^{3}-2 = 0\\ \\left(a \\approx 1.26\\right)"]],
    ["1 0; 0 (a-1)^2(a+3)", ["a = 1", "a = -3"]],
    ["a 1; 1 1", ["a = 1"]],
    ["1 a; 0 1", []],
  ])("%s", (text, wanted) => {
    const { s, M } = load(text);
    expect(casesOf(s, [M]).list.slice(1).map((c) => c.label)).toEqual(wanted);
  });
  it("irrational values are calculated with, and split when they differ", () => {
    // rank 1 at a²=2 except that the second row is zero only for one factor of (a²-2)(a²-3)
    const { s, M } = load("a^2-2 0; 0 (a^2-2)(a^2-3)");
    const { list } = casesOf(s, [M]);
    const ranks = Object.fromEntries(list.slice(1).map((c) => [c.label, rankOf(c.F, M.map((x) => x.map(c.value)))]));
    expect(ranks).toEqual({ "a = \\pm \\sqrt{2}": 0, "a = \\pm \\sqrt{3}": 1 });
  });
  it("complex numbers find the roots that the reals don't have", () => {
    const { s, M } = load("1 a; -a 1", "C");
    expect(casesOf(s, [M]).list.slice(1).map((c) => c.label).sort()).toEqual(["a = -i", "a = i"]);
    expect(casesOf(...((q) => [q.s, [q.M]] as const)(load("1 a; -a 1"))).list).toHaveLength(1);
  });
  it("values where the matrix isn't defined", () => {
    const { s, M } = load("1/a 1; 1 1");
    const c = casesOf(s, [M]);
    expect([c.list.map((x) => x.label), c.outside.map((x) => x.label)]).toEqual([["a \\ne 1,\\ a \\ne 0", "a = 1"], ["a = 0"]]);
  });
  it("agrees with a calculation at many numbers", () => {
    for (const text of ["a 1 2 1; 1 a 0 a; 2 1 a 3", "1 a a^2 1; 1 2 4 a; 1 3 9 2", "a-1 2 0; 0 a+2 a; 1 a-1 a^2-4", "a a 1; a 1 a; 1 a a"]) {
      const { s, M } = load(text);
      const { list } = casesOf(s, [M]);
      const special = new Map(list.slice(1).map((c) => [c.label, c]));
      const general = rref(s.F, M).pivots.length;
      for (let n = -8; n <= 8; n++) for (const d of [1, 2, 3]) {
        const x = rat(BigInt(n), BigInt(d));
        const N = grid(text).map((row) => row.map((t) => readValue(Q, t, { a: x })));
        const c = special.get(`a = ${Q.tex(x)}`);
        expect(rankOf(Q, N), `${text} at ${Q.tex(x)}`).toBe(c ? rankOf(c.F, M.map((row) => row.map(c.value))) : general);
      }
    }
  });
  it("refuses two letters and a letter in ℤp", () => {
    expect(() => setting("R", ["a", "b"])).toThrow("פרמטרים");
    expect(() => setting("Z5", ["a"])).toThrow();
    expect(() => setting("R", ["i"])).toThrow("מרוכבים");
  });
  it("writes expressions the way they are written by hand", () => {
    const { s } = load("a");
    const t = (x: string) => s.F.tex(s.read(x), true);
    expect(["(a+1)/(2a)", "a^2-1", "1/(a-1)", "-1/(a+2)", "2a/3", "(a^2-1)/(a-1)", "(1-a)/(2a+4)", "a/2+1/2"].map(t)).toEqual([
      r`\frac{a+1}{2a}`, "(a-1)(a+1)", r`\frac{1}{a-1}`, r`-\frac{1}{a+2}`, r`\frac{2a}{3}`, "a+1", r`\frac{-a+1}{2a+4}`, r`\frac{a+1}{2}`,
    ]);
  });
  it("roots", () => {
    const p = (...c: number[]) => c.map((x) => rat(BigInt(x)));
    expect(rootsOf(Q, p(-6, 11, -6, 1)).roots.map((x) => Q.tex(x)).sort()).toEqual(["1", "2", "3"]);
    expect(realRoots(p(-2, 0, 1)).map((x) => x.toFixed(4))).toEqual(["-1.4142", "1.4142"]);
  });
});

describe("determinant, inverse and product", () => {
  it.each(["1 2; 3 4", "2 0 1; 1 3 2; 1 1 1", "0 2 1; 1 3 2; 1 1 1", "1 2 0 1; 0 1 3 0; 2 0 1 1; 1 1 0 2", "a 1 0; 1 a 1; 0 1 a", "0 0; 1 2", "0 1 2; 0 3 4; 0 5 6"])("%s", (text) => {
    const { s, F, M } = load(text);
    const d = F.tex(determinant(F, M), true);
    const byLine = determinantByExpansion(F, M, bestLine(F, M));
    const byRows = determinantByReduction(F, M);
    if (determinant(F, M).n !== 0n) expect(byLine[byLine.length - 1].latex!.endsWith(`= ${d}`), byLine[byLine.length - 1].latex).toBe(true);
    expect(byRows[byRows.length - 1].latex!.endsWith(`= ${d}`)).toBe(true);
    renders({ steps: [...byLine, ...byRows], answers: determinantAnswers(F, M, zerosOf(s, determinant(F, M)), !!s.letter) });
  });
  it("every line of the expansion gives the same value", () => {
    const { F, M } = load("1 -2 3; 0 4 -1; 5 2 2");
    const d = `= ${F.tex(determinant(F, M))}`;
    for (const row of [true, false]) for (const index of [0, 1, 2]) expect(determinantByExpansion(F, M, { row, index }).at(-1)!.latex!.endsWith(d)).toBe(true);
  });
  it.each<[string, Numbers]>([["1 2; 3 4", "R"], ["2 0 1; 1 3 2; 1 1 1", "R"], ["1 2; 2 4", "R"], ["1 i; 2 3", "C"], ["1 2; 3 4", "Z7"], ["a 1; 1 a", "R"], ["0 1; 1 0", "R"], ["1 0; 0 1", "R"]])("inverse of %s over %s", (text, numbers) => {
    const { F, M } = load(text, numbers);
    renders(inverseSteps(F, M));
  });
  it("says that a singular matrix has no inverse", () => expect(inverseSteps(Q, load("1 2; 2 4").M).answers[0].answer).toContain("לא הפיכה"));
  it("product", () => {
    const [A, B] = [load("1 2; 0 1; 3 -1"), load("1 0 2; -1 1 1")];
    const w = productSteps(Q, A.M, B.M);
    expect(w.steps).toHaveLength(10);
    renders(w);
    renders(productSteps(Q, load("1 1; 0 1").M, load("1 2; 0 1").M));
    expect(() => productSteps(Q, A.M, A.M)).toThrow("אי אפשר לכפול");
  });
});

describe("vectors and maps", () => {
  const v = (text: string) => load(text).M;
  const write = (x: readonly El[]) => vectorTex(Q, x);
  it("dependence", () => {
    const w = dependence(Q, v("1 2 3; 2 4 6; 1 0 1"), write);
    expect(w.answers[0].answer).toContain("v_{2} = 2v_{1}");
    renders(w);
    renders(dependence(Q, v("1 0 0; 0 1 0; 0 0 1"), write));
    renders(dependence(Q, v("0 0 0"), write));
    renders(dependence(Q, v("0 0 0; 1 2 3"), write));
  });
  it("membership", () => {
    const vs = v("1 0 1; 0 1 1");
    const inside = membership(Q, vs, v("2 3 5")[0], write, null);
    expect(inside.answers[0].answer).toContain("w = 2v_{1}+3v_{2}");
    renders(inside);
    expect(membership(Q, vs, v("0 0 1")[0], write, null).answers[0].answer).toContain("לא שייך");
    renders(membership(Q, v("1 0; 2 0"), v("3 0")[0], write, null));
    renders(membership(Q, vs, v("0 0 0")[0], write, null));
  });
  it("two subspaces", () => {
    const w = twoSpaces(Q, v("1 0 0; 0 1 0"), v("0 1 0; 0 0 1"), write);
    expect(w.answers[0].answer).toContain("0, 1, 0");
    expect(w.answers[1].answer).toContain("כל המרחב");
    renders(w);
    renders(twoSpaces(Q, v("1 0 0"), v("0 1 0"), write));
    renders(twoSpaces(Q, v("0 0 0"), v("0 1 0"), write));
    renders(twoSpaces(Q, v("1 1 0 1; 0 1 1 0; 1 2 1 1"), v("1 0 1 0; 2 2 2 1"), write));
  });
  it("maps", () => {
    const A = v("1 1 0; 0 0 2");
    const w = mapAnswers(Q, A);
    expect(w.answers.find((x) => x.id === "ker")!.answer).toContain("-1, 1, 0");
    renders(w);
    renders(mapAnswers(Q, v("0 0; 0 0")));
    renders(mapAnswers(Q, identity(Q, 2)));
  });
  it("representing matrix and change of basis", () => {
    const B = v("1 1; 1 -1");
    renders(inBases(Q, v("0 1; 1 0"), B, B));
    expect(inBases(Q, v("0 1; 1 0"), B, B).answers[0].answer).toContain("1 & 0 \\\\ 0 & -1");
    renders(inBases(Q, identity(Q, 2), B, v("1 0; 1 1")));
    expect(() => inBases(Q, identity(Q, 2), v("1 1; 2 2"), B)).toThrow("תלויים");
  });
  it("random systems: the solution solves, over every field", () => {
    let seed = 7;
    const next = () => (seed = (seed * 48271) % 2147483647) % 7;
    for (const numbers of ["R", "C", "Z3", "Z7"] as const) for (let k = 0; k < 60; k++) {
      const s = setting(numbers, []);
      const [m, n] = [1 + (next() % 4), 1 + (next() % 4)];
      const A = Array.from({ length: m }, () => Array.from({ length: n }, () => (numbers === "C" ? s.read(`${next() - 3}+${next()}i`) : s.read(String(next() - 3)))));
      const b = A.map(() => s.read(String(next() - 3)));
      const sol = solve(s.F, A, b);
      if (sol.point) expect(equal(s.F, multiply(s.F, A, sol.point.map((x) => [x])), b.map((x) => [x]))).toBe(true);
      for (const q of sol.kernel) expect(multiply(s.F, A, q.map((x) => [x])).flat().every(s.F.isZero)).toBe(true);
      const last = reduceAll(s.F, A, "canonical").at(-1)?.matrix ?? A;
      expect(equal(s.F, last, rref(s.F, A).R)).toBe(true);
    }
  });
});

describe("what is typed in the panels", () => {
  it("equations become an augmented matrix", () => {
    expect(systemGrid("R", "x + 2y - z = 3\n2x + ay = 1 - z/2")).toEqual({ cells: [["1", "2", "-1", "3"], ["2", "a", "1/2", "1"]], bar: true, names: ["x", "y", "z"] });
    expect(systemGrid("R", r`\begin{cases}x_1-x_3=0\\2x_2=4\end{cases}`).cells).toEqual([["1", "0", "-1", "0"], ["0", "2", "0", "4"]]);
    expect(() => systemGrid("R", "x+y")).toThrow("משוואה");
    expect(() => systemGrid("R", "xy=2")).toThrow("לינארי");
  });
  it("finds a matrix in an equation of the board", () => {
    expect(gridFrom("R", r`A=\begin{pmatrix}1&\frac{3}{4}\\0&-1\end{pmatrix}`)!.cells).toEqual([["1", "3/4"], ["0", "-1"]]);
    expect([r`\begin{pmatrix}1&2\\3&4\end{pmatrix}`, r`\begin{cases}x+y=1\\x-y=2\end{cases}`, "x^2+1", r`f(x)=\frac{1}{x}`, r`\begin{cases}x^2=1\\y=2\end{cases}`].map(holdsMatrix)).toEqual([true, true, false, false, false]);
  });
  it("vectors, polynomials and matrices", () => {
    const poly = readVectors("R", "poly", ["1+x\n(x-1)^2", "ax"], ["v", "w"]);
    expect([poly.dim, poly.sets[0].map(poly.write), poly.write(poly.sets[1][0])]).toEqual([3, ["1+x", "1-2x+x^{2}"], "ax"]);
    expect(readVectors("R", "tuple", ["(1, a+1, 3)\n1 2 3"], ["v"]).sets[0]).toHaveLength(2);
    expect(readVectors("R", "matrix", ["1 2; 3 4"], ["v"]).dim).toBe(4);
    expect(() => readVectors("R", "tuple", ["1, 2\n1, 2, 3"], ["v"])).toThrow("רכיבים");
    expect(() => readVectors("R", "tuple", [" "], ["v"])).toThrow("חסרים");
  });
  it("maps", () => {
    expect(readMap(r`T\left(x,y\right)=\left(x+y,\ 2x-y\right)`)).toEqual({ names: ["x", "y"], parts: ["x+y", "2x-y"] });
    const { s, A } = mapMatrix("R", "T(x,y,z) = (x+ay, 2z)");
    expect(tex(s.F, A)).toBe("1 a 0; 0 0 2");
    expect(() => mapMatrix("R", "T(x,y)=(x+1,y)")).toThrow("לא לינארית");
    expect(() => mapMatrix("R", "T(x,y)=(xy,y)")).toThrow("לינארי");
    expect(() => readMap("x+y")).toThrow("כותבים");
  });
  it("a system in equations", () => expect(systemTex(Q, load("1 -1 2; 0 0 1").M, ["x", "y"])).toContain(r`x-y = 2 \\ 0 = 1`));
});
