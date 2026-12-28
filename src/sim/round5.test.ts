import { describe, expect, it } from "vitest";
import { evaluate } from "../investigate/expr";
import { SIMS } from "./index";
import { compile } from "./plane";
import { pathOf } from "./roots";
import { ruleOf } from "./locus";
import { shapeName } from "./space/section";
import { closest } from "./space/linesSim";
import { pointsOf } from "./transform";
import type { SimId, SimState } from "./types";

const clean = (t: string) => t.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
const draw = (id: SimId, s: SimState = {}) => SIMS[id].draw({ ...SIMS[id].initial, ...s }, () => true);
const facts = (id: SimId, s: SimState = {}) => Object.fromEntries(draw(id, s).facts.map((f) => [f.id, clean(f.value)]));
/** The state of a ready example, by a part of its name. */
function example(id: SimId, title: string): SimState {
  const c = SIMS[id].controls(SIMS[id].initial)[0];
  if (c.kind !== "choice") throw new Error("no examples");
  const found = c.options.find(([, t]) => clean(t).includes(title));
  if (!found) throw new Error(`no example ${title}`);
  return c.set(found[0]);
}
const NEW: SimId[] = ["body", "section", "lines", "uvw", "locus", "transform", "fourier", "roots", "area-rules"];

it("every example and every choice of the new simulations draws, without a warning in the examples", () => {
  for (const id of NEW) {
    const sim = SIMS[id];
    for (const c of sim.controls(sim.initial)) {
      if (c.kind !== "choice") continue;
      for (const [value, title] of c.options) {
        const v = sim.draw(c.set(value), () => true);
        expect(v.svg, `${id} ${title}`).not.toMatch(/NaN|undefined|Infinity/);
        if (c.label === "דוגמה" && !title.includes("נגדית")) expect(v.note, `${id} ${title}`).toBeUndefined();
      }
    }
  }
});

describe("bodies in space", () => {
  it("angles", () => {
    expect(facts("body").alpha).toContain("45°"); // 3-4-5 base and a height of 5
    expect(facts("body", example("body", "פאה ובסיס"))).toMatchObject({ near: "3", far: "4", long: "5" });
    expect(facts("body", example("body", "מרכז הבסיס")).drop).toBe("12/5");
  });
  it("nets", () => {
    expect(facts("body", example("body", "חרוט"))).toMatchObject({ base: "9π", lateral: "15π", surface: "24π" });
    expect(facts("body", example("body", "פריסה של פירמידה"))).toMatchObject({ lateral: "60", surface: "96" });
  });
  it("sections", () => {
    expect(facts("section", example("section", "שווה צלעות"))).toMatchObject({ shape: "משולש שווה צלעות", area: "8√3" });
    expect(facts("section", example("section", "משושה"))).toMatchObject({ shape: "משושה משוכלל", area: "12√3" });
    expect(facts("section", example("section", "מעוין"))).toMatchObject({ shape: "מעוין", area: "8√6" });
    expect(facts("section", example("section", "מקביל לבסיס"))).toMatchObject({ shape: "ריבוע", area: "9" });
    expect(facts("section", example("section", "דרך AB")).area).toBe("9√106/4");
    expect(shapeName([[0, 0, 0], [2, 0, 0], [2, 1, 0], [0, 1, 0]])).toBe("מלבן");
  });
  it("lines and planes", () => {
    expect(facts("lines")).toMatchObject({ how: "(3, 2, 0)" });
    expect(facts("lines", example("lines", "מישורים מקבילים")).d).toBe("2");
    expect(facts("lines", example("lines", "מצטלבים"))).toMatchObject({ d: "3", angle: "90°" });
    expect(facts("lines", example("lines", "ישרים מקבילים")).d).toBe("√14/2");
    const [t, s] = closest({ p: [0, 0, 0], u: [1, 1, 0] }, { p: [1, 0, 3], u: [1, -1, 0] });
    expect([t, s]).toEqual([expect.closeTo(0.5, 9), expect.closeTo(-0.5, 9)]);
    expect(draw("lines", { what: "cut", line: "(1,2" }).note).toBeTruthy();
  });
  it("the vectors u, v, w", () => {
    expect(facts("uvw")).toMatchObject({ am: "(1/2)u", an: "u + v + (1/2)w", mn: "(1/2)u + v + (1/2)w" });
    expect(facts("uvw", example("uvw", "BD'")).mn).toBe("-u + v + w");
  });
  it("turns with the mouse", () => {
    const sim = SIMS.body;
    const turned = sim.turn!(sim.initial, 40, 0);
    expect(turned.az).not.toBe(sim.initial.az);
    expect(facts("body", turned).alpha).toContain("45°");
  });
});

describe("a locus", () => {
  it("has the right equation", () => {
    const equation = (title: string) => facts("locus", example("locus", title)).equation;
    expect(equation("אפולוניוס")).toBe("x² + y² - 10x + 9 = 0");
    expect(equation("אליפסה")).toBe("x²/25 + y²/16 = 1");
    expect(equation("פרבולה")).toBe("y² - 4x = 0");
    expect(equation("|z-3|")).toBe("x² + y² + 2x - 3 = 0");
    expect(equation("Re(z²)")).toBe("x² - y² - 4 = 0");
  });
  it("says when it is only one branch", () => {
    const kind = (cond: string) => facts("locus", { kind: "z", cond }).kind;
    expect(kind("|z-3|-|z+3|=4")).toBe("היפרבולה, רק הענף השמאלי");
    expect(kind("||z-3|-|z+3||=4")).toBe("היפרבולה");
  });
  it("its rule is zero on the curve and only there", () => {
    const s = { ...SIMS.locus.initial, ...example("locus", "אליפסה") } as Parameters<typeof ruleOf>[0];
    const { g } = ruleOf(s);
    expect(g(5, 0)).toBeCloseTo(0, 9);
    expect(g(0, 4)).toBeCloseTo(0, 9);
    expect(Math.abs(g(1, 1))).toBeGreaterThan(1);
  });
  it("a condition that can't be read says so", () => expect(draw("locus", { kind: "z", cond: "|z-1|=" }).note).toBeTruthy());
});

it("the moves of a graph take each point to its place", () => {
  const s = { latex: "f(x)=x^2", A: -2, B: 1, C: 3, D: 1, t: 4 };
  const { points } = facts("transform", s);
  expect(points).toContain("(0, 0) → (-3, 1)");
  expect(points).toContain("(1, 1) → (-2, -1)");
  expect(pointsOf("f(x)=x^2").points.length).toBeGreaterThan(1);
  // a slider that is moved to 0 would leave no graph
  const slider = SIMS.transform.controls({ ...SIMS.transform.initial, ...s }).find((c) => c.label.startsWith("B"));
  expect(slider?.kind === "slider" && slider.set(0).B).toBe(0.25);
});

it("Fourier in the simulation", () => {
  expect(facts("fourier", { rows: "x^2~-π~π", n: 4 }).term).toBe("a = 1/4,  b = 0");
  expect(facts("fourier", { rows: "-1~-π~0;1~0~π", n: 25 }).gibbs).toMatch(/^1\.179/);
  expect(draw("fourier", { rows: "x~0" }).note).toBeTruthy();
});

describe("the numerical simulations", () => {
  const c = compile("f(x)=x^3-x-1");
  const start = { a: 1, b: 2, x0: 2 };
  it("follow each method", () => {
    expect(pathOf(c, start, "bisection", 3)).toEqual([1.5, 1.25, 1.375]);
    expect(pathOf(c, start, "newton", 6).at(-1)).toBeCloseTo(1.324717957, 9);
    expect(pathOf(c, start, "secant", 9).at(-1)).toBeCloseTo(1.324717957, 9);
    expect(evaluate(c.expr, { [c.v]: 1.324717957244746 })).toBeCloseTo(0, 12);
  });
  it("say when it doesn't converge", () => {
    for (const title of ["מעגל", "מתרחק"]) expect(draw("roots", { ...example("roots", title), k: 5 }).note).toMatch(/לא מתקרבים/);
    expect(draw("roots", { a: 1.5, b: 2 }).note).toMatch(/סימנים שונים/);
    expect(draw("roots", { method: "all", k: 8 }).facts).toHaveLength(4);
  });
  it("the rules for an integral", () => {
    expect(facts("area-rules", example("area-rules", "מדויקת"))).toMatchObject({ error: "0", bound: "0" });
    expect(facts("area-rules", example("area-rules", "לא חסומה")).bound).toMatch(/אין/);
    expect(facts("area-rules", { rule: "simpson", n: 5 }).sum).toBe(facts("area-rules", { rule: "simpson", n: 4 }).sum);
  });
});
