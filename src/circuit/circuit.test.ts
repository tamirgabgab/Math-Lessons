import { describe, expect, it } from "vitest";
import { abs, arg } from "../electricity/complex";
import { CIRCUITS } from "../electricity/subjects";
import { Given } from "../physics/core";
import { changed, dropped, drawn, EMPTY, flipped, lengthOf, moved, omegaOf, partAt, route, valueOf, without, type Circuit, type Kind, type Spot } from "./circuit";
import { answerOf, circuitPicture, nameOf } from "./picture";
import { readings, short, stepsOf } from "./solve";

/** Draws one after the other, with a value for each part: ["V", [0,4], [0,0], "12"]. */
const build = (list: [Kind, Spot, Spot, string?][], more: Partial<Circuit> = {}) =>
  list.reduce((c, [kind, a, b, value]) => { const next = drawn(c, kind, a, b); return next.id && value !== undefined ? changed(next.circuit, next.id, { value }) : next.circuit; }, { ...EMPTY, ...more } as Circuit);
const of = (c: Circuit, name: string) => c.parts.find((p) => p.name === name)!;
/** The voltage and the current of a part by its name, as numbers. */
const read = (c: Circuit, name: string) => { const r = readings(c).of.get(of(c, name).id)!; return [r.V && Number(r.V.re.toPrecision(6)), Number(r.I.re.toPrecision(6))].map((x) => (x === 0 ? 0 : x)); };
/** 12V, then 4 in series with (6 || 3): the current is 2. */
const classic = () => build([
  ["V", [0, 0], [0, 4], "12"], ["R", [0, 0], [4, 0], "4"], ["R", [4, 0], [4, 4], "6"], ["W", [4, 0], [7, 0]], ["R", [7, 0], [7, 4], "3"], ["W", [7, 4], [0, 4]],
]);

describe("building on the grid", () => {
  it("names come by order, and a wire turns a corner by itself", () => {
    const c = classic();
    expect(c.parts.map((p) => p.name).filter(Boolean)).toEqual(["ε1", "R1", "R2", "R3"]);
    expect(route(EMPTY, [0, 0], [3, 2])).toHaveLength(2);
    // the corner is where nothing is covered
    const beside = build([["R", [0, 0], [3, 0]]]);
    expect(route(beside, [0, 0], [3, 2])[0].b).toEqual([0, 2]);
    expect(new Set(c.parts.map((p) => p.id)).size).toBe(c.parts.length);
  });
  it("a part goes into a wire, and the rest of the wire stays", () => {
    const wire = build([["W", [0, 0], [6, 0]]]);
    const { circuit, id } = dropped(wire, "R", [3.2, 0.2]);
    expect(circuit.parts.map((p) => [p.kind, p.a, p.b])).toEqual([["W", [0, 0], [2, 0]], ["W", [4, 0], [6, 0]], ["R", [2, 0], [4, 0]]]);
    expect(new Set(circuit.parts.map((p) => p.id)).size).toBe(3);
    expect(id).toBe(circuit.parts[2].id);
    expect(dropped(wire, "V", [5.9, 0]).circuit.parts.at(-1)).toMatchObject({ a: [4, 0], b: [6, 0], name: "ε1" });
    expect(() => dropped(build([["W", [0, 0], [1, 0]]]), "R", [0.5, 0])).toThrow("קצר מדי");
    expect(dropped(EMPTY, "R", [5, 5]).circuit.parts[0]).toMatchObject({ a: [4, 5], b: [7, 5] });
  });
  it("a part that is drawn askew goes on as a wire, and parts don't cover each other", () => {
    const c = build([["R", [0, 0], [3, 2]]]);
    expect(c.parts.map((p) => [p.kind, p.a, p.b])).toEqual([["R", [0, 0], [3, 0]], ["W", [3, 0], [3, 2]]]);
    expect(() => drawn(c, "C", [1, 0], [4, 0])).toThrow("כבר רכיב");
    expect(() => drawn(c, "C", [1, 1], [2, 1])).toThrow("אין מקום");
    // a wire over a part is only outside it
    expect(drawn(c, "W", [-2, 0], [5, 0]).circuit.parts.slice(2).map((p) => [p.a, p.b])).toEqual([[[-2, 0], [0, 0]], [[3, 0], [5, 0]]]);
  });
  it("a click finds the part before the wire", () => {
    const c = classic();
    expect(partAt(c, [4.2, 2])?.name).toBe("R2");
    expect(partAt(c, [2, 1.2])).toBeNull();
    expect(partAt(c, [4, 0])?.kind).toBe("R");
    expect(partAt(c, [5.5, 0.3])?.kind).toBe("W");
  });
  it("a part that is moved stays connected", () => {
    const c = moved(classic(), of(classic(), "R3"), 2, 0);
    expect(read(c, "R1")).toEqual([8, 2]);
    expect(of(c, "R3")).toMatchObject({ a: [9, 0], b: [9, 4] });
    const loop = build([["V", [0, 0], [0, 4], "6"], ["W", [0, 0], [1, 0]], ["R", [1, 0], [3, 0], "3"], ["W", [3, 0], [6, 0]], ["W", [6, 0], [0, 4]]]);
    expect(read(moved(loop, of(loop, "R1"), 2, 0), "R1")).toEqual([6, 2]);
    expect(read(moved(loop, of(loop, "R1"), 0, 1), "R1")).toEqual([6, 2]);
    expect(() => moved(classic(), of(classic(), "R1"), 1, 0)).toThrow();
    // the way of the wire is along the battery, so nothing would be left of it
    const tight = build([["V", [0, 0], [0, 4], "12"], ["R", [0, 0], [4, 0], "4"], ["W", [4, 0], [4, 4]], ["W", [4, 4], [0, 4]]]);
    expect(() => moved(tight, of(tight, "R1"), 0, 1)).toThrow();
    expect(() => moved(tight, of(tight, "R1"), 0, 4)).toThrow("אי אפשר להזיז");
  });
  it("a part never covers a junction", () => {
    const branch = build([["V", [0, 0], [0, 4], "12"], ["W", [0, 0], [6, 0]], ["R", [3, 0], [3, 4], "4"], ["W", [6, 0], [6, 4]], ["W", [6, 4], [0, 4]]]);
    const next = dropped(branch, "R", [3.5, 0]);
    expect(next.circuit.parts.find((p) => p.id === next.id)).toMatchObject({ a: [3, 0], b: [5, 0] });
    expect(() => drawn(branch, "R", [2, 0], [5, 0])).toThrow("אין כאן מקום");
    expect(() => drawn(branch, "W", [3, 2], [6, 2])).toThrow("לקצה של הרכיב");
  });
  it("reads values and the frequency", () => {
    const v = (kind: Kind, value: string) => valueOf({ id: 1, kind, a: [0, 0], b: [2, 0], name: "", value });
    expect([v("R", "2.2k"), v("R", "4 Ω"), v("V", "1,5V"), v("C", "100uF"), v("L", "5mH"), v("I", "20mA"), v("R", "2R"), v("R", "")]).toEqual([2200, 4, 1.5, 1e-4, 5e-3, 0.02, null, null]);
    expect(omegaOf("50Hz")).toBeCloseTo(314.159, 3);
    expect([omegaOf("1000"), omegaOf(""), omegaOf("-3")]).toEqual([1000, null, null]);
    expect([2200, 1e-4, 12, 0.5, 0].map(short)).toEqual(["2.2k", "100u", "12", "500m", "0"]);
  });
});

describe("the answers", () => {
  it("series and parallel", () => {
    const c = classic();
    expect([read(c, "R1"), read(c, "R2"), read(c, "R3"), read(c, "ε1")]).toEqual([[8, 2], [4, 0.666667], [4, 1.33333], [12, -2]]);
    expect(read(flipped(c, of(c, "ε1")), "R1")).toEqual([-8, -2]);
  });
  it("a switch, a lamp and the meters", () => {
    const c = build([["V", [0, 0], [0, 4], "12"], ["S", [0, 0], [3, 0]], ["A", [3, 0], [6, 0]], ["B", [6, 0], [6, 4], "6"], ["W", [6, 4], [0, 4]], ["W", [6, 0], [9, 0]], ["U", [9, 0], [9, 4]], ["W", [9, 4], [6, 4]]]);
    expect([read(c, "A1"), read(c, "V1"), read(c, "B1")]).toEqual([[0, 2], [12, 0], [12, 2]]);
    const open = changed(c, of(c, "S1").id, { open: true });
    expect([read(open, "A1"), read(open, "V1"), read(open, "S1")]).toEqual([[0, 0], [0, 0], [12, 0]]);
    expect(answerOf(of(c, "B1"), readings(c).of.get(of(c, "B1").id)!, false)).toBe("2 A\n12 V\n24 W");
  });
  it("direct current with capacitors and an inductor", () => {
    // R1 – L – R2 in a loop, and a capacitor over R2
    const c = build([["V", [0, 0], [0, 4], "10"], ["R", [0, 0], [3, 0], "2"], ["L", [3, 0], [6, 0], "1m"], ["R", [6, 0], [6, 4], "3"], ["W", [6, 4], [0, 4]], ["W", [6, 0], [8, 0]], ["C", [8, 0], [8, 4], "10u"], ["W", [8, 4], [6, 4]]]);
    expect([read(c, "R1"), read(c, "L1"), read(c, "C1")]).toEqual([[4, 2], [0, 2], [6, 0]]);
    // the charge of two capacitors in series is the same
    const two = build([["V", [0, 0], [0, 4], "9"], ["R", [0, 0], [3, 0], "5"], ["C", [3, 0], [6, 0], "3u"], ["C", [6, 0], [6, 4], "6u"], ["W", [6, 4], [0, 4]]]);
    expect([read(two, "C1"), read(two, "C2"), read(two, "R1")]).toEqual([[6, 0], [3, 0], [0, 0]]);
  });
  it("a current source and two batteries", () => {
    const c = build([["I", [0, 4], [0, 0], "3"], ["W", [0, 0], [3, 0]], ["R", [3, 0], [3, 4], "4"], ["W", [0, 4], [3, 4]], ["R", [3, 0], [6, 0], "2"], ["V", [6, 0], [6, 4], "6"], ["W", [6, 4], [3, 4]]]);
    // V/4 + (V − 6)/2 = 3
    expect(read(c, "R1")).toEqual([8, 2]);
    expect(read(c, "R2")).toEqual([2, 1]);
  });
  it("alternating current", () => {
    const c = build([["E", [0, 0], [0, 4], "10"], ["R", [0, 0], [4, 0], "3"], ["L", [4, 0], [4, 4], "4m"], ["W", [4, 4], [0, 4]]], { w: "1000" });
    const I = readings(c).of.get(of(c, "R1").id)!.I;
    expect(abs(I)).toBeCloseTo(2);
    expect(arg(I)).toBeCloseTo(-53.13, 2);
    expect(answerOf(of(c, "R1"), readings(c).of.get(of(c, "R1").id)!, true)).toBe("2 A∠-53.1°\n6 V∠-53.1°");
  });
  it("says what is missing", () => {
    const c = classic();
    const now = (x: Circuit) => () => readings(x);
    expect(now(changed(c, of(c, "R2").id, { value: "" }))).toThrow("חסר ערך ל-R₂");
    expect(now(changed(c, of(c, "R2").id, { value: "2R" }))).toThrow("R₂ הוא לא מספר");
    expect(now(changed(c, of(c, "R2").id, { value: "-2" }))).toThrow("חיובי");
    expect(now(without(c, of(c, "ε1").id))).toThrow("אין מקור");
    expect(now(build([["V", [0, 0], [0, 3], "5"], ["W", [0, 0], [2, 0]], ["W", [2, 0], [2, 3]], ["W", [2, 3], [0, 3]]]))).toThrow("קצר");
    expect(now(build([["I", [0, 0], [0, 3], "5"], ["R", [0, 0], [3, 0], "2"]]))).toThrow("פתוח");
    const mixed = build([["V", [0, 0], [0, 3], "5"], ["E", [2, 0], [2, 3], "5"]]);
    expect(now(mixed)).toThrow("סוג אחד");
    // two circuits side by side are solved one by one, and between them there is no voltage
    const apart = build([["V", [0, 0], [0, 3], "5"], ["R", [0, 0], [3, 0], "5"], ["W", [3, 0], [0, 3]], ["V", [6, 0], [6, 3], "8"], ["R", [6, 0], [9, 0], "4"], ["W", [9, 0], [6, 3]], ["U", [3, 0], [6, 0]]]);
    expect([read(apart, "R1"), read(apart, "R2"), read(apart, "V1")]).toEqual([[5, 1], [8, 2], [null, 0]]);
    expect(() => stepsOf(apart)).toThrow("נפרדים");
  });
});

/** Solves by the tool of circuits, as when its panel is opened. */
const inSteps = (c: Circuit) => {
  const s = stepsOf(c);
  const task = CIRCUITS.find((x) => x.id === s.subject)!.tasks.find((t) => t.id === s.task)!;
  return { ...s, answer: task.solve(new Given(task.fields, s.values[s.task])) };
};
describe("in steps", () => {
  it("series and parallel are written as one expression", () => {
    const s = inSteps(classic());
    expect([s.task, s.values.net, s.values.nodal]).toEqual(["net", { expr: "4+(6||3)", emf: "12", r: "0" }, { net: "A-0: 4, 12V; A-0: 6; A-0: 3" }]);
    expect(s.answer.verified).toBe(true);
  });
  it("a chain is one branch, and what hangs on one end is left out", () => {
    const c = build([["V", [0, 0], [0, 4], "12"], ["R", [0, 0], [4, 0], "2"], ["A", [4, 0], [7, 0]], ["R", [7, 0], [7, 4], "4"], ["W", [7, 4], [0, 4]], ["R", [7, 0], [10, 0], "9"]]);
    expect(inSteps(c).values.net.expr).toBe("2+4");
  });
  it("another circuit goes to the voltages of the nodes, with the same currents", () => {
    // a bridge
    const c = build([["V", [0, 0], [0, 6], "12"], ["W", [0, 0], [4, 0]], ["R", [4, 0], [4, 3], "10"], ["R", [4, 3], [4, 6], "20"], ["W", [4, 0], [8, 0]], ["R", [8, 0], [8, 3], "20"], ["R", [8, 3], [8, 6], "10"], ["R", [4, 3], [8, 3], "30"], ["W", [8, 6], [0, 6]]]);
    const s = inSteps(c);
    expect(s.task).toBe("nodal");
    expect(s.values.nodal.net).toBe("A-0: 12V; A-B: 10; B-0: 20; A-C: 20; C-0: 10; B-C: 30");
    expect(s.letters.map(([x]) => x)).toEqual(["0", "A", "B", "C"]);
    expect(s.answer.verified).toBe(true);
    const V = (s.answer as unknown as { V: Record<string, { re: number }> }).V;
    expect(V.B.re - V.C.re).toBeCloseTo(read(c, "R5")[0]!, 4);
  });
  it("two batteries, one of them the other way", () => {
    const c = build([["V", [0, 0], [0, 4], "10"], ["R", [0, 0], [4, 0], "2"], ["R", [4, 0], [4, 4], "6"], ["R", [4, 0], [8, 0], "3"], ["V", [8, 4], [8, 0], "4"], ["W", [8, 4], [0, 4]]]);
    const s = inSteps(c);
    expect(s.values.nodal.net).toBe("A-0: 2, 10V; A-0: 6; A-0: 3, -4V");
    expect((s.answer as unknown as { V: Record<string, { re: number }> }).V.A.re).toBeCloseTo(read(c, "R2")[0]!, 5);
  });
  it("capacitors, and alternating current", () => {
    const caps = build([["V", [0, 0], [0, 4], "12"], ["C", [0, 0], [4, 0], "3u"], ["C", [4, 0], [4, 4], "4u"], ["W", [4, 0], [7, 0]], ["C", [7, 0], [7, 4], "2u"], ["W", [7, 4], [0, 4]]]);
    expect([inSteps(caps).task, inSteps(caps).values.caps]).toEqual(["caps", { expr: "3u+(4u||2u)", V: "12" }]);
    expect(read(caps, "C1")[0]).toBeCloseTo(8);
    const ac = build([["E", [0, 0], [0, 4], "10"], ["R", [0, 0], [4, 0], "3"], ["L", [4, 0], [4, 4], "4m"], ["W", [4, 0], [7, 0]], ["C", [7, 0], [7, 4], "100u"], ["W", [7, 4], [0, 4]]], { w: "1000" });
    const s = inSteps(changed(ac, of(ac, "ε1").id, { phase: "30°" }));
    expect(s.values.acnodal).toMatchObject({ net: "A-0: 3, 10V<30; A-0: 4m" + "H; A-0: 100uF", w: "1k" });
    expect(s.answer.verified).toBe(true);
  });
  it("a value with a minus, and a resistor that no current goes through", () => {
    const two = build([["V", [0, 0], [0, 4], "10"], ["R", [0, 0], [4, 0], "2"], ["R", [4, 0], [4, 4], "6"], ["R", [4, 0], [8, 0], "3"], ["V", [8, 4], [8, 0], "-4"], ["W", [8, 4], [0, 4]]]);
    expect(inSteps(two).values.nodal.net).toBe("A-0: 2, 10V; A-0: 6; A-0: 3, 4V");
    expect(inSteps(changed(classic(), of(classic(), "ε1").id, { value: "-12" })).values.net.emf).toBe("12");
    const charged = build([["V", [0, 0], [0, 4], "12"], ["R", [0, 0], [3, 0], "5"], ["C", [3, 0], [6, 0], "3u"], ["C", [6, 0], [6, 4], "4u"], ["W", [6, 0], [9, 0]], ["C", [9, 0], [9, 4], "2u"], ["W", [9, 4], [0, 4]]]);
    expect(inSteps(charged)).toMatchObject({ task: "caps", values: { caps: { expr: "3u+(4u||2u)", V: "12" } } });
    // a resistor beside the capacitors, so there is a current, and the node between the two capacitors is out of reach
    const both = build([["V", [0, 0], [0, 4], "12"], ["R", [0, 0], [3, 0], "5"], ["R", [3, 0], [3, 4], "5"], ["C", [3, 0], [6, 0], "3u"], ["C", [6, 0], [6, 4], "4u"], ["W", [6, 0], [9, 0]], ["C", [9, 0], [9, 4], "2u"], ["W", [9, 4], [0, 4]]]);
    expect(() => stepsOf(both)).toThrow("רק קבלים");
  });
  it("an open circuit has no steps", () => {
    const c = build([["V", [0, 0], [0, 4], "12"], ["R", [0, 0], [4, 0], "2"]]);
    expect(() => stepsOf(c)).toThrow("סגור");
  });
});

describe("the picture", () => {
  it("starts with a line at the first part, and writes names, answers and letters", () => {
    const c = { ...classic(), seen: [2], solved: true };
    const picture = circuitPicture(c, readings(c), stepsOf(c).letters);
    expect(picture[0]).toMatchObject({ type: "line", x: 0, y: 0 });
    const words = picture.flatMap((s) => (s.type === "text" ? [s.text] : []));
    expect(words).toEqual(["ε₁ = 12 V", "R₁ = 4 Ω", "2 A", "8 V", "R₂ = 6 Ω", "R₃ = 3 Ω"]);
    expect(nameOf({ ...c.parts[1], value: "" })).toBe("R₁");
    expect(nameOf({ ...c.parts[1], value: "2R" })).toBe("R₁ = 2R");
    expect(lengthOf(c.parts[1])).toBe(4);
  });
  it("draws every kind", () => {
    for (const kind of ["W", "V", "R", "S", "B", "A", "U", "C", "L", "I", "E"] as Kind[]) expect(circuitPicture(build([[kind, [1, 1], [1, 4], "3"]]))[0]).toMatchObject({ type: "line", x: 40, y: 40 });
  });
});
