import { describe, expect, it } from "vitest";
import { angleMark, belongs, circleOf, divided, drawingsOf, isRight, lineKey, measured, nextLetter, nextMark, placesFor, spotsOf, targetsOf, textPlace, toggled, written, type LabelMode, type LineKind } from "./labels";

const triangle = [{ x: 0, y: 100 }, { x: 100, y: 100 }, { x: 0, y: 0 }, { x: 0, y: 100 }];
const spot = (line: { x: number; y: number }[], key: string) => spotsOf(line).find((s) => s.key === key)!;
const center = (line: { x: number; y: number }[], key: string, w = 14, h = 26) => { const p = textPlace(spot(line, key), w, h); return { x: p.x + w / 2, y: p.y + h / 2 }; };

describe("the places of the labels", () => {
  it("has a corner, a side and an angle for each corner of a closed shape, and less for a line", () => {
    expect(spotsOf(triangle).map((s) => s.key)).toEqual(["v0", "s0", "a0", "v1", "s1", "a1", "v2", "s2", "a2"]);
    expect(spotsOf(triangle.slice(0, 2)).map((s) => s.key)).toEqual(["v0", "s0", "v1"]);
    expect(spotsOf(triangle.slice(0, 3)).map((s) => s.key)).toEqual(["v0", "s0", "v1", "s1", "a1", "v2"]);
  });
  it.each([triangle, [...triangle].reverse()])("writes outside the shape, and an angle inside it", (...line) => {
    for (const s of spotsOf(line)) {
      const c = center(line, s.key);
      const inside = c.x > 0 && c.y < 100 && c.y > c.x;
      expect([s.key, inside]).toEqual([s.key, s.kind === "angle"]);
    }
  });
  it("writes the length of a line over it, whichever way it was drawn", () => {
    const line = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
    expect(center(line, "s0").y).toBeLessThan(-10);
    expect(center([...line].reverse(), "s0").y).toBeLessThan(-10);
    expect(center([{ x: 0, y: 0 }, { x: 0, y: 100 }], "s0").x).toBeGreaterThan(5);
  });
  it("goes further from a narrow corner", () => {
    const narrow = [{ x: 0, y: 0 }, { x: 300, y: 20 }, { x: 300, y: -20 }, { x: 0, y: 0 }];
    expect(center(narrow, "a0").x).toBeGreaterThan(center(triangle, "a0").x + 30);
  });
  it("has no angle at a flat corner", () => {
    expect(spotsOf([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }]).some((s) => s.kind === "angle")).toBe(false);
  });
});

describe("a dimension line", () => {
  it("is parallel to the side, outside the shape, with its size further out", () => {
    const { lines: [{ points }], text } = drawingsOf(triangle, new Map([["-s0", "5"]])).get("-s0")!;
    const ends = points.filter((p) => Math.abs(p.x) < 1e-9 || Math.abs(p.x - 100) < 1e-9);
    expect(Math.min(...points.map((p) => p.y))).toBeGreaterThan(105);
    expect([Math.min(...points.map((p) => p.x)), Math.max(...points.map((p) => p.x))]).toEqual([0, 100]);
    expect(ends.length).toBeGreaterThan(4);
    const at = textPlace(text!.spot, 14, 26);
    expect([at.x + 7, at.y > points[0].y]).toEqual([50, true]);
  });
  it("makes room for the text of the side, is there without a size, and counts as a length", () => {
    const y = (labels: [string, string][]) => drawingsOf(triangle, new Map(labels)).get("-s0")!.lines[0].points[0].y;
    expect(y([["-s0", "5"], ["s0", "a"]])).toBeGreaterThan(y([["-s0", "5"]]) + 15);
    expect(drawingsOf(triangle, new Map([["-s0", " "]])).get("-s0")!.text).toBeUndefined();
    expect(measured(triangle, "-s1")).toEqual({ a: triangle[1], b: triangle[2] });
    expect(placesFor(triangle, new Map(), "-", "h").map((p) => p.key)).toEqual(["-s0", "-s1", "-s2"]);
  });
});

describe("the mark of an angle", () => {
  it("is an arc from side to side, or a square", () => {
    const at = spot(triangle, "a0");
    const arc = angleMark(at, false);
    for (const p of arc) expect(Math.hypot(p.x, p.y - 100)).toBeCloseTo(at.arc!.r);
    expect(Math.abs(arc[0].x)).toBeLessThan(1e-9);
    expect(arc.at(-1)!.y).toBeCloseTo(100);
    expect(angleMark(at, true)).toHaveLength(3);
  });
});

describe("what is written", () => {
  it("adds degrees only to a number in an angle", () => {
    expect([written("angle", " 40 "), written("angle", "α"), written("angle", "2x"), written("side", "40"), written("angle", "90°")]).toEqual(["40°", "α", "2x", "40", "90°"]);
    expect(isRight(written("angle", "90"))).toBe(true);
  });
  it("gives the first free letter", () => {
    expect(nextLetter([])).toBe("A");
    expect(nextLetter(["A", "C", ""])).toBe("B");
    expect(nextLetter([..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"])).toBe("A1");
  });
});

describe("lines that are added to a shape", () => {
  const at = (x: number, y: number) => ({ x, y });
  // the angle at 0 is right: the legs are 80 and 60 long
  const right = [at(0, 0), at(80, 0), at(0, 60), at(0, 0)];
  const wide = [at(0, 0), at(100, 0), at(-60, -80), at(0, 0)];
  const square = [at(0, 0), at(100, 0), at(100, 100), at(0, 100), at(0, 0)];
  const none = new Map<string, string>();
  const endOf = (line: { x: number; y: number }[], key: string) => drawingsOf(line, new Map([[key, "1"]])).get(key)!.lines[0].points[1];

  it("ends at the exact place", () => {
    const near = (key: string, x: number, y: number) => { const p = endOf(right, key); expect(p.x).toBeCloseTo(x); expect(p.y).toBeCloseTo(y); };
    near("h0.1", 28.8, 38.4);
    near("m0.1", 40, 30);
    near("b0.1", 80 * 60 / 140, 80 * 60 / 140);
    expect(endOf(square, "d0.2")).toEqual(at(100, 100));
  });
  it("goes on from the side when the height is outside", () => {
    const { lines } = drawingsOf(wide, new Map([["h2.0", "1"]])).get("h2.0")!;
    expect(lines[0].points[1]).toEqual(at(-60, 0));
    expect(lines[1]).toEqual({ points: [at(0, 0), at(-60, 0)], dashed: true });
    // and the right angle is on the side of the triangle
    const square = drawingsOf(wide, new Map([["h2.0", "1"], ["h2.0q", "90°"]])).get("h2.0q")!;
    expect(square.lines[0].points[1].x).toBeGreaterThan(-60);
    expect(square.text).toBeUndefined();
  });
  it("knows where a line can go", () => {
    expect([targetsOf(right, "h", 0), targetsOf(right, "m", 2), targetsOf(right, "b", 1), targetsOf(right, "d", 0)]).toEqual([[1], [0], [2], []]);
    expect([targetsOf(square, "h", 0), targetsOf(square, "d", 1), targetsOf(square, "b", 0)]).toEqual([[1, 2], [3], [1]]);
    expect(targetsOf(right.slice(0, 3), "h", 0)).toEqual([]);
    expect(lineKey("d", 3, 1)).toBe("d1.3");
  });
  it("writes what each line says", () => {
    expect(toggled(right, none, "h0.1")).toEqual(new Map([["h0.1", "1"], ["h0.1v", "D"], ["h0.1q", "90°"]]));
    expect(toggled(right, none, "m0.1")).toEqual(new Map([["m0.1", "1"], ["m0.1v", "D"], ["=1~m0.1", "1"], ["=m0.1~2", "1"]]));
    expect(toggled(right, none, "b0.1")).toEqual(new Map([["b0.1", "1"], ["b0.1v", "D"], ["=b0.1a", "1"], ["=b0.1b", "1"]]));
    expect(toggled(square, none, "d0.2")).toEqual(new Map([["d0.2", "1"]]));
    expect(() => toggled(right, none, "h1.2")).toThrow("הצלע עצמה");
  });
  it("counts the marks of sides apart from those of angles", () => {
    const all = new Map(toggled(right, none, "m0.1"));
    for (const [k, v] of toggled(right, all, "m1.2")) all.set(k, v);
    expect([all.get("m1.2v"), all.get("=2~m1.2")]).toEqual(["E", "2"]);
    expect(toggled(right, all, "b0.1").get("=b0.1a")).toBe("1");
    // the line goes with everything on it, and the other one stays
    expect([...toggled(right, all, "m0.1")].map(([k, v]) => k + v)).toEqual(["m0.1", "m0.1v", "=1~m0.1", "=m0.1~2"]);
  });
  it("gives one letter to two lines that end at the same place", () => {
    const equal = [at(-50, 0), at(50, 0), at(0, -80), at(-50, 0)];
    const all = toggled(equal, none, "h2.0");
    expect(toggled(equal, all, "m2.0").has("m2.0v")).toBe(false);
    expect(spotsOf(equal, [...all.keys(), "m2.0"]).filter((s) => s.kind === "side" && s.key.includes("~"))).toHaveLength(2);
  });
  it("has places on the line, on the parts of its side and in the angles beside it", () => {
    const keys = spotsOf(right, ["m0.1"]).map((s) => s.key);
    expect(keys).toEqual(expect.arrayContaining(["m0.1v", "m0.1s", "m0.1a", "m0.1b", "1~m0.1", "m0.1~2", "s1", "a0"]));
    // the length of the whole side moves out, and leaves room for its parts
    const off = (labels: string[]) => spotsOf(right, labels).find((s) => s.key === "s1")!.off;
    expect(off(["m0.1"])).toBeGreaterThan(off([]) + 20);
  });
  it("divides a side by two lines", () => {
    const keys = spotsOf(right, ["m0.1", "h0.1"]).map((s) => s.key).filter((k) => k.includes("~"));
    expect(keys).toEqual(["1~m0.1", "m0.1~h0.1", "h0.1~2"]);
    // the marks of the median stay on its halves
    const marks = drawingsOf(right, new Map([["m0.1", "1"], ["h0.1", "1"], ["=m0.1~2", "1"]])).get("=m0.1~2")!;
    const [a, b] = marks.lines[0].points;
    expect([(a.x + b.x) / 2, (a.y + b.y) / 2]).toEqual([20, 45]);
  });
  it("keeps what is written when two lines end at one point", () => {
    const equal = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 80 }, { x: 0, y: 0 }];
    let labels = new Map([...toggled(equal, new Map(), "h2.0"), ["0~h2.0", "5"]]);
    labels = new Map([...labels, ...toggled(equal, labels, "m2.0")]);
    const drawn = drawingsOf(equal, labels);
    for (const key of ["0~h2.0", "=0~m2.0", "=m2.0~1"]) expect(drawn.get(key)).toBeDefined();
  });
});

describe("what goes with a line", () => {
  it("is everything that is written on it, and nothing of a corner or a side", () => {
    expect(["h0.1", "h0.1v", "=1~h0.1", "/h0.1~2", "h0.2", "v0", "s1"].filter((key) => belongs(key, "h0.1"))).toEqual(["h0.1", "h0.1v", "=1~h0.1", "/h0.1~2"]);
    expect(belongs("=s0", "s0")).toBe(false);
  });
});

describe("the places that are offered", () => {
  const keys = (labels: string[], ...rest: [LabelMode, LineKind, number?]) => placesFor(triangle, new Map(labels.map((key) => [key, "1"])), ...rest).map((p) => p.key);
  const square = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }, { x: 0, y: 0 }];
  const inSquare = (kind: LineKind, from?: number) => placesFor(square, new Map(), "lines", kind, from).map((p) => p.key);

  it("are the corners that a line can go out of, and then where it can go", () => {
    expect(keys([], "lines", "h")).toEqual(["v0", "v1", "v2"]);
    expect(keys([], "lines", "d")).toEqual([]);
    expect(inSquare("m", 0)).toEqual(["s1", "s2"]);
    expect(inSquare("d", 1)).toEqual(["v3"]);
  });
  it("are sides and angles for marks of equal parts, and only sides for parallel ones", () => {
    expect(keys([], "=", "h")).toEqual(["=s0", "=a0", "=s1", "=a1", "=s2", "=a2"]);
    expect(keys([], "/", "h")).toEqual(["/s0", "/s1", "/s2"]);
  });
  it("leave a side that a line divides only when it has a mark", () => {
    expect(keys(["m0.1"], "/", "h")).not.toContain("/s1");
    expect(keys(["m0.1", "/s1"], "/", "h")).toContain("/s1");
  });
  it("are one for two parts at the same place: the one with a text", () => {
    const equal = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 80 }, { x: 0, y: 0 }];
    const labels = new Map([["h2.0", "1"], ["m2.0", "1"], ["=0~m2.0", "1"], ["0~h2.0", "5"]]);
    const parts = (mode: LabelMode) => placesFor(equal, labels, mode, "h").map((p) => p.key).filter((k) => /^=?0~/.test(k));
    expect([parts("names"), parts("=")]).toEqual([["0~h2.0"], ["=0~m2.0"]]);
  });
});

describe("the marks of equal and parallel parts", () => {
  const square = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }, { x: 0, y: 0 }];
  const lines = (labels: [string, string][], key: string) => drawingsOf(square, new Map(labels)).get(key)!.lines.map((l) => l.points);

  it("adds one with every click, and the fourth takes them away", () => {
    expect([undefined, "1", "2", "3"].map(nextMark)).toEqual(["1", "2", "3", ""]);
    for (const n of ["1", "2", "3"]) for (const key of ["=s0", "=a0", "/s0"]) expect(lines([[key, n]], key)).toHaveLength(Number(n));
  });
  it("puts the ticks across the side, around its middle", () => {
    const [a, b] = lines([["=s0", "2"]], "=s0");
    expect([a[0].x, b[0].x]).toEqual([47, 53]);
    expect(a[0].x).toBe(a[1].x);
    expect(a[0].y).toBe(-a[1].y);
  });
  it("draws arrows in one direction on parallel sides, away from the ticks", () => {
    const tip = (key: string, extra: [string, string][] = []) => { const [[a, b]] = lines([[key, "1"], ...extra], key); return Math.sign(b.x - a.x); };
    expect([tip("/s0"), tip("/s2")]).toEqual([1, 1]);
    expect(lines([["/s0", "1"], ["=s0", "1"]], "/s0")[0][1].x).toBe(74);
  });
  it("draws arcs inside each other", () => {
    const radii = lines([["=a0", "3"]], "=a0").map(([p]) => Math.hypot(p.x, p.y));
    expect(radii[0] - radii[2]).toBeCloseTo(10);
  });
});

describe("circles of a shape", () => {
  const at = (x: number, y: number) => ({ x, y });
  const right = [at(0, 30), at(40, 30), at(0, 0), at(0, 30)]; // 3, 4, 5
  it("go through the corners, and touch the sides", () => {
    const [out, within] = [circleOf(right, "O")!, circleOf(right, "I")!];
    expect([out.c, out.r]).toEqual([at(20, 15), 25]);
    expect(within.c.x).toBeCloseTo(10);
    expect(within.c.y).toBeCloseTo(20);
    expect(within.r).toBeCloseTo(10);
    expect(within.ends.map((p) => [Math.round(p.x), Math.round(p.y)])).toEqual([[10, 30], [16, 12], [0, 20]]);
  });
  it("are only where they really are", () => {
    const shape = (...points: [number, number][]) => [...points, points[0]].map(([x, y]) => at(x, y));
    const [rectangle, rhombus, other] = [shape([0, 0], [80, 0], [80, 40], [0, 40]), shape([0, 30], [40, 0], [80, 30], [40, 60]), shape([0, 0], [90, 0], [70, 40], [0, 60])];
    expect([rectangle, rhombus, other].map((s) => [circleOf(s, "O") !== null, circleOf(s, "I") !== null])).toEqual([[true, false], [false, true], [false, false]]);
    expect(circleOf(right.slice(0, 3), "O")).toBeNull();
    expect(() => toggled(rectangle, new Map(), "I")).toThrow("משיק");
  });
  it("come with the centre, and go with it and with the radii", () => {
    const made = toggled(right, new Map(), "O");
    expect([...made]).toEqual([["O", "1"], ["Ov", "O"]]);
    expect([...toggled(right, made, "I")]).toEqual([["I", "1"], ["Iv", "M"]]);
    const all = new Map([...made, ["Or", "1"], ["v0", "A"]]);
    expect(drawingsOf(right, all).get("Or")!.lines).toHaveLength(3);
    expect(drawingsOf(right, new Map([["I", "1"], ["Ir", "1"]])).get("Ir")!.lines).toHaveLength(6);
    expect([...toggled(right, all, "O")]).toEqual([["O", ""], ["Ov", ""], ["Or", ""]]);
  });
});

describe("a point that divides a side by a ratio", () => {
  const line = [{ x: 0, y: 0 }, { x: 90, y: 0 }];
  const named = (a: string, b: string, more: [string, string][] = []) => new Map<string, string>([["v0", a], ["v1", b], ...more]);
  const at = (labels: ReadonlyMap<string, string>, side = 0, ratio = "2:1", of = line) => { const out = divided(of, labels, side, ratio); return { out, c: drawingsOf(of, new Map([...labels, ...out])).get([...out.keys()][0])!.circles![0].c }; };
  it("goes by the order of the letters, and without them from the left", () => {
    expect(at(named("A", "B")).c.x).toBeCloseTo(60);
    expect(at(named("B", "A")).c.x).toBeCloseTo(30);
    expect(at(new Map()).c.x).toBeCloseTo(60);
    expect(at(new Map(), 0, "2:1", [...line].reverse()).c.x).toBeCloseTo(60);
    expect(at(new Map(), 0, "2:1", [{ x: 5, y: 90 }, { x: 5, y: 0 }]).c.y).toBeCloseTo(60);
  });
  it("writes 2x and x, or the numbers when the side has one, each on its own part", () => {
    const sizes = (labels: ReadonlyMap<string, string>, ratio = "2:1") => { const { out } = at(labels, 0, ratio); return spotsOf(line, [...labels.keys(), ...out.keys()]).filter((s) => s.key.includes("~")).map((s) => [out.get(s.key), Math.round(s.from.x)]); };
    expect(sizes(named("A", "B"))).toEqual([["2x", 30], ["x", 75]]);
    expect(sizes(named("B", "A"))).toEqual([["x", 15], ["2x", 60]]);
    expect(sizes(named("A", "B", [["s0", "6"]]))).toEqual([["4", 30], ["2", 75]]);
    expect(sizes(named("A", "B", [["s0", "7"]]))).toEqual([["14/3", 30], ["7/3", 75]]);
    expect(sizes(named("A", "B", [["s0", "9"]]), "1:3").map(([t]) => t)).toEqual(["2.25", "6.75"]);
    expect(sizes(named("A", "x")).map(([t]) => t)).toEqual(["2y", "y"]);
    expect(sizes(named("A", "B", [["s0", "9 ס\"מ"]])).map(([t]) => t)).toEqual(["6 ס\"מ", "3 ס\"מ"]);
    expect(sizes(named("A", "B", [["s0", "3√3"]])).map(([t]) => t)).toEqual(["2√3", "√3"]);
  });
  it("is measured and erased with everything on it, and only once in a place", () => {
    const { out } = at(new Map(), 1, "1:1", triangle);
    const [key] = out.keys();
    expect(out.get(`${key}v`)).toBe("D");
    expect(measured(triangle, `1~${key}`)).toEqual({ a: triangle[1], b: { x: 50, y: 50 } });
    expect([...toggled(triangle, out, key).keys()]).toEqual([...out.keys()]);
    expect(() => divided(triangle, out, 1, "2:2")).toThrow("יש כבר נקודה");
    expect(() => divided(triangle, toggled(triangle, new Map(), "m0.1"), 1, "1:1")).toThrow("יש כבר נקודה");
    // on a side that is divided already there is only the point and its letter
    expect([...divided(triangle, out, 1, "1:3").values()]).toEqual(["1", "E"]);
    for (const bad of ["2", "0:1", "a:b", "2:1:1"]) expect(() => divided(triangle, out, 0, bad)).toThrow("למשל 2:1");
  });
  it("keeps its letter when a median comes to it, in any order of the labels", () => {
    const { out } = at(new Map(), 1, "1:1", triangle);
    const [key] = out.keys();
    const all = new Map([...toggled(triangle, out, "m0.1"), ...out]);
    expect(all.has("m0.1v")).toBe(false);
    expect(placesFor(triangle, all, "ratio", "h").map((p) => p.key)).toContain(`${key}v`);
    expect(drawingsOf(triangle, all).has(`${key}v`)).toBe(true);
    // also the letter of a median, when the height to the same point is added later
    const equal = [{ x: 50, y: 0 }, { x: 0, y: 80 }, { x: 100, y: 80 }, { x: 50, y: 0 }];
    expect(drawingsOf(equal, new Map([["h0.1", "1"], ["m0.1", "1"], ["m0.1v", "D"]])).has("m0.1v")).toBe(true);
  });
  it("has the whole sides to click on, and the points to take away", () => {
    const { out } = at(new Map(), 1, "2:1", triangle);
    expect(placesFor(triangle, out, "ratio", "h").map((p) => p.key)).toEqual(["s0", "s1", "s2", `${[...out.keys()][0]}v`]);
  });
});
