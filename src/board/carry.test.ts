import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { describe, expect, it } from "vitest";
import type { Page } from "../storage/db";
import { carried, landed, landing, pagesAfter, type Move } from "./carry";
import { gotoOf } from "./links";

const el = (id: string, more: object = {}) => ({ id, type: "image", x: 0, y: 0, groupIds: [], ...more }) as unknown as ExcalidrawElement;
const page = (id: string, ...elements: ExcalidrawElement[]): Page => ({ id, elements });
const link = (page: string, item?: string) => ({ customData: { goto: { page, item } } });
const said = (pages: readonly Page[]) => pages.map((p) => `${p.id}:${p.elements.map((x) => x.id).join("")}`).join(" ");
const move = (over: Partial<Move> = {}): Move => ({ from: "A", to: page("B", el("3")), fresh: false, olds: [el("1", { y: 5 })], items: [el("x", { y: 90 })], away: true, ...over });

describe("items that go to another page", () => {
  it("land under what is there, in its column", () => {
    const there = { x: 100, y: 0, width: 300, height: 200 };
    expect(landing({ x: 150, y: 500, width: 50, height: 20 }, there, 30, { x: 7, y: 7 })).toEqual({ x: 0, y: -270 });
    // out of sight at the side
    expect(landing({ x: 900, y: 0, width: 50, height: 20 }, there, 30, { x: 7, y: 7 })).toEqual({ x: -550, y: 230 });
    // at the top of an empty page, which may be scrolled
    expect(landing({ x: 900, y: 400, width: 50, height: 20 }, null, 30, { x: -40, y: 1000 })).toEqual({ x: -40, y: 660 });
  });

  it("get new ids, and keep only the ties between them", () => {
    const [arrow, box, text, brace] = landed([
      el("arrow", { startBinding: { elementId: "box", gap: 1 }, endBinding: { elementId: "other" }, frameId: "frame", groupIds: ["g", "h"] }),
      el("box", { boundElements: [{ id: "arrow", type: "arrow" }, { id: "gone", type: "arrow" }], groupIds: ["h"] }),
      el("text", { containerId: "box" }),
      el("brace", { customData: { kind: "brace", of: ["box", "arrow"], at: { x: 10, y: 20, width: 5, height: 5 } } }),
    ], { x: 3, y: -50 }) as unknown as (Record<string, unknown> & { id: string; groupIds: string[] })[];
    expect(new Set(["arrow", "box", "text", "brace", arrow.id, box.id, text.id, brace.id]).size).toBe(8);
    expect(arrow).toMatchObject({ x: 3, y: -50, startBinding: { elementId: box.id, gap: 1 }, endBinding: null, frameId: null });
    expect(arrow.groupIds[1]).toBe(box.groupIds[0]);
    expect([...arrow.groupIds]).not.toContain("h");
    expect(box.boundElements).toEqual([{ id: arrow.id, type: "arrow" }]);
    expect(box).not.toHaveProperty("startBinding");
    expect(text.containerId).toBe(box.id);
    const [side, eq] = landed([el("side", {}), el("eq", { customData: { kind: "math", bonds: [{ shape: "side", key: "s0" }, { shape: "stays", key: "s1" }] } })], { x: 0, y: 0 });
    expect(eq.customData!.bonds).toEqual([{ shape: side.id, key: "s0" }]);
    const [graph, line, alone] = landed([el("graph", {}), el("line", { customData: { kind: "math", graph: "graph", letters: "y=ax" } }), el("alone", { customData: { kind: "math", graph: "stays", letters: "y=ax" } })], { x: 0, y: 0 });
    expect([line.customData!.graph, alone.customData!.graph]).toEqual([graph.id, undefined]);
    // the brace isn't moved a second time after its items
    expect(brace.customData).toMatchObject({ of: [box.id, arrow.id], at: { x: 13, y: -30, width: 5 } });
  });

  it("are on one page only, also after they are brought back and sent again", () => {
    const m = move();
    const before = [page("A", el("1"), el("2")), page("B", el("3")), page("C")];
    const live = carried("A", before[0].elements, m);
    expect(live.map((x) => x.id)).toEqual(["2"]);
    const after = pagesAfter(before, m, "A");
    expect(said(after)).toBe("A:12 B:3x C:"); // the page on the screen is changed on the board itself
    expect(after[1].elements[1].y).toBe(90);
    expect(said(pagesAfter(after, m, "A"))).toBe(said(after)); // nothing twice
    const back = { ...m, away: false };
    expect(said(pagesAfter(after, back, "A"))).toBe("A:12 B:3 C:");
    expect(carried("A", live, back).map((x) => x.id)).toEqual(["2", "1"]);
    // brought back from another page
    expect(said(pagesAfter([page("A", el("2")), after[1], page("C")], back, "C"))).toBe("A:21 B:3 C:");
    expect(carried("C", before[2].elements, m)).toBe(before[2].elements);
  });

  it("take along the page that was made for them", () => {
    const m = move({ to: page("N"), fresh: true });
    const after = pagesAfter([page("A", el("1")), page("C")], m, "A");
    expect(said(after)).toBe("A:1 N:x C:");
    expect(said(pagesAfter(after, { ...m, away: false }, "A"))).toBe("A:1 C:");
    // something else was written there in the meantime
    const used = [after[0], page("N", ...after[1].elements, el("9")), after[2]];
    expect(said(pagesAfter(used, { ...m, away: false }, "A"))).toBe("A:1 N:9 C:");
  });

  it("are followed by the links to them", () => {
    const pages = [page("A", el("1")), page("B"), page("C", el("4", link("A", "1")), el("5", link("A")), el("6", link("A", "2")))];
    const after = pagesAfter(pages, move({ to: pages[1] }), "A");
    expect(after[2].elements.map((x) => gotoOf(x))).toEqual([{ page: "B", item: "x" }, { page: "A" }, { page: "A", item: "2" }]);
    expect(pagesAfter(after, move({ to: pages[1], away: false }), "A")[2].elements.map((x) => gotoOf(x)?.item)).toEqual(["1", undefined, "2"]);
    // both ends of a link moved
    const pair = move({ olds: [el("1", link("A", "2")), el("2")], items: [el("x", link("A", "2")), el("y")] });
    expect(gotoOf(carried("B", [], pair)[0])).toEqual({ page: "B", item: "y" });
  });

  it("don't mix with a copy of the same page", () => {
    const pages = [page("A", el("1", { y: 5 })), page("B", el("1", { y: 7 }))];
    const m = move({ to: pages[1] });
    const after = pagesAfter(pages, m, "A");
    expect(said(after)).toBe("A:1 B:1x");
    expect(pagesAfter(after, { ...m, away: false }, "A")[1].elements.map((x) => x.y)).toEqual([7]);
  });
});
