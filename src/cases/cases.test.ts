import { describe, expect, it } from "vitest";
import { casesOf, joinCases } from "./cases";

const r = String.raw;
const flat = (s: string | null) => s && s.replace(/\\left|\\right|[\s{}]/g, "");
const split = (latex: string) => casesOf(latex)?.map(({ when, line }) => (when === null ? flat(line) : `${flat(when)}: ${flat(line)}`)) ?? null;
const join = (...columns: [string | null, string][]) => {
  const out = joinCases(columns.map(([when, last]) => ({ when, last })));
  return "open" in out ? out : { line: out.line, dropped: out.dropped.map((d) => d.answer) };
};

describe("an equation in cases", () => {
  it("a product that is zero", () => {
    expect(split("(x-2)(x+3)=0")).toEqual(["x-2=0", "x+3=0"]);
    expect(split("0=2x(x-1)^2")).toEqual(["x=0", "x-1=0"]);
    expect(split("x(x-1)(x+1)=0")).toEqual(["x=0", "x-1=0", "x+1=0"]);
    expect(split("a(x-2)=0")).toEqual(["a=0", "x-2=0"]);
    expect(split(r`e^x(x^2-4)=0`)).toEqual(["e^x=0", "x^2-4=0"]);
  });
  it("an even power", () => {
    expect(split("x^2=9")).toEqual(["x=3", "x=-3"]);
    expect(split("(x-1)^2=5")).toEqual([r`x-1=\sqrt5`, r`x-1=-\sqrt5`]);
    expect(split("(x-1)^2=(2x+3)^2")).toEqual(["x-1=2x+3", "x-1=-(2x+3)"]);
    expect(split("x^4=16")).toEqual(["x=2", "x=-2"]);
  });
  it("an absolute value alone", () => {
    expect(split("|x-1|=3")).toEqual(["x-1=3", "x-1=-3"]);
    expect(split(r`\left|2x+1\right|=|x|`)).toEqual(["2x+1=x", "2x+1=-x"]);
    expect(split("|x-1|>3")).toEqual(["x-1>3", "x-1<-3"]);
    expect(split(r`|x-1|\ge 3`)).toEqual([r`x-1\ge3`, r`x-1\le-3`]);
  });
  it("an absolute value with the letter outside: by the sign of what is in it", () => {
    expect(split("|x-1|=2x")).toEqual([r`x\ge1: x-1=2x`, "x<1: -(x-1)=2x"]);
    expect(split("|3-x|+x=5")).toEqual([r`x\le3: 3-x+x=5`, "x>3: -(3-x)+x=5"]);
    expect(split("|x-1|<3")).toEqual([r`x\ge1: x-1<3`, "x<1: -(x-1)<3"]);
    expect(split("|x-1|+|x+2|=5")).toEqual(["x<-2: -(x-1)-(x+2)=5", r`-2\lex<1: -(x-1)+x+2=5`, r`x\ge1: x-1+x+2=5`]);
    expect(split("|x^2-4|=3x")).toEqual([r`x\le-2\textאוx\ge2: x^2-4=3x`, "-2<x<2: -(x^2-4)=3x"]);
  });
  it("leaves alone what has only one way", () => {
    for (const latex of ["x-2=0", "(x-2)^2=0", "x^2=-4", "|x-1|=-3", "|x|=0", "x^2-5x+6=0", "(x-2)(x+3)=4", "(x-2)(x+3)>0", "x^3=8", "|x-1|", r`\int x\,dx=0`, "y=2x"]) expect(casesOf(latex), latex).toBeNull();
  });
  it("the sign of a fraction changes where its denominator is zero too", () => {
    expect(casesOf(r`\left|\frac{x-1}{x+2}\right|=x`)!.map((c) => c.when)).toEqual([r`x<-2\text{ או }x\ge 1`, "-2<x<1"]);
  });
});

const lineOf = (...columns: [string | null, string][]) => { const out = join(...columns); return "line" in out ? out.line : null; };

describe("the answers of the cases together", () => {
  it("one line with או", () => {
    expect(join([null, "x=4"], [null, "x=-2"])).toEqual({ line: r`x=4\text{ או }x=-2`, dropped: [] });
    expect(lineOf([null, r`x=1+\sqrt{5}`], [null, r`x=1-\sqrt{5}`])).toBe(r`x=1+\sqrt{5}\text{ או }x=1-\sqrt{5}`);
    expect(lineOf([null, "x=2"], [null, "x_1=2,\\ x_2=3"])).toBe(r`x=2\text{ או }x=3`);
    expect(lineOf([null, r`x=3\text{ או }x=-3`], [null, r`x=1\text{ או }x=-1`])).toBe(r`x=3\text{ או }x=-3\text{ או }x=1\text{ או }x=-1`);
  });
  it("an answer that isn't in its case is dropped", () => {
    expect(join([r`x\ge 1`, "x=-1"], ["x<1", r`x=\frac{1}{3}`])).toEqual({ line: r`x=\frac{1}{3}`, dropped: ["x=-1"] });
    expect(join([r`x\ge 1`, "x=1"], ["x<1", "x=1"])).toEqual({ line: "x=1", dropped: ["x=1"] });
    expect(join([r`x\ge 1`, "x=0"], ["x<1", "0=3"])).toEqual({ line: r`\text{אין פתרון}`, dropped: ["x=0"] });
    expect(join([r`x\le -2\text{ או }x\ge 2`, r`x=4,\ x=-1`], ["-2<x<2", r`x=1,\ x=-4`])).toEqual({ line: r`x=4\text{ או }x=1`, dropped: ["x=-1", "x=-4"] });
  });
  it("ranges are cut to their case and put together", () => {
    expect(join([r`x\ge 1`, "x<4"], ["x<1", "x>-2"])).toEqual({ line: "-2<x<4", dropped: [] });
    expect(lineOf([null, "x>4"], [null, "x<-2"])).toBe(r`x<-2\text{ או }x>4`);
    expect(lineOf([r`x\ge 1`, "0=0"], ["x<1", "x=1"])).toBe(r`x\ge 1`);
    expect(lineOf([r`x\ge 1`, "x<0"], ["x<1", "x>2"])).toBe(r`\text{אין פתרון}`);
  });
  it("ordinary answers beside a range", () => {
    expect(lineOf([null, "x>4"], [null, r`x=2,\ x=3`])).toBe(r`x=2\text{ או }x=3\text{ או }x>4`);
    expect(join([r`x\ge 1`, "0=0"], ["x<1", r`x=0,\ x=5`])).toEqual({ line: r`x=0\text{ או }x\ge 1`, dropped: ["x=5"] });
    expect(lineOf([null, "x>4"], [null, r`x=1\pm\sqrt{2}`])).toContain(r`\text{ או }x>4`);
  });
  it("says which case isn't finished", () => {
    expect(join([null, "x=4"], [null, "x-1=-3"])).toEqual({ open: 1 });
    expect(join([null, "x^2<4"], [null, "x=3"])).toEqual({ open: 0 });
    expect(join([null, "2x>4"], [null, "x=3"])).toEqual({ open: 0 });
  });
});
