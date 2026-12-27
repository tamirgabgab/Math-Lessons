import { describe, expect, it } from "vitest";
import { parseExpr } from "../investigate/expr";
import { tex } from "../steps/common";
import { exactly } from "../study/exactly";
import { solveArea, type AreaAsk } from "./area";
import { solveTangent, type TangentAsk } from "./tangent";

const r = String.raw;
const tangent = (ask: Partial<TangentAsk>) => solveTangent({ kind: "at", f: "x^2", x0: "1", slope: "0", p: "0", q: "0", line: "", normal: false, ...ask });
const area = (ask: Partial<AreaAsk>) => solveArea({ kind: "graphs", f: "x^2", g: "2x", from: "", to: "", x0: "1", ...ask });

describe("tangents", () => {
  it.each<[Partial<TangentAsk>, string]>([
    [{ f: "f(x)=x^3-3x", x0: "2", normal: true }, r`y=9 x-16,\quad y=-\frac{1}{9} x+\frac{20}{9}`],
    [{ f: r`f(x)=\ln x`, x0: "2" }, r`y=\frac{1}{2} x+\ln 2-1`],
    [{ f: r`f(x)=e^{2x}`, x0: "ln(2)" }, r`y=8 x+4-8 \ln 2`],
    [{ f: r`f(x)=\sin x`, x0: "π/3" }, r`y=\frac{1}{2} x+\frac{\sqrt{3}}{2}-\frac{\pi}{6}`],
    [{ kind: "slope", f: "f(x)=x^3-3x^2", slope: "9" }, r`y=9 x+5,\quad y=9 x-27`],
    [{ kind: "slope", f: "f(x)=x^2+1", slope: "0" }, "y=1"],
    [{ kind: "outer", f: "f(x)=x^2", p: "1", q: "-3" }, r`y=-2 x-1,\quad y=6 x-9`],
    [{ kind: "outer", f: "f(x)=x^2", p: "0", q: "3" }, "אין משיק כזה"],
    [{ kind: "outer", f: "f(x)=x^3", p: "1", q: "1" }, r`y=\frac{3}{4} x+\frac{1}{4},\quad y=3 x-2`],
    [{ kind: "letters", f: "f(x)=ax^2+bx", x0: "1", line: "y=5x-3" }, r`a=3,\ b=-1`],
    [{ kind: "letters", f: "f(x)=ae^{bx}", x0: "0", line: "y=6x+2" }, r`a=2,\ b=3`],
    [{ kind: "touch", f: "f(x)=x^2+1", line: "y=kx" }, r`k=-2\ \lor\ k=2`],
    [{ kind: "touch", f: r`f(x)=\ln x`, line: "y=kx" }, r`k=\frac{1}{e}`],
    [{ kind: "touch", f: "f(x)=x^2+ax+4", line: "y=2x" }, r`a=-2\ \lor\ a=6`],
    [{ kind: "extremum", f: "f(x)=x^3+ax^2+bx", p: "1", q: "4" }, r`a=-6,\ b=9`],
  ])("%o", (ask, answer) => {
    const s = tangent(ask);
    expect([s.answer, s.verified]).toEqual([answer, true]);
    expect(s.sketch.length).toBeGreaterThan(5);
  });

  it("says what is missing", () => {
    expect(() => tangent({ f: r`f(x)=\frac{1}{x}`, x0: "0" })).toThrow("לא מוגדרת");
    expect(() => tangent({ f: "f(x)=ax^2" })).toThrow("פרמטר");
    expect(() => tangent({ kind: "letters", f: "f(x)=x^2", line: "y=2x" })).toThrow("אין בפונקציה פרמטר");
    // the derivative is zero, and the sign stays
    expect(tangent({ kind: "extremum", f: "f(x)=x^3+a", p: "0", q: "1" }).answer).toBe("אין ערך מתאים");
  });
});

describe("areas", () => {
  it.each<[Partial<AreaAsk>, string]>([
    [{}, r`\frac{4}{3}`],
    [{ f: "x^3", g: "x" }, r`\frac{1}{2}`],
    [{ f: r`f(x)=\frac{1}{x}`, g: "x", from: "1", to: "3" }, r`4-\ln 3`],
    [{ f: "f(x)=e^x", g: "1", to: "2" }, "e^{2}-3"],
    [{ kind: "axis", f: "x^2-4x+3", from: "0", to: "3" }, r`\frac{8}{3}`],
    [{ kind: "axis", f: r`f(x)=\sin x`, from: "0", to: "2π" }, "4"],
    [{ kind: "tangent", f: "x^3-3x" }, r`\frac{27}{4}`],
    [{ kind: "tangentX", f: "x^2", x0: "2" }, r`\frac{2}{3}`],
    [{ kind: "tangentX", f: r`f(x)=\sqrt{x}`, x0: "4" }, r`\frac{8}{3}`],
    [{ kind: "tangentX", f: r`f(x)=\ln x`, x0: "e" }, r`\frac{e}{2}-1`],
    [{ kind: "tangentY", f: "f(x)=e^x" }, r`\frac{e}{2}-1`],
    [{ kind: "tangentY", f: r`f(x)=x^2+\left|x-1\right|`, x0: "2" }, r`\frac{11}{3}`],
  ])("%o", (ask, answer) => {
    const s = area(ask);
    expect([s.answer, s.verified]).toEqual([answer, true]);
    // every part is shaded in the graph too
    expect(s.seed.expressions.some((e) => /le y/.test(e.latex))).toBe(true);
  });

  it("refuses an area that isn't closed", () => {
    expect(() => area({ g: "x-5" })).toThrow("לא סגור");
    expect(() => area({ kind: "axis", f: r`f(x)=\frac{1}{x}`, from: "-1", to: "1" })).toThrow("לא מוגדרת");
    expect(() => area({ kind: "axis", f: r`f(x)=\frac{1}{x}`, from: "0", to: "1" })).toThrow("אינסופי");
    expect(area({ kind: "axis", f: r`f(x)=\frac{1}{\sqrt{x}}`, from: "0", to: "4" })).toMatchObject({ answer: "4", verified: true });
    expect(() => area({ kind: "axis", f: r`f(x)=\sin x` })).toThrow("גבולות");
    expect(() => area({ kind: "tangent", f: "x^2" })).toThrow("לא חותך");
  });
});

it("writes a number by the numbers of the exercise", () => {
  const write = (v: number, ...hints: string[]) => { const e = exactly(v, hints.map(parseExpr)); return e && tex(e); };
  expect(write(Math.log(2) - 1, "ln(2)")).toBe(r`\ln 2-1`);
  expect(write(Math.E / 2 - 1, "ℯ")).toBe(r`\frac{e}{2}-1`);
  expect(write(Math.log(6) / 2, "ln(6)")).toContain("ln");
  expect(write(1.23456789, "ln(2)")).toBeNull();
});
