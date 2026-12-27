import { describe, expect, it } from "vitest";
import { flipIn, flipLast, toEnglish, toHebrew } from "./layout";
import { formulaSpans } from "./parse";

const last = (text: string) => {
  const f = flipLast(text);
  return f && text.slice(0, f.from) + f.text;
};
const change = (value: string, from = value.length, to = from) => {
  const f = flipIn(value, from, to, formulaSpans(value), null);
  return f && value.slice(0, f.from) + f.text + value.slice(f.to);
};

describe("the wrong keyboard language", () => {
  it("reads the letters by their keys, and back", () => {
    expect(toHebrew("akuo")).toBe("שלום");
    expect(toHebrew("t, vbezrv/")).toBe("את הנקזרה.");
    expect(toEnglish("יקךךם")).toBe("hello");
    const all = "abcdefghijklmnopqrstuvwxyz,./;'[](){}<>`";
    expect(toEnglish(toHebrew(all))).toBe(all);
  });

  it("changes everything that was typed in one go", () => {
    expect(last("akuo")).toBe("שלום");
    expect(last("בוקר טוב akuo fuko ")).toBe("בוקר טוב שלום כולם ");
    expect(last("nmtbu 3 buesu,/")).toBe("מצאנו 3 נוקדות.");
    expect(last("נתון: akuo")).toBe("נתון: שלום");
    // ה stays, and so does the mark of a section
    expect(last("הpubemhv")).toBe("הפונקציה");
    expect(last("א. akuo")).toBe("א. שלום");
  });

  it("leaves English words that aren't Hebrew", () => {
    expect(last("sin akuo")).toBe("sin שלום");
    expect(last("x akuo")).toBe("x שלום");
  });

  it("doesn't touch good Hebrew before an English word", () => {
    expect(last("הפונקציה נקראת דןמק")).toBe("הפונקציה נקראת sine");
    expect(last("זה דןמק ןמ")).toBe("זה sine in");
    expect(last("123")).toBeNull();
    expect(last("")).toBeNull();
  });

  it("keeps formulas and other lines", () => {
    expect(change("akuo $x+a$ akuo")).toBe("akuo $x+a$ שלום");
    expect(change("akuo\nakuo")).toBe("akuo\nשלום");
    expect(change("$$x$$ akuo")).toBe("$$x$$ שלום");
    expect(change("akuo $x$ fuko.", 0, 14)).toBe("שלום $x$ כולםץ");
    // the caret is in the formula
    expect(change("akuo $x+a$", 8)).toBeNull();
  });

  it("changes only the words in the wrong language of a selection", () => {
    expect(change("כן. akuo kfuko", 0, 14)).toBe("כן. שלום לכולם");
  });

  it("goes back when it's asked again", () => {
    const value = "Akuo";
    const f = flipIn(value, 4, 4, [], null)!;
    expect(f.text).toBe("שלום");
    expect(flipIn(f.text, 4, 4, [], f)).toMatchObject({ text: "Akuo" });
    // and only what was changed, not the Hebrew before it
    const more = "טוב akuo";
    const g = flipIn(more, 8, 8, [], null)!;
    expect(flipIn("טוב שלום", 8, 8, [], g)).toMatchObject({ from: 4, text: "akuo" });
  });
});
