import { describe, expect, it } from "vitest";
import { BUILTIN } from "../library/content";
import { searchLibrary } from "../library/search";
import { searchSheets, SHEETS } from "../library/sheets";
import { solvePlane } from "../plane/solve";
import { PROFILES } from "./profiles";
import { itemsOf, placeOf } from "./scope";
import { U4_CARDS } from "./u4";

const topics = PROFILES.u4.tabs.flatMap((t) => t.topics);
const shown = topics.flatMap((t) => itemsOf(BUILTIN, "u4", t));

describe("the profile of 4 units", () => {
  it("lists cards that exist, each in one place, and uses every card that was written for it", () => {
    const ids = new Set(BUILTIN.map((i) => i.id));
    const listed = Object.values(U4_CARDS).flat();
    for (const id of listed) expect(ids, id).toContain(id);
    expect(new Set(listed).size).toBe(listed.length);
    for (const t of Object.keys(U4_CARDS)) expect(topics, t).toContain(t);
    for (const i of BUILTIN.filter((x) => x.topic === "s4.instead")) expect(listed, i.id).toContain(i.id);
    for (const t of topics) expect(itemsOf(BUILTIN, "u4", t).length, t).toBeGreaterThan(2);
  });

  it("has nothing that is only for 5 units", () => {
    for (const i of shown) expect(`${i.title} ${i.body}`, i.id).not.toMatch(/קוסינוסים|מרוכב|אינדוקציה|פרבולה קנונית|אליפסה|ברנולי|בינומי|פיתול|קעיר|f''|\\binom|נגזרת שנייה|לופיטל|\(\\sin x\)'|\\csc|\\cot|רדיאנים/);
    for (const s of SHEETS.filter((x) => x.profiles.includes("u4"))) expect(JSON.stringify(s), s.id).not.toMatch(/קוסינוסים|\\binom|פיתול|f''|ברנולי/);
  });

  it("search stays inside the profile, unless asked", () => {
    const ids = (q: string, all?: boolean) => searchLibrary(BUILTIN, q, "u4", 40, all).map((x) => x.item.id);
    expect(ids("משפט הקוסינוסים")).toEqual([]);
    expect(ids("משפט הקוסינוסים", true).length).toBeGreaterThan(0);
    expect(ids("דה מואבר")).toEqual([]);
    expect(ids("סטיית תקן")).toContain("s4.data/sd");
    expect(ids("בעיית קיצון")).toContain("s4.instead/optimization");
    expect(searchSheets("מרוכבים", "u4")).toEqual([]);
    // and the cards of 4 units don't show up twice for the others
    expect(searchLibrary(BUILTIN, "משפטי חפיפה", "u5").map((x) => x.item.id)).not.toContain("s4.instead/congruence");
    expect(placeOf("u5", BUILTIN.find((i) => i.id === "s4.instead/domain")!)).toBeUndefined();
  });

  it("solves triangles by the law of sines only", () => {
    const sines = solvePlane({ shape: "triangle", data: "BC=9, A=50, B=70", target: "AC", obtuse: false, sinesOnly: true });
    expect(sines.verified).toBe(true);
    expect(() => solvePlane({ shape: "triangle", data: "AB=5, AC=7, BC=8", target: "A", obtuse: false, sinesOnly: true })).toThrow("4 יחידות");
    expect(solvePlane({ shape: "triangle", data: "AB=5, AC=7, BC=8", target: "A", obtuse: false }).verified).toBe(true);
  });
});
