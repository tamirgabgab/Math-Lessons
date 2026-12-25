import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { paragraphHtml } from "../para/renderParagraph";
import { PROFILE_LIST, PROFILES } from "../profiles/profiles";
import { BUILTIN } from "./content";
import { searchLibrary } from "./search";
import { TOPICS } from "./topics";

const ids = (query: string, profile: "u5" | "al" = "u5") => searchLibrary(BUILTIN, query, profile).map((x) => x.item.id);

describe("built-in content", () => {
  it("has unique ids and known topics", () => {
    expect(new Set(BUILTIN.map((i) => i.id)).size).toBe(BUILTIN.length);
    for (const i of BUILTIN) expect(TOPICS[i.topic], i.id).toBeDefined();
  });

  it("every topic of linear algebra and calculus 1 has content", () => {
    for (const t of [PROFILES.al, PROFILES.calc1].flatMap((p) => p.tabs.flatMap((x) => x.topics))) {
      expect(BUILTIN.filter((i) => i.topic === t).length, t).toBeGreaterThan(0);
    }
  });

  it("every topic of the 5-unit profile has content", () => {
    for (const t of PROFILES.u5.tabs.flatMap((x) => x.topics)) {
      expect(BUILTIN.filter((i) => i.topic === t).length, t).toBeGreaterThan(2);
    }
  });

  it("every topic of every profile exists", () => {
    for (const t of PROFILE_LIST.flatMap((p) => p.tabs.flatMap((x) => x.topics))) expect(TOPICS[t], t).toBeDefined();
  });

  it("every formula renders, with no Hebrew inside LaTeX", () => {
    for (const i of BUILTIN) {
      const fragments = i.kind === "formula" ? [i.body] : mathFragments(parseParagraph(i.body));
      for (const latex of fragments) {
        expect(latex, i.id).not.toMatch(/[֐-׿]/);
        expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), `${i.id}: ${latex}`).not.toThrow();
      }
      if (i.kind !== "formula") {
        const html = paragraphHtml(parseParagraph(i.body), { fontSize: 20, color: "#000" });
        const text = html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]*>/g, "");
        expect(text, i.id).not.toMatch(/[$\\]|\*\*/); // no unparsed marks left
      }
    }
  });
});

describe("search", () => {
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
