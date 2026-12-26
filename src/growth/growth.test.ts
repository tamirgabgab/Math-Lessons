import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { changedRate, measured, twoQuantities, type Form, type Grown, type Rate, type Stages, type Two } from "./combined";

const R = (form: Form, value: string): Rate => ({ form, value });
const valid = (s: Grown) => {
  expect(s.verified).toBe(true);
  expect(JSON.stringify(s)).not.toMatch(/null|NaN|Infinity|undefined/);
  for (const { latex = "", text = "", why = "" } of [...s.steps, { text: s.question }]) for (const m of [latex, ...mathFragments(parseParagraph(`${text} ${why}`))]) if (m) expect(() => latexToSvg(m, { fontSize: 20, color: "#000" }), m).not.toThrow();
  return s;
};
const TWO: Two = { a: "2000", rateA: R("up", "8"), b: "5000", rateB: R("up", "2"), delay: "", times: "" };
const two = (p: Partial<Two>) => twoQuantities({ ...TWO, ...p }, "year");
const STAGES: Stages = { m0: "1000", first: R("up", "5"), t1: "6", second: R("down", "2"), t2: "4", end: "", total: "" };
const stages = (p: Partial<Stages>) => changedRate({ ...STAGES, ...p }, "year");

describe("two quantities", () => {
  it("become equal", () => {
    expect(valid(two({})).found.t).toBeCloseTo(Math.log(2.5) / Math.log(1.08 / 1.02), 10);
    expect(valid(two({ a: "3", rateA: R("double", "1"), b: "12", rateB: R("q", "1") })).found.t).toBeCloseTo(2, 10);
  });
  it("one starts later, and each has its own half-life", () => {
    const t = valid(two({ a: "100", rateA: R("half", "8"), b: "40", rateB: R("half", "20"), delay: "3" })).found.t;
    expect(100 * 0.5 ** (t / 8)).toBeCloseTo(40 * 0.5 ** ((t - 3) / 20), 9);
  });
  it("one is three times the other", () => {
    const t = valid(two({ rateB: R("down", "3"), times: "3" })).found.t;
    expect(2000 * 1.08 ** t).toBeCloseTo(15000 * 0.97 ** t, 5);
  });
  it("knows when it never happens", () => {
    expect(two({ a: "9000" }).steps.some((s) => s.text?.includes("לפני"))).toBe(true);
    expect(() => two({ rateB: R("up", "8") })).toThrow("באותו קצב");
    expect(() => two({ rateB: R("down", "100") })).toThrow("100%");
  });
});

describe("a rate that changes on the way", () => {
  it("finds each one of the numbers", () => {
    const end = valid(stages({})).found.end;
    expect(end).toBeCloseTo(1000 * 1.05 ** 6 * 0.98 ** 4, 8);
    expect(valid(stages({ m0: "", end: String(end) })).found.m0).toBeCloseTo(1000, 6);
    expect(valid(stages({ t1: "", end: String(end) })).found.t1).toBeCloseTo(6, 6);
    expect(valid(stages({ t2: "", end: String(end) })).found.t2).toBeCloseTo(4, 6);
    expect(valid(stages({ first: R("up", ""), end: String(end) })).found.q).toBeCloseTo(1.05, 8);
    expect(valid(stages({ second: R("down", "?"), end: String(end) })).found.q).toBeCloseTo(0.98, 8);
    expect(valid(stages({ t1: "", t2: "", total: "10", end: String(end) })).found.t1).toBeCloseTo(6, 6);
  });
  it("says what is wrong with the data", () => {
    expect(() => stages({ end: "1200" })).toThrow("מה שמחפשים");
    expect(() => stages({ t2: "" })).toThrow("חסרים 2");
    expect(() => stages({ t2: "", end: "2000" })).toThrow("שלילי");
    expect(() => stages({ t1: "", t2: "", total: "10", end: "5000" })).toThrow("לא אפשריים");
    expect(() => stages({ total: "11" })).toThrow("סכום שני הזמנים");
  });
});

describe("two measurements", () => {
  it("give the rate, the start and the time", () => {
    const s = valid(measured({ t1: "2", m1: "800", t2: "5", m2: "500", target: "100" }, "hour"));
    expect(s.found.q ** 3).toBeCloseTo(0.625, 10);
    expect(s.found.m0 * s.found.q ** 2).toBeCloseTo(800, 8);
    expect(s.found.m0 * s.found.q ** s.found.t).toBeCloseTo(100, 8);
    expect(valid(measured({ t1: "0", m1: "3", t2: "4", m2: "48", target: "" }, "hour")).found.q).toBeCloseTo(2, 10);
  });
  it("needs them in order", () => expect(() => measured({ t1: "5", m1: "1", t2: "2", m2: "3", target: "" }, "day")).toThrow("אחרי הראשונה"));
});
