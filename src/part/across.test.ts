import { describe, expect, it } from "vitest";
import { readParts } from "../math/parts";
import { at, find, places, plain } from "./parts.fixture";
import { crosses, moved, movingOf, takenAt } from "./across";
import { partsAt } from "./work";

const r = String.raw;
/** What a hand takes from each place of the equation, and the next line. */
const taken = (latex: string) =>
  new Map(places(latex).flatMap((p) => {
    const m = takenAt(latex, p, null, partsAt(readParts(latex), p));
    return m ? [[at(latex, m.range), plain(moved(latex, m).next)] as const] : [];
  }));

describe("a part goes to the other side", () => {
  it.each<[string, Record<string, string>]>([
    ["2x+3=7", { "2x": "3=7-2x", "+3": "2x=4", "7": "2x-4=0" }],
    ["-2x=6", { "-2x": "0=6+2x", "6": "-2x-6=0" }],
    ["x-5>2x", { x: "-5>x", "-5": "x>2x+5", "2x": "-x-5>0" }],
    ["ax=b", { a: r`x=\frac{b}{a},a\ne0` }],
    ["(x-2)y=x", { "(x-2)": r`y=\frac{x}{x-2},x\ne2` }],
    ["1<2x+3<5", { "+3": "-2<2x<2" }],
  ])("%s", (latex, moves) => {
    const all = taken(latex);
    for (const [part, next] of Object.entries(moves)) expect([part, all.get(part)]).toEqual([part, next]);
  });
  it.each([
    ["2x=6", "2", "over", "x=3"],
    [r`\frac{2x+1}{3}=1`, "3", "times", "2x+1=3"],
    ["2x+3=7", "+3", "add", "2x=4"],
  ])("the marked part of %s: %s", (latex, part, how, next) => {
    const range = [...places(latex)].flatMap((p) => { const m = takenAt(latex, p, null, partsAt(readParts(latex), p)); return m && at(latex, m.range) === part ? [m] : []; })[0] ?? movingOf(latex, find(latex, part))!;
    expect([range.how, plain(moved(latex, range).next)]).toEqual([how, next]);
  });
  it("what is written after a comma stays, and doesn't move", () => {
    const all = taken(r`x+3=7,\ x\ne 2`);
    expect([...all.keys()]).toEqual(["x", "+3", "7"]);
    expect(all.get("+3")).toBe(r`x=4,x\ne2`);
    expect(taken(r`2x+1<5,\ x>0`).get("+1")).toBe("2x<4,x>0");
    const named = r`t^{2}-5t+6=0,\ t=x^{2}`;
    expect(plain(moved(named, movingOf(named, find(named, "6"))!).next)).toBe("t^{2}-5t=-6,t=x^{2}");
  });
  it("what can't move stays", () => {
    expect(movingOf("x+3", find("x+3", "3"))).toBeNull(); // no other side
    expect(movingOf("2x+3=7", { path: [], from: 0, to: 1 })).toBeNull(); // a factor of one term
  });
  it("knows when a drag passes the relation sign", () => {
    expect([crosses("2x+3=7", [0], [5]), crosses("2x+3=7", [0], [3]), crosses("2x+3=7", [0], [4])]).toEqual([true, false, false]);
  });
});
