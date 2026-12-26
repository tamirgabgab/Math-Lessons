import { expect, it } from "vitest";
import { broken } from "../steps/broken";
import { LETTER_SITUATIONS, letterFunction, letterSituation } from "./letters";

const none = { known: "", best: "", at: "" };
const tight = (s: string) => s.replace(/\s|\\quad|\\ /g, "");

it("solves every shape with letters", () => {
  for (const s of LETTER_SITUATIONS) {
    const v = letterSituation(s.id, s.params.map((p) => p[1]), none);
    expect(v.verified, s.id).toBe(true);
    expect(broken(v), s.id).toEqual([]);
  }
});

const list: [string, () => ReturnType<typeof letterFunction>, string][] = [
  ["a fence", () => letterSituation("fence", ["a"], none), "x=\\frac{a}{4},S=\\frac{a^{2}}{8}"],
  ["a cone", () => letterSituation("cone", ["R", "h"], none), "x=\\frac{2R}{3},V=\\frac{4\\piR^{2}h}{27}"],
  ["a box from its best volume", () => letterSituation("box", ["a", "a"], { ...none, best: "16" }), "a=6"],
  ["a triangle, two letters", () => letterSituation("triangle", ["a", "b"], { ...none, best: "12", at: "3" }), "a=6,b=8"],
  ["a parabola", () => letterSituation("parabola", ["a"], { ...none, best: "32" }), "a=12"],
  ["a typed function", () => letterFunction({ f: "f(x)=x(a-x)^2", from: "0", to: "a", goal: "max" }, { ...none, known: "a>0" }), "x=\\frac{a}{3},f=\\frac{4a^{3}}{27}"],
  ["two letters from the point and the value", () => letterFunction({ f: "f(x)=axe^{-bx}", from: "", to: "", goal: "max" }, { known: "a>0,b>0", best: "2/e", at: "1/2" }), "a=4,b=2"],
  ["a minimum", () => letterFunction({ f: "f(x)=x+\\frac{a}{x}", from: "0", to: "", goal: "min" }, { known: "a>0", best: "10", at: "" }), "a=25"],
];
it.each(list)("%s", (_name, run, answer) => {
  const v = run();
  expect(tight(v.answer)).toBe(answer);
  expect(v.verified).toBe(true);
  expect(broken(v)).toEqual([]);
});
