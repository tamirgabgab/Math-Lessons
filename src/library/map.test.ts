import { describe, expect, it } from "vitest";
import { PROFILE_LIST, PROFILES } from "../profiles/profiles";
import { after, before, NEEDS, topicMap } from "./map";
import { TOPICS } from "./topics";

describe("the map of topics", () => {
  it("knows every topic that a profile shows, and only real topics", () => {
    const shown = new Set(PROFILE_LIST.flatMap((p) => p.tabs.flatMap((t) => t.topics)));
    expect([...shown].filter((id) => !NEEDS[id])).toEqual([]);
    expect(Object.entries(NEEDS).flat(2).filter((id) => !TOPICS[id])).toEqual([]);
  });
  it.each(PROFILE_LIST.flatMap((p) => ["", ...p.filters.map((f) => f.id)].map((f) => [p.id, f] as const)))("%s %s: what is needed comes first, and no box covers another", (id, filter) => {
    const map = topicMap(PROFILES[id].tabs.filter((t) => !filter || t.filters?.includes(filter)));
    const column = new Map(map.nodes.map((n) => [n.topic, n.column]));
    for (const n of map.nodes) {
      for (const need of n.needs) expect(column.get(need)).toBeLessThan(n.column);
      expect(n.row).toBeGreaterThanOrEqual(0);
      expect(n.row).toBeLessThanOrEqual(map.rows - 1);
      for (const other of map.nodes) if (other !== n && other.column === n.column) expect(Math.abs(other.row - n.row)).toBeGreaterThan(0.99);
    }
  });
  it("a topic that isn't taught is replaced by what it needs", () => {
    const map = topicMap(PROFILES.u4.tabs);
    expect(map.nodes.find((n) => n.topic === "exp.growth")?.needs).toEqual(["exp.logs", "seq.geometric"]);
    expect(before(topicMap(PROFILES.u5.tabs), "calc.integral")).toContain("alg.basics");
    expect(after(topicMap(PROFILES.al.tabs), "linalg.eigen")).toEqual(new Set(["linalg.jordan", "linalg.bilinear"]));
  });
});
