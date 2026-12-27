import { describe, expect, it } from "vitest";
import { linksOf, type PlacedPage } from "./pdfLinks";
import type { PdfPart } from "./pdfLayout";

const part = (from: number, to: number, y = 10): PdfPart => ({ orientation: "portrait", pageWidth: 210, pageHeight: 297, x: 10, y, width: 100, height: (to - from) / 10, from, to });
const el = (id: string, x: number, y: number, customData?: Record<string, unknown>) => ({ id, x, y, width: 200, height: 100, angle: 0, customData });
const at = (sheet: number, ...parts: PdfPart[]) => ({ sheet, box: { x: -100, y: 0, width: 1000, height: parts.at(-1)!.to }, parts });
const links = (...pages: PlacedPage[]) => linksOf(pages, (_, e) => e);

describe("links in the PDF", () => {
  const second: PlacedPage = { id: "b", elements: [el("far", 0, 1500), el("eq", 0, 200, { kind: "math", latex: "x", number: 1 })], at: at(2, part(0, 1000), part(1000, 2000)) };

  it("lead from the place of the item to the page", () => {
    expect(links({ id: "a", elements: [el("i", 0, 300, { goto: { page: "b" } })], at: at(1, part(0, 1000)) }, second)).toEqual([{ sheet: 1, x: 20, y: 40, width: 20, height: 10, to: 2, top: 0 }]);
  });
  it("open the sheet that the item is on, a little above it", () => {
    expect(links({ id: "a", elements: [el("i", 0, 0, { goto: { page: "b", item: "far" } })], at: at(1, part(0, 1000)) }, second)[0]).toMatchObject({ to: 3, top: 10 + 50 - 8 });
    // an item that is gone: the page itself
    expect(links({ id: "a", elements: [el("i", 0, 0, { goto: { page: "b", item: "gone" } })], at: at(1, part(0, 1000)) }, second)[0]).toMatchObject({ to: 2, top: 0 });
  });
  it("are on both sheets when the item is cut", () => {
    const cut = links({ id: "a", elements: [el("i", 0, 960, { goto: { page: "a" } })], at: at(1, part(0, 1000), part(1000, 1100)) });
    expect(cut.map(({ sheet, y, height }) => [sheet, y, height])).toEqual([[1, 106, 4], [2, 10, 6]]);
  });
  it("are also on the words of a paragraph", () => {
    const refs = [{ n: 1, x: 5, y: 10, width: 30, height: 20 }, { n: 2, page: true, x: 50, y: 10, width: 30, height: 20 }, { n: 1, page: true, x: 0, y: 0, width: 1, height: 1 }, { n: 7, x: 0, y: 0, width: 1, height: 1 }, { n: 9, page: true, x: 0, y: 0, width: 1, height: 1 }];
    const found = links({ id: "a", elements: [el("p", 0, 0, { kind: "para", baseWidth: 100, refs })], at: at(1, part(0, 1000)) }, second);
    expect(found.map(({ x, y, width, to, top }) => [x, y, width, to, top])).toEqual([[21, 12, 6, 2, 22], [30, 12, 6, 2, 0]]);
  });
  it("lead to the equation of the same page when its number is there twice", () => {
    const p = el("p", 0, 0, { kind: "para", baseWidth: 200, refs: [{ n: 1, x: 0, y: 0, width: 9, height: 9 }] });
    expect(links(second, { id: "a", elements: [p, el("own", 0, 500, { kind: "math", latex: "x", number: 1 })], at: at(4, part(0, 1000)) })).toMatchObject([{ sheet: 4, to: 4 }]);
  });
  it("skip a page that has no sheet", () => {
    expect(links({ id: "a", elements: [el("i", 0, 0, { goto: { page: "c" } })], at: at(1, part(0, 1000)) }, { id: "c", elements: [] })).toEqual([]);
    expect(links({ id: "a", elements: [{ ...el("i", 0, 0, { goto: { page: "b" } }), isDeleted: true }], at: at(1, part(0, 1000)) }, second)).toEqual([]);
  });
});
