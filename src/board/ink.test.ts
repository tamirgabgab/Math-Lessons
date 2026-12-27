import { describe, expect, it } from "vitest";
import { along, hostOf, outline, touches, type Drawn, type Host } from "./ink";

const a: Host = { id: "a", box: { x: 100, y: 100, width: 200, height: 40 } };
const b: Host = { id: "b", box: { x: 100, y: 180, width: 160, height: 40 } };
const pen = (...points: [number, number][]): Drawn => ({ type: "freedraw", points: points.map(([x, y]) => ({ x, y })) });
const shape = (type: "rectangle" | "ellipse" | "diamond", x: number, y: number, width: number, height: number): Drawn => ({ type, points: outline(type, { x, y, width, height }) });

describe("which item a drawing is on", () => {
  it("a stroke over an equation, and a line under it", () => {
    expect(hostOf(pen([120, 105], [140, 135]), [a, b])).toBe("a");
    expect(hostOf(pen([100, 150], [300, 153]), [a, b])).toBe("a");
    expect(hostOf(pen([110, 120], [290, 118]), [a, b])).toBe("a");
  });
  it("handwriting that is only close stays free", () => {
    expect(hostOf(pen([120, 150], [130, 170], [140, 150]), [a])).toBeNull(); // the next line
    expect(hostOf(pen([320, 110], [340, 130], [360, 110]), [a])).toBeNull();
    expect(hostOf(pen([600, 600], [620, 640]), [a, b])).toBeNull();
    expect(hostOf(pen([120, 120]), [])).toBeNull();
  });
  it("a long line that passes over an equation isn't its own", () => {
    expect(hostOf(pen([200, -200], [200, 600]), [a, b])).toBeNull();
  });
  it("a frame around one item, but not around two", () => {
    expect(hostOf(shape("rectangle", 80, 85, 240, 70), [a, b])).toBe("a");
    expect(hostOf(shape("ellipse", 70, 70, 260, 100), [a, b])).toBe("a");
    expect(hostOf(shape("rectangle", 80, 80, 260, 160), [a, b])).toBeNull();
    expect(hostOf(shape("rectangle", -300, -300, 900, 900), [a])).toBeNull();
    const circle = pen(...Array.from({ length: 30 }, (_, i): [number, number] => [200 + 125 * Math.cos(i / 4.7), 120 + 40 * Math.sin(i / 4.7)]));
    expect(hostOf(circle, [a, b])).toBe("a");
  });
  it("a circle around a part of an equation", () => {
    expect(hostOf(shape("ellipse", 120, 95, 50, 50), [a, b])).toBe("a");
  });
  it("an arrow to an item from an empty place, and not from another item", () => {
    const arrow = (x1: number, y1: number, x2: number, y2: number): Drawn => ({ type: "arrow", points: [{ x: x1, y: y1 }, { x: x2, y: y2 }] });
    expect(hostOf(arrow(500, 20, 295, 110), [a, b])).toBe("a");
    expect(hostOf(arrow(295, 110, 500, 20), [a, b])).toBeNull();
    expect(hostOf(arrow(150, 200, 150, 120), [a, b])).toBeNull();
  });
  it("of two items one inside the other, the smaller one", () => {
    const photo: Host = { id: "photo", box: { x: 0, y: 0, width: 800, height: 600 } };
    expect(hostOf(pen([120, 110], [160, 130]), [photo, a])).toBe("a");
    expect(hostOf(pen([500, 400], [560, 450]), [photo, a])).toBe("photo");
  });
  it("points at equal distances", () => {
    expect(along([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }], 5)).toHaveLength(5);
    expect(along([{ x: 3, y: 3 }])).toEqual([{ x: 3, y: 3 }]);
    expect(touches([{ x: 0, y: 0 }, { x: 100, y: 0 }], { x: 50, y: 6 }, 8)).toBe(true);
    expect(touches([{ x: 0, y: 0 }, { x: 100, y: 0 }], { x: 50, y: 16 }, 8)).toBe(false);
  });
});
