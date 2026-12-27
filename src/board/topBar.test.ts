import { describe, expect, it, vi } from "vitest";
vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {}, removeItem: () => {} });
import { DEFAULTS } from "../settings";
import { CHOICES, hiddenOf, MOST, nudged, placed, readBar, shortName, sizeOfBar, without, type Bar } from "./topBar";

const bar: Bar = { main: ["equation", "paragraph", "graph"], side: ["knowledge", "pdf"] };
describe("the top bar", () => {
  it("comes with what it always had, and the calculator where the colours were", () => {
    expect(DEFAULTS.topBar.side).toEqual(["knowledge", "tool:calculator", "pdf"]);
    expect(readBar()).toEqual(DEFAULTS.topBar);
    expect(hiddenOf(readBar())).toEqual([]);
  });
  it("ignores what is gone, what is always there and what is written twice", () => {
    expect(readBar({ main: ["equation", "tool:gone", "tools", "equation", "tool:calculator"], side: ["equation", "nothing", "pdf"] })).toEqual({ main: ["equation", "tool:calculator"], side: ["pdf"] });
  });
  it("puts a button at a place", () => {
    expect(placed(bar, "graph", "main", 0).main).toEqual(["graph", "equation", "paragraph"]);
    expect(placed(bar, "equation", "main", 2).main).toEqual(["paragraph", "equation", "graph"]);
    expect(placed(bar, "equation", "main", 1).main).toEqual(["equation", "paragraph", "graph"]);
    expect(placed(bar, "equation", "side", 1)).toEqual({ main: ["paragraph", "graph"], side: ["knowledge", "equation", "pdf"] });
    expect(placed(bar, "tidy", "main").main).toEqual(["equation", "paragraph", "graph", "tidy"]);
  });
  it("moves with the arrows, also from one part to the other", () => {
    expect(nudged(bar, "equation", 1).main).toEqual(["paragraph", "equation", "graph"]);
    expect(nudged(bar, "paragraph", -1).main).toEqual(["paragraph", "equation", "graph"]);
    expect(nudged(bar, "graph", 1)).toEqual({ main: ["equation", "paragraph"], side: ["graph", "knowledge", "pdf"] });
    expect(nudged(bar, "knowledge", -1)).toEqual({ main: ["equation", "paragraph", "graph", "knowledge"], side: ["pdf"] });
    expect(nudged(bar, "equation", -1)).toEqual(bar);
    expect(nudged(bar, "pdf", 1)).toEqual(bar);
  });
  it("what was taken off is offered elsewhere", () => {
    expect(hiddenOf(without(without(readBar(), "graph"), "pdf"))).toEqual(["graph", "pdf"]);
  });
  it("there is room for the default and more, and a short name for every action", () => {
    expect(sizeOfBar(readBar())).toBeLessThan(MOST);
    for (const id of CHOICES) if (!id.startsWith("tool:")) expect(shortName(id).length, id).toBeLessThanOrEqual(13);
  });
});
