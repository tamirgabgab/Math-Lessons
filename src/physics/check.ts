import { expect } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { mathFragments, parseParagraph } from "../para/parse";
import { paragraphHtml } from "../para/renderParagraph";
import { SIMS } from "../sim";
import { readState } from "../sim/types";
import { Given, type Answer, type Subject } from "./core";

/** Used by the tests: a solution can be drawn, says nothing strange, and was verified. */
export function sound(a: Answer, name: string) {
  expect(a.verified, `${name}: verified`).toBe(true);
  const formulas = [...a.steps.flatMap((s) => (s.latex ? [s.latex] : [])), ...[a.question, ...a.steps.flatMap((s) => [s.text ?? "", s.why ?? ""])].flatMap((t) => mathFragments(parseParagraph(t)))];
  for (const latex of formulas) {
    expect(latex, `${name}: ${latex}`).not.toMatch(/[֐-׿]|NaN|undefined|Infinity|null|--|\+-|\+\+/);
    expect(latexToSvg(latex, { fontSize: 20, color: "#000" }).svg, `${name}: ${latex}`).not.toMatch(/"red"/);
  }
  for (const t of [a.question, ...a.steps.flatMap((s) => (s.text ? [s.text] : []))]) {
    const words = paragraphHtml(parseParagraph(t), { fontSize: 20, color: "#000" }).replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]*>/g, "");
    expect(words, name).not.toMatch(/[$\\]|\*\*|undefined|NaN|null/);
  }
  if (a.figure) expect(JSON.stringify(a.figure).replaceAll('"roundness":null', ""), name).not.toMatch(/null|NaN/);
  if (a.sim) {
    const sim = SIMS[a.sim.id];
    for (const key of Object.keys(a.sim.state)) expect(sim.initial, `${name}: ${key}`).toHaveProperty(key);
    expect(sim.draw(readState(sim.initial, a.sim.state), () => true).svg, name).not.toMatch(/NaN|undefined|Infinity/);
  }
}

/** Every question, with the values it opens with and with each of its examples. */
export function allExamples(subjects: Subject[]) {
  for (const task of subjects.flatMap((s) => s.tasks)) {
    const start = Object.fromEntries(task.fields.map((f) => [f.key, f.start]));
    for (const [name, values] of [["start", {}], ...task.examples] as [string, Record<string, string>][]) {
      for (const key of Object.keys(values)) expect(task.fields.some((f) => f.key === key), `${task.id}/${name}: ${key}`).toBe(true);
      sound(task.solve(new Given(task.fields, { ...start, ...values })), `${task.id}/${name}`);
    }
  }
}
