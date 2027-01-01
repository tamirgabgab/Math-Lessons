import { describe, expect, it, vi } from "vitest";
import { cornerAt, setSpot, startsEquation, takeSpot } from "./spot";

describe("the place that was clicked", () => {
  it("is for one item, of one canvas", () => {
    const [a, b] = [{}, {}];
    const used = vi.fn();
    setSpot(a, { x: 5, y: 6 }, used);
    expect(takeSpot(b)).toBeNull();
    expect(takeSpot(a)).toEqual({ x: 5, y: 6 });
    expect(used).toHaveBeenCalledOnce();
    expect(takeSpot(a)).toBeNull();
    setSpot(a, { x: 1, y: 1 });
    setSpot(a, null);
    expect(takeSpot(a)).toBeNull();
  });
  it("the first character says what is written", () => {
    expect([..."xA5-(\\"].map(startsEquation)).toEqual(Array(6).fill(true));
    expect([..."אש \"'.?"].map(startsEquation)).toEqual(Array(7).fill(false));
  });
  it("a line is written at the height of the click", () => {
    expect(cornerAt({ x: 100, y: 100 }, 80, 30)).toEqual({ x: 100, y: 85 });
    expect(cornerAt({ x: 100, y: 100 }, 80, 300, "right")).toEqual({ x: 20, y: 80 });
  });
});
