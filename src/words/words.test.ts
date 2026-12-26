import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { clock, solveProblem, type Problem, type WordSolution } from "./model";
import { COMMON, TEMPLATES } from "./templates";
import { drawProblem } from "./track";

const valid = (s: WordSolution) => {
  expect(s.verified).toBe(true);
  for (const { latex = "", text = "", why = "" } of s.steps) {
    expect(latex + text + why).not.toMatch(/NaN|undefined|Infinity|ℯ/);
    for (const m of [latex, ...mathFragments(parseParagraph(`${text} ${why}`))]) if (m) expect(() => latexToSvg(m, { fontSize: 20, color: "#000" }), m).not.toThrow();
  }
  return s;
};
/** Rates, times and amounts, worked out by hand from the story of each template. */
const ANSWERS: Record<string, number[][]> = {
  meeting: [[50, 2.5, 125], [70, 2.5, 175]],
  pursuit: [[20, 2.5, 50], [50, 1, 50]],
  faster: [[60, 4, 240], [80, 3, 240]],
  round: [[15, 1.6, 24], [10, 2.4, 24]],
  river: [[12, 2, 24], [8, 3, 24]],
  corner: [[3, 2, 6], [4, 2, 8]],
  parts: [[60, 2, 120], [80, 2, 160]],
  two: [[18, 2, 36], [12, 2, 24]],
  pipes: [[1 / 3, 2, 2 / 3], [1 / 6, 2, 1 / 3]],
  late: [[1 / 12, 6, 0.5], [1 / 8, 4, 0.5]],
  drain: [[1 / 4, 12, 3], [-1 / 6, 12, -2]],
  rate: [[30, 8, 240], [40, 6, 240]],
  discount: [[300, 0.85, 255]],
  updown: [[200, 1.2, 240], [240, 0.8, 192]],
  years: [[5000, 1.1, 5500], [5500, 1.1, 6050]],
  goods: [[100, 0.9, 90], [200, 0.8, 160]],
  sold: [[10, 60, 600], [15, 50, 750]],
  cheaper: [[8, 15, 120], [6, 20, 120]],
  profit: [[60, 40, 2400], [90, 30, 2700], [48, 10, 480]],
  tickets: [[30, 120, 3600], [50, 80, 4000]],
  coffee: [[60, 6, 360], [90, 4, 360], [72, 10, 720]],
  water: [[0.3, 20, 6], [0, 30, 0], [0.12, 50, 6]],
  blend: [[0.1, 8, 0.8], [0.4, 4, 1.6], [0.2, 12, 2.4]],
  strength: [[0.3, 3, 0.9], [0.4, 2, 0.8], [0.34, 5, 1.7]],
  sides: [[8, 6, 48]],
  diagonal: [[12, 5, 60]],
  frame: [[10, 6, 60], [12, 8, 96]],
  square: [[10, 10, 100], [13, 8, 104]],
};
const template = (id: string): Problem => TEMPLATES.find((t) => t.id === id)!;

describe("word problems", () => {
  it.each(TEMPLATES.map((t) => [t.id, t] as const))("solves the template %s", (id, t) => {
    const { values } = valid(solveProblem(t));
    values!.forEach((v, i) => [v.rate, v.time, v.amount].forEach((x, j) => expect(x).toBeCloseTo(ANSWERS[id][i][j], 9)));
  });
  it("rejects a solution that has no meaning, and says why", () => {
    const { steps } = solveProblem(template("river"));
    const out = steps.filter((s) => s.why?.includes("פוסלים"));
    expect(out).toHaveLength(1);
    expect(out[0].why).toContain("המהירות של \"נגד הזרם\"");
  });
  it("uses a full row as an equation", () => {
    const { values } = valid(solveProblem({ ...template("meeting"), rows: [{ name: "רוכב", rate: "x", time: "x-1", amount: "12" }], relations: [] }));
    expect(values).toEqual([{ rate: 4, time: 3, amount: 12 }]);
  });
  it("says what is missing", () => {
    const p = template("pursuit");
    expect(() => solveProblem({ ...p, relations: [""] })).toThrow("חסרה משוואה");
    expect(() => solveProblem({ ...p, relations: ["s1=s2", "t1=t2+1.5"] })).toThrow("משוואה אחת");
    expect(() => solveProblem({ ...p, relations: ["s1=s3"] })).toThrow("אין שורה 3");
    expect(() => solveProblem({ ...p, relations: ["A1=1"] })).toThrow("אין כאן A1");
    expect(() => solveProblem({ ...p, relations: ["s=5"] })).toThrow("לא מוכרת");
    expect(() => solveProblem({ ...p, rows: [{ ...p.rows[0], time: "" }, p.rows[1]] })).toThrow("לפחות שניים");
    expect(() => solveProblem({ ...p, rows: [{ ...p.rows[0], time: "z" }, p.rows[1]] })).toThrow("x ו-y");
    expect(() => solveProblem({ ...template("late"), relations: ["A+A2=1"] })).toThrow("מספר השורה");
  });
  it("reads a concentration as a percent", () => {
    const { values } = valid(solveProblem({ ...template("water"), rows: [{ name: "תמיסה", rate: "30%", time: "20", amount: "" }, ...template("water").rows.slice(1)] }));
    expect(values![1].time).toBeCloseTo(30);
  });
  it("tells when no solution fits", () => {
    const s = solveProblem({ ...template("round"), relations: ["t1+t2=-4"] });
    expect(s.values).toBeNull();
    expect(s.steps[s.steps.length - 1].text).toContain("אין פתרון שמתאים");
  });
  it("reads and writes hours and minutes", () => {
    expect(clock(1.5)).toBe("שעה ו-30 דקות");
    expect(clock(0.75)).toBe("45 דקות");
    expect(clock(2)).toBeNull();
    expect(clock(1 / 7)).toBeNull();
  });
  it("offers equations that can be read", () => {
    for (const [subject, id] of [["motion", "faster"], ["work", "rate"], ["percent", "goods"], ["trade", "tickets"], ["mixture", "blend"], ["area", "square"]] as const) for (const [, relation] of COMMON[subject]) expect(() => solveProblem({ ...template(id), relations: [relation] })).not.toThrow(/לקרוא|לא מוכרת|אין כאן/);
  });
  it("draws every kind of track without giving the answer away", () => {
    for (const t of TEMPLATES) {
      const all = JSON.stringify(drawProblem(t));
      expect(all).not.toMatch(/NaN|[\[,]null/);
      for (const row of t.rows) expect(all).toContain(row.name);
    }
    for (const drawing of ["toward", "same", "back", "corner", "chain", "job", "percent", "trade", "jars", "rects"] as const) for (const n of [1, 2, 3, 4]) expect(JSON.stringify(drawProblem({ ...template("meeting"), drawing, rows: Array.from({ length: n }, () => template("meeting").rows[0]) }))).not.toMatch(/NaN|[\[,]null/);
  });
});
