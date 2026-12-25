import { describe, expect, it } from "vitest";
import { A4, layoutOnA4, splitColumns, splitOnA4, stackOnPages, type Span } from "./pdfLayout";

describe("layoutOnA4", () => {
  it("uses landscape for wide content and keeps the aspect ratio", () => {
    const l = layoutOnA4(3000, 1000);
    expect(l.orientation).toBe("landscape");
    expect(l.pageWidth).toBe(A4.long);
    expect(l.width / l.height).toBeCloseTo(3);
  });

  it("uses portrait for tall content", () => {
    expect(layoutOnA4(800, 2000).orientation).toBe("portrait");
  });

  it("stays inside the margins and above the footer", () => {
    for (const [w, h] of [[3000, 1000], [1000, 3000], [1000, 1000], [50, 20]]) {
      const l = layoutOnA4(w, h, { margin: 12, footer: 8 });
      expect(l.x).toBeGreaterThanOrEqual(12 - 1e-9);
      expect(l.y).toBeGreaterThanOrEqual(12 - 1e-9);
      expect(l.x + l.width).toBeLessThanOrEqual(l.pageWidth - 12 + 1e-9);
      expect(l.y + l.height).toBeLessThanOrEqual(l.pageHeight - 12 - 8 + 1e-9);
    }
  });

  it("centres content horizontally", () => {
    const l = layoutOnA4(1000, 3000);
    expect(l.x).toBeCloseTo(l.pageWidth - (l.x + l.width));
  });
});

describe("splitOnA4", () => {
  const lines = (count: number, height: number, gap: number): Span[] => Array.from({ length: count }, (_, i) => [i * (height + gap), i * (height + gap) + height]);
  const cutThrough = (spans: Span[], y: number) => spans.filter(([top, bottom]) => top < y && y < bottom).length;

  it("leaves a page that is readable on one sheet as it was", () => {
    for (const [w, h] of [[900, 500], [800, 1200], [1800, 900], [50, 20]]) {
      const parts = splitOnA4(w, h, [[0, h]]);
      expect(parts).toHaveLength(1);
      expect(parts[0]).toMatchObject(layoutOnA4(w, h));
    }
  });

  it("cuts a long page between its lines, and leaves nothing out", () => {
    const spans = lines(60, 60, 20);
    const height = 60 * 80 - 20;
    const parts = splitOnA4(700, height, spans, { header: 14 });
    expect(parts.length).toBeGreaterThan(2);
    expect(parts[0].from).toBe(0);
    expect(parts.at(-1)!.to).toBe(height);
    parts.forEach((p, i) => {
      if (i > 0) expect(p.from).toBe(parts[i - 1].to);
      expect(cutThrough(spans, p.to)).toBe(0);
      expect(p.width / 700).toBeCloseTo(0.2);
      expect(p.y).toBe(i === 0 ? 12 + 14 : 12);
      expect(p.y + p.height).toBeLessThanOrEqual(p.pageHeight - 12 - 8 + 1e-9);
      expect(p.x).toBeGreaterThanOrEqual(12 - 1e-9);
    });
  });

  it("a figure moves whole to the next sheet", () => {
    const spans: Span[] = [[0, 900], [950, 1700], [1750, 2600]];
    const parts = splitOnA4(700, 2600, spans);
    expect(parts.map((p) => cutThrough(spans, p.to))).toEqual(parts.map(() => 0));
    expect(parts[0].to).toBeGreaterThanOrEqual(900);
    expect(parts[0].to).toBeLessThanOrEqual(950);
  });

  it("a line drawn along the whole page doesn't stop it from being cut between lines", () => {
    const spans = [...lines(60, 60, 20), [0, 4780] as Span];
    for (const p of splitOnA4(700, 4780, spans).slice(0, -1)) expect(cutThrough(spans, p.to)).toBe(1);
  });

  it("something taller than a sheet is cut and doesn't loop", () => {
    const parts = splitOnA4(700, 5000, [[0, 5000]]);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.length).toBeLessThan(10);
    expect(parts.at(-1)!.to).toBe(5000);
  });

  it("a wide and long page is printed sideways", () => {
    const parts = splitOnA4(1500, 5000, lines(62, 60, 20));
    expect(parts.length).toBeGreaterThan(1);
    expect(parts[0].orientation).toBe("landscape");
  });
});

describe("formula sheets", () => {
  it("divides the groups into even columns", () => {
    expect(splitColumns([10, 10, 10, 10])).toBe(2);
    expect(splitColumns([30, 10, 10])).toBe(1);
    expect(splitColumns([10, 10, 30])).toBe(2);
    expect(splitColumns([10])).toBe(1);
  });

  it("starts a new page only for a sheet that doesn't fit", () => {
    expect(stackOnPages([50, 40, 30], 100, 5)).toEqual([{ page: 0, y: 0 }, { page: 0, y: 55 }, { page: 1, y: 0 }]);
    expect(stackOnPages([150], 100, 5)).toEqual([{ page: 0, y: 0 }]);
  });
});
