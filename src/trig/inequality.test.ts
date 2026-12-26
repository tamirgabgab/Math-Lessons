import { describe, expect, it } from "vitest";
import { isInequality, solveTrigInequality } from "./inequality";

const r = String.raw;
const circle = () => ({ lo: 0, hi: 360, open: [false, false] as [boolean, boolean] });

describe("trigonometric inequalities", () => {
  it.each([
    [r`2\sin x>1`, r`30^{\circ}+360^{\circ}k<x<150^{\circ}+360^{\circ}k`, r`30^{\circ}<x<150^{\circ}`],
    [r`\cos x\ge\frac{1}{2}`, r`-60^{\circ}+360^{\circ}k\le x\le 60^{\circ}+360^{\circ}k`, r`0^{\circ}\le x\le 60^{\circ}\ \lor\ 300^{\circ}\le x\le 360^{\circ}`],
    [r`\tan x\le 1`, r`-90^{\circ}+180^{\circ}k<x\le 45^{\circ}+180^{\circ}k`, r`0^{\circ}\le x\le 45^{\circ}\ \lor\ 90^{\circ}<x\le 225^{\circ}\ \lor\ 270^{\circ}<x\le 360^{\circ}`],
    [r`\sin x\ge 1`, r`x=90^{\circ}+360^{\circ}k`, r`x=90^{\circ}`],
    [r`\sin x<1`, r`x\ne 90^{\circ}+360^{\circ}k`, r`0^{\circ}\le x<90^{\circ}\ \lor\ 90^{\circ}<x\le 360^{\circ}`],
    [r`\sin x>2`, "אין פתרון", "אין פתרון"],
    [r`\cos x>-3`, r`x\in\mathbb{R}`, r`0^{\circ}\le x\le 360^{\circ}`],
  ])("%s", (latex, general, inside) => {
    const [a, b] = [solveTrigInequality(latex), solveTrigInequality(latex, "deg", circle)];
    expect([a.answer, a.verified]).toEqual([general, true]);
    expect([b.answer, b.verified]).toEqual([inside, true]);
  });

  it("reads the range that is typed after a comma", () => {
    expect(solveTrigInequality(r`\sin x\ge\cos x,\ 0\le x\le 2\pi`).answer).toBe(r`\frac{\pi}{4}\le x\le \frac{5\pi}{4}`);
    expect(isInequality(r`\sin x=1,\ 0\le x\le 2\pi`)).toBe(false);
    expect(isInequality(r`\sin x>1`)).toBe(true);
  });
});
