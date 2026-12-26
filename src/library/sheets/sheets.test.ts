import { describe, expect, it } from "vitest";
import { latexToSvg } from "../../math/latexToSvg";
import { mathFragments, parseParagraph } from "../../para/parse";
import { paragraphHtml } from "../../para/renderParagraph";
import { PROFILE_LIST } from "../../profiles/profiles";
import { SHEETS, searchSheets, sheetsOf } from ".";
import { sheetItem } from "./types";

describe("formula sheets", () => {
  it("have unique ids, and every profile has some", () => {
    expect(new Set(SHEETS.map((s) => s.id)).size).toBe(SHEETS.length);
    for (const p of PROFILE_LIST) expect(sheetsOf(p.id).length, p.id).toBeGreaterThan(3);
  });

  it("every formula renders, with no Hebrew inside LaTeX", () => {
    for (const s of SHEETS) {
      for (const g of s.groups) {
        expect(new Set(g.rows.map((x) => x.latex)).size, `${s.id}: ${g.title}`).toBe(g.rows.length);
        for (const { latex } of g.rows) {
          expect(latex, s.id).not.toMatch(/[֐-׿]/);
          expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), `${s.id}: ${latex}`).not.toThrow();
          expect(latexToSvg(latex, { fontSize: 20, color: "#000" }).svg, `${s.id}: ${latex}`).not.toMatch(/"red"/);
        }
      }
    }
  });

  it("no formula is wider than a column of the PDF, where it would be cut", () => {
    for (const s of SHEETS) {
      for (const g of s.groups) {
        for (const { latex, label } of g.rows) {
          const { width } = latexToSvg(`\\displaystyle ${latex}`, { fontSize: 18, color: "#000" });
          expect(width, `${s.id}: ${latex}`).toBeLessThan(label ? 395 : g.columns === 2 ? 200 : 425);
        }
      }
    }
  });

  it("a whole sheet is a paragraph that can be edited on the board", () => {
    for (const s of SHEETS) {
      const blocks = parseParagraph(sheetItem(s).body);
      const text = paragraphHtml(blocks, { fontSize: 20, color: "#000" }).replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]*>/g, "");
      expect(text, s.id).not.toMatch(/[$\\]|\*\*/);
      expect(text).toContain(s.title);
      expect(mathFragments(blocks).length, s.id).toBeGreaterThan(1);
    }
  });

  it("are found by title, keyword or label, also from another profile", () => {
    const first = (q: string, profile: "u5" | "al" | "calc1" | "ode" | "prob" = "u5") => searchSheets(q, profile)[0];
    expect(first("לוגריתמים")?.sheet.id).toBe("logs");
    expect(first("נגזרות ידועות")?.sheet.id).toBe("derivatives");
    expect(first("נוסחת השורשים")?.sheet.id).toBe("quadratic");
    expect(first("הסינוסים")?.sheet.id).toBe("triangle");
    expect(first("גרם שמידט")).toMatchObject({ sheet: { id: "inner" }, from: "לינארית" });
    expect(first("טיילור", "calc1").from).toBeUndefined();
    expect(first("יעקוביאן")).toMatchObject({ sheet: { id: "multiple" }, from: "חדו״א 2" });
    expect(first("משוואה אופיינית", "ode")).toMatchObject({ sheet: { id: "ode-second" }, from: undefined });
    expect(first("גורם אינטגרציה")).toMatchObject({ sheet: { id: "ode-first" }, from: "מד״ר" });
    expect(searchSheets("בננה", "u5")).toEqual([]);
  });
});
