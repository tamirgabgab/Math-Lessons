import { describe, expect, it } from "vitest";
import { latexToSvg } from "../../math/latexToSvg";
import { mathFragments, parseParagraph } from "../../para/parse";
import { near, valueOf } from "../checks/num";
import { exercisesOf } from "../find";
import { EXERCISES } from "..";
import { exerciseTabs } from "../topics";
import { frac, poly, sqrt, terms } from "./make";
import { MAKERS, similar } from ".";

/** The same numbers every time. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const byId = new Map(EXERCISES.map((e) => [e.id, e]));

describe("a similar exercise", () => {
  it("writes numbers and polynomials the way they are written by hand", () => {
    expect([frac(6, 4), frac(-2, 4), frac(6, 3), frac(0, 5), frac(3, -6)]).toEqual(["\\frac{3}{2}", "-\\frac{1}{2}", "2", "0", "-\\frac{1}{2}"]);
    expect([poly([1, -3, 0]), poly([-1, 0, 2]), poly([2, -1, -5]), poly([0, 0])]).toEqual(["x^2-3x", "-x^2+2", "2x^2-x-5", "0"]);
    expect(terms([[[1, 2], "x"], [[-7, 3], ""]])).toBe("\\frac{1}{2}x-\\frac{7}{3}");
    expect([sqrt(72), sqrt(25), sqrt(7)]).toEqual(["6\\sqrt{2}", "5", "\\sqrt{7}"]);
  });

  it("exists for at least two exercises of every topic, for 5 units and for 4", () => {
    expect(Object.keys(MAKERS).filter((id) => !byId.has(id))).toEqual([]);
    for (const profile of ["u5", "u4"] as const) {
      const few = exerciseTabs(profile).flatMap((t) => t.topics).filter((t) => exercisesOf(EXERCISES, profile, t).filter((e) => MAKERS[e.id]).length < 2);
      expect(few, profile).toEqual([]);
    }
  });

  it.each(Object.keys(MAKERS))("%s: the solution says what a calculation gives, for many numbers", (id) => {
    const e = byId.get(id)!;
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const made = similar(e, [], seeded(seed * 7919))!;
      expect(made, id).not.toBeNull();
      seen.add(made.question);
      expect(made.question).not.toBe(e.question);
      const text = made.solution.join("\n");
      const where = `${made.question}\n${text}`;
      // two signs in a row, a coefficient of 1, or a number with the noise of the computer
      for (const latex of [made.question, ...made.solution].flatMap((s) => mathFragments(parseParagraph(s)))) {
        expect(latex, where).not.toMatch(/[+-][+-]|\$\{|\+-|NaN|undefined|Infinity|null|\d\.\d{7}|\{\}|--|\$\{|[-+(]0[a-z]/);
        expect(latex, where).not.toMatch(/(?<![\d.}_^]|frac)1(?=[xyzt](?![a-z]))/);
      }
      const pieces = Object.entries(made.check());
      expect(pieces.length, id).toBeGreaterThan(0);
      for (const [piece, value] of pieces) {
        expect(text.includes(piece), `doesn't say ${piece}\n${where}`).toBe(true);
        if (typeof value === "boolean") expect(value, `${piece}\n${where}`).toBe(true);
        else if (typeof value === "function") {
          for (const x of [0.37, 1.61, 2.3, 4.9]) expect(near(valueOf(piece, x), value(x), 1e-5), `${piece} at ${x}: ${valueOf(piece, x)}, calculated ${value(x)}\n${where}`).toBe(true);
        } else {
          const written = valueOf(piece);
          const digits = /\\approx/.test(piece) ? (/\.(\d+)\D*$/.exec(piece)?.[1].length ?? 0) : null;
          expect(digits === null ? near(written, value) : Math.abs(written - value) <= 0.5001 * 10 ** -digits, `${piece}: ${written}, calculated ${value}\n${where}`).toBe(true);
        }
      }
    }
    expect(seen.size, `${id} has few versions`).toBeGreaterThanOrEqual(5);
  }, 30_000);

  it("renders", () => {
    for (const id of Object.keys(MAKERS)) {
      for (const seed of [3, 17, 29]) {
        const made = similar(byId.get(id)!, [], seeded(seed))!;
        for (const source of [made.question, ...made.solution]) {
          for (const latex of mathFragments(parseParagraph(source))) {
            expect(latex, id).not.toMatch(/[֐-׿]/);
            expect(latexToSvg(latex, { fontSize: 20, color: "#000" }).svg.includes('"red"'), `${id}: ${latex}`).toBe(false);
          }
        }
      }
    }
  }, 60_000);

  it("doesn't come back to a question that was shown, while there are others", () => {
    const e = byId.get("alg.equations/quadratic")!;
    const random = seeded(5);
    const shown: string[] = [];
    for (let i = 0; i < 30; i++) shown.push(similar(e, shown, random)!.question);
    expect(new Set(shown).size).toBe(30);
    expect(similar(byId.get("geo.triangles/congruent")!)).toBeNull();
  });
});
