import { describe, expect, it } from "vitest";
import { crossPlane } from "../spatial/crossing";
import { solveBasis, type Frame, type Three } from "../spatial/basis";
import type { FigureSource } from "./boardActions";
import { readClaim } from "../epsilon/question";
import { currentSource } from "./oldTools";

const old = (task: string, solid: Record<string, unknown>) => currentSource({ tool: "vectors", config: { "vec.task": "solid", "vec.typed": {}, "vec.solid.task": task, "vec.solid": solid } } as unknown as FigureSource);
/** The fields of the tool, as its panel reads them. */
const setup = (c: Record<string, unknown>) => {
  const n = (c["sp.sizes"] as string[]).map(Number);
  return { frame: c["sp.frame"] as Frame, letters: c["sp.letters"] as string, points: c["sp.points"] as string, lengths: [n[0], n[1], n[2]] as Three, angles: [n[3], n[4], n[5]] as Three };
};

describe("figures of a tool that is gone", () => {
  it("opens a solid of the old vectors tool with the same data", () => {
    const { tool, config } = old("length", { kind: "tetrahedron", letters: "", lengths: ["6", "6", "6"], angles: ["60", "60", "60"], points: [["G", "ABC", "1", "1"], ["M", "S A", "1", "2"], ["", "", "1", "1"]], one: "SG", two: "x" });
    expect(tool).toBe("spatial");
    expect(config).toMatchObject({ "sp.group": "basis", "sp.ask": "express", "sp.frame": "tetra", "sp.points": "G=ABC; M=SA 1:2", "sp.pair": ["SG", ""] });
    expect(solveBasis({ ...setup(config), first: "SG", second: "" }).answer).toContain("SG=2 \\sqrt{6}");
  });
  it("keeps the question, the letters and a prism whose sides are upright", () => {
    const box = old("cross-plane", { kind: "box", letters: "KLMNPQRS", lengths: ["4", "4", "4"], angles: ["90", "90", "90"], points: [["T", "KK'", "1", "1"]], one: "KR", two: "PLN" }).config;
    expect(box).toMatchObject({ "sp.ask": "plane", "sp.others": { plane: ["KR", "PLN"] }, "sp.points": "T=KK' 1:1" });
    expect(crossPlane({ ...setup(box), points: "" }, "KR", "PLN").answer).toContain("=1:2");
    expect(old("vector", { kind: "prism", letters: "", lengths: ["3", "4", "5"], angles: ["60", "", ""], points: [], one: "AB'", two: "" }).config["sp.sizes"]).toEqual(["3", "4", "5", "60", "90", "90"]);
  });
  it("opens the tables, the bars and the graphs of the tools that were merged on their quick side", () => {
    const cells = [["0.1", "", ""], ["", "", ""], ["0.4", "", ""]];
    expect(currentSource({ tool: "table", config: { "table.cells": cells } } as unknown as FigureSource)).toEqual({ tool: "chance", config: { "table.cells": cells, "chance.mode": "table", "chance.how": "quick" } });
    expect(currentSource({ tool: "binomial", config: { "bin.n": "7" } } as unknown as FigureSource)).toMatchObject({ tool: "chance", config: { "bin.n": "7", "chance.mode": "binomial", "chance.how": "quick" } });
    expect(currentSource({ tool: "investigate", config: {} } as unknown as FigureSource)).toEqual({ tool: "study", config: { "study.how": "quick" } });
    // a figure that was made before the choice existed, and one that was made after
    expect(currentSource({ tool: "chance", config: { "chance.mode": "table" } }).config["chance.how"]).toBe("full");
    expect(currentSource({ tool: "chance", config: { "chance.how": "quick" } }).config["chance.how"]).toBe("quick");
  });
  it("opens a graph of the old epsilon tool with its own limit", () => {
    const claim = (config: Record<string, unknown>) => currentSource({ tool: "epsilon", config }).config["eps.claim"] as string;
    expect(readClaim(claim({ "eps.mode": "sequence", "eps.term": String.raw`a_n=\frac{2n+1}{n+3}`, "eps.fn": "x^2", "eps.at": "3", "eps.limit": "" }))).toMatchObject({ v: "n", whole: true, L: 2 });
    expect(readClaim(claim({ "eps.mode": "function", "eps.fn": "f(t)=t^2+1", "eps.at": "1/2", "eps.limit": "2" }))).toMatchObject({ v: "t", a: 0.5, L: 2 });
    expect(claim({ "eps.claim": "kept" })).toBe("kept");
  });
  it("leaves the others as they are", () => {
    const other: FigureSource = { tool: "gauss", config: { a: 1 } };
    expect(currentSource(other)).toEqual(other);
    expect(currentSource({ tool: "spatial", config: { "sp.group": "basis", "sp.letters": "KLMN" } }).config).toMatchObject({ "sp.group": "basis", "sp.letters": "KLMN", "sp.ask": "express" });
  });
});
