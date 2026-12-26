import { describe, expect, it } from "vitest";
import { drawSim, SIMS } from "../sim";
import { broken } from "../steps/broken";
import { solverFor } from "../steps/read";
import { readProblem } from "./base";
import { alongPath, continuity, differentiable, limitAt, type Answer } from "./solve";

const r = String.raw;
const fine = (a: Answer) => {
  expect(a.verified, a.question).toBe(true);
  expect(broken(a)).toEqual([]);
  for (const w of a.ways) expect(broken({ ...a, steps: w.steps })).toEqual([]);
  return a;
};
const read = (f: string, point = "(0,0)", value = "") => readProblem(f, point, value);
const NONE = "הגבול לא קיים";
const text = (a: Answer) => a.steps.map((s) => `${s.why ?? ""} ${s.latex ?? ""} ${s.text ?? ""}`).join("\n").replace(/\s+/g, " ");

describe("the limit at a point", () => {
  const cases: [string, string, string?][] = [
    [r`\frac{xy}{x^2+y^2}`, NONE],
    [r`\frac{x^2y}{x^4+y^2}`, NONE],
    [r`\frac{xy^2}{x^2+y^4}`, NONE],
    [r`\frac{x-y}{x+y}`, NONE],
    [r`\frac{x^2}{x+y}`, NONE],
    [r`\frac{x}{\sqrt{x^2+y^2}}`, NONE],
    [r`\frac{x^2+2y^2}{x^2+y^2}`, NONE],
    [r`\frac{x^2y}{x^2+y^2}`, "0"],
    [r`\frac{x^3+y^3}{x^2+y^2}`, "0"],
    [r`\frac{xy}{\sqrt{x^2+y^2}}`, "0"],
    [r`\frac{x^3y}{x^4+y^2}`, "0"],
    [r`\frac{x^2y}{x^2+xy+y^2}`, "0"],
    [r`\frac{x^4-y^4}{x^2+y^2}`, "0"],
    [r`\frac{\sin(x^2+y^2)}{x^2+y^2}`, "1"],
    [r`\frac{\sin(xy)}{x}`, "0"],
    [r`\frac{e^{xy}-1}{xy}`, "1"],
    [r`\frac{1-\cos(xy)}{x^2+y^2}`, "0"],
    [r`\frac{x^2+y^2}{\sqrt{x^2+y^2+1}-1}`, "2"],
    [r`(x^2+y^2)\ln(x^2+y^2)`, "0"],
    [r`x\sin\frac{1}{y}`, "0"],
    [r`\frac{1}{x^2+y^2}`, r`\infty`],
    [r`\frac{x^2-y^2}{x-y}`, "2", "(1,1)"],
    [r`\frac{(x-1)^2(y-2)}{(x-1)^2+(y-2)^2}`, "0", "(1,2)"],
    [r`\frac{(x-1)y}{(x-1)^2+y^2}`, NONE, "(1,0)"],
    [r`\lim_{(x,y)\to(0,0)}\frac{x^2y^2}{x^2+y^2}`, "0", "(7,7)"],
  ];
  it.each(cases)("%s", (f, answer, point) => expect(fine(limitAt(read(f, point))).answer).toBe(answer));
  it("goes on to curves when all the lines agree", () => {
    const t = text(limitAt(read(r`\frac{x^2y}{x^4+y^2}`)));
    expect(t).toContain("כל הישרים");
    expect(t).toContain("y=kx^{2}");
  });
  it("offers another proof", () => expect(limitAt(read(r`\frac{x^2y}{x^2+y^2}`)).ways.length).toBeGreaterThan(0));
});

describe("along one path", () => {
  it.each([
    [r`\frac{x^2y}{x^4+y^2}`, "y=x^2", r`\frac{1}{2}`],
    [r`\frac{x^2y}{x^4+y^2}`, "y=mx", "0"],
    [r`\frac{xy}{x^2+y^2}`, "y=mx", r`\frac{m}{1+m^{2}}`],
    [r`\frac{xy^2}{x^2+y^4}`, "x=y^2", r`\frac{1}{2}`],
  ])("%s, %s", (f, path, answer) => expect(fine(alongPath(read(f), path)).answer).toBe(answer));
  it("refuses a path that doesn't reach the point", () => expect(() => alongPath(read(r`\frac{xy}{x^2+y^2}`), "y=x+1")).toThrow("דרך הנקודה"));
});

describe("continuity", () => {
  it.each([
    [r`\frac{x^2y}{x^2+y^2}`, "0", "רציפה"],
    [r`\frac{x^2y}{x^2+y^2}`, "1", "לא רציפה"],
    [r`\frac{xy}{x^2+y^2}`, "0", "לא רציפה"],
    [r`\begin{cases}\frac{x^3}{x^2+y^2}&(x,y)\ne(0,0)\\0&(x,y)=(0,0)\end{cases}`, "", "רציפה"],
  ])("%s with %s", (f, value, answer) => expect(fine(continuity(read(f, "(0,0)", value))).answer).toBe(answer));
  it("finds the value of a letter", () => {
    expect(fine(continuity(read(r`\frac{\sin(x^2+y^2)}{x^2+y^2}`, "(0,0)", "A"))).answer).toBe("A=1");
  });
});

describe("differentiability", () => {
  it.each([
    [r`\frac{x^2y}{x^2+y^2}`, "0", false],
    [r`\frac{x^3}{x^2+y^2}`, "0", false],
    [r`\frac{xy}{x^2+y^2}`, "0", false],
    [r`\sqrt{x^2+y^2}`, "", false],
    [r`\sqrt{|xy|}`, "", false],
    [r`|x|+y`, "", false],
    [r`\frac{x^2y^2}{x^2+y^2}`, "0", true],
    [r`(x^2+y^2)\sin\frac{1}{x^2+y^2}`, "0", true],
    [r`1+2x+\frac{x^2y^2}{x^2+y^2}`, "1", true],
    [r`x|y|`, "", true],
    [r`x^2+3xy`, "", true],
  ])("%s", (f, value, yes) => expect(fine(differentiable(read(f, "(0,0)", value))).answer).toBe(yes ? "דיפרנציאבילית" : "לא דיפרנציאבילית"));
});

it("opens from an equation on the board", () => {
  expect(solverFor(r`\lim_{(x,y)\to(0,0)}\frac{xy}{x^2+y^2}`)).toBe("approach");
  expect(solverFor(r`\lim_{\left(x,y\right)\to\left(0,0\right)}\frac{xy}{x^2+y^2}`)).toBe("approach");
  expect(solverFor(r`f(x,y)=\begin{cases}\frac{x^3}{x^2+y^2}&(x,y)\ne(0,0)\\0&(x,y)=(0,0)\end{cases}`)).toBe("approach");
  expect(solverFor(r`\lim_{x\to0}\frac{\sin x}{x}`)).toBe("steps");
});

describe("the simulation", () => {
  const sim = SIMS.paths;
  const facts = (state: object) => Object.fromEntries(drawSim("paths", { ...sim.initial, ...state } as never, ["*"]).view.facts.map((f) => [f.id, f.value]));
  it("shows a limit for every direction and the one of f", () => {
    expect(facts({ angle: 45 })).toMatchObject({ along: "1/2", whole: "לא קיים" });
    expect(facts({ angle: 0 })).toMatchObject({ along: "0" });
    expect(facts({ f: r`\frac{x^2y}{x^4+y^2}`, shape: "up", k: 1 })).toMatchObject({ along: "1/2" });
    expect(facts({ f: r`\frac{x^2y}{x^4+y^2}`, shape: "line", angle: 45 })).toMatchObject({ along: "0", whole: "לא קיים" });
    expect(facts({ f: r`\frac{x^2y}{x^2+y^2}`, angle: 30 })).toMatchObject({ along: "0", whole: "0" });
    expect(facts({ f: r`\frac{1}{x^2+y^2}`, angle: 30 })).toMatchObject({ along: "∞", whole: "∞" });
  });
  it("turns with the mouse", () => {
    const view = drawSim("paths", sim.initial, ["*"]).view;
    const center = { x: 167, y: 199 };
    const h = view.handles!.find((x) => x.id === "u")!;
    const next = sim.drag!(sim.initial, "u", center.x - (h.y - center.y), center.y + (h.x - center.x)) as unknown as { angle: number };
    expect(next.angle).toBe(315);
  });
});
