import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { paragraphHtml } from "../para/renderParagraph";
import { directionOf, lineOf, parsePage, runsOf } from "./source";
import { codeOf, codeProblem, exactSymbol, findSymbols, slashIsFraction, SYMBOL_GROUPS, SYMBOLS, TYPED } from "./symbols";

const r = String.raw;
const by = (code: string) => SYMBOLS.find((s) => s.code === code)!;

describe("the symbols of the writing page", () => {
  it("every shortcut belongs to one symbol, and every symbol can be drawn", () => {
    expect(new Set(SYMBOLS.map((s) => s.code)).size).toBe(SYMBOLS.length);
    expect(SYMBOL_GROUPS.length).toBeGreaterThan(6);
    for (const s of SYMBOLS) {
      expect(codeProblem(s, s.code, {}), s.code).toBeNull();
      expect(s.name, s.code).toMatch(/[א-ת]/);
      const latex = s.latex.replace(/#0|#@|#\?/g, "x");
      expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), latex).not.toThrow();
    }
  });

  it("finds by the shortcut, by the Hebrew name and with the wrong keyboard", () => {
    expect(findSymbols("int", {})[0].code).toBe("int");
    expect(findSymbols("אינטגרל", {})[0].code).toBe("int");
    expect(findSymbols("ןמא", {})[0].code).toBe("int");
    expect(findSymbols("אלפ", {})[0].code).toBe("alpha");
    expect(findSymbols("כפול", {})[0].code).toBe("iint");
    expect(findSymbols("3x4", {})[0].latex.match(/#\?/g)).toHaveLength(12);
    expect(findSymbols("אאאא", {})).toEqual([]);
    expect(findSymbols("", {})).toHaveLength(SYMBOLS.length);
  });

  it("small and capital letters are different shortcuts", () => {
    expect(exactSymbol("delta", {})!.latex).toBe(r`\delta`);
    expect(exactSymbol("Delta", {})!.latex).toBe(r`\Delta`);
    expect(exactSymbol("del", {})).toBeNull();
    expect(exactSymbol("", {})).toBeNull();
  });

  it("the teacher's own shortcut replaces the first one", () => {
    const own = { int: "א" };
    expect(codeOf(by("int"), own)).toBe("א");
    expect(exactSymbol("א", own)!.code).toBe("int");
    expect(codeProblem(by("sum"), r`\א`, own)).toContain("אינטגרל");
    expect(codeProblem(by("sum"), "a b", {})).toContain("אותיות");
    expect(codeProblem(by("sum"), "sigma", {})).toContain("סיגמא");
    expect(codeProblem(by("sum"), "int", own)).toBeNull(); // it's free now
  });

  it("combinations such as <= turn into symbols", () => {
    expect(TYPED).toMatchObject({ "<=": r`\le`, "->": r`\to`, "+-": r`\pm`, sin: r`\sin` });
    expect(TYPED["/"]).toBeUndefined();
  });

  it("/ is a fraction after an operand, and opens the menu elsewhere", () => {
    for (const s of ["1", "2x", r`\left(x+1\right)`, "x^{2}", r`\alpha`, r`\infty`]) expect(slashIsFraction(s), s).toBe(true);
    for (const s of ["", " ", "x=", "2+", r`\le`, r`\cdot`, r`\sin`, "(", r`\left(`, r`\placeholder{}`]) expect(slashIsFraction(s), s).toBe(false);
  });
});

describe("the source of the page", () => {
  it.each(["שלום", "נציב $x=2$ בנגזרת:", r`$$\frac{1}{2}+x$$`, r`המחיר 5\$ ליחידה`, "**חשוב** $a$, $b$", ""])("%s is read and written back the same", (line) => {
    expect(lineOf(runsOf(line))).toBe(line);
  });
  it("an equation alone in its line is a separate formula, and an empty one is left out", () => {
    expect(lineOf([{ t: "text", v: " " }, { t: "math", latex: "x" }])).toBe("$$x$$");
    expect(lineOf([{ t: "math", latex: "x" }, { t: "math", latex: " " }])).toBe("$$x$$");
    expect(lineOf([{ t: "math", latex: "x" }, { t: "math", latex: "y" }])).toBe("$x$ $y$");
  });
  it("two equations side by side stay two", () => {
    expect(runsOf("$x$$y$")).toEqual([{ t: "math", latex: "x" }, { t: "math", latex: "y" }]);
  });
  it("the direction goes by the first letter", () => {
    expect(directionOf(runsOf("$x$ is even"))).toBe("ltr");
    expect(directionOf(runsOf("12. $x$ זוגי, even"))).toBe("rtl");
    expect(directionOf([])).toBe("rtl");
  });
  it("on the board every line stays a line", () => {
    const blocks = parsePage("כותרת\n\n$$x$$\n- אחת\n- שתיים\nLet $x$ be even");
    expect(blocks.map((b) => b.t)).toEqual(["para", "para", "display", "list", "para"]);
    const html = paragraphHtml(blocks, { fontSize: 20, color: "#000" });
    expect(html).toContain('<div dir="ltr">Let');
    expect(html.match(/<li>/g)).toHaveLength(2);
  });
});
