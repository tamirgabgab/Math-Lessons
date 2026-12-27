import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { paragraphHtml } from "../para/renderParagraph";
import { PROFILE_LIST, PROFILES } from "../profiles/profiles";
import { currentIds, REPLACED_IDS } from "./aliases";
import { BUILTIN } from "./content";
import { formulasOf, searchLibrary } from "./search";
import { TOPICS } from "./topics";

const ids = (query: string, profile: "u5" | "al" = "u5") => searchLibrary(BUILTIN, query, profile).map((x) => x.item.id);

describe("built-in content", () => {
  it("has unique ids and known topics", () => {
    expect(new Set(BUILTIN.map((i) => i.id)).size).toBe(BUILTIN.length);
    for (const i of BUILTIN) expect(TOPICS[i.topic], i.id).toBeDefined();
  });

  it("every topic of the finished profiles has content", () => {
    for (const t of [PROFILES.u5, PROFILES.u4, PROFILES.calc1, PROFILES.calc2, PROFILES.ode, PROFILES.prob, PROFILES.mech, PROFILES.elec].flatMap((p) => p.tabs.flatMap((x) => x.topics))) {
      expect(BUILTIN.filter((i) => i.topic === t).length, t).toBeGreaterThan(2);
    }
  });

  it("every topic of linear algebra has content", () => {
    for (const t of PROFILES.al.tabs.flatMap((x) => x.topics)) expect(BUILTIN.filter((i) => i.topic === t).length, t).toBeGreaterThan(0);
  });

  it("the calculus cards of the site from before still lead to a card", () => {
    const ids = new Set(BUILTIN.map((i) => i.id));
    const kept = ["inf.limits/heine", "inf.limits/sinx", "inf.riemann/ftc", "inf.sup/archimedes", ...["arithmetic", "e", "limit", "monotone", "sandwich"].map((x) => `inf.sequences/${x}`)];
    for (const id of currentIds([...kept, ...Object.keys(REPLACED_IDS)])) expect(ids, id).toContain(id);
    for (const id of Object.keys(REPLACED_IDS)) expect(ids, id).not.toContain(id);
  });

  it("every topic of every profile exists", () => {
    for (const t of PROFILE_LIST.flatMap((p) => p.tabs.flatMap((x) => x.topics))) expect(TOPICS[t], t).toBeDefined();
  });

  it("every tab filter exists, and every filter shows some tab", () => {
    for (const p of PROFILE_LIST) {
      const ids = p.filters.map((f) => f.id);
      for (const t of p.tabs) for (const f of t.filters ?? []) expect(ids, `${p.id}/${t.id}`).toContain(f);
      for (const f of ids) expect(p.tabs.some((t) => t.filters?.includes(f)), `${p.id}: ${f}`).toBe(true);
      if (p.defaultFilter) expect(ids).toContain(p.defaultFilter);
    }
  });

  it("every formula renders, with no Hebrew inside LaTeX", () => {
    for (const i of BUILTIN) {
      const fragments = i.kind === "formula" ? [i.body] : mathFragments(parseParagraph(i.body));
      for (const latex of fragments) {
        expect(latex, i.id).not.toMatch(/[֐-׿]/);
        expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), `${i.id}: ${latex}`).not.toThrow();
        // a command that MathJax doesn't know is drawn in red and not reported
        expect(latexToSvg(latex, { fontSize: 20, color: "#000" }).svg, `${i.id}: ${latex}`).not.toMatch(/"red"/);
      }
      if (i.kind !== "formula") {
        const html = paragraphHtml(parseParagraph(i.body), { fontSize: 20, color: "#000" });
        const text = html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]*>/g, "");
        expect(text, i.id).not.toMatch(/[$\\]|\*\*/); // no unparsed marks left
      }
    }
  }, 60_000); // hundreds of cards
});

describe("search", () => {
  it("gives the \"/\" menu only formulas of the profile", () => {
    const found = (query: string, profile: "u5" | "u4" | "al") => formulasOf(BUILTIN, profile)(query);
    expect(found("נוסחת השורשים", "u5")[0].body).toContain("\\sqrt");
    expect(found("ש", "u5")).toEqual([]);
    expect(found("נגזרת", "u4").every((x) => x.kind === "formula")).toBe(true);
    expect(found("תוחלת", "al")).toEqual([]);
  });
  it("finds by title, keyword and Hebrew prefix", () => {
    expect(ids("ויאטה")[0]).toBe("alg.equations/vieta");
    expect(ids("משפט הסינוסים")[0]).toBe("trig.plane/sine-law");
    expect(ids("בייס")[0]).toBe("prob.conditional/bayes");
    expect(ids("שלושת האנכים")[0]).toBe("space.angles/three");
    expect(ids("דה מואבר")[0]).toBe("cx.polar/de-moivre");
  });

  it("says where a borrowed result comes from, and puts the own profile first", () => {
    const [first] = searchLibrary(BUILTIN, "ויאטה", "al");
    expect(first).toMatchObject({ item: { id: "alg.equations/vieta" }, from: "בגרות 5 יחידות" });
    const complex = searchLibrary(BUILTIN, "צמוד", "al");
    expect(complex[0].from).toBeUndefined();
  });

  it("returns nothing for an empty or unknown query", () => {
    expect(ids("  ")).toEqual([]);
    expect(ids("קקטוס")).toEqual([]);
  });
});
