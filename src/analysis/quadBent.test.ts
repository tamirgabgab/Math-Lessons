import { describe, expect, it } from "vitest";
import { quadBent } from "./quadrature";

describe("an integral over corners and jumps", () => {
  it.each<[string, (x: number) => number, number, number, number]>([
    ["corner", (x) => Math.abs(x - 0.3), 0, 1, 0.29],
    ["jump", (x) => (x > 1 / 3 ? 2 : 0), 0, 1, 4 / 3],
    ["infinite slope at the ends", (x) => Math.sqrt(1 - x * x), -1, 1, Math.PI / 2],
    ["singular end", (x) => 1 / Math.sqrt(x), 0, 1, 2],
    ["endless", (x) => Math.exp(-x), 0, Infinity, 1],
    ["endless, slowly", (x) => 1 / (x * x), 1, Infinity, 1],
    ["endless with a corner", (x) => Math.abs(x - 1) * Math.exp(-x), 0, Infinity, 2 / Math.E],
    ["both ways", (x) => Math.exp(-((x - 2) ** 2) / 0.1), -Infinity, Infinity, Math.sqrt(0.1 * Math.PI)],
  ])("%s", (_, f, a, b, value) => expect(quadBent(f, a, b)).toBeCloseTo(value, 8));
  it.each<[string, (x: number) => number, number, number]>([["1/x at 0", (x) => 1 / x, 0, 1], ["1/x to infinity", (x) => 1 / x, 1, Infinity], ["a pole inside", (x) => 1 / Math.abs(x - 0.3), 0, 1]])("%s diverges", (_, f, a, b) => expect(quadBent(f, a, b)).toBeNaN());
});
