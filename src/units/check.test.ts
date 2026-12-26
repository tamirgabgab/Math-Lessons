import { describe, expect, it } from "vitest";
import { BUILTIN } from "../library/content";
import { SHEETS } from "../library/sheets";
import { rowItem } from "../library/sheets/types";
import { meaningOf } from "../meaning/letters";
import { broken } from "../steps/broken";
import { checkUnits, guessUnits, type Field } from "./check";
import { lettersOf, readFormula } from "./formula";
import { parseUnit, same, unitLatex, unitOf, unitText } from "./units";

const r = String.raw;
const run = (latex: string, field: Field = "me") => {
  const chains = readFormula(latex);
  return checkUnits(chains, guessUnits(chains, field).units);
};

describe("units", () => {
  it("reads and writes them", () => {
    const eq = (a: string, b: string) => expect(same(parseUnit(a)!, parseUnit(b)!), `${a} ${b}`).toBe(true);
    eq("N", "kg*m/s^2");
    eq("N·m²/kg²", r`\frac{N\cdot m^2}{kg^2}`);
    eq("J/(mol*K)", "J/mol/K");
    eq("V/m", "N/C");
    eq("ohm*F", "s");
    eq("H/ohm", "s");
    eq("rad/s", "Hz");
    expect(parseUnit("banana")).toBeNull();
    expect(parseUnit("m/")).toBeNull();
    expect(unitOf(parseUnit("kg*m/s^2")!)).toBe("N");
    expect(unitOf(parseUnit("m^4/s")!)).toBe("m^4/s");
    expect(unitText("kg*m^2/s")).toBe("kg·m²/s");
    expect(unitLatex("m/s^2")).toBe(r`\mathrm{\frac{m}{s^{2}}}`);
  });

  it("finds the usual mistakes", () => {
    expect(run(r`v=v_0+at`).verdict).toBe("ok");
    expect(run(r`v=v_0+at^2`)).toMatchObject({ verdict: "wrong", why: expect.stringContaining("לחבר") });
    expect(run(r`T=2\pi\sqrt{\frac km}`)).toMatchObject({ verdict: "wrong", why: expect.stringContaining("שני הצדדים") });
    expect(run(r`E_k=\frac12mv`).verdict).toBe("wrong");
    expect(run(r`v=\sqrt{2gh}`).verdict).toBe("ok");
    expect(run(r`v=2gh`).verdict).toBe("wrong");
    expect(run(r`x=A\cos t`)).toMatchObject({ verdict: "wrong", why: expect.stringContaining("הטריגונומטרית") });
    expect(run(r`V_C=\varepsilon(1-e^{-t/R})`, "em")).toMatchObject({ verdict: "wrong", why: expect.stringContaining("המעריך") });
    expect(run(r`F=qvB`, "em").verdict).toBe("ok");
  });

  it("doesn't judge a formula with numbers in it", () => {
    expect(run("x=3+5t").verdict).toBe("unclear");
    expect(run("v=20").verdict).toBe("unclear");
    expect(run(r`F_x=0`).verdict).toBe("ok");
    expect(run(r`v=20\,\mathrm{m/s}`).verdict).toBe("ok");
    expect(run(r`v=20\,\mathrm{m}`).verdict).toBe("wrong");
    expect(run(r`\kappa=5t`).verdict).toBe("unclear");
  });

  it("takes another meaning of a letter only when it's needed, and says so", () => {
    const guess = (latex: string, field: Field) => guessUnits(readFormula(latex), field);
    expect(guess(r`mg-T=ma`, "me")).toMatchObject({ units: { T: "N" }, changed: ["T"] });
    expect(guess(r`T=\frac{2\pi}{\omega}`, "me").changed).toEqual([]);
    expect(guess(r`\frac{p_1V_1}{T_1}=\frac{p_2V_2}{T_2}`, "me").changed).toEqual([]);
    expect(guess(r`E=Pt`, "em")).toMatchObject({ units: { E: "J" }, changed: ["E"] });
    // a real mistake stays one
    expect(guess(r`v=v_0+at^2`, "me").changed).toEqual([]);
  });

  it("every formula of physics in the panel and in the sheets agrees with the units that the letters say", () => {
    const list = [...BUILTIN.filter((i) => i.kind === "formula"), ...SHEETS.flatMap((s) => s.groups.flatMap((g) => g.rows.map((x) => rowItem(s, x))))].filter((i) => /^(me|em)\.|^sheet\/(me|em)-/.test(i.id));
    const [bad, skipped]: string[][] = [[], []];
    let done = 0;
    for (const i of list) {
      let chains;
      try { chains = readFormula(i.body); } catch (e) { skipped.push(i.id); continue; }
      const units = Object.fromEntries(lettersOf(chains).map((n) => [n, meaningOf(i.id, n)?.unit ?? ""]));
      // a sheet has letters with two meanings, and there the likely one is taken
      const own = checkUnits(chains, Object.values(units).every(Boolean) ? units : guessUnits(chains, /me[.-]/.test(i.id) ? "me" : "em").units);
      expect(broken({ steps: own.steps }), i.id).toEqual([]);
      // here v is a voltage, and \angle isn't something that is measured
      if (i.id === "em.phasors/phasor") continue;
      if (own.verdict === "wrong") bad.push(`${i.id}: ${i.body}  ${own.why}`);
      else if (own.verdict === "unclear") skipped.push(i.id);
      else done++;
      const field = /me[.-]/.test(i.id) ? "me" : "em";
      // there t is the thickness, and a time everywhere else: the teacher changes it
      if (i.id === "em.particles/hall") continue;
      if (own.verdict === "ok" && checkUnits(chains, guessUnits(chains, field).units).verdict !== "ok") bad.push(`guess ${i.id}: ${i.body} ${JSON.stringify(guessUnits(chains, field).units)}`);
    }
    expect(bad).toEqual([]);
    // a vector or a signal of any kind, numbers with a hidden unit, and a formula by cases
    expect([...new Set(skipped)].sort()).toEqual(["em.acpower/matching", "em.field/ball", "em.field/sphere", "me.gas/kelvin", "sheet/em-circuits", "sheet/em-constants", "sheet/me-oscillation"]);
    expect(done).toBeGreaterThan(180);
  });
});
