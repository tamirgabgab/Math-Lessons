import { describe, expect, it } from "vitest";
import { BUILTIN } from "../library/content";
import { SHEETS } from "../library/sheets";
import { rowItem } from "../library/sheets/types";
import { latexToSvg } from "../math/latexToSvg";
import { readParts } from "../math/parts";
import { blockLetters, blockNames, blocksFor, meaningOf } from "./letters";
import { markLetters, spotsOf } from "./mark";

const FORMULAS = [...BUILTIN.filter((i) => i.kind === "formula"), ...SHEETS.flatMap((s) => s.groups.flatMap((g) => g.rows.map((r) => rowItem(s, r))))];
const names = (id: string, body: string) => spotsOf(readParts(body), (n) => !/^[A-Za-z]{2,}$/.test(n) || !!meaningOf(id, n)).map((s) => s.name);

describe("what a letter says", () => {
  it("every letter of physics, probability and statistics has a meaning", () => {
    const missing = FORMULAS.filter((i) => /^(me|em|prob|stat|s4)\.|^sheet\/(me|em)-/.test(i.id)).flatMap((i) => names(i.id, i.body).filter((n) => !meaningOf(i.id, n)).map((n) => `${i.id}: ${n}`));
    expect([...new Set(missing)]).toEqual([]);
  });

  it("the closest block wins", () => {
    expect(meaningOf("me.gas/state", "T")!.unit).toBe("K");
    expect(meaningOf("me.circular/omega", "T")!.unit).toBe("s");
    expect(meaningOf("me.newton/atwood", "T")!.unit).toBe("N");
    expect(meaningOf("me.kinematics/free-fall", "v_0")).toEqual({ text: "מהירות · בהתחלה", unit: "m/s" });
    expect(meaningOf("me.newton/atwood", "m_2")!.unit).toBe("kg");
    expect(meaningOf("inf.taylor/error", "f")!.text).toBe("הפונקציה");
    expect(meaningOf("seq.arithmetic/sum", "d")!.text).toContain("ההפרש");
    expect(meaningOf("sheet/me-energy", "v_1")!.unit).toBe("m/s");
    // the first of two numbers isn't the number at the start
    expect(meaningOf("alg.basics/square", "a_0")).toBeNull();
  });

  it("every block belongs to a card, a topic or a sheet, and every letter in it is used there", () => {
    const used = new Map<string, Set<string>>();
    for (const i of FORMULAS) for (const b of blocksFor(i.id)) { const set = used.get(b) ?? new Set(); names(i.id, i.body).forEach((n) => set.add(n)); used.set(b, set); }
    for (const b of blockNames()) expect(used.has(b), b).toBe(true);
    // a card's own block is written for its letters
    const unused = blockNames().filter((x) => x.includes("/")).flatMap((b) => [...blockLetters(b).keys()].filter((n) => !used.get(b)!.has(n)).map((n) => `${b}: ${n}`));
    expect(unused).toEqual([]);
  });

  it("d of dx isn't a distance, and a word is one", () => {
    const list = (id: string, latex: string) => markLetters(latex, (n) => !!meaningOf(id, n)).names;
    expect(list("me.kinematics/instant", String.raw`a=\frac{dv}{dt}`)).toEqual(["a", "v", "t"]);
    expect(list("me.rotation/steiner", "I=I_{cm}+Md^2")).toEqual(["I", "I_cm", "M", "d"]);
    expect(list("stat.estimation/mse", String.raw`MSE=E(x)`)).toEqual(["MSE", "E"]);
    expect(list("stat.regression/r2", String.raw`1-\frac{SSE}{SST}`)).toEqual(["SSE", "SST"]);
  });

  it("marking doesn't change the picture of any formula", () => {
    for (const i of FORMULAS) {
      const marked = markLetters(i.body, (n) => !!meaningOf(i.id, n));
      if (!marked.names.length) continue;
      const [a, b] = [latexToSvg(i.body, { fontSize: 17, color: "#000" }), latexToSvg(marked.latex, { fontSize: 17, color: "#000" })];
      expect(Math.abs(a.width - b.width) + Math.abs(a.height - b.height), `${i.id}: ${marked.latex}`).toBeLessThan(0.6);
      marked.names.forEach((_, k) => expect(b.svg, i.id).toContain(`id="letter-${k}"`));
    }
  });
});
