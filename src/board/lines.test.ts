import { describe, expect, it } from "vitest";
import { closeGaps, nextLine, swapLines, type PageItem } from "./lines";

const item = (id: string, x: number, y: number, width: number, height: number, more: Partial<PageItem> = {}): PageItem => ({ id, box: { x, y, width, height }, line: true, ...more });
/** A paragraph at the right and equations under it at the left, and beside them a second column. */
const PAGE = [
  item("p1", 600, 0, 300, 40), item("a", 500, 58, 120, 30), item("b", 500, 106, 150, 50), item("c", 500, 174, 100, 30),
  item("q1", 0, 0, 300, 40), item("d", 0, 58, 120, 30), item("e", 0, 106, 120, 30),
];
const shift = (m: ReadonlyMap<string, number> | null) => m && Object.fromEntries([...m].filter(([, v]) => Math.abs(v) > 0.01));

describe("the next line", () => {
  it("goes down a column and on to the next one", () => {
    const order: (string | null)[] = ["p1"];
    while (order.at(-1)) order.push(nextLine(PAGE, order.at(-1)!, 1));
    expect(order).toEqual(["p1", "a", "b", "c", "q1", "d", "e", null]);
    expect(nextLine(PAGE, "q1", -1)).toBe("c");
    expect(nextLine(PAGE, "p1", -1)).toBeNull();
  });
  it("passes over graphs and drawings, and can start from one", () => {
    const page = [item("a", 0, 0, 100, 30), item("g", 0, 50, 300, 200, { line: false }), item("b", 0, 270, 100, 30)];
    expect(nextLine(page, "a", 1)).toBe("b");
    expect(nextLine(page, "g", 1)).toBe("b");
    expect(nextLine(page, "g", -1)).toBe("a");
    expect(nextLine(page, "nothing", 1)).toBeNull();
  });
  it("reads a line of two items from the right", () => {
    const page = [item("left", 0, 0, 100, 30), item("right", 130, 2, 100, 30), item("under", 0, 50, 100, 30)];
    expect([nextLine(page, "right", 1), nextLine(page, "left", 1)]).toEqual(["left", "under"]);
  });
});

describe("changing places", () => {
  it("keeps the gap, also when the heights differ", () => {
    expect(shift(swapLines(PAGE, "a", 1))).toEqual({ a: 68, b: -48 });
    expect(shift(swapLines(PAGE, "b", -1))).toEqual({ a: 68, b: -48 });
  });
  it("stops at the ends of a column", () => {
    expect(swapLines(PAGE, "c", 1)).toBeNull();
    expect(swapLines(PAGE, "q1", -1)).toBeNull();
  });
  it("takes a drawing with its line, and leaves what is between them between them", () => {
    const page = [item("a", 0, 0, 100, 30), item("ink", 20, 20, 30, 15, { line: false, ink: true }), item("g", 0, 50, 300, 200, { line: false }), item("b", 0, 270, 100, 50), item("lock", 0, 100, 10, 10, { line: false, locked: true })];
    expect(shift(swapLines(page, "a", 1))).toEqual({ a: 290, ink: 290, g: 20, b: -270 });
  });
});

describe("closing the gap of a deleted line", () => {
  const close = (page: PageItem[], ...gone: string[]) => shift(closeGaps(page, new Set(gone)));
  it("brings what is under it to its place, only in its column", () => {
    expect(close(PAGE, "a")).toEqual({ b: 48, c: 48 });
    expect(close(PAGE, "d")).toEqual({ e: 48 });
    expect(close(PAGE, "c")).toEqual({});
  });
  it("closes the gaps of several lines", () => {
    expect(close(PAGE, "a", "b")).toEqual({ c: 116 });
    expect(close(PAGE, "p1", "b")).toEqual({ a: 58, c: 126 });
  });
  it("moves graphs and drawings too, and not what is locked", () => {
    const page = [item("z", 0, 0, 100, 30), item("a", 0, 48, 100, 30), item("g", 0, 96, 300, 200, { line: false }), item("ink", 150, 310, 20, 20, { line: false, ink: true }), item("lock", 150, 350, 20, 20, { line: false, locked: true })];
    expect(close(page, "a")).toEqual({ g: 48, ink: 48 });
  });
  it("keeps a big space that was left on purpose", () => {
    expect(close([item("z", 0, 0, 100, 30), item("a", 0, 50, 100, 30), item("b", 0, 300, 100, 30)], "a")).toEqual({ b: 50 });
    const page = [item("z", 0, 0, 100, 30), item("a", 0, 50, 100, 30), item("b", 0, 100, 100, 30), item("c", 0, 250, 100, 30)];
    expect(close(page, "a", "b")).toEqual({ c: 100 });
    expect(close([...page, item("a2", 130, 50, 100, 30)], "a", "a2", "b")).toEqual({ c: 100 });
  });
  it("leaves a line that has something else in it", () => {
    expect(close([item("a", 0, 0, 100, 30), item("same", 130, 0, 100, 30), item("b", 0, 50, 250, 30)], "a")).toEqual({});
  });
  it("doesn't go over what stays", () => {
    // the wide paragraph is under both columns
    const page = [...PAGE, item("wide", 0, 230, 900, 40), item("last", 0, 290, 200, 30)];
    expect(close(page, "a")).toEqual({ b: 48, c: 48 });
    expect(close(page, "c")).toEqual({ wide: 56, last: 56 });
    expect(close(page, "wide")).toEqual({ last: 60 });
  });
});
