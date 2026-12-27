import { describe, expect, it } from "vitest";
import { norm, minus } from "../spatial/common";
import { NOTHING, placesOf, refreshed, rename, Space, toggleAngle, toggleDrop, toggleLine, toggleValue, type Inside, type Mode } from "./inside";
import { bodyOf, buildSolid, problemOf, type SolidConfig, type SolidKind } from "./solids";

const config = (kind: SolidKind, sizes: string[] = [], more: Partial<SolidConfig> = {}): SolidConfig => ({ kind, letters: "", vectors: false, height: false, size: { w: 100, d: 100, h: 100 }, inside: { ...NOTHING, sizes }, ...more });
const start = (c: SolidConfig) => ({ body: bodyOf(c), inside: c.inside! });
const texts = (c: SolidConfig, inside: Inside) => buildSolid({ ...c, inside }).flatMap((s) => (s.type === "text" ? [s.text] : []));
const value = (c: SolidConfig, s: string, t: string) => { const { body, inside } = start(c); const next = toggleAngle(body, inside, s, t); return new Space(body, next).angle(next.angles[0]); };

describe("lines inside a body", () => {
  it("the diagonals of a box, their lengths, and what is dashed", () => {
    const c = config("box", ["3", "4", "12"]);
    const { body, inside } = start(c);
    const next = toggleLine(body, toggleLine(body, inside, "6", "0"), "4", "6");
    expect(next.lines).toEqual(["0~6", "4~6"]);
    const space = new Space(body, next);
    expect(next.lines.map(space.length)).toEqual([13, 5]);
    // inside the body, and on the face above
    expect(next.lines.map((l) => space.isSeen(...space.line(l)))).toEqual([false, true]);
    expect(texts(c, next)).not.toContain("13");
    expect(texts(c, toggleValue(next, "0~6"))).toContain("13");
    // without the sizes there is nothing to write
    expect(texts(config("box"), toggleValue({ ...next, sizes: [] }, "0~6"))).not.toContain("13");
    expect(toggleLine(body, next, "0", "6").lines).toEqual(["4~6"]);
    expect(() => toggleLine(body, next, "0", "1")).toThrow("מקצוע");
  });
  it("a middle and a centre get letters, and lose them with the line", () => {
    const { body, inside } = start(config("box"));
    const next = toggleLine(body, inside, "1-2", "c0");
    expect(next.names).toEqual({ "1-2": "M", c0: "O" });
    const other = rename(body, next, "1-2", "K");
    expect(other.names["1-2"]).toBe("K");
    expect(() => rename(body, other, "c0", "K")).toThrow("כבר");
    expect(() => rename(body, other, "c0", "A")).toThrow("כבר");
    expect(toggleLine(body, other, "1-2", "c0").names).toEqual({});
  });
  it("a height goes to the right place of the face", () => {
    const c = config("pyramid", ["6", "8", "12"]);
    const { body, inside } = start(c);
    const down = toggleDrop(body, inside, "4", 0);
    expect(down.names).toEqual({ c0: "O" });
    const space = new Space(body, down);
    expect(space.length(space.drop("4>0"))).toBeCloseTo(12, 9);
    // from the middle of the base to the face SBC: 12·3/√153
    const more = toggleDrop(body, down, "c0", 2);
    const two = new Space(body, more);
    expect(two.length(two.drop("c0>2"))).toBeCloseTo((12 * 3) / Math.sqrt(153), 9);
    expect(more.names["c0>2"]).toBe("H");
    expect(two.isOn(two.at("c0>2"), 2)).toBe(true);
    // the foot can be used, and the line of a height is taken away like any other
    expect(toggleLine(body, more, "c0>2", "1").lines).toEqual(["1~c0>2"]);
    expect(toggleLine(body, more, "4", "c0").drops).toEqual(["c0>2"]);
  });
  it("a side that is written the other way in the body is an edge too", () => {
    const { body, inside } = start(config("box"));
    expect(() => toggleLine(body, inside, "0", "3")).toThrow("מקצוע");
    expect(() => toggleLine(body, inside, "4", "7")).toThrow("מקצוע");
  });
  it("other sizes move the foot of a height, and its angle, its value and its letter stay", () => {
    const c = config("prism");
    const { body, inside } = start(c);
    const height = toggleDrop(body, inside, "0", 3);
    const key = new Space(body, height).drop("0>3");
    expect(key).toBe("0~1-2");
    const angle = toggleAngle(body, rename(body, height, "1-2", "E"), key, "0~3");
    const before = { ...toggleValue(angle, angle.angles[0]), sizes: ["6", "8", "10", "5"] };
    const real = bodyOf({ ...c, inside: before });
    const after = refreshed(real, before, new Space(body, angle));
    expect(new Space(real, after).drop("0>3")).toBe("0~1");
    expect([after.angles, after.shown]).toEqual([["0~1|0~3"], ["0~1|0~3"]]);
    const other = { ...angle, sizes: ["7", "8", "10", "5"] };
    const seven = bodyOf({ ...c, inside: other });
    const moved = refreshed(seven, other, new Space(body, angle));
    expect(moved.angles).toEqual(["0~0>3|0~3"]);
    expect(moved.names).toEqual({ "0>3": "E" });
    expect(refreshed(seven, moved)).toEqual(moved);
  });
  it("a line to the foot of a height goes with the height", () => {
    const { body, inside } = start(config("pyramid"));
    const line = toggleLine(body, toggleDrop(body, inside, "0", 2), "1", "0>2");
    expect(line.lines).toEqual(["1~0>2"]);
    const without = toggleDrop(body, line, "0", 2);
    expect([without.lines, without.drops, without.names]).toEqual([[], [], {}]);
  });
  it("a letter of the body isn't written twice", () => {
    const c = config("box");
    const { body, inside } = start(c);
    const next = toggleLine(body, inside, "0-1", "6");
    expect(next.names).toEqual({ "0-1": "M" });
    const texts = buildSolid({ ...c, letters: "M N K L P Q R S", inside: next }).flatMap((s) => (s.type === "text" ? [s.text] : []));
    expect(new Set(texts).size).toBe(texts.length);
  });
  it("the picture of a pyramid stays near its base, also when the foot of the height is outside", () => {
    for (const sizes of [["9", "5", "5", "5"], ["5", "9", "5", "5"], ["5", "5", "9", "5"], ["6", "8", "10", "5"]]) {
      const { ps } = bodyOf(config("tetrahedron", sizes));
      const xs = ps.slice(0, 3).map((p) => p[0]);
      expect(ps[3][0]).toBeGreaterThanOrEqual(Math.min(...xs));
      expect(ps[3][0]).toBeLessThanOrEqual(Math.max(...xs));
    }
  });
  it("in a box a height may be an edge, and only its mark is added", () => {
    const { body, inside } = start(config("box"));
    const next = toggleDrop(body, inside, "4", 0);
    expect([new Space(body, next).added(), next.names]).toEqual([[], {}]);
    expect(buildSolid({ ...config("box"), inside: next }).length).toBe(buildSolid(config("box")).length + 1);
  });
  it("the picture is the space itself: a middle is in the middle", () => {
    for (const kind of ["box", "prism", "pyramid", "tetrahedron"] as const) {
      const { body } = start(config(kind, { box: ["3", "4", "5"], prism: ["3", "4", "5", "6"], pyramid: ["3", "4", "5"], tetrahedron: ["6", "7", "8", "9"] }[kind]));
      const space = new Space(body, NOTHING);
      body.real.forEach((p, i) => space.flat(p).forEach((x, k) => expect(x).toBeCloseTo(body.ps[i][k], 6)));
    }
  });
});

describe("angles inside a body", () => {
  const deg = (x: number) => (x * 180) / Math.PI;
  it("a line and a face", () => {
    const box = config("box", ["3", "4", "12"]);
    expect(value(box, "0~6", "#0")).toMatchObject({ right: true, value: expect.closeTo(deg(Math.atan(12 / 5)), 9) });
    // with the face behind: the angle is at the end that is on it
    expect(value(box, "0~6", "#4").value).toBeCloseTo(deg(Math.asin(4 / 13)), 9);
    const { body, inside } = start(box);
    expect(() => toggleAngle(body, inside, "0~1", "#0")).toThrow("על הפאה");
    expect(() => toggleAngle(body, inside, "0~1", "#1")).toThrow("מקביל");
    expect(value(box, "0~4", "#0")).toMatchObject({ right: false, value: expect.closeTo(90, 9) });
  });
  it("two lines that meet, and two that don't", () => {
    const box = config("box", ["2", "2", "2"]);
    const { body, inside } = start(box);
    // the diagonals of a cube, by the acute angle
    const two = toggleLine(body, toggleLine(body, inside, "0", "6"), "1", "7");
    const both = toggleAngle(body, two, "0~6", "1~7");
    expect(new Space(body, both).angle(both.angles[0]).value).toBeCloseTo(deg(Math.acos(1 / 3)), 9);
    // the diagonal and an edge that is far from it: the edge is moved to where another edge is
    const far = value(box, "0~6", "1~5");
    expect(far.value).toBeCloseTo(deg(Math.acos(1 / Math.sqrt(3))), 9);
    expect(body.real.some((p) => norm(minus(p, far.b)) < 1e-9)).toBe(true);
    expect(() => toggleAngle(body, inside, "0~1", "2~3")).toThrow("מקבילים");
    // an angle of a triangle stays as it is, also when it's obtuse
    expect(value(config("prism", ["3", "5", "3", "4"]), "0~1", "0~2").value).toBeCloseTo(deg(Math.acos(-7 / 18)), 9);
  });
  it("two faces", () => {
    const pyramid = config("pyramid", ["6", "8", "4"]);
    // SBC and the base: the height over half of AB
    const side = value(pyramid, "#2", "#0");
    expect(side.value).toBeCloseTo(deg(Math.atan(4 / 3)), 9);
    expect([side.v, side.b]).toEqual([[6, 4, 0], [3, 4, 0]].map((p) => p.map((x) => expect.closeTo(x, 9))));
    // SAB and SCD meet at S, in a line that is parallel to AB
    expect(value(pyramid, "#1", "#3").value).toBeCloseTo(90, 9);
    expect(value(config("pyramid", ["6", "8", "8"]), "#1", "#3")).toMatchObject({ right: true, value: expect.closeTo(deg(2 * Math.atan(1 / 2)), 9), v: [3, 4, 8].map((x) => expect.closeTo(x, 9)) });
    expect(value(config("prism", ["5", "5", "5", "7"]), "#2", "#4").value).toBeCloseTo(60, 9);
    // two faces of a regular pyramid with three equal edges: arccos(1/3)
    const h = String(Math.sqrt(2 / 3) * 6);
    for (const [f, g] of [["#0", "#1"], ["#1", "#2"], ["#2", "#3"]]) expect(value(config("tetrahedron", ["6", "6", "6", h]), f, g).value).toBeCloseTo(deg(Math.acos(1 / 3)), 5);
    const { body, inside } = start(config("box"));
    expect(() => toggleAngle(body, inside, "#0", "#1")).toThrow("מקבילות");
    expect(value(config("box"), "#0", "#2").value).toBeCloseTo(90, 9);
  });
  it("an angle goes with its line, and its value waits for a click", () => {
    const c = config("box", ["1", "1", "√2"]);
    const { body, inside } = start(c);
    const next = toggleAngle(body, toggleLine(body, inside, "0", "6"), "#0", "0~6");
    expect(next.angles).toEqual(["0~6|#0"]);
    expect(texts(c, next)).toContain("α");
    expect(texts(c, toggleValue(next, "0~6|#0"))).toContain("45°");
    expect(toggleLine(body, next, "0", "6").angles).toEqual([]);
    expect(toggleAngle(body, next, "0~6", "#0").angles).toEqual([]);
  });
});

describe("the sizes", () => {
  it("say what is missing and what can't be", () => {
    expect(problemOf(config("box", ["1", "2"]))).toContain("את כל המידות");
    expect(problemOf(config("box", ["1", "2", "x"]))).toContain("AA'");
    expect(problemOf(config("box", ["1", "-2", "3"]))).toContain("חיובית");
    expect(problemOf(config("prism", ["1", "2", "9", "3"]))).toContain("אין משולש");
    expect(problemOf(config("pyramid", ["6", "8", "5"], { inside: { ...NOTHING, sizes: ["6", "8", "5"], edge: true } }))).toContain("קצר מדי");
    expect(problemOf(config("pyramid", ["6", "8", "13"]))).toBeNull();
  });
  it("the edge of a pyramid instead of its height", () => {
    const c = config("pyramid", [], { height: true, inside: { ...NOTHING, sizes: ["6", "8", "13"], edge: true } });
    const space = new Space(bodyOf(c), c.inside!);
    expect(space.length(space.drop("4>0"))).toBeCloseTo(12, 9);
    expect(texts(c, c.inside!)).toContain("O");
  });
  it("the top of a triangular pyramid is over the point that is equally far from the three", () => {
    const { body } = start(config("tetrahedron", ["6", "8", "10", "5"]));
    const [a, b, c, s] = body.real.map((p) => norm(minus(p, body.real[3])));
    expect([a, b, c].map((x) => x.toFixed(6))).toEqual(Array(3).fill(Math.sqrt(50).toFixed(6)));
    expect(s).toBe(0);
  });
});

it("there is something to click in every body and in every mode", () => {
  for (const kind of ["box", "prism", "pyramid", "tetrahedron"] as const) {
    const { body, inside } = start(config(kind));
    const count = (mode: Mode, from: string | null = null) => placesOf(body, inside, mode, from).length;
    const [v, e, f] = [body.real.length, body.edges.length, body.faces.length];
    expect([count("lines"), count("lines", "0"), count("angles"), count("values"), count("names")]).toEqual([v + e + f, v + e + f - 1, e + f, e, 0]);
    // no two places are one on the other
    for (const mode of ["lines", "angles"] as const) {
      const ps = placesOf(body, inside, mode, null).map((x) => x.p);
      ps.forEach((p, i) => ps.slice(i + 1).forEach((q) => expect(Math.hypot(p[0] - q[0], p[1] - q[1]), `${kind} ${mode} ${i}`).toBeGreaterThan(7)));
    }
  }
});
