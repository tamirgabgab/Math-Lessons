import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { paragraphHtml } from "../para/renderParagraph";
import { TOPICS } from "../library/topics";
import { CHECKS } from "./checks";
import { near, valueOf } from "./checks/num";
import { PROFILES } from "../profiles/profiles";
import { exercisesOf, searchExercises } from "./find";
import { hasExercises } from "./topics";
import { EXERCISES } from ".";

describe("the exercise bank", () => {
  it("has unique ids, known topics, and a check for every exercise", () => {
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
    for (const e of EXERCISES) {
      expect(TOPICS[e.topic], e.id).toBeDefined();
      expect(e.solution.length, e.id).toBeGreaterThan(1);
    }
    expect(Object.keys(CHECKS).sort()).toEqual(EXERCISES.map((e) => e.id).sort());
  });

  it("every topic of the two Bagrut profiles has five exercises, of every level", () => {
    for (const profile of ["u5", "u4"] as const) {
      for (const topic of PROFILES[profile].tabs.flatMap((t) => t.topics)) {
        const list = exercisesOf(EXERCISES, profile, topic);
        expect(list.length, `${profile}: ${topic}`).toBeGreaterThanOrEqual(5);
        expect(new Set(list.map((e) => e.level)).size, `${profile}: ${topic}`).toBe(3);
      }
    }
    expect([...new Set(EXERCISES.map((e) => e.topic))].filter((t) => !hasExercises(t))).toEqual([]);
    for (const p of Object.values(PROFILES)) for (const t of p.tabs.flatMap((x) => x.topics)) if (hasExercises(t)) expect(EXERCISES.some((e) => e.topic === t), t).toBe(true);
  });

  it("4 units get nothing of 5 units, and the search looks at the topic, the level and the text", () => {
    const four = exercisesOf(EXERCISES, "u4");
    expect(four.some((e) => e.units === "u5")).toBe(false);
    expect(exercisesOf(EXERCISES, "u5").some((e) => e.units === "u4")).toBe(false);

    const hard = searchExercises(EXERCISES, "סדרה הנדסית קשה", "u5");
    expect(hard.every((e) => e.level === 3)).toBe(true);
    // the topic comes first; a sequence of another topic that turns out geometric comes after it
    expect(hard.map((e) => e.topic)).toEqual(["seq.geometric", "seq.geometric", "seq.general"]);
    expect(searchExercises(EXERCISES, "פירמידה", "u5").map((e) => e.id)).toContain("space.angles/pyramid"); // written "בפירמידה"
    expect(searchExercises(EXERCISES, "סירה", "u5").map((e) => e.id)).toEqual(["word.motion/river"]);
    expect(searchExercises(EXERCISES, "סירה", "u4")).toEqual([]);
    expect(searchExercises(EXERCISES, "אינדוקציה", "u4")).toEqual([]);
    expect(searchExercises(EXERCISES, "", "u5")).toEqual([]);
  });

  it.each(EXERCISES.map((e) => [e.id, e] as const))("%s: the solution says what a calculation gives", (id, e) => {
    const text = e.solution.join("\n");
    const pieces = Object.entries(CHECKS[id]());
    expect(pieces.length).toBeGreaterThan(0);
    for (const [piece, value] of pieces) {
      expect(text, `${id} doesn't say ${piece}`).toContain(piece);
      if (typeof value === "boolean") expect(value, `${id}: ${piece}`).toBe(true);
      else if (typeof value === "function") {
        for (const x of [0.37, 1.61, 2.3, 4.9]) expect(near(valueOf(piece, x), value(x), 1e-5), `${id}: ${piece} at ${x}: ${valueOf(piece, x)}, calculated ${value(x)}`).toBe(true);
      } else {
        const written = valueOf(piece);
        // a rounded number is right up to half a unit of its last digit
        const digits = /\\approx/.test(piece) ? (/\.(\d+)\D*$/.exec(piece)?.[1].length ?? 0) : null;
        expect(digits === null ? near(written, value) : Math.abs(written - value) <= 0.5001 * 10 ** -digits, `${id}: ${piece}, calculated ${value}`).toBe(true);
      }
    }
  });

  it("every exercise renders, with no Hebrew inside LaTeX", () => {
    for (const e of EXERCISES) {
      for (const source of [e.question, ...e.solution]) {
        for (const latex of mathFragments(parseParagraph(source))) {
          expect(latex, e.id).not.toMatch(/[֐-׿]/);
          expect(latexToSvg(latex, { fontSize: 20, color: "#000" }).svg, `${e.id}: ${latex}`).not.toMatch(/"red"/);
        }
        const text = paragraphHtml(parseParagraph(source), { fontSize: 20, color: "#000" }).replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]*>/g, "");
        expect(text, e.id).not.toMatch(/[$\\]|\*\*/);
      }
    }
  }, 60_000);
});
