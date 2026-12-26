import { expect, it } from "vitest";
import { broken } from "../steps/broken";
import { solveLetterArea, type LetterAreaAsk } from "./letterArea";

const base: LetterAreaAsk = { kind: "areaFind", f: "", g: "", from: "", to: "", area: "", known: "", letter: "", line: "", ratio: "", goal: "min" };
const tight = (s: string) => s.replace(/\s|\\quad|\\ /g, "");

it.each<[Partial<LetterAreaAsk>, string]>([
  [{ f: "f(x)=ax-x^2", area: "36" }, "a=6\\lora=-6"],
  [{ f: "f(x)=x^2", g: "g(x)=ax", area: "\\frac{9}{2}", known: "a>0" }, "a=3"],
  [{ f: "f(x)=\\frac{1}{x}", from: "1", to: "a", area: "2", known: "a>1" }, "a=e^{2}"],
  [{ f: "f(x)=\\sqrt{x}", from: "0", to: "a", area: "18", known: "a>0" }, "a=9"],
  [{ f: "f(x)=ax-x^2", area: "36b^3", known: "a>0,b>0" }, "a=6b"],
  [{ f: "f(x)=x^2-2ax", from: "0", to: "3", area: "9", known: "a<0" }, "איןערךמתאים"],
  [{ kind: "areaSplit", f: "f(x)=4x-x^2", line: "y=kx" }, "k=4-2\\sqrt[3]{4}"],
  [{ kind: "areaSplit", f: "f(x)=x^2", g: "g(x)=4", line: "y=k", known: "k>0" }, "k=2\\sqrt[3]{2}"],
  [{ kind: "areaSplit", f: "f(x)=\\sqrt{x}", from: "0", to: "9", line: "x=k", ratio: "1:7" }, "k=\\frac{9}{4}"],
  [{ kind: "areaBest", f: "f(x)=x^2", g: "g(x)=ax+1" }, "a=0,S=\\frac{4}{3}"],
  [{ kind: "areaBest", f: "f(x)=a^2x-ax^2+x", from: "0", to: "1", known: "a>0", goal: "min" }, "a=\\frac{1}{3},S=\\frac{4}{9}"],
  [{ kind: "areaBest", f: "f(x)=x(4-x)", from: "a", to: "a+1", known: "0<a<3", goal: "max" }, "a=\\frac{3}{2},S=\\frac{47}{12}"],
])("%j", (ask, answer) => {
  const v = solveLetterArea({ ...base, ...ask });
  expect(tight(v.answer)).toBe(answer);
  expect(v.verified).toBe(true);
  expect(broken({ ...v, answer: /[א-ת]/.test(v.answer) ? "" : v.answer })).toEqual([]);
});
