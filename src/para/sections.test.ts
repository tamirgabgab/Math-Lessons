import { describe, expect, it } from "vitest";
import { labelOf, readMark, sectionKey, withoutEmptyEnd } from "./sections";

type Key = Parameters<typeof sectionKey>[2];
/** "|" is the caret. */
const press = (text: string, ...keys: Key[]) => {
  let [value, at] = [text.replace("|", ""), text.indexOf("|")];
  for (const key of keys) {
    const next = sectionKey(value, at, key);
    if (!next) return null;
    ({ value, at } = next);
  }
  return `${value.slice(0, at)}|${value.slice(at)}`;
};

describe("sections", () => {
  it("reads the marks", () => {
    expect(readMark("א. מצא")).toEqual({ mark: { kind: "letter", n: 1, close: "." }, length: 3 });
    expect(readMark("טו) מצא")?.mark).toEqual({ kind: "letter", n: 15, close: ")" });
    expect(readMark("12. מצא")?.mark.n).toBe(12);
    expect(readMark("\t(2) מצא")).toEqual({ mark: { kind: "number", n: 2, close: ".", deep: true }, length: 5 });
    // a word, a number and an equation that is mentioned
    for (const line of ["לא. זה לא נכון", "כי. ", "3.5 מטר", "(1) נותנת", "אב", "א.ב", "- פריט"]) expect(readMark(line)).toBeNull();
    expect(labelOf({ kind: "letter", n: 11, close: "." })).toBe("יא.");
  });

  it("goes on after Enter, and renumbers what comes after", () => {
    expect(press("א. מצא|", "Enter")).toBe("א. מצא\nב. |");
    expect(press("1) מצא|", "Enter")).toBe("1) מצא\n2) |");
    expect(press("א. מצא| את\nב. חשב\n\nא. אחר", "Enter")).toBe("א. מצא\nב. |את\nג. חשב\n\nא. אחר");
    expect(press("טקסט|", "Enter")).toBeNull();
    // before the mark a line is only pushed down
    expect(press("|א. מצא", "Enter")).toBeNull();
  });

  it("an empty section ends the list", () => {
    expect(press("א. מצא|", "Enter", "Enter")).toBe("א. מצא\n|");
    expect(press("א. מצא|", "Enter", "Backspace")).toBe("א. מצא\n|");
  });

  it("goes in with Tab and out with Shift+Tab or Enter", () => {
    expect(press("א. נתון|", "Enter", "Tab")).toBe("א. נתון\n\t(1) |");
    expect(press("א. נתון\n\t(1) מצא|", "Enter")).toBe("א. נתון\n\t(1) מצא\n\t(2) |");
    expect(press("א. נתון\n\t(1) מצא|", "Enter", "Enter")).toBe("א. נתון\n\t(1) מצא\nב. |");
    expect(press("א. נתון\n\t(1) מצא\n\t(2) חשב|", "Shift+Tab")).toBe("א. נתון\n\t(1) מצא\nב. חשב|");
    expect(press("1. נתון\n2. מצא|\n3. חשב", "Tab")).toBe("1. נתון\n\t(א) מצא|\n2. חשב");
    // there is nothing above it to be a part of
    expect(press("א. נתון|", "Tab")).toBe("א. נתון|");
    expect(press("טקסט|", "Tab")).toBeNull();
  });

  it("an empty section at the end isn't added to the board", () => {
    expect(withoutEmptyEnd("א. מצא\nב. ")).toBe("א. מצא");
    expect(withoutEmptyEnd("א. מצא\n\t(1) x\n\t(2) \nב. ")).toBe("א. מצא\n\t(1) x");
    expect(withoutEmptyEnd("א. ")).toBe("א.");
  });

  it("a mark that is written again by hand isn't doubled", () => {
    expect(press("א. מצא\nב. ב.|", " ")).toBe("א. מצא\nב. |");
    expect(press("א. מצא\nב. ג.|", " ")).toBeNull();
  });
});
