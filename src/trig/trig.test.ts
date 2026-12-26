import { describe, expect, it } from "vitest";
import { solverFor } from "../steps/read";
import { proveIdentity } from "./prove";
import { mergeFamilies, solveTrig } from "./solve";

const r = String.raw;
const all = (steps: { latex?: string; text?: string; why?: string }[]) => steps.map((s) => `${s.why ?? ""} ${s.latex ?? s.text}`).join("\n");
const full = { lo: 0, hi: 360, open: [false, false] as [boolean, boolean] };

describe("equations", () => {
  it.each([
    [r`2\sin x=1`, [30, 150]],
    [r`\cos(2x-40^{\circ})=\frac{1}{2}`, [50, 170, 230, 350]],
    [r`2\sin^2 x-3\sin x+1=0`, [30, 90, 150]],
    [r`\sin 2x=\cos x`, [30, 90, 150, 270]],
    [r`\sin x=\cos x`, [45, 225]],
    [r`\sin 3x=\sin x`, [0, 45, 135, 180, 225, 315, 360]],
    [r`\sin x+\sqrt{3}\cos x=1`, [90, 330]],
    [r`\tan x+\cot x=2`, [45, 225]],
    [r`\sin x+\sin 2x+\sin 3x=0`, [0, 90, 120, 180, 240, 270, 360]],
    [r`\frac{\sin x}{1+\cos x}=1`, [90]],
    [r`\frac{\sin 2x}{1-\cos 2x}=0`, [90, 270]],
    [r`\tan x=2\sin x`, [0, 60, 180, 300, 360]],
    [r`\sin^2 x+\sin^2 2x=1`, [30, 90, 150, 210, 270, 330]],
    [r`\cos 5x+\cos x=0`, [30, 45, 90, 135, 150, 210, 225, 270, 315, 330]],
    [r`4\sin x\cos x=1`, [15, 75, 195, 255]],
    [r`\sin^2 3x=\cos^2 x`, [22.5, 45, 67.5, 112.5, 135, 157.5, 202.5, 225, 247.5, 292.5, 315, 337.5]],
    [r`\sin x+\cos x=\sin 2x+1`, [0, 90, 135, 315, 360]],
    [r`\cos x\cos 2x=\cos 3x`, [0, 90, 180, 270, 360]],
    [r`\sin 2x=\tan x`, [0, 45, 135, 180, 225, 315, 360]],
    [r`|\sin x|=\frac{1}{2}`, null],
  ])("%s", (latex, xs) => {
    if (!xs) return expect(() => solveTrig(latex)).toThrow(/[א-ת]/);
    const s = solveTrig(latex, "deg", () => full);
    expect(s.verified).toBe(true);
    const last = s.steps[s.steps.length - 1].latex!;
    expect(last.replace(/^.*?=/, "").split(",").map((x) => parseFloat(x.replace(/\\ /g, "")))).toEqual(xs);
  });

  it("says when there is no solution, and why", () => {
    const s = solveTrig(r`\sin x=2`);
    expect(s.answer).toBe("אין פתרון");
    expect(all(s.steps)).toContain("בין $-1$ ל-$1$");
  });
  it("writes the general solution", () => {
    expect(solveTrig(r`\cos x=\frac{1}{2}`).answer).toBe(r`x=\pm 60^{\circ}+360^{\circ} k`);
    expect(solveTrig(r`\tan x=1`, "rad").answer).toBe(r`x=\frac{\pi}{4}+\pi k`);
    expect(solveTrig(r`\sin(x+\frac{\pi}{6})=\frac{\sqrt{3}}{2}`).answer).toContain(r`\frac{\pi}{6}+2\pi k`);
  });
  it("marks an angle that is rounded", () => {
    const s = solveTrig(r`5\sin x=3`);
    expect(s.answer).toContain(r`\approx 36.87^{\circ}`);
    expect(s.note).toBeTruthy();
  });
  it("notices an identity, and asks for one unknown", () => {
    expect(solveTrig(r`\sin 2x=2\sin x\cos x`).families).toBe("all");
    expect(() => solveTrig(r`\sin x=\cos y`)).toThrow("כמה אותיות");
    expect(() => solveTrig("x^2=4")).toThrow("אין כאן פונקציה טריגונומטרית");
  });
  it("joins families that together have a shorter period", () => {
    expect(mergeFamilies([{ at: 0, every: 360 }, { at: 180, every: 360 }])).toEqual([{ at: 0, every: 180 }]);
    expect(mergeFamilies([{ at: 30, every: 360 }, { at: 150, every: 360 }])).toHaveLength(2);
  });
});

describe("identities", () => {
  it.each([
    r`\tan x+\cot x=\frac{1}{\sin x\cos x}`,
    r`\frac{1-\cos 2x}{\sin 2x}=\tan x`,
    r`\frac{\sin x}{1+\cos x}+\frac{1+\cos x}{\sin x}=\frac{2}{\sin x}`,
    r`\sin^4 x-\cos^4 x=-\cos 2x`,
    r`\frac{\sin x}{1-\cos x}=\frac{1+\cos x}{\sin x}`,
    r`\cos 3x=4\cos^3 x-3\cos x`,
    r`\sin(\alpha+\beta)\sin(\alpha-\beta)=\sin^2\alpha-\sin^2\beta`,
    r`\tan\frac{x}{2}=\frac{\sin x}{1+\cos x}`,
    r`\sin(90^{\circ}-x)=\cos x`,
    r`1+\tan^2 x=\frac{1}{\cos^2 x}`,
    r`(\sin x+\cos x)^2=1+\sin 2x`,
  ])("proves %s", (latex) => {
    const p = proveIdentity(latex, "deg");
    expect(p.verified).toBe(true);
    expect(all(p.steps)).toContain("**הוכחה**");
  });
  it("shows an angle that breaks a false identity", () => {
    const p = proveIdentity(r`\sin 2x=2\sin x`, "deg");
    expect(all(p.steps)).toContain("לא נכון לכל זווית");
    expect(all(p.steps)).toContain(r`\ne`);
  });
});

describe("a range after a comma", () => {
  const inside = (latex: string) => solveTrig(latex, "rad").steps.map((s) => s.latex ?? "").join("\n");
  it.each([
    [String.raw`\sin 2x=\cos x,\ 0\le x\le 2\pi`, String.raw`x=\frac{\pi}{6},\ \frac{\pi}{2},\ \frac{5\pi}{6},\ \frac{3\pi}{2}`],
    [String.raw`2\sin^2x-3\sin x+1=0,\quad x\in\left[0,\pi\right)`, String.raw`x=\frac{\pi}{6},\ \frac{\pi}{2},\ \frac{5\pi}{6}`],
    [String.raw`\sin x=\frac{1}{2}, 0^{\circ}\le x\le 360^{\circ}`, String.raw`x=30^{\circ},\ 150^{\circ}`],
    [String.raw`\cos\alpha=0,\ -\pi<\alpha<\pi`, String.raw`\alpha=-\frac{\pi}{2},\ \frac{\pi}{2}`],
  ])("%s", (latex, answer) => expect(inside(latex)).toContain(answer));
  it("goes to the tool from the board", () => {
    expect(solverFor(String.raw`\sin 2x=\cos x,\ 0\le x\le 2\pi`)).toBe("trig");
    expect(() => inside(String.raw`\sin x=1, 2\pi\le x\le 0`)).toThrow("קטן מהימני");
  });
});
