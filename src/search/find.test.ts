import { describe, expect, it } from "vitest";
import { TOOL_GROUPS, toolInfo } from "../board/tools";
import { EXERCISES } from "../exercises";
import { BUILTIN } from "../library/content";
import { PROFILE_LIST } from "../profiles/profiles";
import { SIMS } from "../sim";
import type { BoardMeta, Student } from "../storage/db";
import { boardActionHits, findAll, fit, keyOf, lineOf, type Hit, type Sources } from "./find";
import { leave, take } from "./handoff";

const lesson = (id: string, title: string, more: Partial<BoardMeta> = {}): BoardMeta => ({ id, title, student: "", subject: "", isTemplate: false, pageCount: 1, createdAt: 1, updatedAt: 1, ...more });
const base: Sources = {
  profile: "u5", all: true, actions: boardActionHits(), items: BUILTIN, exercises: EXERCISES, students: [{ id: "s1", name: "נועה", profile: "u4" } as Student],
  boards: [lesson("b1", "שיעור ראשון", { student: "נועה", text: ["שלום", "x^2-4x+3=0\nמשפט ויאטה"] }), lesson("b2", "אינטגרלים", { studentId: "s2" }), lesson("b3", "עוד אינטגרלים", { studentId: "s1" })],
};
const find = (q: string, s: Partial<Sources> = {}) => findAll(q, { ...base, ...s });
const of = (q: string, kind: Hit["kind"], s: Partial<Sources> = {}) => find(q, s).find((g) => g.kind === kind)?.hits ?? [];

describe("one search", () => {
  it("finds every tool and every simulation by its name, first of its kind", () => {
    for (const id of TOOL_GROUPS.flatMap((g) => g.tools)) {
      const [first] = of(toolInfo(id, "u5").title, "tool");
      expect(first && keyOf(first), id).toBe(`tool/${id}`);
    }
    for (const id of ["riemann", "taylor", "projectile", "clt"] as const) expect(of(SIMS[id].title, "sim").map(keyOf)).toContain(`sim/${id}`);
  });

  it("finds a lesson by what is written in it, with the page", () => {
    const [hit] = of("ויאטה", "lesson");
    expect(hit).toMatchObject({ kind: "lesson", page: 2, line: "משפט ויאטה", board: { id: "b1" } });
    expect(of("x^2-4x", "lesson")[0]).toMatchObject({ page: 2 });
  });

  it("finds a lesson by its tag", () => {
    expect(of("מתכונת", "lesson", { boards: [...base.boards, lesson("b4", "רביעי", { tags: ["לפני המתכונת"] })] }).map(keyOf)).toEqual(["lesson/b4"]);
  });

  it("the lessons of the same student come first", () => {
    expect(of("אינטגרלים", "lesson").map(keyOf)).toEqual(["lesson/b2", "lesson/b3"]);
    expect(of("אינטגרלים", "lesson", { studentId: "s1" }).map(keyOf)).toEqual(["lesson/b3", "lesson/b2"]);
  });

  it("puts first the kind that fits by its name", () => {
    expect(find("נועה")[0].kind).toBe("student");
    expect(find("מחשבון")[0].hits[0]).toMatchObject({ kind: "tool", id: "calculator" });
    expect(find("תרגיל סדרה")[0].kind).toBe("exercise");
    expect(find("משפט הסינוסים")[0].kind).toBe("card");
  });

  it("4 units: only their own, until everything is asked for", () => {
    expect(of("לפלס", "tool", { profile: "u4", all: false })).toEqual([]);
    expect(of("לפלס", "tool", { profile: "u4", all: true })).toHaveLength(1);
    expect(of("פורייה", "sim", { profile: "u4", all: false })).toEqual([]);
  });

  it("nothing for nothing, and every result has a name and a key of its own", () => {
    expect(find("  ")).toEqual([]);
    expect(find("קקקקקק")).toEqual([]);
    for (const p of PROFILE_LIST) for (const q of ["נגזרת", "התפלגות", "מטריצה", "שדה", "מעגל"]) {
      const hits = findAll(q, { ...base, profile: p.id }).flatMap((g) => g.hits);
      expect(new Set(hits.map(keyOf)).size).toBe(hits.length);
      for (const h of hits) expect(lineOf(h).title, keyOf(h)).not.toBe("");
    }
  });

  it("works before the exercises are loaded", () => expect(find("סדרה", { exercises: null }).length).toBeGreaterThan(0));
  it("a prefix doesn't matter", () => expect(fit("הנגזרות", "נגזרות ומשיקים")).toBeGreaterThan(0));
});

describe("from the home screen to a new lesson", () => {
  it("is given once, and only to its own lesson", () => {
    const hit: Hit = { kind: "sim", id: "riemann" };
    leave("new", hit);
    expect(take("other")).toBeNull();
    expect(take("new")).toBe(hit);
    expect(take("new")).toBeNull();
  });
});
