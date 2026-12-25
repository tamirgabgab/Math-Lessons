import { describe, expect, it } from "vitest";
import { evaluate, type Expr } from "../investigate/expr";
import { tex } from "../multi/common";
import { solverFor } from "../steps/read";
import { along, branches, euler, flow } from "./field";
import { solveFirst, type Way } from "./first";
import { frameOf, springOf } from "./pictures";
import { looksLikeOde, readOde, type First, type Second } from "./read";
import { groupsOf, solveSecond, type Path } from "./second";

const r = String.raw;
const first = (latex: string, way?: Way) => solveFirst(readOde(latex) as First, way);
const second = (latex: string, path?: Path) => solveSecond(readOde(latex) as Second, path);
const lines = (s: { steps: { latex?: string; text?: string }[] }) => s.steps.map((x) => x.latex ?? x.text).join("\n");
const at = (e: Expr | undefined, x: number) => evaluate(e!, { x });

/** Runge–Kutta from the conditions: a check that doesn't use the solver's own. */
function run(e: First | Second, to: number): number {
  const x0 = evaluate(e.conditions[0].at, {});
  const slope = (x: number, y: number, v: number) => (e.order === 1 ? evaluate(e.f, { x, y }) : (evaluate(e.g, { x }) - evaluate(e.b, { x }) * v - evaluate(e.c, { x }) * y) / evaluate(e.a, { x }));
  let [x, y, v] = [x0, evaluate(e.conditions[0].value, {}), e.order === 2 ? evaluate(e.conditions[1].value, {}) : 0];
  const h = (to - x0) / 2000;
  const go = (x: number, y: number, v: number) => (e.order === 1 ? [slope(x, y, 0), 0] : [v, slope(x, y, v)]);
  for (let i = 0; i < 2000; i++) {
    const a = go(x, y, v);
    const b = go(x + h / 2, y + (h / 2) * a[0], v + (h / 2) * a[1]);
    const c = go(x + h / 2, y + (h / 2) * b[0], v + (h / 2) * b[1]);
    const d = go(x + h, y + h * c[0], v + h * c[1]);
    y += (h / 6) * (a[0] + 2 * b[0] + 2 * c[0] + d[0]);
    v += (h / 6) * (a[1] + 2 * b[1] + 2 * c[1] + d[1]);
    x += h;
  }
  return y;
}

describe("reading an equation", () => {
  it("knows every way of writing the derivative", () => {
    for (const s of ["y'=xy", r`y^{\prime}=xy`, r`\frac{dy}{dx}=xy`, r`\dot{y}=xy`, r`y'(x)=x\,y(x)`, "dy=xy\\,dx"]) {
      const e = readOde(s) as First;
      expect(e.order, s).toBe(1);
      expect(evaluate(e.f, { x: 2, y: 3 }), s).toBeCloseTo(6);
    }
    for (const s of ["y''+4y=x", r`y^{\prime\prime}+4y=x`, r`\frac{d^2y}{dx^2}+4y=x`]) {
      const e = readOde(s) as Second;
      expect([e.order, evaluate(e.a, {}), evaluate(e.c, {}), evaluate(e.g, { x: 5 })], s).toEqual([2, 1, 4, 5]);
    }
  });
  it("reads the conditions after a comma", () => {
    const e = readOde(r`y''+y=0,\ y(0)=1,\ y'(0)=-2`);
    expect(e.conditions.map((c) => [c.order, evaluate(c.at, {}), evaluate(c.value, {})])).toEqual([[0, 0, 1], [1, 0, -2]]);
  });
  it("explains what it doesn't solve", () => {
    for (const s of ["y'''=y", "y''=y^2", "y'=ay", "x^2=4"]) expect(() => readOde(s), s).toThrow(/[א-ת]/);
    expect(() => first("y'=x^2+y^2")).toThrow("שדה כיוונים");
  });
  it("is told apart from the other exercises of the board", () => {
    expect(solverFor("y'=xy")).toBe("ode");
    expect(solverFor(r`(2xy+1)dx+(x^2+2y)dy=0`)).toBe("ode");
    expect(solverFor(r`\int x\,dx`)).toBe("integral");
    expect(looksLikeOde("y=x^2")).toBe(false);
    expect(looksLikeOde("f'(x)=2x")).toBe(false);
  });
});

describe("first order", () => {
  it.each<[string, Way, string]>([
    ["y'=xy", "separable", r`y=C e^{\frac{x^{2}}{2}}`],
    [r`y'+\frac{2}{x}y=x`, "linear", r`y=\frac{x^{2}}{4}+\frac{C}{x^{2}}`],
    ["y'=y(1-y)", "separable", r`y=\frac{C e^{x}}{1+C e^{x}}\qquad y=1`],
    [r`y'=\frac{y}{2x}`, "separable", r`y=C \sqrt{\left|x\right|}`],
    ["(x^2+1)y'=xy", "separable", r`y=C \sqrt{x^{2}+1}`],
    ["y'=(x+y)^2", "shift", r`y=\tan\left(x+C\right)-x`],
    [r`y'=\frac{y}{x}\ln\frac{y}{x}`, "homogeneous", r`y=x e^{C x+1}`],
  ])("%s", (latex, way, answer) => {
    const s = first(latex);
    expect(s.way).toBe(way);
    expect(s.verified).toBe(true);
    expect(lines(s)).toContain(answer);
  });

  it("the solution of the conditions follows the equation", () => {
    for (const [latex, to] of [
      [r`y'=xy,\ y(0)=2`, 1.5], [r`y'=y(1-y),\ y(0)=\frac{1}{4}`, 3], [r`y'+y=xy^2,\ y(0)=1`, 1], [r`y'=\frac{y}{x}+\frac{x}{y},\ y(1)=2`, 3],
      [r`y'+y\tan x=\cos x,\ y(0)=1`, 1.2], [r`xy'-3y=x^4,\ y(1)=0`, 2], [r`y'=-2(y-20),\ y(0)=90`, 1], [r`y'=\frac{y}{x^2-1},\ y(2)=1`, 3],
    ] as const) {
      const e = readOde(latex) as First;
      const s = solveFirst(e);
      expect(s.verified, latex).toBe(true);
      expect(at(s.particular, to), latex).toBeCloseTo(run(e, to), 6);
    }
  });
  it("every way that fits gives the same curve", () => {
    for (const latex of [r`y'=y(1-y),\ y(0)=\frac{1}{4}`, r`2xy\,dx+(x^2+1)dy=0,\ y(0)=3`, r`y'=\frac{y}{2x},\ y(1)=3`]) {
      const values = first(latex).ways.map((w) => at(first(latex, w).particular, 1.7));
      expect(values.length, latex).toBeGreaterThan(1);
      for (const v of values) expect(v, latex).toBeCloseTo(values[0], 8);
    }
  });
  it("keeps the solutions that are lost by dividing", () => {
    expect(lines(first("y'=y^2"))).toContain(r`y=\frac{1}{C-x}\qquad y=0`);
    // C = 0 gives y = 0 already
    expect(lines(first("y'=xy"))).not.toContain(r`\qquad y=0`);
  });
  it("says when two solutions pass through the point", () => {
    const s = first(r`y'=3y^{2/3},\ y(0)=0`);
    expect(s.note).toContain("אין יחידות");
    expect(first(r`y'=y,\ y(0)=0`).note).toBeUndefined();
  });
  it("solves an exact equation, also after a factor, and leaves it implicit when y can't be isolated", () => {
    const s = first(r`(2xy+1)dx+(x^2+2y)dy=0`);
    expect(s.way).toBe("exact");
    expect(s.verified).toBe(true);
    const e = first(r`(e^y+1)dx+(xe^y+2y)dy=0`);
    expect(e.implicit).toBeDefined();
    expect(e.general).toHaveLength(0);
    const f = first(r`(3xy+y^2)dx+(x^2+xy)dy=0`, "exact");
    expect(f.verified).toBe(true);
    expect(lines(f)).toContain(r`\mu`);
  });
  it("leaves an integral without a formula open", () => {
    expect(lines(first("y'=e^{-x^2}"))).toContain(r`y=\int e^{-x^{2}}\,dx+C`);
    expect(first(r`y'+y=\sin(x^2)`).note).toContain("אלמנטרי");
  });
});

describe("second order", () => {
  it.each([
    ["y''-5y'+6y=0", r`y=C_1 e^{2 x}+C_2 e^{3 x}`],
    ["y''-4y'+4y=0", r`y=C_1 e^{2 x}+C_2 x e^{2 x}`],
    ["y''+2y'+5y=0", r`y=e^{-x} \left(C_1 \cos\left(2 x\right)+C_2 \sin\left(2 x\right)\right)`],
    ["y''+y=\\sin^2 x", r`y_p=\frac{1}{2}+\frac{1}{6} \cos\left(2 x\right)`],
    ["x^2y''-2xy'+2y=0", r`y=C_1 x+C_2 x^{2}`],
    ["x^2y''+3xy'+y=\\frac{1}{x}", r`y_p=\frac{\ln^{2} x}{2 x}`],
  ])("%s", (latex, answer) => {
    const s = second(latex);
    expect(s.verified).toBe(true);
    expect(lines(s)).toContain(answer);
  });
  it("the solution of the conditions follows the equation", () => {
    for (const [latex, to] of [
      [r`y''-5y'+6y=0,\ y(0)=1,\ y'(0)=0`, 1], [r`y''+4y=\cos 2x,\ y(0)=0,\ y'(0)=1`, 3], [r`y''-3y'+2y=x^2,\ y(0)=1,\ y'(0)=1`, 1],
      [r`y''-2y'+y=e^x,\ y(0)=0,\ y'(0)=1`, 2], [r`y''+y=\frac{1}{\cos x},\ y(0)=1,\ y'(0)=0`, 1.2], [r`x^2y''+xy'-y=0,\ y(1)=2,\ y'(1)=0`, 3],
      [r`y''+2y'+5y=e^{-x}\cos 2x,\ y(0)=1,\ y'(0)=1`, 2],
    ] as const) {
      const e = readOde(latex) as Second;
      const s = solveSecond(e);
      expect(s.verified, latex).toBe(true);
      expect(at(s.particular, to), latex).toBeCloseTo(run(e, to), 5);
    }
  });
  it("the guess and the variation of parameters agree", () => {
    const latex = r`y''-3y'+2y=e^x,\ y(0)=0,\ y'(0)=0`;
    const [a, b] = [second(latex, "guess"), second(latex, "variation")];
    expect([a.path, b.path]).toEqual(["guess", "variation"]);
    expect(at(a.particular, 1.3)).toBeCloseTo(at(b.particular, 1.3), 8);
  });
  it("only guesses for the right kind of function", () => {
    const g = (latex: string) => groupsOf((readOde(`y''+y=${latex}`) as Second).g);
    expect(g(r`xe^{2x}+\sin x`)).toHaveLength(2);
    expect(g(r`\ln x`)).toBeNull();
  });
});

describe("numbers of the direction field", () => {
  const frame = { left: -4, right: 4, bottom: -3, top: 3 };
  it("follows the solution to both sides", () => {
    const f = (x: number, y: number) => x - y;
    const exact = (x: number) => x - 1 + Math.exp(-x);
    expect(along(flow(f, [0, 0], 1, frame), 2)).toBeCloseTo(exact(2), 4);
    expect(along(flow(f, [0, 0], -1, frame), -1)).toBeCloseTo(exact(-1), 4);
  });
  it("Euler's error is about halved with half a step", () => {
    const f = (_: number, y: number) => y;
    const error = (h: number) => Math.abs(along(euler(f, [0, 1], h, { ...frame, top: 60 }), 2)! - Math.exp(2));
    expect(error(0.05) / error(0.025)).toBeCloseTo(2, 0);
  });
  it("finds a second solution only where there is one", () => {
    expect(branches((_, y) => 3 * Math.cbrt(y * y), [0, 0], frame).length).toBeGreaterThan(0);
    expect(branches((_, y) => y, [0, 0], frame)).toEqual([]);
    expect(branches((x, y) => x * x + y * y, [0, 0], frame)).toEqual([]);
  });
});

describe("from the tool to a simulation", () => {
  it("opens the direction field at the condition", () => {
    const s = frameOf(readOde(r`y'=xy,\ y(1)=2`) as First);
    expect(s).toMatchObject({ x: 1, y: 2 });
    expect(evaluate((readOde(`y'=${s.f}`) as First).f, { x: 2, y: 3 })).toBeCloseTo(6);
    // without a condition it begins where the equation has a meaning
    expect(frameOf(readOde(r`y'=\frac{y}{x}`) as First).x).toBe(1);
  });
  it("only an equation of a spring opens as a spring", () => {
    expect(springOf(readOde("2y''+4y'+10y=0") as Second)).toMatchObject({ b: 2, k: 5, F: 0 });
    expect(springOf(readOde(r`y''+4y=\cos 2x`) as Second)).toMatchObject({ F: 1, w: 2, y0: 0 });
    for (const s of ["y''-y=0", "x^2y''+y=0", "y''+y=x"]) expect(springOf(readOde(s) as Second), s).toBeNull();
  });
  it("writes the equation the way it is read", () => expect(tex((readOde("y'=x-y") as First).f)).toBe("x-y"));
});
