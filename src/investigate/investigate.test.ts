import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { investigate, readFunction, withParameters, type Range, type RowId } from "./investigate";
import { signTableLatex } from "./signTable";

// no CAS at all: every result here comes from the numeric side
const none = () => "?";
const run = (latex: string, range: Range | null = null) => {
  const r = investigate(readFunction(latex), range, none);
  const get = (id: RowId) => r.rows.find((x) => x.id === id)?.answer;
  return { r, get };
};
const s = String.raw;

describe("investigate without a CAS", () => {
  it("rational function", () => {
    const { r, get } = run(s`f(x)=\frac{x^2-4}{x^2-1}`);
    expect(get("domain")).toBe(s`$x \ne -1,\ x \ne 1$`);
    expect(get("parity")).toContain("זוגית");
    expect(get("asymptotes")).toBe("אנכית: $x = -1$, $x = 1$\nאופקית: $y = 1$");
    expect(get("intercepts")).toContain(s`\left(-2,\ 0\right)`);
    expect(get("extrema")).toBe(s`מינימום: $\left(0,\ 4\right)$`);
    expect(get("monotonic")).toBe(s`עלייה: $0 < x < 1$ או $x > 1$` + "\n" + s`ירידה: $x < -1$ או $-1 < x < 0$`);
    expect(r.verified).toBe(true);
  });

  it("a hole is not an asymptote", () => {
    const { get } = run(s`f(x)=\frac{x^2-4}{x-2}`);
    expect(get("asymptotes")).toContain(s`חור בנקודה $\left(2,\ 4\right)$`);
    expect(get("asymptotes")).not.toContain("אנכית");
  });

  it("√(5x²−8x)/x³", () => {
    const { r, get } = run(s`f(x)=\frac{\sqrt{5x^2-8x}}{x^3}`);
    expect(get("domain")).toBe(s`$x < 0$ או $x \ge \frac{8}{5}$`);
    expect(get("asymptotes")).toBe("אנכית: $x = 0$\nאופקית: $y = 0$");
    expect(r.points.filter((p) => p.kind === "max" || p.kind === "min").map((p) => [p.kind, +p.x.value.toFixed(6)])).toEqual([["min", 1.6], ["max", 2]]);
    expect(get("extrema")).toContain("מינימום בקצה");
    expect(r.verified).toBe(true);
  });

  it("sin²x + cos x − 1 on [0, 2π]", () => {
    const { r, get } = run(s`f(x)=\sin^2 x+\cos x-1`, { from: "0", to: "2π", closed: true });
    expect(get("domain")).toBe(s`$0 \le x \le 2 \pi$`);
    expect(r.points.filter((p) => p.kind === "zero").map((p) => p.x.latex)).toEqual(["0", s`\frac{\pi}{2}`, s`\frac{3 \pi}{2}`, s`2 \pi`]);
    expect(r.points.filter((p) => p.kind === "max").map((p) => [p.x.latex, p.y.latex])).toEqual([[s`\frac{\pi}{3}`, s`\frac{1}{4}`], [s`\frac{5 \pi}{3}`, s`\frac{1}{4}`]]);
    expect(r.points.filter((p) => p.kind === "min").map((p) => p.x.latex)).toEqual(["0", s`\pi`, s`2 \pi`]);
    expect(get("asymptotes")).toBe("אין אסימפטוטות");
  });

  it("1/(x(3−ln x)) has the asymptote x = 0 that GeoGebra misses", () => {
    const { r, get } = run(s`f(x)=\frac{1}{x(3-\ln x)}`);
    expect(get("domain")).toBe(s`$x > 0,\ x \ne e^{3}$`);
    expect(get("asymptotes")).toBe(s`אנכית: $x = 0$, $x = e^{3}$` + "\nאופקית: $y = 0$");
    expect(r.points.filter((p) => p.kind === "min").map((p) => p.x.latex)).toEqual(["e^{2}"]);
    expect(r.points.filter((p) => p.kind === "max")).toEqual([]);
  });

  it("4eˣ − x + 9ln(4−eˣ) never turns", () => {
    const { r, get } = run(s`f(x)=4e^x-x+9\ln(4-e^x)`);
    expect(get("domain")).toBe(s`$x < \ln\left(4\right)$`);
    expect(get("extrema")).toBe("אין נקודות קיצון");
    expect(get("monotonic")).toContain(s`ירידה: $x < \ln\left(4\right)$`);
    expect(r.points.filter((p) => p.kind === "inflection").map((p) => p.x.value)).toContain(0);
    expect(get("asymptotes")).toContain(s`אנכית: $x = \ln\left(4\right)$`);
  });

  it("e^(1/x): asymptote on one side only", () => {
    const { get } = run(s`f(x)=x e^{\frac{1}{x}}`);
    expect(get("asymptotes")).toContain("אנכית: $x = 0$ (רק מימין)");
    expect(get("intercepts")).toContain("ציר $x$: אין");
    expect(get("extrema")).toBe(s`מינימום: $\left(1,\ e\right)$`);
  });

  it("corners, cubic, constant slope", () => {
    expect(run(s`f(x)=\left|x-3\right|`).get("extrema")).toBe(s`מינימום: $\left(3,\ 0\right)$ (הנגזרת לא מוגדרת בנקודה)`);
    const cubic = run(s`y=x^3`);
    expect(cubic.get("extrema")).toBe("אין נקודות קיצון");
    expect(cubic.get("monotonic")).toBe("עלייה: כל $x$\nירידה: אין");
    expect(cubic.get("inflection")).toBe(s`$\left(0,\ 0\right)$`);
    const line = run(s`f(x)=2x+1`);
    expect(line.get("inflection")).toBe("אין נקודות פיתול");
    expect(line.get("extrema")).toBe("אין נקודות קיצון");
  });

  it("parameters need a value", () => {
    const f = readFunction(s`f(x)=\frac{\sqrt{5x^2-kx}}{x^3}`);
    expect(f.parameters).toEqual(["k"]);
    expect(() => investigate(f, null, none)).toThrow("k");
    const r = investigate(withParameters(f, { k: "8" }), null, none);
    expect(r.rows[0].answer).toContain(s`\frac{8}{5}`);
  });

  it("the table renders, filled and empty", () => {
    const { r } = run(s`f(x)=\frac{\sqrt{5x^2-8x}}{x^3}`);
    for (const filled of [true, false]) expect(latexToSvg(signTableLatex(r, { filled }), { fontSize: 28, color: "#000" }).svg).toContain("<svg");
    expect(signTableLatex(r)).toContain("\\max");
    expect(signTableLatex(r, { filled: false })).not.toContain("\\nearrow");
  });
});
