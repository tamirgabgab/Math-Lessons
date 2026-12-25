import { expect, it } from "vitest";
import { boardSize, cropBetween, isRealCrop, WHOLE_PAGE } from "./crop";

it("a drag in any direction gives the same rectangle, inside the page", () => {
  const c = cropBetween({ x: 0.8, y: 0.5 }, { x: -0.2, y: 0.25 });
  expect(c).toEqual({ x: 0, y: 0.25, w: 0.8, h: 0.25 });
  expect(isRealCrop(c)).toBe(true);
  expect(isRealCrop(cropBetween({ x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 }))).toBe(false);
  expect(isRealCrop(null)).toBe(false);
});

it("keeps proportions and limits the width", () => {
  const a4 = { width: 595, height: 842 };
  const s = boardSize(a4, { x: 0, y: 0, w: 0.5, h: 0.1 });
  expect(s.width).toBeCloseTo(476);
  expect(s.height).toBeCloseTo(134.72);
  const wide = boardSize({ width: 1684, height: 1190 }, WHOLE_PAGE);
  expect(wide.width).toBeCloseTo(1000);
  expect(wide.width / wide.height).toBeCloseTo(1684 / 1190);
});
