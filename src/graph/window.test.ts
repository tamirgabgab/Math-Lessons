import { expect, it } from "vitest";
import { windowOver, type Window } from "./window";

const win = (xmin: number, xmax: number, ymin: number, ymax: number): Window => ({ xmin, xmax, ymin, ymax });
const width = (w: Window) => (w.xmax - w.xmin) / (w.ymax - w.ymin);

it("contains every window", () => {
  expect(windowOver([win(-1, 3, 0, 10), win(-5, 2, -4, 3)])).toEqual(win(-5, 3, -4, 10));
  expect(windowOver([win(-1, 3, 0, 1)])).toEqual(win(-1, 3, 0, 1));
});
it("keeps the proportions that both have", () => {
  const both = windowOver([win(-10, 10, -5, 5), win(0, 40, 0, 20)]);
  expect(both).toEqual(win(-10, 40, -5, 20));
  const wide = windowOver([win(0, 20, 0, 10), win(20, 40, 0, 10)]);
  expect(wide).toEqual(win(0, 40, -5, 15));
  const tall = windowOver([win(0, 20, 0, 10), win(0, 20, 30, 40)]);
  expect(tall).toEqual(win(-30, 50, 0, 40));
  expect([width(both), width(wide), width(tall)]).toEqual([2, 2, 2]);
});
