import { describe, expect, it } from "vitest";
import { readings } from "./solve";
import { broken } from "../steps/broken";
import { changed, drawn, EMPTY, type Circuit, type Kind, type Spot } from "./circuit";
import { graphOf, lawOf, MOMENTS, shownOf, timeText, transient, waveAt, wayOf } from "./transient";

const build = (list: [Kind, Spot, Spot, string?][]) =>
  list.reduce((c, [kind, a, b, value]) => { const next = drawn(c, kind, a, b); return next.id && value !== undefined ? changed(next.circuit, next.id, { value }) : next.circuit; }, EMPTY as Circuit);
const id = (c: Circuit, name: string) => c.parts.find((p) => p.name === name)!.id;
const opened = (c: Circuit) => changed(c, id(c, "S1"), { open: true });
const run = (c: Circuit, given?: Record<string, number>) => transient(c, id(c, "S1"), given && new Map(Object.entries(given).map(([n, v]) => [id(c, n), v])));
/** The numbers at five moments beside what the formula says. */
const follows = (r: ReturnType<typeof run>, part: number, of: "V" | "I", f: (t: number) => number, size = 1) => {
  for (const k of [0, 7, 100, 333, MOMENTS]) expect(Math.abs(r.of.get(part)![of]![k] - f((k * r.T) / MOMENTS))).toBeLessThan(1e-6 * size);
};
/** A battery, a switch, and what follows it on a loop. */
const loop = (...rest: [Kind, string][]) => build([
  ["V", [0, 0], [0, 4], "12"], ["S", [0, 0], [3, 0]],
  ...rest.map(([kind, value], i): [Kind, Spot, Spot, string] => [kind, [3 + 3 * i, 0], [6 + 3 * i, 0], value]),
  ["W", [3 + 3 * rest.length, 0], [3 + 3 * rest.length, 4]], ["W", [3 + 3 * rest.length, 4], [0, 4]],
]);
/** 12V, S, R1 = 4, and then the part with R2 = 6 in parallel to it. */
/** The same with an alternating source. */
const wave = (E: string, ...rest: [Kind, string][]) => { const c = loop(...rest); return { ...c, parts: c.parts.map((p) => (p.kind === "V" ? { ...p, kind: "E" as Kind, value: E, name: "E1" } : p)) }; };
const bridged = (kind: Kind, value: string) => build([
  ["V", [0, 0], [0, 4], "12"], ["S", [0, 0], [3, 0]], ["R", [3, 0], [6, 0], "4"], [kind, [6, 0], [6, 4], value], ["W", [6, 0], [9, 0]], ["R", [9, 0], [9, 4], "6"], ["W", [9, 4], [0, 4]],
]);

describe("a switch that is moved at t = 0", () => {
  it("one capacitor fills through a resistor", () => {
    const c = loop(["R", "2k"], ["C", "1u"]);
    const r = run(c);
    expect(r.one).toMatchObject({ from: 0, to: expect.closeTo(12, 9) });
    expect(r.one!.tau).toBeCloseTo(2e-3, 12);
    expect(r.T).toBeCloseTo(0.01, 9);
    follows(r, id(c, "C1"), "V", (t) => 12 * (1 - Math.exp(-t / 2e-3)));
    follows(r, id(c, "R1"), "I", (t) => 6e-3 * Math.exp(-t / 2e-3));
    expect(r.before!.get(id(c, "R1"))!.I).toEqual({ dc: 0, ac: { re: 0, im: 0 } });
    expect(lawOf(r.one!)).toEqual({ tau: "\\tau=R\\,C_{1}=2\\,\\mathrm{ms}", formula: "V_{C_{1}}(t)=12\\left(1-e^{-t/0.002}\\right)\\,\\mathrm{V}" });
    expect(timeText(r.T / 4, r.T)).toBe("2.5 ms");
  });
  it("a battery that the switch shorts has no answer", () => {
    const c = build([["V", [0, 0], [0, 4], "12"], ["S", [0, 0], [3, 0]], ["W", [3, 0], [3, 4]], ["W", [3, 4], [0, 4]], ["R", [0, 0], [0, -3], "4"], ["C", [0, -3], [-3, -3], "1m"], ["W", [-3, -3], [-3, 4]], ["W", [-3, 4], [0, 4]]]);
    expect(() => run(c)).toThrow("אין פתרון");
  });
  it("an alternating source: what fades, and what is left", () => {
    // x' + x = 10·cos(t): the steady part is 5cos t + 5 sin t
    const c = { ...wave("10", ["R", "1"], ["C", "1"]), w: "1" };
    const r = run(c);
    follows(r, id(c, "C1"), "V", (t) => 5 * Math.cos(t) + 5 * Math.sin(t) - 5 * Math.exp(-t), 10);
    follows(r, id(c, "C1"), "I", (t) => -5 * Math.sin(t) + 5 * Math.cos(t) + 5 * Math.exp(-t), 10);
    expect(r.T).toBeCloseTo(5 + 4 * Math.PI, 9);
    expect(lawOf(r.one!).formula).toContain("\\left(7.071\\cos\\left(t-45^{\\circ}\\right)-5\\,e^{-t}\\right)");
    const g = graphOf(r, c.parts.find((p) => p.name === "C1")!, "V")!;
    expect(g.steady.at(-1)![1]).toBeCloseTo(g.after.at(-1)![1], 3);
    expect(broken({ steps: wayOf(c, id(c, "S1"), r) })).toEqual([]);
    // the phase says when in the period the switch moves: here the current starts just where the steady one is
    const coil = wave("10", ["R", "3"], ["L", "4"]);
    const smooth = { ...coil, w: "1", parts: coil.parts.map((p) => (p.kind === "E" ? { ...p, phase: String((Math.atan2(4, 3) * 180) / Math.PI - 90) } : p)) };
    follows(run(smooth), id(coil, "L1"), "I", (t) => 2 * Math.sin(t));
    // when it opens it starts from the steady state of the closed one, at that moment
    const both = bridged("C", "1");
    const swing = { ...both, w: "2", parts: both.parts.map((p) => (p.kind === "V" ? { ...p, kind: "E" as Kind } : p)) };
    const empty = run(opened(swing));
    const start = 7.2 / (1 + 4.8 ** 2);
    follows(empty, id(swing, "C1"), "V", (t) => start * Math.exp(-t / 6));
    expect(waveAt(empty.before!.get(id(swing, "C1"))!.V!, 0)).toBeCloseTo(start, 9);
    expect(graphOf(empty, both.parts.find((p) => p.name === "C1")!, "V")!.before).toHaveLength(64);
    for (const s of [wayOf(opened(swing), id(swing, "S1"), empty), wayOf(smooth, id(smooth, "S1"), run(smooth))]) expect(broken({ steps: s })).toEqual([]);
    // very fast swings are cut
    expect(run({ ...c, w: "50Hz" })).toMatchObject({ cut: true });
    // but not when what changes has lost its source: it only fades, five times τ
    const lost = run({ ...opened(swing), w: "50Hz" });
    expect(lost.cut).toBe(false);
    expect(lost.T).toBeCloseTo(30, 6);
    expect(graphOf(lost, both.parts.find((p) => p.name === "C1")!, "V")!.before[0][0]).toBeCloseTo(-0.04, 6);
    // an angle that is almost zero isn't written, and nothing breaks
    const tiny = run({ ...wave("10", ["R", "1"], ["C", "1n"]), w: "50Hz" });
    expect(lawOf(tiny.one!).formula).toContain("\\left(314.2t\\right)");
    expect(broken({ steps: wayOf(wave("10", ["R", "1"], ["C", "1n"]), id(c, "S1"), tiny) })).toEqual([]);
  });
  it("a battery and an alternating source together", () => {
    const c = { ...loop(["E", "10"], ["R", "1"], ["C", "1"]), w: "1" };
    const r = run(c);
    // the first ends are on the left, so the two are opposite
    follows(r, id(c, "C1"), "V", (t) => 12 * (1 - Math.exp(-t)) - (5 * Math.cos(t) + 5 * Math.sin(t) - 5 * Math.exp(-t)), 20);
    expect(broken({ steps: wayOf(c, id(c, "S1"), r) })).toEqual([]);
    expect(wayOf(c, id(c, "S1"), r).some((s) => s.why?.includes("הסוללה לבדה"))).toBe(true);
    expect(waveAt(r.after!.get(id(c, "C1"))!.V!, 0)).toBeCloseTo(7, 9);
    expect(() => readings(c)).toThrow("סוג אחד");
  });
  it("what is left of the rounding is zero", () => {
    const ring = loop(["R", "4"], ["L", "1m"], ["C", "1u"]);
    const r = run(ring);
    for (const { V, I } of r.of.values()) for (const list of [V ?? [], I]) for (const x of list) expect(x === 0 || Math.abs(x) > 1e-10).toBe(true);
    // a capacitor straight on the battery is full from the first moment, also through the tiny resistor that stands for the wire
    const both = build([["V", [0, 0], [0, 4], "12"], ["C", [0, 0], [-3, 0], "1u"], ["W", [-3, 0], [-3, 4]], ["W", [-3, 4], [0, 4]], ["S", [0, 0], [3, 0]], ["R", [3, 0], [6, 0], "2k"], ["C", [6, 0], [6, 4], "1u"], ["W", [6, 4], [0, 4]]]);
    expect(run(both).of.get(id(both, "C1"))!.I.every((x) => x === 0)).toBe(true);
  });
  it("it empties from what was there for a long time before, with another time constant", () => {
    const c = bridged("C", "1");
    const [fill, empty] = [run(c), run(opened(c))];
    expect(fill.one!.tau).toBeCloseTo(2.4, 9);
    expect(fill.one!.to).toBeCloseTo(7.2, 9);
    expect(empty.one!.from).toBeCloseTo(7.2, 9);
    expect(empty.one!.tau).toBeCloseTo(6, 9);
    follows(empty, id(c, "C1"), "V", (t) => 7.2 * Math.exp(-t / 6));
    follows(empty, id(c, "S1"), "V", (t) => 12 - 7.2 * Math.exp(-t / 6));
    // the way says how the resistance is found, and MathJax can draw it
    const way = wayOf(c, id(c, "S1"), fill);
    expect(way.map((s) => s.latex).join("\n")).toContain("R=4\\parallel 6=2.4\\,\\mathrm{\\Omega}");
    expect(way.at(-1)!.latex).toBe("I_{C_{1}}(t)=C_{1}\\frac{dV_{C_{1}}}{dt}=3\\,e^{-t/2.4}\\,\\mathrm{A}");
    expect(broken({ steps: way })).toEqual([]);
    expect(broken({ steps: wayOf(opened(c), id(c, "S1"), empty) })).toEqual([]);
  });
  it("a voltage that was typed is the start, also in a circuit without a source", () => {
    const c = loop(["R", "4"], ["C", "0.5"]);
    const r = run(c, { C1: 20 });
    follows(r, id(c, "C1"), "V", (t) => 12 + 8 * Math.exp(-t / 2));
    expect(r.before).toBeNull();
    expect(lawOf(r.one!).formula).toBe("V_{C_{1}}(t)=12+8\\,e^{-t/2}\\,\\mathrm{V}");
    const alone = build([["C", [0, 0], [0, 4], "0.5"], ["S", [0, 0], [3, 0]], ["R", [3, 0], [3, 4], "4"], ["W", [3, 4], [0, 4]]]);
    follows(run(alone, { C1: 10 }), id(alone, "R1"), "I", (t) => 2.5 * Math.exp(-t / 2));
    expect(() => run(alone)).toThrow("נשארים כמו שהיו");
  });
  it("the current of an inductor doesn't jump, and needs a way when the switch opens", () => {
    const c = bridged("L", "3");
    const [on, off] = [run(c), run(opened(c))];
    expect(on.one).toMatchObject({ from: 0 });
    follows(on, id(c, "L1"), "I", (t) => 3 * (1 - Math.exp(-t / 1.25)));
    follows(off, id(c, "L1"), "I", (t) => 3 * Math.exp(-2 * t));
    follows(off, id(c, "L1"), "V", (t) => -18 * Math.exp(-2 * t), 10);
    expect(broken({ steps: wayOf(opened(c), id(c, "S1"), off) })).toEqual([]);
    const bare = loop(["R", "4"], ["L", "2"]);
    follows(run(bare), id(bare, "L1"), "I", (t) => 3 * (1 - Math.exp(-2 * t)));
    expect(() => run(opened(bare))).toThrow("ניצוץ");
  });
  it("two of them swing", () => {
    const c = loop(["R", "2"], ["L", "1"], ["C", "0.1"]);
    const r = run(c);
    expect(r.one).toBeNull();
    expect(wayOf(c, id(c, "S1"), r)).toEqual([]);
    expect(r.T).toBeCloseTo(5, 6);
    follows(r, id(c, "C1"), "V", (t) => 12 - 12 * Math.exp(-t) * (Math.cos(3 * t) + Math.sin(3 * t) / 3), 10);
    // without a resistor it never stops
    const free = loop(["L", "1"], ["C", "0.25"]);
    follows(run(free), id(free, "C1"), "V", (t) => 12 - 12 * Math.cos(2 * t), 10);
    // the same twice, a double eigenvalue
    const critical = loop(["R", "2"], ["L", "1"], ["C", "1"]);
    follows(run(critical), id(critical, "L1"), "I", (t) => 12 * t * Math.exp(-t), 10);
  });
  it("capacitors in parallel and inductors in line share the change", () => {
    const c = build([
      ["V", [0, 0], [0, 4], "12"], ["S", [0, 0], [3, 0]], ["R", [3, 0], [6, 0], "4"], ["C", [6, 0], [6, 4], "1"], ["W", [6, 0], [9, 0]], ["C", [9, 0], [9, 4], "2"], ["W", [9, 4], [0, 4]],
    ]);
    const r = run(c);
    expect(r.T).toBeCloseTo(60, 2);
    const near = (part: string, of: "V" | "I", f: (t: number) => number) => { for (const k of [50, 200, 450]) expect(r.of.get(id(c, part))![of]![k]).toBeCloseTo(f((k * r.T) / MOMENTS), 3); };
    near("C1", "V", (t) => 12 * (1 - Math.exp(-t / 12)));
    near("C2", "I", (t) => 2 * Math.exp(-t / 12));
    const line = loop(["R", "4"], ["L", "1"], ["L", "3"]);
    expect(run(line).of.get(id(line, "L2"))!.I[250]).toBeCloseTo(3 * (1 - Math.exp(-2.5)), 3);
  });
  it("what isn't touched by the switch doesn't change the time or the formula", () => {
    const c = build([
      ["V", [0, 0], [0, 4], "12"], ["S", [0, 0], [3, 0]], ["R", [3, 0], [6, 0], "4"], ["C", [6, 0], [6, 4], "1"], ["W", [6, 4], [0, 4]],
      ["R", [-4, 0], [0, 0], "1k"], ["C", [-4, 0], [-4, 4], "1"], ["W", [-4, 4], [0, 4]],
    ]);
    const r = run(c);
    expect(r.one!.part.name).toBe("C1");
    expect(r.T).toBeCloseTo(20, 6);
    follows(r, id(c, "C2"), "V", () => 12);
  });
  it("the graph starts from what was before, and its axes have short numbers", () => {
    const c = loop(["R", "2k"], ["C", "1u"]);
    const part = (name: string) => c.parts.find((p) => p.name === name)!;
    const g = graphOf(run(c), part("R1"), "I")!;
    expect([g.x, g.y]).toEqual(["t (ms)", "I(R₁) (mA)"]);
    expect(g.before.map((p) => p.map((x) => Number(x.toPrecision(6))))).toEqual([[-1.25, 0], [0, 0]]);
    expect(g.after[0][1]).toBeCloseTo(6, 9);
    expect(g.after.at(-1)![0]).toBeCloseTo(10, 6);
    expect(graphOf(run(c, { C1: 2 }), part("C1"), "V")!.before).toEqual([]);
    expect([shownOf(part("C1")), shownOf(part("ε1")), shownOf({ ...part("S1"), open: true })]).toEqual([["V", "I"], ["I"], ["V"]]);
  });
  it("says what is wrong", () => {
    expect(() => run(loop(["C", "1"]))).toThrow("אין נגד בדרך אל C1");
    expect(() => run(loop(["R", "4"]))).toThrow("בלי קבל או סליל");
    expect(() => run(loop(["R", "4"], ["C", ""]))).toThrow("חסר ערך ל-C₁");
    expect(() => run(loop(["L", "1"]))).toThrow("בלי גבול");
    expect(() => run({ ...wave("5", ["L", "1"]), w: "1" })).toThrow("לא דועך");
    expect(() => run({ ...wave("5", ["R", "1"], ["C", "1"]), w: "" })).toThrow("תדירות");
    // the source is zero just when the switch closes, and there is still no resistor
    const bare = wave("10", ["C", "1u"]);
    expect(() => run({ ...bare, w: "50Hz", parts: bare.parts.map((p) => (p.kind === "E" ? { ...p, phase: "90" } : p)) })).toThrow("אין נגד בדרך אל C1");
  });
});
