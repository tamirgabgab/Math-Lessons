import { expect, it } from "vitest";
import { broken } from "../steps/broken";
import { solveLetterProgression as solve } from "./letters";

const tight = (s: string) => s.replace(/\s|\\quad|\\ /g, "");
const list: [Parameters<typeof solve>, string][] = [
  [["arith", "a_3=7b; a_8=22b", "a_{20}; S_{10}", "", ""], "a_{1}=b,d=3b,a_{20}=58b,S_{10}=145b"],
  [["arith", "a_2=m; a_5=k", "S_6", "", ""], "a_{1}=\\frac{4m-k}{3},d=\\frac{k-m}{3},S_{6}=3k+3m"],
  [["arith", "a_1=2k; d=3k; S_{10}=310", "a_7", "", ""], "a_{1}=4,d=6,k=2,a_{7}=40"],
  [["arith", "a_1=x+1; a_2=3x-1; a_3=4x", "a_n", "", ""], "a_{1}=4,d=4,x=3"],
  [["arith", "a_1=b; a_n=9b; S_n=25b", "", "b>0", "n"], "a_{1}=b,d=2b,n=5"],
  [["arith", "S_n=3n^2+bn; a_1=5; d=6", "", "", "b"], "a_{1}=5,d=6,b=2"],
  [["geo", "a_2=6b; a_5=48b", "a_7; S_5", "", ""], "a_{1}=3b,q=2,a_{7}=192b,S_{5}=93b"],
  [["geo", "a_1=k; S_3=7k", "a_4", "", ""], "a_{1}=k,q=-3,a_{4}=-27k\\lora_{1}=k,q=2,a_{4}=8k"],
  [["geo", "a_1=x-2; a_2=x+2; a_3=3x+6", "", "", ""], "a_{1}=2,q=3,x=4"],
  [["inf", "S=4k; a_2=k", "a_5", "", ""], "a_{1}=2k,q=\\frac{1}{2},a_{5}=\\frac{k}{8}"],
  [["inf", "a_1=b; S=\\frac{b^2}{b-1}", "", "b>1", ""], "a_{1}=b,q=\\frac{1}{b}"],
];
it.each(list)("%j", (ask, answer) => {
  const s = solve(...ask);
  expect(tight(s.answer)).toBe(answer);
  expect(s.verified).toBe(true);
  expect(broken(s)).toEqual([]);
});
it("says when a letter has another meaning", () => {
  expect(() => solve("arith", "a_2=p; a_5=q", "", "", "")).toThrow("ולא מנה");
});
