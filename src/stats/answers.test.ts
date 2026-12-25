import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { distributionAnswers } from "./answers";
import { buildChart } from "./chart";
import { eventRange, FAMILIES, FAMILY_IDS, type Event, type FamilyId } from "./distributions";

const make = (id: FamilyId, ...v: number[]) => FAMILIES[id].make(v.length ? v : FAMILIES[id].params.map((p) => Number(p.initial)), String);
const answer = (id: FamilyId, v: number[], e: Event, what: string, given: Event | null = null, p: number | null = null) =>
  distributionAnswers(make(id, ...v), e, given, p).find((a) => a.id === what)?.answer ?? "";

describe("distribution answers", () => {
  it("writes the way a student would", () => {
    expect(answer("binomial", [5, 0.3], { kind: "ge", a: 1 }, "p")).toBe("$P(X\\ge 1)=1-P(X=0)\\approx 0.8319$");
    expect(answer("geometric", [0.2], { kind: "ge", a: 4 }, "p")).toMatch(/^\$P\(X\\ge 4\)=0\.8\^\{3\}/);
    expect(answer("normal", [100, 15], { kind: "ge", a: 130 }, "p")).toContain("1-\\Phi\\left(2\\right)\\approx 0.0228");
    expect(answer("exponential", [0.5], { kind: "le", a: 2 }, "p")).toContain("=1-e^{-0.5 \\cdot 2}\\approx 0.6321");
    expect(answer("poisson", [3], { kind: "ge", a: 2 }, "p")).toContain("=1-\\left(P(X=0)+P(X=1)\\right)");
  });

  it("approximates the binomial only when the rule of thumb holds", () => {
    expect(answer("binomial", [100, 0.5], { kind: "ge", a: 60 }, "normal")).toMatch(/1-\\Phi\\left\(1\.9\\right\)\\approx 0\.0287[\s\S]*0\.0284/);
    expect(answer("binomial", [10, 0.3], { kind: "ge", a: 6 }, "normal")).toBe("");
    expect(answer("binomial", [200, 0.01], { kind: "eq", a: 0 }, "poisson")).toMatch(/0\.1353[\s\S]*0\.134\b/);
  });

  it("points out lack of memory, and inverts a probability", () => {
    expect(answer("exponential", [0.5], { kind: "ge", a: 5 }, "cond", { kind: "ge", a: 3 })).toContain("חוסר זיכרון");
    expect(answer("normal", [100, 15], { kind: "ge", a: 5 }, "inv", null, 0.975)).toContain("129.3995");
    expect(answer("binomial", [10, 0.5], { kind: "eq", a: 5 }, "inv", null, 0.5)).toContain("$x=5$");
  });

  it("every answer and chart is valid for every distribution and event", () => {
    const events: Event[] = [{ kind: "le", a: 2 }, { kind: "ge", a: 2 }, { kind: "between", a: 1, b: 3 }, { kind: "ge", a: -5 }, { kind: "le", a: -5 }, { kind: "between", a: 1, b: 90 }];
    for (const id of FAMILY_IDS) {
      const d = make(id);
      for (const e of [...events, ...(d.kind === "discrete" ? [{ kind: "eq", a: 1 } as Event] : [])]) {
        for (const a of distributionAnswers(d, e, events[1], 0.9)) {
          expect(a.answer, id).not.toMatch(/NaN|undefined|Infinity/);
          for (const latex of mathFragments(parseParagraph(a.answer))) expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), latex).not.toThrow();
        }
        expect(JSON.stringify(buildChart(d, ...eventRange(e))).replaceAll(`"roundness":null`, ""), id).not.toMatch(/null|NaN/);
      }
    }
  });
});
