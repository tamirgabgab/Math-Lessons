import { describe, expect, it } from "vitest";
import { quad } from "../analysis/quadrature";
import { broken } from "../steps/broken";
import { recognise, value, type Num } from "./num";
import { lineOf, readLine, rowsOf, type Problem } from "./read";
import { limitOf, meanAt, partial, seriesOf, solveComplex, solveParseval, solvePoint, solveSeries, valueOf, type Answer } from "./solve";

const r = String.raw;
const LINES = ["x~-π~π", r`\left|x\right|~-π~π`, "-1~-π~0;1~0~π", "0~-π~0;x~0~π", "x^2~-π~π", "e^x~-π~π", r`\left|\sin x\right|~-π~π`, "x^2~-1~1", "1-x~0~2", "0~-2~0;1~0~1;0~1~2", r`\sin^2 x~-π~π`, r`0~-π~0;\sin x~0~π`, r`\cos\frac{x}{2}~-π~π`, "π-x~0~2π", "x^3-π^2x~-π~π", "x+x^2~-π~π", r`\left|x-1\right|~0~2`];
const f = (p: Problem) => p.at;
const num = (x: number): Num => recognise(x)!;
const sound = (x: Answer, name: string) => { expect(x.verified, name).toBe(true); expect(broken(x), name).toEqual([]); };

describe("the coefficients", () => {
  it("are the integrals of the definition, for every kind of n", () => {
    for (const line of LINES) {
      const p = readLine(line);
      const s = seriesOf(p);
      const L = value(p.L);
      const ends = p.pieces.map((q) => [value(q.from), value(q.to)] as const);
      const by = (g: (x: number) => number) => ends.reduce((sum, [a, b]) => sum + quad((x) => f(p)(x) * g(x), a, b), 0) / L;
      expect(value(s.a0), line).toBeCloseTo(by(() => 1), 7);
      for (const n of [1, 2, 3, 4, 7]) {
        expect(valueOf(s, "cos", n), `${line} a${n}`).toBeCloseTo(by((x) => Math.cos((n * Math.PI * x) / L)), 6);
        expect(valueOf(s, "sin", n), `${line} b${n}`).toBeCloseTo(by((x) => Math.sin((n * Math.PI * x) / L)), 6);
      }
    }
  });
  it("the partial sum gets close to the function inside a piece", () => {
    for (const line of LINES) {
      const p = readLine(line);
      const [q] = p.pieces;
      const x = value(q.from) + (value(q.to) - value(q.from)) * 0.4;
      expect(Math.abs(partial(seriesOf(p), 400)(x) - f(p)(x)), line).toBeLessThan(0.05);
    }
  });
});

describe("the written solutions", () => {
  it("the series and its complex form", () => {
    for (const line of LINES) { const p = readLine(line); sound(solveSeries(p), line); sound(solveComplex(p), `${line} complex`); }
    expect(solveSeries(readLine("x~-π~π")).answer).toContain(r`\frac{2(-1)^{n+1}}{n}\sin nx`);
    expect(solveSeries(readLine("x^2~-π~π")).answer).toContain(r`\frac{\pi^{2}}{3}`);
  });
  it("known sums, by a point", () => {
    expect(solvePoint(readLine("x^2~-π~π"), num(Math.PI)).answer).toBe(r`\sum_{n=1}^{\infty}\frac{1}{n^{2}}=\frac{\pi^{2}}{6}`);
    expect(solvePoint(readLine("x^2~-π~π"), []).answer).toBe(r`\sum_{n=1}^{\infty}\frac{(-1)^{n+1}}{n^{2}}=\frac{\pi^{2}}{12}`);
    expect(solvePoint(readLine(r`\left|x\right|~-π~π`), []).answer).toContain(r`\frac{\pi^{2}}{8}`);
    expect(solvePoint(readLine("-1~-π~0;1~0~π"), num(Math.PI / 2)).answer).toContain(r`\frac{\pi}{4}`);
    expect(() => solvePoint(readLine("x~-π~π"), [])).toThrow(/מתאפסים/);
  });
  it("known sums, by Parseval", () => {
    const of = (line: string) => { const x = solveParseval(readLine(line)); sound(x, line); return x.answer; };
    expect(of("x~-π~π")).toContain(r`\frac{1}{n^{2}}=\frac{\pi^{2}}{6}`);
    expect(of("x^2~-π~π")).toContain(r`\frac{1}{n^{4}}=\frac{\pi^{4}}{90}`);
    expect(of("x^3-π^2x~-π~π")).toContain(r`\frac{1}{n^{6}}=\frac{\pi^{6}}{945}`);
    expect(of(r`\left|x\right|~-π~π`)).toContain(r`\frac{\pi^{4}}{96}`);
  });
});

it("a jump gives the middle, also between two periods", () => {
  const step = readLine("-1~-π~0;1~0~π");
  expect(meanAt(step, [])).toMatchObject({ jump: true, value: [] });
  expect(meanAt(readLine("x~-π~π"), num(Math.PI))).toMatchObject({ jump: true, value: [] });
  expect(meanAt(readLine("x^2~-π~π"), num(Math.PI)).jump).toBe(false);
});
it("the limit of the sum of slow terms", () => {
  expect(limitOf((k) => 1 / k ** 2)).toBeCloseTo(Math.PI ** 2 / 6, 5);
});
it("one line holds all the pieces, also with absolute values", () => {
  const rows = [{ f: r`\left|x\right|`, from: "-π", to: "0" }, { f: "1", from: "0", to: "π" }];
  expect(rowsOf(lineOf(rows))).toEqual(rows);
  expect(readLine("x~-π~π").parity).toBeTruthy();
  expect(() => readLine("x~-π~0;1~1~π")).toThrow();
  expect(() => readLine("ax~-π~π")).toThrow();
});
