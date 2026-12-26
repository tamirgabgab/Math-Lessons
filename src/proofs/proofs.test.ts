import { describe, expect, it } from "vitest";
import { proofGrid } from "../draw/proof";
import { latexToSvg } from "../math/latexToSvg";
import { CALCS, calculate } from "./calc";
import { lettersOf } from "./claims";
import { drawScene } from "./figure";
import { PROOFS, reasonOf, sceneOf, TOPICS } from "./library";

describe("ready proofs", () => {
  it("has a list for every topic, and no id twice", () => {
    expect(PROOFS.length).toBeGreaterThanOrEqual(30);
    for (const [t] of TOPICS) expect(PROOFS.filter((p) => p.topic === t).length).toBeGreaterThanOrEqual(7);
    expect(new Set(PROOFS.map((p) => p.id)).size).toBe(PROOFS.length);
  });
  it.each(PROOFS.map((p) => [p.id, p] as const))("%s: every claim holds on every figure", (_, p) => {
    p.variants.forEach((v, k) => {
      const scene = sceneOf(p, k);
      for (const [i, r] of p.rows.entries()) expect(r.claim.holds(scene.points), `${i + 1}. ${r.claim.text} for ${v}`).toBe(true);
      expect(p.prove.holds(scene.points), p.prove.text).toBe(true);
    });
  });
  it.each(PROOFS.map((p) => [p.id, p] as const))("%s: a row leans only on rows before it, and all of them are used", (_, p) => {
    p.rows.forEach((r, i) => { for (const b of r.by ?? []) expect(b, r.claim.text).toBeLessThan(i + 1); });
    const used = new Set(p.rows.flatMap((r) => r.by ?? []));
    p.rows.slice(0, -1).forEach((r, i) => expect(used.has(i + 1), `${i + 1}. ${r.claim.text}`).toBe(true));
    const last = p.rows[p.rows.length - 1].claim.text;
    expect(last.replace("BD = AC", "AC = BD")).toBe(p.prove.text);
  });
  it.each(PROOFS.map((p) => [p.id, p] as const))("%s: everything that is marked is in the drawing", (_, p) => {
    const scene = sceneOf(p);
    const known = new Set(Object.keys(scene.points));
    for (const r of [...p.rows, { claim: p.prove }]) {
      for (const m of r.claim.marks) expect(lettersOf(m.name).every((l) => known.has(l)), m.name).toBe(true);
      expect(drawScene(scene, r.claim.marks).length).toBeGreaterThan(drawScene(scene).length);
    }
  });
  it("a triangle congruent by three parts names them", () => {
    for (const p of PROOFS) for (const r of p.rows) if (/חפיפה לפי/.test(r.reason)) expect(r.by!.length, `${p.id}: ${reasonOf(r)}`).toBeGreaterThanOrEqual(2);
  });
  it("becomes a table", () => {
    const p = PROOFS[0];
    const t = proofGrid({ given: p.given, prove: p.prove.text, rows: p.rows.map((r) => ({ claim: r.claim.text, reason: reasonOf(r) })), reasons: true, numbers: true });
    expect(t.filter((s) => s.type === "text").length).toBeGreaterThan(p.rows.length * 2);
  });
});

describe("calculations", () => {
  const tight = (s: string) => s.replace(/\\ |\s/g, "");
  it.each(CALCS.flatMap((c) => c.examples.map(([name, d, t]) => [`${c.label}: ${name}`, c, d, t] as const)))("%s", (_, c, d, t) => {
    const s = calculate(c.id, d, t);
    expect(s.verified).toBe(true);
    for (const x of s.steps) if (x.latex) expect(() => latexToSvg(x.latex!, { fontSize: 20, color: "#000" }), x.latex).not.toThrow();
    expect(s.drawing.length).toBeGreaterThan(4);
  });
  const answer = (...a: Parameters<typeof calculate>) => tight(calculate(...a).answer);
  it("finds the values", () => {
    expect(answer("thales", "AD=x, DB=4, AE=x+3, EC=10", "AD, AC")).toBe("AD=2,AC=15");
    expect(answer("thales", "AD:DB=2:3, AB=15, DE=6", "AD, BC")).toBe("AD=6,BC=15");
    expect(answer("chords", "PA=4, PB=6, CD=11", "PC")).toBe(String.raw`PC=3\lorPC=8`);
    expect(answer("tangent", "PA=a, AB=3a", "PT")).toBe("PT=2a");
    expect(answer("altitude", "AC=6, BC=8", "CD")).toBe(String.raw`CD=\frac{24}{5}`);
    expect(answer("incircle", "AB=7, BC=9, AC=8", "AD, BD, CE")).toBe("AD=3,BD=4,CE=5");
    expect(answer("similar", "AB=6, DE=4, S1=27", "S2")).toBe("S_{2}=12");
    expect(answer("tangent", "TP=6, AB=5", "AP")).toBe("PA=4");
  });
  it("leaves out what the question doesn't need", () => {
    expect(calculate("tangent", "PT=6, AB=5", "PA").steps.some((s) => s.latex === "PB=9")).toBe(false);
  });
  it("says what is wrong", () => {
    expect(() => calculate("thales", "AD=4", "AC")).toThrow(/חסרים נתונים/);
    expect(() => calculate("thales", "AD=4, DB=5, AB=10", "AC")).toThrow(/סותרים/);
    expect(() => calculate("altitude", "AC=8, AB=6", "BC")).toThrow(/לא אפשריים/);
    expect(() => calculate("thales", "XY=4", "AC")).toThrow(/אין כאן קטע/);
    expect(() => calculate("thales", "AD 4", "AC")).toThrow(/לא הבנתי/);
  });
});
