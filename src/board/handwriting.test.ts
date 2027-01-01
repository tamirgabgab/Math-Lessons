import { describe, expect, it } from "vitest";
import { writingAt, type Stroke } from "./handwriting";

/** A letter of 20 × 30 at each place, unless it says otherwise. */
const s = (id: string, x: number, y: number, width = 20, height = 30, closed = false): Stroke => ({ id, box: { x, y, width, height }, closed });
const word = (strokes: Stroke[], id: string) => writingAt(strokes, id).sort().join(" ");
const row = (strokes: Stroke[], id: string) => writingAt(strokes, id, true).sort().join(" ");

describe("a word and a row of handwriting", () => {
  /** Two words, and the next line under them. */
  const text = [s("a", 0, 0), s("b", 26, 2), s("c", 50, -4, 20, 45), s("d", 110, 0), s("e", 136, 1), s("f", 0, 52), s("g", 26, 50)];

  it("takes the letters that are close to each other", () => {
    expect(word(text, "a")).toBe("a b c");
    expect(word(text, "e")).toBe("d e");
    expect(word(text, "g")).toBe("f g");
  });
  it("takes the words of the same row, and not of the next one", () => {
    expect(row(text, "a")).toBe("a b c d e");
    expect(row(text, "f")).toBe("f g");
  });
  it("leaves another column alone", () => {
    const columns = [...text, s("z", 400, 0)];
    expect(row(columns, "a")).toBe("a b c d e");
    expect(row(columns, "z")).toBe("z");
  });

  // x² = (3 over 47): the row is as high as the fraction
  const math = [s("x", 0, 20), s("two", 22, 5, 10, 14), s("eq1", 60, 30, 22, 2), s("eq2", 60, 40, 22, 2), s("3", 125, -5), s("bar", 105, 32, 60, 3), s("4", 110, 42), s("7", 134, 42)];
  it("keeps a power, an equals sign and a fraction whole", () => {
    expect(word(math, "x")).toBe("two x");
    expect(word(math, "eq2")).toBe("eq1 eq2");
    expect(word(math, "7")).toBe("3 4 7 bar");
    expect(word(math, "bar")).toBe("3 4 7 bar");
    expect(row(math, "two")).toBe("3 4 7 bar eq1 eq2 two x");
  });
  it("works in any size", () => {
    const big = math.map(({ id, box: b }) => ({ id, box: { x: b.x * 4, y: b.y * 4, width: b.width * 4, height: b.height * 4 } }));
    expect(word(big, "3")).toBe("3 4 7 bar");
    expect(row(big, "x")).toBe(row(math, "x"));
  });

  it("knows a fraction whose top is far from the line", () => {
    const far = [s("3", 20, -48), s("bar", 0, 0, 60, 3), s("4", 5, 10), s("7", 32, 10)];
    expect(word(far, "4")).toBe("3 4 7 bar");
  });
  it("doesn't take an underline for a fraction when the next row is under it", () => {
    const all = [...text, s("under", 0, 44, 78, 3)];
    expect(word(all, "a")).toBe("a b c under");
    expect(word(all, "f")).toBe("f g");
  });
  it("takes an underline with what is over it, and doesn't go through it", () => {
    const all = [...text, s("under", 0, 44, 78, 3)];
    expect(row(all.filter((x) => !["f", "g"].includes(x.id)), "a")).toBe("a b c d e under");
    const wide = [s("a", 0, 0), s("b", 26, 0), s("d", 110, 0), s("under", 0, 36, 130, 3)];
    expect(word(wide, "a")).toBe("a b");
    expect(row(wide, "a")).toBe("a b d under");
    expect(word(wide, "under")).toBe("a b d under");
  });
  it("takes a circle only with everything that it goes around", () => {
    const ring = [...text, s("ring", -15, -15, 190, 62, true)];
    expect(word(ring, "a")).toBe("a b c");
    expect(row(ring, "a")).toBe("a b c d e ring");
    expect(word(ring, "ring")).toBe("a b c d e ring");
  });
  it("takes a circle around writing with an underline, and around several rows", () => {
    const both = [s("a", 0, 0), s("b", 26, 0), s("c", 52, 0), s("under", 0, 36, 78, 3), s("ring", -20, -20, 120, 75, true)];
    expect(word(both, "a")).toBe("a b c ring under");
    const rows = [...[0, 55, 110, 165].flatMap((y) => [s(`a${y}`, 0, y), s(`b${y}`, 26, y)]), s("ring", -20, -20, 90, 230, true)];
    expect(word(rows, "ring").split(" ")).toHaveLength(9);
    expect(row(rows, "a0")).toBe("a0 b0");
  });
  it("keeps a line between two columns out, and a letter that is closed in", () => {
    const line = [...text, s("line", 82, -60, 3, 300)];
    expect(row(line, "a")).toBe("a b c d e");
    expect(word(line, "line")).toBe("line");
    expect(word([s("o", 0, 0, 28, 30, true), s("p", 34, 0)], "p")).toBe("o p");
  });
  it("says nothing about a stroke that isn't there", () => expect(writingAt(text, "?")).toEqual([]));
});
