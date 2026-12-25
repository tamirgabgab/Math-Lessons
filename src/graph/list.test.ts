import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { listOf, newRow, toSeed } from "./list";
import { READY, readyList } from "./ready";

describe("function list", () => {
  it("gives every letter a slider and every row a colour", () => {
    const { seed, sliders } = toSeed({ rows: [newRow("y=ax^2+bx"), newRow("f(x)=\\sin x"), newRow("f(x)=x+a")], sliders: [{ name: "a", value: "2", min: "0", max: "5" }], from: [] });
    expect(sliders.map((s) => s.name)).toEqual(["a", "b"]);
    const latex = seed.expressions.map((e) => e.latex);
    expect(latex).toHaveLength(5);
    expect(latex.filter((l) => l.startsWith("f"))).toHaveLength(1);
    expect(seed.expressions.find((e) => e.latex === "a=2")!.slider).toEqual({ min: 0, max: 5 });
    expect(new Set(seed.expressions.slice(0, 3).map((e) => e.color)).size).toBe(3);
  });
  it("sends back what it read, and only the changes", () => {
    const list = listOf([
      { type: "expression", id: "1", latex: "y=x\\left\\{x>0\\right\\}", color: "#123456" },
      { type: "expression", id: "2", latex: "k=1.5", slider: { min: "0", max: "3" } },
      { type: "expression", id: "3", latex: "y=kx" },
      { type: "folder", id: "4" },
    ]);
    expect(list.rows.map((r) => r.id)).toEqual(["1", "3"]);
    expect(toSeed(list).seed).toEqual({ expressions: [{ id: "1", latex: "y=x\\left\\{x>0\\right\\}", color: "#123456" }, { id: "3", latex: "y=kx" }] });
    const next = toSeed({ ...list, rows: list.rows.slice(1), sliders: [{ ...list.sliders[0], value: "2" }] }).seed;
    expect(next.removed).toEqual(["1"]);
    expect(next.expressions[1]).toMatchObject({ id: "2", latex: "k=2", slider: { min: 0, max: 3 } });
  });
  it("says which row is wrong", () => {
    expect(() => toSeed({ rows: [newRow("y=x"), newRow("\\int")], sliders: [], from: [] })).toThrow(/שורה 2/);
    expect(() => toSeed({ rows: [newRow("a=2")], sliders: [], from: [] })).toThrow(/מחוונים/);
    expect(() => toSeed({ rows: [newRow("y=ax")], sliders: [{ name: "a", value: "", min: "0", max: "1" }], from: [] })).toThrow(/מספר/);
  });
  it("has ready graphs that are complete", () => {
    for (const g of READY) {
      const { seed } = toSeed(readyList(g));
      expect(seed.expressions, g.id).toHaveLength(g.rows.length + g.sliders.length);
      // every letter has a value
      const letters = new Set(g.rows.join(" ").replace(/\\(?:left|right|frac|sqrt|sin|cos|ln|pi|theta|int|sum|le|ge|cdot)(?![a-z])/g, " ").match(/[a-zA-Z]/g));
      const known = new Set([..."xyfgetndr", ...g.sliders.map(([n]) => n)]);
      expect([...letters].filter((l) => !known.has(l)), g.id).toEqual([]);
      for (const row of g.rows) expect(latexToSvg(row, { fontSize: 18, color: "#000" }).svg, row).not.toContain("merror");
    }
  });
});
