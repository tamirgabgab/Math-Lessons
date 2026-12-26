import { describe, expect, it } from "vitest";
import { formulaSpans, mathFragments, parseInlines, parseParagraph } from "./parse";

describe("parseInlines", () => {
  it("text, math and bold", () => {
    expect(parseInlines("יהי $x>0$ אז **תמיד** כן")).toEqual([
      { t: "text", v: "יהי " },
      { t: "math", latex: "x>0" },
      { t: "text", v: " אז " },
      { t: "text", v: "תמיד", bold: true },
      { t: "text", v: " כן" },
    ]);
  });
  it("unclosed marks and escaped dollars stay text", () => {
    expect(parseInlines("מחיר 5$ בלבד")).toEqual([{ t: "text", v: "מחיר 5$ בלבד" }]);
    expect(parseInlines("5\\$ ועוד 3\\$")).toEqual([{ t: "text", v: "5$ ועוד 3$" }]);
    expect(parseInlines("2 ** 3")).toEqual([{ t: "text", v: "2 ** 3" }]);
  });
});

describe("parseParagraph", () => {
  it("headings, lists and paragraphs", () => {
    const blocks = parseParagraph("# כותרת\nשורה א\nשורה ב\n\n- אחד\n- שניים $a$\n1. ראשון\n2. שני");
    expect(blocks.map((b) => b.t)).toEqual(["heading", "para", "list", "list"]);
    expect(blocks[1]).toEqual({ t: "para", inlines: [{ t: "text", v: "שורה א\nשורה ב" }] });
    expect(blocks[3]).toMatchObject({ ordered: true, items: [[{ v: "ראשון" }], [{ v: "שני" }]] });
  });
  it("display formulas over several lines, and an unclosed one", () => {
    expect(parseParagraph("לפני\n$$\n\\frac{a}{b}\n$$\nאחרי")).toEqual([
      { t: "para", inlines: [{ t: "text", v: "לפני" }] },
      { t: "display", latex: "\\frac{a}{b}" },
      { t: "para", inlines: [{ t: "text", v: "אחרי" }] },
    ]);
    expect(parseParagraph("א $$ ב")).toHaveLength(2);
  });
  it("collects the formulas", () => {
    expect(mathFragments(parseParagraph("א $a$\n- ב $b$\n$$c$$"))).toEqual(["a", "b", "c"]);
  });
});

it("the place of every formula in the source", () => {
  const source = "# כותרת $a$\nטקסט $x^2$ ו-\\$ רגיל\n\n$$\ny=1\n$$\n- פריט $z$ $$w$$";
  const spans = formulaSpans(source).map((x) => source.slice(x.from, x.to).trim());
  expect(spans).toEqual(["a", "x^2", "y=1", "z", "w"]);
  expect(spans).toEqual(mathFragments(parseParagraph(source)));
  expect(formulaSpans("סכום $x\nועוד $y$", true)).toEqual([{ from: 14, to: 15 }]);
});
