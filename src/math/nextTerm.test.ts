import { describe, expect, it } from "vitest";
import { nextTerm } from "./nextTerm";

const r = String.raw;
describe("the next term of the line above", () => {
  it.each<[string, string, string | null]>([
    ["2x+3=7", "", "2x"],
    ["2x+3=7", "2", "x"],
    ["2x+3=7", "2x", "+3"],
    ["2x+3=7", "2x+", "3"],
    ["2x+3=7", "2x+3", "=7"],
    ["2x+3=7", "2x+3=", "7"],
    ["2x+3=7", "2x+3=7", null],
    ["2x+3=7", "2x-", null], // another sign
    ["2x+3=7", "2x=", "7"], // the 3 moved
    ["2x+3=7", "2x=4", null],
    ["x^2-5x+6=0", "x", "^{2}"],
    ["x^2-5x+6=0", "x^2", "-5x"],
    ["x^2-5x+6=0", "(x-2)", "-5x"], // something else in the place of a term
    ["x^2-5x+6=0", "x^2-4x+6", "=0"],
    ["x^2-5x+6=0", "x^2-5x+6+1", "=0"], // never into the other side
    ["x=-7", "x", "=-7"],
    ["x=-7", "x=", "-7"],
    ["3.5x=2", "3", ".5x"],
    [r`\sinh x=2`, r`\sin`, "=2"],
    [r`\sin x=2`, r`\sin`, "x"],
    [r`3\left(x+1\right)-2=0`, "3(x+1)", "-2"],
    [r`3\left(x+1\right)-2=0`, "3", r`\left(x+1\right)`],
    [r`\textcolor{red}{2x}+3=7`, "2x", "+3"],
    ["1<2x+3<5", "1<2x", "+3"],
    ["1<2x+3<5", "1<2x+3", "<5"],
    [r`x=3,\ y=2`, "x=3", r`,\ y`],
    [r`\begin{pmatrix}1&2\end{pmatrix}`, "", null],
    ["2x+3=7", r`\frac{1`, null],
    ["", "2x", null],
  ])("%s, after %s: %s", (above, typed, next) => expect(nextTerm(above, typed)).toBe(next));
});
