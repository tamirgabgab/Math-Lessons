import { describe, expect, it } from "vitest";
import { findInPages, pageText, readable } from "./searchText";

const math = (latex: string, y = 0) => ({ type: "image", y, customData: { kind: "math", latex } });
const para = (source: string, y = 0) => ({ type: "image", y, customData: { kind: "para", source } });

describe("the text of a lesson", () => {
  it("writes LaTeX in one readable line", () => {
    expect(readable(String.raw`f'(x)=\frac{x^{2}-4}{x-1}`)).toBe("f'(x)=(x^2-4)/(x-1)");
    expect(readable(String.raw`\lim_{x \to \infty} \left( 1+\frac{1}{x} \right)^{x}`)).toBe("lim_x → ∞ ( 1+1/x )^x");
    expect(readable(String.raw`\begin{pmatrix} 1 & 2 \\ 3 & 4 \end{pmatrix}`)).toBe("1 2 3 4");
    expect(readable(String.raw`\vec{a}\cdot\vec{b}`)).toBe("a·b");
    expect(readable(String.raw`x=2 \text{ או } x=-2`)).toBe("x=2 או x=-2");
  });

  it("goes from top to bottom, without what was deleted and without pictures", () => {
    const text = pageText([
      math("x=2", 300),
      para("# תרגיל 1\nנתונה הפונקציה $f(x)=\\frac{x}{2}$.\n- מצאו **קיצון**", 10),
      { type: "text", y: 200, text: "שורה חופשית" },
      { ...math("y=7", 400), isDeleted: true },
      { type: "image", y: 0, customData: { kind: "photo" } },
    ]);
    expect(text).toBe("תרגיל 1\nנתונה הפונקציה f(x)=x/2.\nמצאו קיצון\nשורה חופשית\nx=2");
  });

  it("finds the page and the line, whatever the spaces and brackets", () => {
    const pages = ["משולש שווה שוקיים", pageText([para("נתונה הפונקציה $f(x)=\\frac{x^{2}-4}{x-1}$")])];
    for (const q of ["x^2-4", "x^2 - 4", String.raw`\frac{x^2-4}{x-1}`, "נתונה  הפונקציה"]) expect(findInPages(pages, q)?.page, q).toBe(1);
    expect(findInPages(pages, "שוקיים")).toEqual({ page: 0, line: "משולש שווה שוקיים" });
    expect(findInPages(pages, "מעגל")).toBeNull();
    expect(findInPages(pages, "x")).toBeNull();
    expect(findInPages(undefined, "משולש")).toBeNull();
  });

  it("shows a part of a long line, with the words in it", () => {
    const line = findInPages([`${"מילה ".repeat(40)}אסימפטוטה ${"סוף ".repeat(40)}`], "אסימפטוטה")!.line;
    expect(line).toContain("אסימפטוטה");
    expect(line.length).toBeLessThan(75);
  });
});
