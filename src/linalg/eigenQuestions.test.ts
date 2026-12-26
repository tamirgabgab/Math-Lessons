import { describe, expect, it } from "vitest";
import { broken } from "../steps/broken";
import type { Worked } from "./answers";
import { setting, type El, type Numbers } from "./cases";
import { build, cayley, fromTrace, minimal, onVector, powerMethod, related, similar, valueWithParameter, vectorQuestion } from "./eigenQuestions";
import { Q, rat, type Rat } from "./field";
import { vectorTex } from "./matrix";

const rows = (t: string) => t.split(";").map((l) => l.trim().split(/\s+/));
const load = (t: string, numbers: Numbers = "R", more: string[] = []) => {
  const cells = rows(t);
  const s = setting(numbers, [...cells.flat(), ...more]);
  return { s, F: s.F, A: cells.map((row) => row.map(s.read)) as El[][], v: more.map(s.read) as El[] };
};
const good = (w: Worked) => {
  expect(broken({ steps: w.steps })).toEqual([]);
  for (const a of w.answers) {
    expect(broken({ steps: [], answer: a.answer, question: a.question }), a.id).toEqual([]);
    expect(a.answer + (a.question ?? "")).not.toMatch(/undefined|NaN|\[object/);
    expect(a.verified, a.id).not.toBe(false);
  }
  return Object.fromEntries(w.answers.map((a) => [a.id, a.answer.replace(/\\left(?=[(])|\\right(?=[)])|\\ |\s/g, "")]));
};
const q = (n: number) => rat(BigInt(n));

describe("questions about eigenvalues", () => {
  it("other matrices made of A", () => {
    const a = good(related("R", load("4 1; 2 3").A, "A^2, A^{-1}, A+3I, A^2-3A+I"));
    expect(a.g0).toContain("$4,25$");
    expect(a.g1).toContain(String.raw`\frac{1}{2},\frac{1}{5}`);
    expect(a.g2).toContain("$5,8$");
    expect(a.g3).toContain("$-1,11$");
    expect(good(related("R", load("1 2; 2 4").A, "A^{-1}")).g0).toContain("לאקיימת");
    good(related("R", load("1 1; 1 0").A, "A^3, A^{-1}"));
    good(related("C", load("0 -1; 1 0", "C").A, "A^2, 2A-I"));
  });
  it("a parameter", () => {
    const one = load("k 2; 3 4", "R");
    expect(good(valueWithParameter(one.s, one.A, one.s.read("1"))).k).toContain("k=3");
    const two = load("1 k; k 1", "R");
    expect(good(valueWithParameter(two.s, two.A, two.s.read("3"))).k).toMatch(/k=-2.*k=2|k=2.*k=-2/);
    const v = load("1 k; 2 3", "R", ["1", "2"]);
    expect(good(vectorQuestion(v.s, v.A, v.v)).vector).toContain("k=\\frac{3}{2}");
    const plain = load("4 1; 2 3", "R", ["1", "1"]);
    expect(good(vectorQuestion(plain.s, plain.A, plain.v)).vector).toContain("כן");
    const no = load("4 1; 2 3", "R", ["1", "2"]);
    expect(good(vectorQuestion(no.s, no.A, no.v)).vector).toContain("לא");
  });
  it("Cayley–Hamilton", () => {
    for (const [t, n] of [["4 1; 2 3", 5], ["2 0 0; 1 2 -1; 1 0 1", 12], ["1 2; 2 4", 3]] as const) good(cayley(Q, load(t).A, n));
    good(cayley(setting("Z5", []).F, load("1 2; 3 3", "Z5").A, 4));
  });
  it("a matrix from its eigenvectors", () => {
    const a = good(build(Q, [q(2), q(5)], [[q(1), q(-2)], [q(1), q(1)]], (v) => vectorTex(Q, v)));
    expect(a.A).toContain("4&1");
    expect(() => build(Q, [q(2), q(5)], [[q(1), q(2)], [q(2), q(4)]], (v) => vectorTex(Q, v))).toThrow("תלויים");
  });
  it("the minimal polynomial", () => {
    const of = (t: string, numbers: Numbers = "R") => good(minimal(setting(numbers, []).F, load(t, numbers).A)).minimal;
    expect(of("2 0 0; 0 2 0; 0 0 3")).toBe("$m_A(x)=(x-2)(x-3)$");
    expect(of("2 1 0; 0 2 0; 0 0 2")).toBe("$m_A(x)=(x-2)^{2}$");
    expect(of("0 -1 0; 1 0 0; 0 0 1")).toContain("x^{2}+1");
    expect(of("1 1; 1 0")).toContain("sqrt{5}");
  });
  it("similar matrices", () => {
    const of = (a: string, b: string) => good(similar(Q, load(a).A, load(b).A));
    expect(of("4 1; 2 3", "2 0; 0 5").similar).toContain("דומות");
    expect(of("4 1; 2 3", "2 0; 0 5").P).toBeTruthy();
    expect(of("2 1; 0 2", "2 0; 0 2").similar).toContain("לאדומות");
    expect(of("1 2; 3 4", "1 2; 3 5").similar).toContain("העקבותשונות");
    expect(of("2 1; 0 2", "3 1; -1 1").P).toBeTruthy();
    expect(of("0 -1; 1 0", "1 -2; 1 -1").similar).toContain("דומות:");
    // the same multiplicities, other blocks
    expect(of("0 1 0 0; 0 0 0 0; 0 0 0 1; 0 0 0 0", "0 1 0 0; 0 0 1 0; 0 0 0 0; 0 0 0 0").similar).toContain("צורותז'ורדןשונות");
  });
  it("powers on a vector", () => {
    const { A } = load("4 1; 2 3");
    good(onVector(Q, A, [q(3), q(0)], 10));
    good(onVector(Q, load("1 1; 1 0").A, [q(1), q(0)], 10));
    const m = [["9/10", "2/10"], ["1/10", "8/10"]].map((row) => row.map((x) => load(x).A[0][0]));
    expect(good(onVector(Q, m, [q(1), q(0)], null)).limit).toContain("(2,1)");
  });
  it("from the trace and the determinant", () => {
    expect(good(fromTrace(null, q(7), q(10))).values).toBe("$5,2$");
    expect(good(fromTrace(q(1), q(6), q(6))).values).toBe("$1,3,2$");
    expect(good(fromTrace(null, q(1), q(-1))).values).toContain("sqrt{5}");
    expect(good(fromTrace(null, q(2), q(2))).values).toContain("1+i");
    expect(good(fromTrace(null, q(4), q(4))).diagonal).toContain("איאפשר");
  });
  it("the power method", () => {
    const of = (t: string, v: number[]) => good(powerMethod(load(t).A as Rat[][], v.map(q), 8));
    expect(of("4 1; 2 3", [1, 0]).value).toMatch(/4\.99|5\.0|\\approx5/);
    expect(of("0 1; 1 0", [1, 0]).exact).toContain("איןערךעצמי");
    expect(of("2 1 0; 1 2 1; 0 1 2", [1, 0, 0]).exact).toContain("sqrt{2}");
  });
});
