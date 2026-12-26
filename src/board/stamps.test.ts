import { describe, expect, it } from "vitest";
import { overlaps } from "./placement";
import { allStamps, besideLine, lineOf, stampPicture, STAMPS } from "./stamps";

const line = { x: 100, y: 100, width: 120, height: 24 };
const size = { width: 40, height: 34 };

describe("stamps", () => {
  it("the ready ones, and the teacher's own without blanks and repeats", () => {
    expect(allStamps([]).map((s) => s.label)).toEqual(["נכון", "לא נכון", "לבדוק שוב", "שימו לב", "טעות סימן", "טעות חישוב"]);
    const own = allStamps([" כל הכבוד ", "", "כל הכבוד", "שימו לב", "חסר תחום"]).slice(STAMPS.length);
    expect(own.map((s) => s.id)).toEqual(["own:כל הכבוד", "own:חסר תחום"]);
    const ids = allStamps(["א", "ב"]).map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("a mark is as high as the letters, and a word is in a frame", () => {
    const mark = stampPicture(STAMPS[0], 28, null, 3);
    expect(mark.width).toBe(mark.height);
    expect(mark.svg).not.toContain("<rect");
    const word = stampPicture(STAMPS[3], 28, { svg: "<svg></svg>", width: 70, height: 32 }, 3);
    expect(word.svg).toContain("<rect");
    expect(word.width).toBeGreaterThan(70);
  });
  it("goes after the end of the line: right of an equation, left of a text", () => {
    expect(besideLine(line, size, [], "right")).toEqual({ x: 232, y: 95 });
    expect(besideLine(line, size, [], "left")).toEqual({ x: 48, y: 95 });
  });
  it("goes to the other side when the end is taken, and past both when they are", () => {
    const right = { x: 225, y: 90, width: 60, height: 40 };
    expect(besideLine(line, size, [right], "right").x).toBe(48);
    const left = { x: 20, y: 90, width: 75, height: 40 };
    const at = besideLine(line, size, [right, left], "right");
    expect(at.x).toBe(297);
    for (const o of [right, left, line]) expect(overlaps({ ...at, ...size }, o)).toBe(false);
  });
  it("one that is put by hand belongs to the line at its height", () => {
    const lines = [{ id: "a", box: line }, { id: "b", box: { ...line, y: 150 } }];
    expect(lineOf({ x: 250, y: 110 }, lines)?.id).toBe("a");
    expect(lineOf({ x: 150, y: 160 }, lines)?.id).toBe("b");
    expect(lineOf({ x: 300, y: 110 }, lines)).toBeNull(); // too far
    expect(lineOf({ x: 150, y: 138 }, lines)).toBeNull(); // between them
  });
});
