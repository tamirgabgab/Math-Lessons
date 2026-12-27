import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { SLASH_COMMANDS } from "./slashCommands";
import { applyCommand, filterCommands, findName, findTrigger, isInsideMath } from "./slashInsert";

const cmd = (id: string) => SLASH_COMMANDS.find((c) => c.id === id)!;

describe("slash menu", () => {
  it("opens at the start of a word only", () => {
    expect(findTrigger("יהי /al", 7)).toEqual({ start: 4, query: "al" });
    expect(findTrigger("$/fr", 4)).toEqual({ start: 1, query: "fr" });
    expect(findTrigger("a/b", 3)).toBeNull();
    expect(findTrigger("/al ועוד", 8)).toBeNull();
  });

  it("a formula has a name of several words, and its bars are bars", () => {
    expect(findName("לפי /משפט הסינוסים", 18)).toEqual({ start: 4, query: "משפט הסינוסים", name: true });
    expect(findName("a/b ועוד", 8)).toBeNull();
    expect(findName("מהירות / זמן", 12)).toBeNull();
    const abs = { id: "x", label: "x", keywords: [], group: "formulas" as const, latex: "|a|=a" };
    expect(applyCommand("לפי /ערך מוחלט", { start: 4 }, 14, abs, "para")).toEqual({ value: "לפי $|a|=a$", caret: 11 });
  });

  it("knows when the caret is inside a formula", () => {
    expect(isInsideMath("א $x", 4)).toBe(true);
    expect(isInsideMath("א $x$ ב", 7)).toBe(false);
    expect(isInsideMath("$$x", 3)).toBe(true);
    expect(isInsideMath("$$x$$ א", 7)).toBe(false);
    expect(isInsideMath("5\\$ א", 5)).toBe(false);
  });

  it("inserts a matrix of any size", () => {
    const [m] = filterCommands("2x3", "latex", true);
    expect(applyCommand("/2x3", { start: 0 }, 4, m, "latex")).toEqual({ value: String.raw`\begin{pmatrix}& & \\ & & \end{pmatrix}`, caret: 15 });
    expect(filterCommands("גודל", "para", false)[0].id).toBe("matrix");
  });

  it("finds commands in Hebrew and English", () => {
    expect(filterCommands("שבר", "para", false)[0].id).toBe("frac");
    expect(filterCommands("alp", "para", false)[0].id).toBe("alpha");
    expect(filterCommands("", "latex", true).some((c) => c.id === "def")).toBe(false);
  });

  it("wraps in dollars only outside a formula, and places the caret", () => {
    expect(applyCommand("א /fr", { start: 2 }, 5, cmd("frac"), "para")).toEqual({ value: "א $\\frac{}{}$", caret: 9 });
    expect(applyCommand("$/fr$", { start: 1 }, 4, cmd("frac"), "para")).toEqual({ value: "$\\frac{}{}$", caret: 7 });
    expect(applyCommand("/al", { start: 0 }, 3, cmd("alpha"), "para").value).toBe("α");
    expect(applyCommand("$/al$", { start: 1 }, 4, cmd("alpha"), "para").value).toBe("$\\alpha$");
  });

  it("every command inserts LaTeX that renders", () => {
    for (const c of SLASH_COMMANDS) {
      if (!c.latex) continue;
      const latex = c.latex.replace("|", "x");
      expect(() => latexToSvg(latex.startsWith("^") ? `x${latex}` : latex, { fontSize: 20, color: "#000" }), c.id).not.toThrow();
    }
  });
});
