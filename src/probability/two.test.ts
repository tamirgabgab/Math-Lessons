import { describe, expect, it } from "vitest";
import { buildTwo, matching, resultsOf, twoTex, type Experiment, type Outcome } from "./two";

const d6: Experiment = { kind: "d6", values: "" };
const coin: Experiment = { kind: "coin", values: "" };
const outcomes = (a: Experiment, b: Experiment): Outcome[] => resultsOf(a).flatMap((x, i) => resultsOf(b).map((y, j) => ({ i, j, a: x, b: y })));
const count = (typed: string, a = d6, b = d6) => matching(outcomes(a, b), typed).length;

describe("conditions about two experiments", () => {
  it.each([
    ["הסכום 7", 6], ["סכום = 7", 6], ["הסכום גדול מ-9", 6], ["הסכום קטן מ-4", 3], ["הסכום לפחות 10", 6], ["הסכום לכל היותר 3", 3], ["הסכום ≤ 3", 3], ["הסכום בין 3 ל-4", 5], ["הסכום זוגי", 18], ["הסכום אי-זוגי", 18], ["הסכום מתחלק ב-3", 12],
    ["המקסימום 4", 7], ["הגדול 4", 7], ["המינימום 5", 3], ["ההפרש 1", 10], ["המכפלה 12", 4],
    ["הראשון 3", 6], ["השני > 4", 12], ["שניהם זוגיים", 9], ["לפחות אחד 6", 11], ["יצא 6", 11], ["בדיוק אחד 6", 10],
    ["שווים", 6], ["לא שווים", 30], ["שניהם שווים", 6], ["שניהם שונים", 30], ["שניהם לא 6", 25], ["שניהם גדולים מ-4", 4], ["שניהם קטנים מ-3", 4], ["הסכום 7 או הסכום 11", 8], ["הסכום 7 וגם המקסימום 4", 2], ["הסכום 13", 0],
  ])("%s", (typed, n) => expect(count(typed)).toBe(n));
  it("coins, and a spinner with equal results", () => {
    expect([count("לפחות אחד עץ", coin, coin), count("שניהם פלי", coin, coin), count("הראשון עץ וגם השני 6", coin, d6)]).toEqual([3, 1, 1]);
    expect(count("הסכום 2", { kind: "own", values: "1, 1, 2" }, { kind: "own", values: "1,1" })).toBe(4);
  });
  it("says what is wrong", () => {
    expect(() => count("משהו אחר")).toThrow("לא הבנתי");
    expect(() => count("הראשון גדול")).toThrow("לא הבנתי");
    expect(() => count("הסכום מתחלק ב-0")).toThrow("לחלק ב-0");
    expect(() => count("הסכום")).toThrow("לא הבנתי");
    expect(() => count("הסכום 2", coin, d6)).toThrow("מספרים");
    expect(() => buildTwo({ kind: "own", values: "1" }, d6)).toThrow("בין 2 ל-10");
  });
});
it("the board has a cell for every result", () => {
  const cells = buildTwo(coin, d6).flatMap((s) => s.customData?.outcome ?? []) as Outcome[];
  expect(cells).toEqual(outcomes(coin, d6));
});
it("the probability, also with a condition", () => {
  expect(twoTex(36, 6, null, "", "")).toBe("P\\left(A\\right)=\\frac{6}{36}=\\frac{1}{6}");
  expect(twoTex(36, 5, null, "הסכום 6", "")).toBe("P\\left(\\text{הסכום 6}\\right)=\\frac{5}{36}");
  expect(twoTex(36, 2, 6, "", "")).toBe("P\\left(A\\mid B\\right)=\\frac{P\\left(A\\cap B\\right)}{P\\left(B\\right)}=\\frac{\\frac{2}{36}}{\\frac{6}{36}}=\\frac{2}{6}=\\frac{1}{3}");
  expect(twoTex(36, 0, null, "", "")).toBe("P\\left(A\\right)=\\frac{0}{36}=0");
  expect(() => twoTex(36, 0, 0, "", "")).toThrow("התנאי");
});
