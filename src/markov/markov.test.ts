import { describe, expect, it } from "vitest";
import { Q, rat, toNumber } from "../linalg/field";
import { SIMS } from "../sim";
import type { SimState } from "../sim/types";
import { lawOf } from "../sim/markov";
import { solverFor } from "../steps/read";
import { afterSteps, classify, pathChance, stationary, transition } from "./answers";
import { classesOf, distribution, looksLikeChain, powerOf, readChain, stateOf, stationaryOf } from "./chain";
import { chainPicture, layoutOf } from "./picture";
import { choose, freeWalk, graphWalk, segmentWalk } from "./walk";

const cells = (s: string) => s.split(";").map((r) => r.trim().split(/\s+/));
const chain = (s: string, names = "") => readChain(cells(s), names);
const text = (v: readonly { n: bigint; d: bigint }[] | null) => v?.map((x) => Q.tex(x as never).replace(/\\frac\{(\d+)\}\{(\d+)\}/, "$1/$2")).join(" ");
const weather = chain("0.8 0.2; 0.4 0.6", "שמש, גשם");
const three = chain("1/2 1/3 1/6; 1/4 1/2 1/4; 1/3 1/3 1/3");
const ruin = chain("1 0 0 0; 1/2 0 1/2 0; 0 1/2 0 1/2; 0 0 0 1");

describe("reading a chain", () => {
  it("refuses what isn't a matrix of transitions", () => {
    expect(() => chain("0.5 0.6; 1 0")).toThrow("שורה 1: הסכום הוא 1.1 ולא 1");
    expect(() => chain("1 0; 3/2 -1/2")).toThrow("שלילית");
    expect(() => chain("1 0 0; 0 1 0")).toThrow("ריבועית");
    expect(() => chain("1 0; 0 1", "א, ב, ג")).toThrow("2 מצבים ו-3 שמות");
    expect(() => chain("1 0; 0 1", "א, א")).toThrow("אותו שם");
    expect(() => stateOf(weather, "שלג")).toThrow("אין מצב בשם");
  });
  it("opens the tool from a matrix on the board, but not from every matrix", () => {
    expect(solverFor(String.raw`P=\begin{pmatrix}0.8&0.2\\0.4&0.6\end{pmatrix}`)).toBe("markov");
    expect(solverFor(String.raw`\begin{pmatrix}\frac{1}{2}&\frac{1}{2}\\1&0\end{pmatrix}`)).toBe("markov");
    expect(solverFor(String.raw`\begin{pmatrix}1&2\\3&4\end{pmatrix}`)).toBe("rowreduce");
    expect(looksLikeChain(cells("1 0; 0 1"))).toBe(false);
    expect(looksLikeChain(cells("a 1-a; 1 0"))).toBe(false);
  });
});

describe("n steps", () => {
  it("moves the distribution", () => {
    const a = afterSteps(weather, distribution(["1", "0"], ""), 3);
    expect(a.verified).toBe(true);
    expect(a.steps.at(-1)!.latex).toContain("(0.688, 0.312");
    expect(a.question).toContain("במצב $\\text{שמש}$");
    expect(() => afterSteps(weather, [Q.one], 3)).toThrow("2 מספרים");
    expect(() => afterSteps(weather, [Q.one, Q.zero], 0)).toThrow("מ-1 עד 200");
    // long fractions are rounded, and said to be
    expect(afterSteps(three, [Q.one, Q.zero, Q.zero], 9).steps.at(-1)!.latex).toContain("\\approx");
  });
  it("finds a transition by powers of the matrix", () => {
    expect(Q.tex(transition(weather, 0, 1, 2).value)).toBe("\\frac{7}{25}");
    const a = transition(chain("1/2 1/2 0; 1/4 1/2 1/4; 0 1/2 1/2"), 0, 2, 5);
    expect(a.value).toEqual(rat(15n, 64n));
    expect(a.verified).toBe(true);
    expect(a.steps.some((s) => s.latex?.startsWith("P^{5}=P^{4}\\cdot P"))).toBe(true);
    expect(transition(three, 1, 2, 1).value).toEqual(rat(1n, 4n));
  });
  it("multiplies along a path", () => {
    expect(toNumber(pathChance(weather, null, [0, 0, 1, 1]).value)).toBeCloseTo(0.096, 12);
    const impossible = pathChance(ruin, null, [1, 3]);
    expect(impossible.value.n).toBe(0n);
    expect(impossible.steps.at(-1)!.text).toContain("בלתי אפשרי");
    expect(pathChance(ruin, distribution(["0", "1/2", "1/2", "0"], ""), [1, 0]).value).toEqual(rat(1n, 4n));
  });
});

describe("the stationary distribution", () => {
  it.each([
    ["0.8 0.2; 0.4 0.6", "2/3 1/3"],
    ["1/2 1/3 1/6; 1/4 1/2 1/4; 1/3 1/3 1/3", "9/25 2/5 6/25"],
    ["0 1 0; 0 0 1; 1 0 0", "1/3 1/3 1/3"],
    ["1/2 1/2 0 0; 1/4 1/4 1/2 0; 0 0 1/2 1/2; 0 0 1/4 3/4", "0 0 1/3 2/3"],
    // the state that is left is not the last one
    ["1/2 1/2 0; 1 0 0; 1/3 1/3 1/3", "2/3 1/3 0"],
    ["1 0; 1/2 1/2", "1 0"],
  ])("solves %s", (P, pi) => {
    const a = stationary(chain(P));
    expect(text(a.pi)).toBe(pi);
    expect(a.verified).toBe(true);
  });
  it("agrees with the balance of neighbours", () => {
    const c = chain("1/2 1/2 0; 1/4 1/2 1/4; 0 1/2 1/2");
    expect(text(stationary(c, "balance").pi)).toBe(text(stationary(c).pi));
    expect(() => stationary(three, "balance")).toThrow("שכנים");
  });
  it("says when it isn't unique, and when it isn't a limit", () => {
    const a = stationary(ruin);
    expect(a.pi).toBeNull();
    expect(a.steps[0].text).toContain("לא יחידה");
    const words = (P: string) => stationary(chain(P)).steps.map((s) => s.text ?? "").join(" ");
    expect(words("0 1; 1 0")).toContain("לא מתכנסת");
    expect(words("0.8 0.2; 0.4 0.6")).toContain("ההתפלגות הגבולית");
  });
  it("is where the powers go", () => {
    const far = powerOf(three.P, 40)[2].map(toNumber);
    stationaryOf(three.P, [0, 1, 2]).forEach((x, i) => expect(far[i]).toBeCloseTo(toNumber(x), 10));
  });
});

describe("the classes", () => {
  it("finds classes, closed ones and periods", () => {
    const [a, b, c] = classesOf(ruin.P);
    expect([a.states, b.states, c.states]).toEqual([[0], [1, 2], [3]]);
    expect([a.exit, b.exit === null, c.exit]).toEqual([null, false, null]);
    expect(b.period).toBe(2);
    // two cycles, of 2 and of 3
    expect(classesOf(chain("0 1 0; 1/2 0 1/2; 1 0 0").P)[0].period).toBe(1);
    expect(classesOf(chain("0 1/2 0 1/2; 1/2 0 1/2 0; 0 1/2 0 1/2; 1/2 0 1/2 0").P)[0].period).toBe(2);
    // a state that is never visited again
    expect(classesOf(chain("0 1; 0 1").P)[0].period).toBe(0);
  });
  it("writes them", () => {
    const a = classify(ruin);
    const words = a.steps.map((s) => s.text ?? "").join(" ");
    expect(a.verified).toBe(true);
    expect(words).toContain("מצב סופג");
    expect(words).toContain("חולפים");
    expect(classify(three).steps.at(-1)!.text).toContain("ארגודית");
    expect(classify(chain("0 1; 0 1")).steps.map((s) => s.text ?? "").join()).toContain("המחזור לא מוגדר");
  });
});

describe("random walks", () => {
  it("on the whole numbers", () => {
    expect(choose(10, 3)).toBe(120n);
    expect(freeWalk("1/2", "6", "2")).toMatchObject({ value: rat(15n, 64n), verified: true });
    expect(freeWalk("2/3", "5", "2").value.n).toBe(0n);
    expect(freeWalk("1/2", "4", "8").steps[1].text).toContain("אי אפשר להגיע");
    const last = (p: string) => freeWalk(p, "4", "0").steps.at(-1)!.text;
    expect(last("1/2")).toContain("נשנה");
    expect(last("0.3")).toContain("-\\infty");
    expect(freeWalk("0.35", "120", "-30").verified).toBe(true);
    expect(() => freeWalk("1", "4", "0")).toThrow("בין 0 ל-1");
  });
  it("between walls", () => {
    expect(text(segmentWalk("1/3", "3", "back").pi)).toBe("2/7 3/7 3/14 1/14");
    expect(text(segmentWalk("1/2", "4", "stay").pi)).toBe("1/5 1/5 1/5 1/5 1/5");
    for (const wall of ["back", "stay"] as const) for (const n of ["1", "2", "6"]) expect(segmentWalk("0.4", n, wall).verified).toBe(true);
  });
  it("on a graph", () => {
    expect(text(graphWalk("1-2, 2-3, 3-1, 3-4").pi)).toBe("1/4 1/4 3/8 1/8");
    expect(graphWalk("A-B, B-C, C-D, D-A").steps.at(-1)!.text).toContain("דו-צדדי");
    expect(() => graphWalk("1-2, 3-4")).toThrow("לא קשיר");
    expect(() => graphWalk("1-2, 2-1")).toThrow("פעמיים");
    expect(() => graphWalk("1-1")).toThrow("שונים");
  });
});

describe("the pictures", () => {
  it("has an arrow for every transition, outside the states", () => {
    for (const c of [weather, three, ruin, chain("0 1 0; 0 0 1; 1 0 0")]) {
      const { edges, nodes, r } = layoutOf(c, { x: 0, y: 0, w: 460, h: 430 });
      expect(edges).toHaveLength(c.P.flat().filter((x) => x.n).length);
      for (const e of edges) for (const [x, y] of nodes) expect(Math.hypot(e.label[0] - x, e.label[1] - y)).toBeGreaterThan(r + 5);
      expect(JSON.stringify(chainPicture(c))).not.toMatch(/null|NaN/);
    }
  });
  it("simulates every example, in both ways", () => {
    const sim = SIMS.markov;
    const list = sim.controls(sim.initial)[0];
    if (list.kind !== "choice") throw new Error("no examples");
    for (const [i] of list.options) for (const mode of ["walk", "law"]) for (const count of [0, 3.5, 24]) {
      const s: SimState = { ...list.set(i), mode, count };
      const view = sim.draw(s, () => true);
      expect(view.svg).not.toMatch(/NaN|undefined/);
      expect(view.facts).toHaveLength(2);
      expect(lawOf(s as never, 24).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    }
  });
  it("spends its time as the stationary distribution says", () => {
    const sim = SIMS.markov;
    let s: SimState = { ...sim.initial, count: 0 };
    for (let k = 0, done = false; k < 5000 && !done; k++) ({ state: s, done } = sim.step(s, 0.05));
    expect(s.count).toBe(2000);
    expect(sim.press!({ ...sim.initial }, 5, 5)).toBeNull();
  });
  it("keeps the random walks near their expectation", () => {
    const view = SIMS.walk.draw({ ...SIMS.walk.initial, p: 0.6, n: 100 }, () => true);
    expect(view.facts[0].value).toContain("20");
    expect(view.svg).not.toMatch(/NaN|undefined/);
  });
});
