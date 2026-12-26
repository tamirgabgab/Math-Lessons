import { describe, expect, it } from "vitest";
import { axesPicture, curvePicture, FIRST, previewPicture, readAxes, written } from "./axes";

const labels = (svg: string) => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);

describe("empty axes", () => {
  it("have a mark for every step, and the same scale when it's asked for", () => {
    const a = readAxes(FIRST);
    expect(a.plane.X(1) - a.plane.X(0)).toBeCloseTo(a.plane.Y(0) - a.plane.Y(1), 6);
    const { svg } = axesPicture(a);
    expect(svg).not.toMatch(/NaN|undefined/);
    for (const n of ["−6", "6", "−5", "5", "0", "x", "y"]) expect(labels(svg)).toContain(n);
    expect(labels(svg).filter((t) => t === "2")).toHaveLength(2);
    expect(labels(axesPicture(readAxes({ ...FIRST, numbers: false })).svg)).toEqual(["x", "y"]);
  });

  it("read fractions, roots and π, and write them as formulas", () => {
    const a = readAxes({ ...FIRST, left: "-2π", right: "2π", stepX: "π/2", equal: false });
    expect(a.stepX).toBeCloseTo(Math.PI / 2, 12);
    expect(axesPicture(a).svg).toMatch(/<g transform/); // MathJax pictures
  });

  it("stand at the edge when 0 is out of the range, and leave out numbers that would touch", () => {
    const a = readAxes({ ...FIRST, left: "10", right: "60", bottom: "0", top: "40", stepX: "1", stepY: "5" });
    const { svg } = axesPicture(a);
    expect(svg).not.toMatch(/NaN/);
    expect(labels(svg)).not.toContain("0"); // not the origin
    expect(labels(svg).filter((t) => /^\d+$/.test(t)).length).toBeLessThan(40);
    expect(labels(svg)).toContain("60");
  });

  it.each([
    [{ left: "3", right: "1" }, /ציר x/],
    [{ bottom: "2", top: "2" }, /ציר y/],
    [{ left: "" }, /חסר ערך/],
    [{ stepX: "0.01" }, /צפוף/],
    [{ stepY: "-1" }, /חיובי/],
    [{ functions: ["f(x)=ax"] }, /פרמטר/],
  ])("say what to fix: %o", (patch, message) => {
    expect(() => readAxes({ ...FIRST, ...patch })).toThrow(message);
  });

  it("the functions stay out of the axes, and lie in the same frame when they are shown", () => {
    const a = readAxes({ ...FIRST, functions: ["f(x)=x^2-1", " ", "g(x)=\\sin x"] });
    expect(written(a.config)).toHaveLength(2);
    expect(axesPicture(a).svg).not.toContain("<path d=\"M");
    const one = curvePicture(a, 0);
    expect([one.width, one.height]).toEqual([axesPicture(a).width, axesPicture(a).height]);
    // the vertex (0, -1) is on the curve
    expect(one.svg).toContain(`L${a.plane.X(0).toFixed(1)} ${a.plane.Y(-1).toFixed(1)}`);
    expect(previewPicture(a, false).svg).not.toContain("#e03131");
    expect(previewPicture(a, true).svg).toContain("#e03131");
  });
});
