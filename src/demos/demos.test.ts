import { describe, expect, it } from "vitest";
import { TOOLS } from "../board/tools";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { PROFILE_LIST } from "../profiles/profiles";
import { SIMS } from "../sim";
import { readState } from "../sim/types";
import { demoLesson } from "./lessons";
import { DEMOS, demoId, isDemo } from "./list";

describe("demo lessons", () => {
  it("there is one for every profile", () => {
    expect(DEMOS.map((d) => d.profile)).toEqual(PROFILE_LIST.map((p) => p.id));
    expect(isDemo({ id: demoId("u5") })).toBe(true);
    expect(isDemo({ id: crypto.randomUUID() })).toBe(false);
  });

  it.each(DEMOS.map((d) => [d.profile, d] as const))("%s: a question, a graph, a checked solution and a formula sheet, and all of it can be drawn", (profile) => {
    const demo = demoLesson(profile);
    expect(demo.verified).toBe(true);
    expect(demo.pages).toHaveLength(3);
    const blocks = demo.pages.flatMap((p) => [...p.text, ...p.side]);
    expect(blocks.some((b) => b.kind === "graph")).toBe(true);
    expect(blocks.some((b) => b.kind === "math")).toBe(true);
    expect(blocks.some((b) => b.kind === "sim" || b.kind === "figure")).toBe(true);
    expect(demo.pages[1].text.length).toBeGreaterThan(3);

    // the tool that is named on the second page belongs to the profile
    const tools = PROFILE_LIST.find((p) => p.id === profile)!.tabs.flatMap((t) => t.tools);
    const heading = demo.pages[1].text[0];
    const named = tools.filter((t) => heading.kind === "para" && heading.source.includes(`**${TOOLS[t]?.title}**`));
    expect(named.length).toBeGreaterThan(0);

    for (const b of blocks) {
      if (b.kind === "figure") expect(b.shapes.length).toBeGreaterThan(2);
      if (b.kind === "sim") {
        const start = SIMS[b.sim].initial;
        // every value that is given is one that the simulation knows
        for (const [k, v] of Object.entries(b.state ?? {})) expect(typeof start[k], `${b.sim}.${k}`).toBe(typeof v);
        expect(SIMS[b.sim].draw(readState(start, b.state), () => true).svg).not.toMatch(/NaN|undefined/);
      }
      if (b.kind === "graph") for (const e of b.seed.expressions) expect(e.latex).not.toMatch(/undefined|NaN|\$|[א-ת]/);
      const latex = b.kind === "math" ? [b.latex] : b.kind === "para" ? mathFragments(parseParagraph(b.source)) : [];
      if (b.kind === "para") expect(b.source).not.toMatch(/undefined|NaN|`/);
      for (const l of latex) {
        expect(l.replace(/\\text\{[^}]*\}/g, "")).not.toMatch(/[א-ת]|undefined|NaN/);
        expect(() => latexToSvg(l, { fontSize: 20, color: "#000" }), l).not.toThrow();
      }
    }
  });
});
