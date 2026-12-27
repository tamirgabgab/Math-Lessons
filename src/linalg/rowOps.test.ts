import { describe, expect, it } from "vitest";
import { afterRows, rowsIn } from "./rowOps";

const r = String.raw;
const A = r`\begin{pmatrix}1&2\\3&4\end{pmatrix}`;

describe("operations on the rows of a matrix", () => {
  it("calculates what was typed, and only that", () => {
    expect(afterRows(A, "R2-3R1")).toEqual({ latex: r`\xrightarrow{R_{2}-3R_{1}}\ \begin{pmatrix}1 & 2 \\ 0 & -2\end{pmatrix}`, notes: [] });
    expect(afterRows(A, "R1↔R2").latex).toContain(r`\begin{pmatrix}3 & 4 \\ 1 & 2\end{pmatrix}`);
    expect(afterRows(A, "R2-3R1, -1/2R2").latex).toContain(r`1 & 2 \\ 0 & 1`);
  });
  it("goes on from its own line", () => {
    expect(afterRows(afterRows(A, "R2-3R1").latex, "R1+R2").latex).toContain(r`1 & 0 \\ 0 & -2`);
  });
  it("the brackets and the line of an augmented matrix stay", () => {
    const M = r`A=\left[\begin{array}{cc|c}1&2&3\\2&5&7\end{array}\right]`;
    expect(afterRows(M, "R2-2R1").latex).toMatch(/\\left\[\\begin\{array\}\{cc\|c\}1 & 2 & 3 \\\\ 0 & 1 & 1\\end\{array\}\\right\]$/);
  });
  it("a letter, with the value that isn't allowed", () => {
    const done = afterRows(r`\begin{pmatrix}k&1\\1&2\end{pmatrix}`, "kR2");
    expect(done.latex).toContain("2k");
    expect(done.notes.join()).toContain(r`k\ne 0`);
    expect(afterRows(r`\begin{pmatrix}k&1\\1&2\end{pmatrix}`, "R2-kR1").notes).toEqual([]);
  });
  it("complex numbers", () => {
    expect(afterRows(r`\begin{pmatrix}1&i\\i&1\end{pmatrix}`, "R2-iR1").latex).toContain(r`0 & 2`);
  });
  it("where it's offered", () => {
    expect([A, `A=${A}`, r`A\sim ${A}`, r`\begin{vmatrix}1&2\\3&4\end{vmatrix}`, r`\begin{pmatrix}1&2\end{pmatrix}`, `${A}${A}`, `${A}${A}=${A}`, "x=2", r`\left|\begin{matrix}1&2\\3&4\end{matrix}\right|`].map(rowsIn)).toEqual([2, 2, 2, 0, 0, 0, 0, 0, 0]);
  });
  it("says what is wrong", () => {
    expect(() => afterRows(A, "R5+R1")).toThrow();
    expect(() => afterRows(A, "hello")).toThrow();
  });
});
