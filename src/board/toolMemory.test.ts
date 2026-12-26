import { describe, expect, it } from "vitest";
import { filterSections } from "../ui/Menu";
import { known, toggled, withRecent } from "./toolMemory";
import { ACTION_IDS, defaultKeys } from "./keys";

describe("the last tools and the stars", () => {
  it("keeps the last five, each of them once", () => {
    const list = ["steps", "study", "chance", "trig", "steps", "words", "plane"].reduce<string[]>((l, id) => withRecent(l, id), []);
    expect(list).toEqual(["plane", "words", "steps", "trig", "chance"]);
  });
  it("turns a star on and off, and leaves out a tool that is gone", () => {
    expect(toggled(toggled(["steps"], "study"), "steps")).toEqual(["study"]);
    expect(known(["steps", "vectors", 3])).toEqual(["steps"]);
    expect(known(null)).toEqual([]);
  });
  it("doesn't show a tool twice in a search", () => {
    const item = { id: "steps", label: "משוואות", onSelect: () => {} };
    expect(filterSections([{ title: "אחרונים", chips: true, items: [item] }, { items: [item] }], "משו")).toHaveLength(1);
  });
  it("every shortcut opens one thing", () => {
    const keys = ACTION_IDS.map(defaultKeys).filter(Boolean);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
