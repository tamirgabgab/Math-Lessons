import { describe, expect, it } from "vitest";
import { broken } from "../steps/broken";
import { findInSpace, spaceInLetters, type Given, type SpaceFact } from "./letters";

const g = (kind: SpaceFact, who: string, value = ""): Given => ({ kind, who, value });
const tight = (s: string) => s.replace(/\s|\\quad|\\ |\\left|\\right/g, "");

describe("letters from facts", () => {
  it.each<[string, Given[], string, string]>([
    ["u=(k,2,1); v=(3,k,-10)", [g("perp", "u, v")], "", "k=2"],
    ["u=(2,a,4); v=(b,3,6)", [g("parallel", "u, v")], "", "a=2,b=3"],
    ["A=(1,k,2); B=(3,1,k)", [g("length", "AB", "3")], "", "k=0\\lork=3"],
    ["A=(0,0,0); B=(1,0,1); C=(k,1,0)", [g("angle", "AB, AC", "120")], "", "k=-1"],
    ["A=(a,b,5); l=(1,0,2)+t(2,1,-1)", [g("on", "A, l")], "", "a=-5,b=-3"],
    ["l=(1,0,2)+t(2,1,-1); m=(3,1,k)+s(1,-1,2)", [g("meet", "l, m")], "", "k=1"],
    ["l=(1,2,a)+t(b,1,1); p: 2x-y+z=6", [g("on", "l, p")], "", "a=6,b=0"],
    ["A=(1,k,3); p: 2x-y+2z=5", [g("distance", "A, p", "3")], "k>0", "k=12"],
    ["A=(1,k,0); l=(0,0,0)+t(1,0,1)", [g("distance", "A, l", "3/sqrt(2)")], "k>0", "k=2"],
    ["p: x+ay+2z=3; q: 2x-6y+bz=1", [g("parallel", "p, q")], "", "a=-3,b=4"],
    ["A=(0,0,0); B=(3,0,0); C=(0,2,0); S=(1,1,h)", [g("volume", "ABCS", "4")], "h>0", "h=4"],
    ["A=(1,2,3); B=(3,0,5); M=(x,y,z); p: x+y+z=9; l: AB", [g("on", "M, l"), g("on", "M, p")], "", "x=4,y=-1,z=6"],
  ])("%s", (data, facts, known, answer) => {
    const v = findInSpace(data, facts, known);
    expect(tight(v.answer)).toBe(answer);
    expect(v.verified).toBe(true);
    expect(broken(v)).toEqual([]);
  });
});

describe("the whole solution in letters", () => {
  it.each<[Parameters<typeof spaceInLetters>, string]>([
    [["vectors", "u=(a,0,a); v=(0,a,a)", "u, v", "a>0"], "\\alpha=60^{\\circ}"],
    [["plane", "A=(a,0,0); B=(0,2a,0); C=(0,0,3a)", "ABC", "a>0"], "6x+3y+2z=6a"],
    [["linePlane", "l=(1,0,k)+t(1,1,-2); p: x+y+z=4", "l, p", ""], "k=3:\\ell\\subsetp,k\\ne3:\\ell\\parallelp"],
    [["lines", "l=(1,0,2)+t(2,1,-1); m=(3,1,k)+s(1,-1,2)", "l, m", ""], "k=1:(3,1,1),k\\ne1:\\text{מצטלבים}"],
    [["planes", "p: x+2y-z=k; q: 2x+4y-2z=6", "p, q", ""], "k=3:p=q,k\\ne3:p\\parallelq"],
    [["area", "A=(a,0,0); B=(0,a,0); C=(0,0,a)", "ABC", "a>0"], "S=\\frac{\\sqrt{3}a^{2}}{2}"],
    [["volume", "A=(0,0,0); B=(a,0,0); C=(0,b,0); S=(1,1,h)", "ABCS", "a>0,b>0,h>0"], "V=\\frac{abh}{6}"],
  ])("%j", (ask, answer) => {
    const v = spaceInLetters(...ask);
    expect(tight(v.answer)).toBe(answer);
    expect(v.verified).toBe(true);
    expect(broken(v)).toEqual([]);
  });
});
