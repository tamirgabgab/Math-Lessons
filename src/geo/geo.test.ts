import { describe, expect, it } from "vitest";
import { GEOMETRY } from "../draw/geometry";
import { drawSim } from "../sim";
import { buildTool, freeName } from "./build";
import { angleAt, dist, isMeasure, place, readDoc, remove, type Obj, type V } from "./model";
import { geo } from "./sim";
import { buildDynamic, DYNAMIC } from "./templates";

/** Values of the measures, in order. */
const values = (doc: readonly Obj[]) => { const all = place(doc); return doc.filter(isMeasure).map((o) => { const s = all.get(o.id); return s?.t === "m" ? s.v : NaN; }); };
/** The figure with its free points moved a little, a few times over. */
function* shaken(id: string, times = 40): Generator<Obj[]> {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < times; i++) yield buildDynamic(id).map((o) => (o.k === "free" ? { ...o, x: o.x + 45 * random(), y: o.y + 45 * random() } : o.k === "on" ? { ...o, t: Math.abs(o.t) > 3 ? o.t + 20 * random() : o.t + 0.1 * random() } : o));
}
const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);

describe("ready figures", () => {
  it("are complete, named and drawn", () => {
    for (const t of DYNAMIC) {
      const doc = buildDynamic(t.id);
      const all = place(doc);
      expect(doc.filter((o) => !all.has(o.id)), t.id).toEqual([]);
      const names = doc.flatMap((o) => (o.n && !isMeasure(o) ? [o.n] : []));
      expect([...names].sort(), t.id).toEqual(t.letters.split(" ").sort());
      const { view } = drawSim("geo", { doc: JSON.stringify(doc) }, ["*"]);
      expect(view.note, t.id).toBeUndefined();
      expect(view.svg, t.id).not.toMatch(/NaN|undefined|Infinity/);
      expect(view.facts.length, t.id).toBeGreaterThan(0);
      for (const h of view.handles) expect(h.x > 8 && h.x < 632 && h.y > 8 && h.y < 372, `${t.id} ${h.label}`).toBe(true);
    }
  });
  it("exist for the fixed figures, with the same letters", () => {
    for (const g of GEOMETRY) {
      const names = g.letters.split(" ").map((_, i) => `X${i}`);
      const doc = buildDynamic(g.id, names.join(" "), g.letters);
      expect(doc.length, g.id).toBeGreaterThan(0);
      for (const n of names) expect(doc.some((o) => o.n === n), `${g.id} ${n}`).toBe(true);
    }
  });

  // what every theorem says about the values, in the order they are listed
  const rules: Record<string, (v: number[]) => void> = {
    triangle: (v) => close(v[3], 180),
    exterior: (v) => close(v[0], v[3]),
    isosceles: (v) => { close(v[0], v[1]); close(v[2], v[3]); close(v[4], 90); },
    right: (v) => { close(v[0], v[1]); close(v[2], v[3]); },
    hypotenuse: (v) => { close(v[0], v[1]); close(2 * v[0], v[2]); },
    median: (v) => close(v[0], v[1]),
    medians: (v) => { [0, 1, 2].forEach((i) => close(v[i], 2)); close(3 * v[3], v[4]); },
    bisector: (v) => { close(v[0], v[1]); close(v[2], v[3]); },
    circumcircle: (v) => { close(v[0], v[1]); close(v[1], v[2]); },
    incircle: (v) => close(v[0], v[1]),
    midline: (v) => { close(2 * v[0], v[1]); close(v[2], v[3]); },
    thales: (v) => { close(v[0], v[1]); close(v[2], v[3]); },
    euler: (v) => close(v[0], 2),
    parallelogram: (v) => { close(v[0], v[1]); close(v[3], v[4]); },
    rhombus: (v) => { close(v[0], 90); close(v[1], v[2]); },
    kite: (v) => { close(v[0], 90); close(v[1], v[2]); close(v[3], v[4]); },
    trapezoid: (v) => { close(v[0], v[1]); close(v[1], v[2]); close(v[3], v[4]); },
    "trapezoid-midline": (v) => close(2 * v[0], v[3]),
    varignon: (v) => { close(v[0], v[1]); close(v[2], v[3]); },
    inscribed: (v) => close(v[0] + v[1] + v[2], 180),
    central: (v) => close(v[1], 2 * v[0]),
    diameter: (v) => close(v[0], 90),
    quadrilateral: (v) => { close(v[2], 180); close(v[5], 180); },
    tangents: (v) => { close(v[0], v[1]); close(v[2], v[3]); },
    "tangent-chord": (v) => close(v[0], v[1]),
    chords: (v) => close(v[0], v[1]),
    secants: (v) => close(v[0], v[1]),
    "tangent-secant": (v) => close(v[0], v[1]),
    "two-circles": (v) => { close(v[0], 90); close(v[1], 1); },
  };
  it.each(Object.keys(rules))("%s keeps its theorem while the points move", (id) => {
    let seen = 0;
    for (const doc of shaken(id)) {
      const v = values(doc);
      if (v.some(Number.isNaN)) continue;
      seen++;
      rules[id](v);
    }
    expect(seen).toBeGreaterThan(25);
  });
  it("covers every figure with a theorem", () => {
    expect(DYNAMIC.filter((t) => !(t.id in rules)).map((t) => t.id)).toEqual(["altitudes"]);
    for (const doc of shaken("altitudes")) {
      // the third altitude passes through the meeting point of the first two
      const all = place(doc);
      const at = (n: string) => { const s = all.get(doc.find((o) => o.n === n)!.id); return s?.t === "p" ? s.p : ([NaN, NaN] as V); };
      if (dist(at("H"), at("C")) > 20) close(Math.abs(90 - angleAt(at("H"), at("C"), [at("C")[0] + at("B")[0] - at("A")[0], at("C")[1] + at("B")[1] - at("A")[1]])), 0);
    }
  });
  it("hold for a central angle over a big arc, and on both sides of a chord", () => {
    for (let t = 0; t < 360; t += 17) for (const id of ["central", "tangent-chord"]) {
      const doc = buildDynamic(id);
      const last = doc.filter((o) => o.k === "on").pop()!;
      const v = values(doc.map((o) => (o.id === last.id ? { ...o, t } as Obj : o)));
      if (!v.some(Number.isNaN) && Math.min(...v) > 1 && Math.max(...v) < 359) rules[id](v);
    }
  });
});

describe("building", () => {
  type S = typeof geo.initial;
  const empty: S = { ...geo.initial, doc: "[]", build: true };
  const use = (s: S, tool: string, ...ps: V[]) => ps.reduce((x, p) => geo.press!(x, ...p)!, { ...s, tool, picked: "" });
  const A: V = [200, 60], B: V = [100, 300], C: V = [500, 300];
  const triangle = () => ["seg", "seg", "seg"].reduce((s, t, i) => use(s, t, [A, B, C][i], [B, C, A][i]), empty);
  const doc = (s: S) => readDoc(s.doc);

  it("adds points with free letters, and uses the ones that are there", () => {
    const s = triangle();
    expect(doc(s).filter((o) => o.k === "free").map((o) => o.n)).toEqual(["A", "B", "C"]);
    expect(doc(s).filter((o) => o.k === "seg")).toHaveLength(3);
    expect(freeName(doc(s))).toBe("D");
  });
  it("draws an altitude that stays an altitude", () => {
    let s = use(triangle(), "altitude", A, [300, 300]);
    s = use(s, "angle", A, [200, 300], C);
    expect(values(doc(s))[0]).toBeCloseTo(90);
    const a = doc(s).find((o) => o.n === "A")!;
    s = { ...geo.drag(s, a.id, 60, 90), tool: "move" };
    expect(values(doc(s))[0]).toBeCloseTo(90);
  });
  it("finds crossings, points on lines, tangents and circles", () => {
    let s = use(triangle(), "median", A, [300, 300]);
    s = use(s, "median", B, [350, 180]);
    const before = doc(s).length;
    s = use(s, "point", [(200 + 100 + 500) / 3, 220]);
    expect(doc(s)).toHaveLength(before + 1);
    expect(doc(s).at(-1)!.k).toBe("meet");
    s = use(s, "circum", A, B, C);
    expect(doc(s).at(-1)!.k).toBe("circum");
    let t = use(empty, "circle", [200, 200], [200, 280]);
    t = use(t, "tan", [280, 200], [500, 200]);
    expect(doc(t).filter((o) => o.k === "touch")).toHaveLength(2);
    t = use(t, "tan", [200, 280], [120, 200]);
    expect(doc(t).at(-1)!.k).toBe("tan");
    expect(use(t, "tan", [280, 200], [210, 210]).note).toMatch(/בתוך/);
  });
  it("undoes steps without moving points back, and deletes what depends", () => {
    let s = use(triangle(), "mid", B, C);
    const a = doc(s).find((o) => o.n === "A")!;
    s = geo.drag(s, a.id, 250, 90);
    const undo = () => { const b = geo.controls(s).find((c) => c.label === "בטל צעד"); if (b?.kind !== "button") throw new Error("no button"); return b.apply(); };
    s = undo();
    expect(doc(s).some((o) => o.k === "mid")).toBe(false);
    expect(doc(s).find((o) => o.id === a.id)).toMatchObject({ x: 250, y: 90 });
    const cut = remove(doc(s), a.id);
    expect(cut.filter((o) => o.k === "seg")).toHaveLength(1);
    expect(doc(geo.press!({ ...s, tool: "del" }, 250, 90)!)).toEqual(cut);
  });
  it("says what a tool needs, and doesn't change anything on a wrong press", () => {
    const s = use(use(empty, "point", A), "perp", A, [600, 30]);
    expect(s.note).toMatch(/קו/);
    expect(doc(s)).toHaveLength(1);
    expect(buildTool("perp")!.needs).toEqual(["p", "l"]);
  });
  it("plays without leaving the picture, and survives a broken file", () => {
    for (const id of ["triangle", "thales", "chords", "trapezoid"]) {
      let s: S = { ...geo.initial, doc: JSON.stringify(buildDynamic(id)) };
      for (let i = 0; i < 900; i++) s = geo.step(s, 0.05).state;
      const view = geo.draw(s, () => true);
      for (const h of view.handles) expect(h.x > 0 && h.x < 640 && h.y > 0 && h.y < 380, id).toBe(true);
      expect(s.doc).not.toBe(JSON.stringify(buildDynamic(id)));
    }
    for (const bad of ["{", "[1]", '[{"id":"o1","k":"nothing"}]', '[{"id":"o1","k":"seg","a":"x","b":"y"}]']) expect(() => drawSim("geo", { doc: bad }, ["*"])).not.toThrow();
  });
});
