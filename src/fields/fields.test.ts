import { describe, expect, it } from "vitest";
import { evaluate, num } from "../investigate/expr";
import { constant } from "../analysis/poly";
import { latexToSvg } from "../math/latexToSvg";
import { readSurface } from "../multi/common";
import { bow, carried, fieldOf, workAlong } from "../sim/vectorField";
import { drawSim, SIMS } from "../sim/index";
import type { SimId, SimState } from "../sim/types";
import { readSide, type Region } from "../stats/region";
import { solverFor } from "../steps/read";
import { readField, readPath, type Answer } from "./common";
import { curve, divRot, graphPath, green, greenArea, greenOpen, potential, scalarLine, segment, vectorLine } from "./line";
import { pathPicture } from "./picture";
import { flux, gauss, onRegion, readPlane, scalarSurface, stokes, type Body, type Surface } from "./space";

const r = String.raw;
const PI = Math.PI;
/** Every answer is checked, its LaTeX is drawn, and its last line is returned. */
function last(a: Answer, name = ""): string {
  expect(a.verified, `${name} ${a.question}`).toBe(true);
  for (const s of a.steps) if (s.latex) {
    expect(s.latex, `${name}: ${s.latex}`).not.toMatch(/NaN|undefined|Infinity|\[object/);
    expect(latexToSvg(s.latex, { fontSize: 20, color: "#000" }).svg, s.latex).not.toMatch(/"red"/); // red: a command that MathJax doesn't know
  }
  return a.steps.filter((s) => s.latex).at(-1)!.latex!;
}
const F = (latex: string) => readField(latex);
const path = (latex: string, a: number, b: number) => curve(readPath(latex, null), constant(a), constant(b));
const between = (a: number, b: number, low: string, high: string): Region => ({ outer: "x", a, b, low: readSide(low, "", "x"), high: readSide(high, "", "x") });
const VORTEX = r`\left(\frac{-y}{x^2+y^2},\frac{x}{x^2+y^2}\right)`;

describe("reading a field", () => {
  it("as components or as P dx + Q dy", () => {
    for (const latex of ["(xy,x^2)", r`xy\,dx+x^2\,dy`, r`\underline{F}=\left(xy,x^2\right)`]) {
      const [P, Q] = F(latex);
      expect([evaluate(P, { x: 2, y: 3 }), evaluate(Q, { x: 2, y: 3 })], latex).toEqual([6, 4]);
    }
    expect(F(r`z\,dx+x\,dy+y\,dz`)).toHaveLength(3);
    expect(readField("(x,y)", [3])).toHaveLength(3);
    expect(() => readField("(x,y,z)", [2])).toThrow();
    expect(() => F("x+y")).toThrow();
  });
});

describe("line integrals", () => {
  it("of the second kind", () => {
    expect(last(vectorLine(F("(xy,x^2)"), graphPath(readSurface("x^2"), 0, 1)))).toMatch(/=\\frac\{3\}\{4\}$/);
    expect(last(vectorLine(F(r`-y\,dx+x\,dy`), path(r`(\cos t,\sin t)`, 0, 2 * PI)))).toMatch(/=2 \\pi$/);
    // the other way round changes the sign
    expect(last(vectorLine(F(r`-y\,dx+x\,dy`), path(r`(\cos t,\sin t)`, 2 * PI, 0)))).toMatch(/=-2 \\pi$/);
    expect(last(vectorLine(F("(yz,xz,xy)"), segment([0, 0, 0], [1, 2, 3])))).toMatch(/=6$/);
    expect(last(vectorLine(F("(y,z,x)"), path(r`(\cos t,\sin t,t)`, 0, 2 * PI)))).toMatch(/=-\\pi$/);
  });
  it("of the first kind, and lengths", () => {
    expect(last(scalarLine(readSurface("xy"), path(r`(2\cos t,2\sin t)`, 0, PI / 2)))).toMatch(/=4$/);
    expect(last(scalarLine(num(1), path(r`(t-\sin t,1-\cos t)`, 0, 2 * PI)))).toMatch(/=8$/);
    expect(last(scalarLine(num(1), path(r`(\cos t,\sin t,t)`, 0, 2 * PI)))).toMatch(/\\sqrt\{2\}/);
  });
});

describe("conservative fields", () => {
  it("finds the potential, and uses its ends", () => {
    expect(last(potential(F("(2xy+3,x^2+2y)"), [[0, 0], [1, 2]]))).toMatch(/=9$/);
    expect(last(potential(F("(yz+2x,xz+z,xy+y)"), [[0, 0, 0], [1, 1, 2]]))).toMatch(/=5$/);
  });
  it("says when there is no potential", () => {
    const a = potential(F("(y^2,x)"), null);
    last(a);
    expect(JSON.stringify(a.steps)).toMatch(/לא משמר/);
  });
  it("the vortex passes the test, and the hole is mentioned", () => {
    const a = potential(F(VORTEX), null);
    last(a);
    expect(JSON.stringify(a.steps) + (a.note ?? "")).toMatch(/לא מוגדר/);
  });
});

describe("Green", () => {
  it("on a circle, in both directions", () => {
    expect(last(green(F("(-y^3,x^3)"), { kind: "circle", R: 1, centre: [0, 0] }, 1))).toMatch(/=\\frac\{3 \\pi\}\{2\}$/);
    expect(last(green(F("(-y^3,x^3)"), { kind: "circle", R: 1, centre: [0, 0] }, -1))).toMatch(/=-\\frac\{3 \\pi\}\{2\}$/);
    expect(last(green(F("(xy,x^2)"), { kind: "circle", R: 1, centre: [1, 2] }, 1))).toMatch(/=\\pi$/);
  });
  it("on the edge of a region", () => {
    expect(last(green(F("(xy,x^2)"), { kind: "between", region: between(0, 1, "x^2", "x") }, 1))).toMatch(/=\\frac\{1\}\{12\}$/);
  });
  it("doesn't use the theorem over a hole", () => {
    const a = green(F(VORTEX), { kind: "circle", R: 2, centre: [0, 0] }, 1);
    expect(last(a)).toMatch(/=2 \\pi$/);
    expect(JSON.stringify(a.steps)).toMatch(/לא מוגדר/);
  });
  it("closes an open path", () => {
    const a = greenOpen(F(r`(e^x-y,x+\cos y)`), readSurface("4-x^2"), 2, -2);
    // twice the area under the parabola, less the way along the axis from −2 to 2
    last(a);
    const direct = vectorLine(F(r`(e^x-y,x+\cos y)`), graphPath(readSurface("4-x^2"), 2, -2));
    expect(direct.verified).toBe(true);
    if (a.form && direct.form) expect(evaluate(a.form, {})).toBeCloseTo(evaluate(direct.form, {}), 8);
  });
  it("gives areas", () => {
    expect(last(greenArea(path(r`(3\cos t,2\sin t)`, 0, 2 * PI)))).toMatch(/=6 \\pi$/);
    expect(last(greenArea(path(r`(\cos^3 t,\sin^3 t)`, 0, 2 * PI)))).toMatch(/=\\frac\{3 \\pi\}\{8\}$/);
  });
});

const graph = (g: string, R: number): Surface => ({ kind: "graph", g: readSurface(g), base: { kind: "disc", R } });
const slab = (low: string, high: string, R: number): Body => ({ kind: "between", low: readSurface(low), high: readSurface(high), R });

describe("surfaces", () => {
  it("of the first kind", () => {
    expect(last(scalarSurface(num(1), graph("x^2+y^2", 1)))).toMatch(/\\pi \\left\(5 \\sqrt\{5\}-1\\right\)\}\{6\}/);
    expect(last(scalarSurface(num(1), graph(r`\sqrt{x^2+y^2}`, 2)))).toMatch(/4 \\pi \\sqrt\{2\}/);
    expect(last(scalarSurface(readSurface("z^2", ["x", "y", "z"]), { kind: "sphere", R: 2, half: false }))).toMatch(/=\\frac\{64 \\pi\}\{3\}$/);
  });
  it("flux, and the normal decides the sign", () => {
    expect(last(flux(F("(x,y,z)"), graph("4-x^2-y^2", 2), 1))).toMatch(/=24 \\pi$/);
    expect(last(flux(F("(x,y,z)"), graph("4-x^2-y^2", 2), -1))).toMatch(/=-24 \\pi$/);
    expect(last(flux(F("(x^3,y^3,z^3)"), { kind: "sphere", R: 1, half: false }, 1))).toMatch(/=\\frac\{12 \\pi\}\{5\}$/);
    expect(last(flux(F("(x,y^2,z)"), { kind: "cylinder", R: 2, from: 0, to: 3 }, 1))).toMatch(/=12 \\pi$/);
  });
  it("Gauss agrees with the flux, and closes an open surface", () => {
    expect(last(gauss(F("(x^3,y^3,z^3)"), { kind: "ball", R: 1, half: false }, "none"))).toMatch(/=\\frac\{12 \\pi\}\{5\}$/);
    expect(last(gauss(F("(x,y,z^2)"), slab("x^2+y^2", "4", 2), "none"))).toMatch(/=\\frac\{176 \\pi\}\{3\}$/);
    expect(last(gauss(F("(x,y,z)"), slab("x^2+y^2", "4", 2), "top"))).toMatch(/=8 \\pi$/);
    expect(last(gauss(F("(x,y,z+1)"), { kind: "ball", R: 1, half: true }, "bottom"))).toMatch(/=3 \\pi$/);
    expect(last(gauss(F("(x^2,xy,yz)"), { kind: "box", sides: [1, 2, 3] }, "none"))).toMatch(/=15$/);
    expect(last(gauss(F("(x^2,y,z)"), { kind: "tetra", cuts: readPlane("x+y+z=1").cuts }, "none"))).toMatch(/=\\frac\{5\}\{12\}$/);
  });
  it("Gauss isn't used over a hole", () => {
    const s = "(x^2+y^2+z^2)^{3/2}";
    const a = gauss(F(r`\left(\frac{x}{${s}},\frac{y}{${s}},\frac{z}{${s}}\right)`), { kind: "ball", R: 2, half: false }, "none");
    expect(last(a)).toMatch(/=4 \\pi$/);
    expect(JSON.stringify(a.steps)).toMatch(/לא מוגדר/);
  });
  it("Stokes", () => {
    expect(last(stokes(F("(-y^2,x,z^2)"), readSurface("2-y"), { kind: "disc", R: 1 }, 1))).toMatch(/=\\pi$/);
    const P = readPlane("x+y+z=1");
    expect(last(stokes(F("(z,x,y)"), P.g, onRegion(P.region), 1))).toMatch(/=\\frac\{3\}\{2\}$/);
    expect(last(stokes(F("(-y,x,z)"), readSurface("3"), { kind: "disc", R: 2 }, -1))).toMatch(/=-8 \\pi$/);
  });
  it("divergence and rotor", () => {
    last(divRot(F("(x^2y,yz,xz^2)")));
    last(divRot(F("(-y,x)")));
  });
});

describe("the simulations", () => {
  const facts = (id: SimId, s: SimState) => Object.fromEntries(drawSim(id, s, ["*"]).view.facts.map((f) => [f.id, f.value]));
  const start = (id: SimId) => SIMS[id].initial;
  it("the work of a conservative field depends only on the ends", () => {
    const way = (m: [number, number]) => workAlong(fieldOf("y", "x"), bow([-1, 2], m, [2, 1]));
    expect(way([0, 3])).toBeCloseTo(4, 9); // xy at the ends: 2 − (−2)
    expect(way([1, -2])).toBeCloseTo(4, 9);
    expect(facts("work", start("work"))).toMatchObject({ diff: "0", rot: "כן" });
    expect(facts("work", { ...start("work"), p: "-y" })).toMatchObject({ rot: "לא" });
  });
  it("the two ways around the hole differ by 2π", () => {
    const f = facts("work", { p: r`\frac{-y}{x^2+y^2}`, q: r`\frac{x}{x^2+y^2}`, ax: 2, ay: 0, bx: -2, by: 0, mx: 0, my: 1.6, nx: 0, ny: -1.6 });
    expect(Number(f.diff.replace(/[^\d.-]/g, ""))).toBeCloseTo(2 * PI, 2);
    expect(f.rot).toBe("כן");
  });
  it("the flow carries a point, and the flux through the circle is the divergence", () => {
    const [x, y] = carried(fieldOf("-y", "x"), [1, 0], PI / 2);
    expect([x, y].map((v) => Math.round(v * 1e6) / 1e6 + 0)).toEqual([0, 1]);
    const at = { ...start("flow"), x: 1, y: 1, r: 0.5 };
    expect(facts("flow", { ...at, p: "x", q: "y", show: "div" })).toMatchObject({ div: "2", out: "2", area: "1" });
    expect(facts("flow", { ...at, p: "-y", q: "x", show: "rot" })).toMatchObject({ rot: "2", turn: "2", speed: "1" });
    // the area of the drop grows by e^(div·t)
    expect(Number(facts("flow", { ...at, p: "x", q: "y", show: "div", t: 1 }).area.replace(/[^\d.]/g, ""))).toBeCloseTo(Math.E ** 2, 2);
  });
  it("draw, play and can be dragged anywhere in every example", () => {
    for (const id of ["work", "flow"] as SimId[]) {
      const sim = SIMS[id];
      const pick = sim.controls(sim.initial)[0];
      if (pick.kind !== "choice") throw new Error("examples expected");
      for (const [value, label] of pick.options.filter(([v]) => /^\d+$/.test(v))) {
        let s = pick.set(value);
        const check = () => {
          const v = drawSim(id, s, ["*"]).view;
          expect(v.svg + v.facts.map((f) => f.value).join(), `${id} ${label}`).not.toMatch(/NaN|undefined|Infinity/);
          for (const h of v.handles) expect(h.x >= 0 && h.x <= 640 && h.y >= 0 && h.y <= 380).toBe(true);
          return v;
        };
        for (const h of check().handles) for (const [x, y] of [[-50, -50], [320, 190], [900, 900]]) { s = sim.drag(s, h.id, x, y); check(); }
        s = sim.start!(s);
        for (let i = 0, done = false; i < 200 && !done; i++) { ({ state: s, done } = sim.step(s, 0.2)); if (i % 5 === 0) check(); }
        check();
      }
    }
  });
});

it("the picture of a path has its direction, and space curves have none", () => {
  const p = pathPicture(path(r`(\cos t,\sin t)`, 0, 2 * PI))!;
  expect(p.some((s) => s.type === "arrow")).toBe(true);
  expect(pathPicture(path(r`(\cos t,\sin t,t)`, 0, 1))).toBeUndefined();
});

it("a line integral on the board opens this tool", () => {
  expect(solverFor(r`\int_C xy\,dx+x^2\,dy`)).toBe("fields");
  expect(solverFor(r`\oint_C -y\,dx+x\,dy`)).toBe("fields");
  expect(solverFor(r`\int x\,dx`)).toBe("integral");
  expect(solverFor(r`\int_0^1\int_0^x y\,dy\,dx`)).not.toBe("fields");
});
