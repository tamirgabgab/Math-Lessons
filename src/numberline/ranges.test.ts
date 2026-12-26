import { describe, expect, it } from "vitest";
import { drawSim, simPicture } from "../sim";
import { numberline, numberlineState } from "../sim/numberline";
import { combine, contains, knobs, moveKnob, readAll, readRows, switchKnob, writeIntervals, writeSet, asText } from "./ranges";

const r = String.raw;
const set = (latex: string) => writeSet(readRows(latex).rows[0].pieces);
const grid = Array.from({ length: 801 }, (_, i) => -10 + i / 40);

describe("reading ranges", () => {
  it.each<[string, string, (x: number) => boolean]>([
    ["x>2", "x>2", (x) => x > 2],
    [r`x^2-4\le 0`, r`-2\le x\le 2`, (x) => x * x <= 4],
    ["x^2>9", r`x<-3\ \lor\ x>3`, (x) => x * x > 9],
    [r`\left|x-1\right|<3`, "-2<x<4", (x) => Math.abs(x - 1) < 3],
    [r`-3<2x+1\le 7`, r`-2<x\le 3`, (x) => 2 * x + 1 > -3 && 2 * x + 1 <= 7],
    [r`\frac{x-1}{x+2}\ge 0`, r`x<-2\ \lor\ x\ge 1`, (x) => (x - 1) / (x + 2) >= 0],
    [r`x\ne 3`, r`x\ne 3`, (x) => x !== 3],
    [r`x\ne 1,\ x\ne 2`, r`x\ne 1,\ x\ne 2`, (x) => x !== 1 && x !== 2],
    ["x^2=4", r`x=-2\ \lor\ x=2`, (x) => x * x === 4],
    [r`x<1\ \lor\ x\ge 3`, r`x<1\ \lor\ x\ge 3`, (x) => x < 1 || x >= 3],
    ["x^2+1>0", r`x\in\mathbb{R}`, () => true],
    ["x^2+1<0", r`\varnothing`, () => false],
    [r`(x-1)^2\le 0`, "x=1", (x) => x === 1],
  ])("%s", (latex, written, holds) => {
    expect(set(latex)).toBe(written);
    for (const x of grid) expect(contains(readRows(latex).rows[0].pieces, x), `${latex} at ${x}`).toBe(holds(x));
  });

  it("a function gives the conditions of its domain, a row for each, and their intersection is the domain", () => {
    const { rows, domain } = readRows(r`f(x)=\frac{\sqrt{x+2}}{x-1}+\ln(5-x)`);
    expect(domain).toBe(true);
    expect(rows).toHaveLength(3);
    const all = combine(rows, "and");
    for (const x of grid) expect(contains(all, x), String(x)).toBe(Number.isFinite(Math.sqrt(x + 2) / (x - 1) + Math.log(5 - x)));
    expect(writeSet(all)).toBe(r`-2\le x<1\ \lor\ 1<x<5`);
    expect(writeIntervals(all)).toBe(r`[-2,\ 1)\cup (1,\ 5)`);
    expect(readRows("f(x)=x^2+1").rows[0].name).toBe(r`x\in\mathbb{R}`);
  });

  it("a system is a row for each line, and what is typed has to be about one letter", () => {
    expect(readRows(r`\begin{cases} 3x-2>4 \\ x^2-6x\le 0 \end{cases}`).rows.map((x) => writeSet(x.pieces))).toEqual(["x>2", r`0\le x\le 6`]);
    expect(() => readAll(["x>1", "t<2"])).toThrow(/אותו משתנה/);
    expect(() => readAll([""])).toThrow(/אי־שוויון/);
    expect(() => readAll(["x>1", "x>2", "x>3", "x>4", "x>5", "x>6"])).toThrow(/עד 5/);
    expect(readAll(["t>1", "t<4"]).v).toBe("t");
  });

  it("exact ends stay exact", () => {
    expect(set("x^2<2")).toBe(r`-\sqrt{2}<x<\sqrt{2}`);
    expect(asText(set("x^2>2"))).toContain("√2");
  });
});

describe("intersection and union", () => {
  it("agree with the rows at every point", () => {
    const { rows } = readAll([r`x^2-4\le 0`, "x>-1", r`x\ne 1`]);
    const [and, or] = [combine(rows, "and"), combine(rows, "or")];
    for (const x of grid) {
      expect(contains(and, x)).toBe(x * x <= 4 && x > -1 && x !== 1);
      expect(contains(or, x)).toBe(true);
    }
    expect(writeSet(and)).toBe(r`-1<x<1\ \lor\ 1<x\le 2`);
    expect(writeSet(or)).toBe(r`x\in\mathbb{R}`);
    expect(writeSet(combine(readAll(["x<1", "x>2"]).rows, "and"))).toBe(r`\varnothing`);
    expect(writeSet(combine(readAll([r`x\le 2`, r`x\ge 2`]).rows, "and"))).toBe("x=2");
  });
});

describe("changing by hand", () => {
  const [row] = readRows("x^2<4").rows;
  it("an end moves up to its neighbour, and the row is named by what it is now", () => {
    expect(moveKnob(row, 0, 0.3, 0.5, "x").name).toBe("0.5<x<2");
    expect(moveKnob(row, 0, 9, 0.5, "x").name).toBe("1.5<x<2");
    expect(readRows(moveKnob(readRows(r`x<1\ \lor\ x>3`).rows[0], 0, 0, 0.5, "x").name).rows[0].name).toBe(r`x<0\ \lor\ x>3`);
  });
  it("a click fills and empties, and a filled hole joins the two parts", () => {
    expect(switchKnob(row, 1, "x").name).toBe(r`-2<x\le 2`);
    expect(switchKnob(switchKnob(row, 1, "x"), 1, "x").name).toBe("-2<x<2");
    const [hole] = readRows(r`x\ne 3`).rows;
    expect(knobs(hole)).toHaveLength(1);
    expect(moveKnob(hole, 0, 1, 0.5, "x").name).toBe(r`x\ne 1`);
    expect(switchKnob(hole, 0, "x").name).toBe(r`x\in\mathbb{R}`);
  });
});

describe("the picture", () => {
  const state = numberlineState(readAll([r`x^2-4\le 0`, "x>-1"]).rows, "x", "and");
  it("covers the intersection until it is asked for", () => {
    expect(simPicture("numberline", state, []).svg).not.toMatch(/fill-opacity="0.13"/);
    expect(simPicture("numberline", state, ["set"]).svg).toMatch(/fill-opacity="0.13"/);
    const { view } = drawSim("numberline", state, []);
    expect(view.facts[0].value).toContain("−1 < x ≤ 2");
    expect(view.handles.map((h) => Boolean(h.hollow))).toEqual([false, false, true]);
  });
  it("dragging and clicking on it change the state", () => {
    const h = numberline.draw(state, () => true).handles[1];
    const moved = numberline.drag(state, h.id, h.x + 60, h.y);
    expect(numberline.draw(moved, () => true).facts[0].value).not.toContain("≤ 2");
    expect(numberline.draw(numberline.tap!(state, h.id), () => true).facts[0].value).toContain("−1 < x < 2");
  });
  it("the line of the play button goes over the whole axis", () => {
    let s = numberline.start!(state);
    for (let i = 0; i < 400; i++) s = numberline.step(s, 0.05).state;
    expect(s.scan).toBe(state.right);
    expect(numberline.draw(s, () => false).svg).toMatch(/fill-opacity="0.13"/);
  });
});
