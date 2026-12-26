import { describe, expect, it } from "vitest";
import { PROFILE_LIST, PROFILES } from "../profiles/profiles";
import { filterSections } from "../ui/Menu";
import { TOOL_GROUPS, toolGroups, TOOLS } from "./tools";

const all = TOOL_GROUPS.flatMap((g) => g.tools);

describe("the tools menu", () => {
  it.each(PROFILE_LIST.filter((p) => !p.closed).map((p) => p.id))("%s has every tool once, its own first", (id) => {
    const groups = toolGroups(id);
    expect(groups.flatMap((g) => g.tools).sort()).toEqual([...all].sort());
    expect(groups[0].main).toBe(true);
  });

  it("a closed profile has only the tools of its own tabs", () => {
    const own = new Set(PROFILES.u4.tabs.flatMap((t) => t.tools).filter((id) => id !== "graph"));
    expect(toolGroups("u4").flatMap((g) => g.tools).sort()).toEqual([...own].sort());
    for (const id of ["trig", "gauss", "induction", "parameter", "derive", "words"]) expect(own, id).not.toContain(id);
  });

  it("every tool has a title, and every profile tool is in the menu", () => {
    for (const id of all) expect(TOOLS[id]?.title, id).toBeTruthy();
    for (const p of PROFILE_LIST) for (const id of p.tabs.flatMap((t) => t.tools)) if (id !== "graph") expect(all, id).toContain(id);
  });

  it("search looks at names, descriptions and subjects", () => {
    const sections = toolGroups("calc1").map((g) => ({ title: g.title, items: g.tools.map((id) => ({ id, label: TOOLS[id]!.title, description: TOOLS[id]!.description, onSelect: () => {} })) }));
    const find = (q: string) => filterSections(sections, q).flatMap((s) => s.items.map((i) => i.id));
    expect(find("טיילור")).toEqual(["taylor"]);
    expect(find("רימן")[0]).toBe("riemann");
    expect(find("וקטור")[0]).toBe("spatial");
    expect(find("לגרנז׳")).toEqual(find("לגרנז'"));
    expect(find("וקטור מכפלות")).toEqual(["spatial"]);
    expect(find("  ")).toHaveLength(all.length);
    expect(find("קקטוס")).toEqual([]);
  });
});
