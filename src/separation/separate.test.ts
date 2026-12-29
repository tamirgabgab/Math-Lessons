import { describe, expect, it } from "vitest";
import { evaluate } from "../investigate/expr";
import * as N from "../fourier/num";
import { broken } from "../steps/broken";
import { modes, readSeparation, solutionOf, solveSeparation, type Ends, type Kind } from "./separate";

const r = String.raw;
type Rows = [string, string, string][];
const read = (kind: Kind, ends: Ends, rows: Rows, g = "0", rate = "1") => readSeparation({ kind, ends, rows: rows.map(([f, from, to]) => ({ f, from, to })), g, rate });

/** The equation itself on a grid, without any series. The heat with small steps, the wave with c·dt = dx, which is exact. */
function byGrid(p: ReturnType<typeof read>, until: number, M = 120): (x: number) => number {
  const L = N.value(p.L);
  const c = N.value(p.rate.n);
  const h = L / M;
  const [left, right] = p.ends.includes("-") ? p.ends.split("-") : [p.ends, p.ends];
  const at = (pieces: typeof p.f, x: number) => (pieces.length ? evaluate((pieces.find((q) => x <= N.value(q.to) + 1e-12) ?? pieces[pieces.length - 1]).f, { x }) : 0);
  const ends = (u: number[]) => { if (left === "zero") u[0] = 0; if (right === "zero") u[M] = 0; return u; };
  // a free end has a mirror behind it
  const second = (u: number[], i: number) => u[i ? i - 1 : 1] - 2 * u[i] + u[i < M ? i + 1 : M - 1];
  let u = ends(Array.from({ length: M + 1 }, (_, i) => at(p.f, i * h)));
  if (p.kind === "heat") {
    const steps = Math.ceil((until * c) / (0.4 * h * h));
    const a = (until * c) / steps / (h * h);
    for (let k = 0; k < steps; k++) u = ends(u.map((v, i) => v + a * second(u, i)));
  } else {
    const dt = h / c;
    const steps = Math.round(until / dt);
    let before = u;
    u = ends(before.map((v, i) => v + second(before, i) / 2 + dt * at(p.g, i * h)));
    for (let k = 1; k < steps; k++) { const next = ends(u.map((v, i) => 2 * v - before[i] + second(u, i))); before = u; u = next; }
  }
  return (x) => u[Math.round(x / h)];
}
function check(p: ReturnType<typeof read>, until: number, tolerance: number) {
  const [grid, u] = [byGrid(p, until), solutionOf(p, modes(p, 200))];
  const L = N.value(p.L);
  for (const k of [0.1, 0.25, 0.4, 0.5, 0.65, 0.9]) expect(Math.abs(u(k * L, until) - grid(k * L)), `x = ${k}L`).toBeLessThan(tolerance);
}

describe("the heat equation and the wave equation by separation of variables", () => {
  it.each<[string, Kind, Ends, Rows, string, string, string[]]>([
    ["a hot rod", "heat", "zero", [["1", "0", "π"]], "0", "1", [r`X_n=\sin nx`, r`\lambda_n=n^{2}`, r`\sum_{n=1,3,5,\dots}\frac{4}{\pi n}e^{-n^{2}t}\sin nx`, r`u(x,t)\approx \frac{4}{\pi}e^{-t}\sin x`]],
    ["a sum of modes, with a letter", "heat", "zero", [[r`3\sin(2\pi x)-\sin(5\pi x)`, "0", "1"]], "0", "k", ["לא צריך אינטגרלים", r`u_t=ku_{xx}`, r`u(x,t)=3e^{-4\pi^{2}kt}\sin 2\pi x-e^{-25\pi^{2}kt}\sin 5\pi x`]],
    ["an insulated rod", "heat", "free", [["x", "0", "2"]], "0", "3", [r`X'(0)=0`, "גם $X=1$ הוא פתרון", r`C_0=\frac{1}{2}\int_0^{2}f(x)\,dx=1`, r`1-\sum_{n=1,3,5,\dots}\frac{8}{\pi^{2}n^{2}}e^{-\frac{3n^{2}\pi^{2}t}{4}}\cos\frac{n\pi x}{2}`, "לממוצע ההתחלתי"]],
    ["one insulated end", "heat", "zero-free", [["x", "0", "π"]], "0", "1/2", [r`n=1,3,5,\dots`, r`\frac{8\sin\frac{n\pi}{2}}{\pi n^{2}}e^{-\frac{n^{2}t}{8}}\sin\frac{nx}{2}`, r`-\frac{8}{9\pi}e^{-\frac{9t}{8}}`]],
    ["the other end", "heat", "free-zero", [["1", "0", "1"]], "0", "1", [r`X_n=\cos\frac{n\pi x}{2}`, r`-\frac{4}{3\pi}`]],
    ["a value that needs its own integral", "heat", "free", [[r`\sin x`, "0", "π"]], "0", "1", ["המכנה מתאפס", r`\sum_{n=2,4,6,\dots}\frac{4}{\pi \left(n^{2}-1\right)}`]],
    ["two pieces", "heat", "zero", [["1", "0", "1"], ["0", "1", "2"]], "0", "1", [r`\begin{cases}`, r`\cos\frac{n\pi}{2}`]],
    ["a string from rest", "wave", "zero", [["x(π-x)", "0", "π"]], "0", "2", [r`u_{tt}=4u_{xx}`, r`\frac{8}{\pi n^{3}}\cos\left(2nt\right)\sin nx`, r`T=\frac{2\pi}{\omega_1}=\pi`, "כל ה-$B_n$ הם אפס"]],
    ["a string that is hit", "wave", "zero", [["0", "0", "1"]], "1", "c", [r`u_{tt}=c^{2}u_{xx}`, r`B_n=\frac{2\left(1-(-1)^{n}\right)}{\pi^{2}n^{2} c}`, r`T=\frac{2\pi}{\omega_1}=\frac{2}{c}`]],
    ["free ends and a drift", "wave", "free", [[r`\cos x`, "0", "π"]], "x", "1", [r`T_0=A_0+B_0t`, r`\frac{\pi}{2}t+\left(\cos t-\frac{4}{\pi}\sin t\right)\cos x`, "נע במהירות הממוצעת"]],
    ["one free end", "wave", "zero-free", [["x", "0", "2"]], r`\sin(\frac{\pi x}{4})`, "c", [r`B_{1}=\frac{4}{\pi c}`, r`T=\frac{2\pi}{\omega_1}=\frac{8}{c}`, r`\sum_{n=3,5,7,\dots}`]],
    ["modes only", "wave", "zero", [[r`\sin(3x)`, "0", "π"]], r`\sin(x)`, "1", [r`u(x,t)=\sin t\sin x+\cos\left(3t\right)\sin 3x`]],
    ["a high mode", "heat", "zero", [[r`\sin(20x)`, "0", "π"]], "0", "1", [r`u(x,t)=e^{-400t}\sin 20x`, r`u(x,t)\approx e^{-400t}\sin 20x`]],
    ["a rate with π", "heat", "zero", [["1", "0", "1"]], "0", "π", [r`XT'=\pi X''T`, r`\frac{T'}{\pi T}`, r`u_t=\pi u_{xx}`]],
    ["a mode of g where f isn't short", "wave", "zero", [["x", "0", "1"], ["(3-x)/2", "1", "3"]], r`\sin(\frac{\pi x}{3})`, "1", [r`\frac{3}{\pi}\sin\frac{\pi t}{3}\sin \frac{\pi x}{3}`, r`\sum_{n=1}^{\infty}`]],
    ["nothing moves", "wave", "zero", [["0", "0", "1"]], "0", "1", ["u(x,t)=0"]],
  ])("%s", (_, kind, ends, rows, g, rate, parts) => {
    const a = solveSeparation(read(kind, ends, rows, g, rate));
    expect(a.verified).toBe(true);
    expect(broken(a)).toEqual([]);
    const text = [a.question, ...a.steps.map((s) => `${s.why ?? ""} ${s.text ?? ""} ${s.latex ?? ""}`)].join("\n");
    expect(text).not.toMatch(/undefined|NaN|\\pi[a-z]|\+-|--/);
    for (const p of parts) expect(text).toContain(p);
  });
  it.each<[Ends, Rows, number]>([
    ["zero", [["1", "0", "π"]], 0.3], ["free", [["x", "0", "2"]], 0.2], ["zero-free", [["x", "0", "π"]], 0.5], ["free-zero", [["1", "0", "1"], ["2-x", "1", "2"]], 0.4],
  ])("the heat with ends %s is what the equation itself gives", (ends, rows, t) => check(read("heat", ends, rows, "0", "1/2"), t, 5e-3));
  it.each<[Ends, Rows, string, number]>([
    ["zero", [["x", "0", "1"], ["2-x", "1", "2"]], "0", 1.4], ["free", [[r`\cos x`, "0", "π"]], "x", Math.PI], ["zero-free", [["x", "0", "2"]], "1", 3], ["free-zero", [["2-x", "0", "2"]], "x", 2.5],
  ])("the wave with ends %s is what the equation itself gives", (ends, rows, g, t) => check(read("wave", ends, rows, g), t, 2e-2));
  it.each<[string, () => unknown, RegExp]>([
    ["a start that isn't 0", () => read("heat", "zero", [["1", "1", "2"]]), /x = 0/],
    ["a rate that isn't positive", () => read("heat", "zero", [["1", "0", "1"]], "0", "-1"), /חיובי/],
    ["a letter that is taken", () => read("wave", "zero", [["1", "0", "1"]], "0", "x"), /אות אחת כמו c/],
    ["a function that the tool can't expand", () => solveSeparation(read("heat", "zero", [[r`\ln(x+1)`, "0", "1"]])), /לא יודע לפתח/],
  ])("%s says why", (_, run, why) => expect(run).toThrow(why));
});
