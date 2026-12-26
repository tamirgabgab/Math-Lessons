import { amount, br, is, isPre, of, pre, readSi, sayPre, unit, type Answer } from "../physics/core";
import { Notes } from "../steps/common";
import { abs, add, angle, arg, clean, conj, cx, div, eq, exact, gauss, inv, isReal, mul, near, neg, paren, phasor, polar, rect, sub, type Cx } from "./complex";
import { netPicture } from "./draw";

/**
 * Any linear circuit, as a list of branches between nodes. The node "0" is the ground.
 * A voltage source has its plus at the first node of the branch, and a current source sends its current from the first node to the second.
 */
export interface Item { kind: "R" | "L" | "C" | "Z" | "V" | "I"; value: number; phase?: number; z?: Cx }
export interface Branch { from: string; to: string; items: Item[] }

const UNIT: Record<string, Item["kind"]> = { V: "V", A: "I", H: "L", F: "C" };
/** 12V, 12V<30, 2A, 5mH, 100uF, 2.2k, 10, j20. */
export function readItem(raw: string): Item {
  const s = raw.replace(/\s+/g, "").replace(/−/g, "-").replace(/∠/g, "<").replace(/(Ω|ohm)$/i, "");
  const bad = () => new Error(`לא הצלחתי לקרוא את הרכיב "${raw.trim()}". דוגמאות: 10, 2.2k, 12V, 2A, 5mH, 100uF, ובזרם חילופין גם 12V<30 או j20`);
  const j = /^(-?)(?:j([\d.]*)|([\d.]*)j)$/.exec(s);
  if (j) return { kind: "Z", value: 0, z: cx(0, (j[1] ? -1 : 1) * Number(j[2] || j[3] || 1)) };
  const m = /^(-?[\d.]+(?:e-?\d+)?[kMmuμµnp]?)([VAHF]?)(?:<(-?[\d.]+)°?)?$/.exec(s);
  const value = m && readSi(m[1]);
  if (!m || value === null) throw bad();
  const kind = UNIT[m[2]] ?? "R";
  if (m[3] !== undefined && kind !== "V" && kind !== "I") throw bad();
  if ((kind === "R" || kind === "L" || kind === "C") && value! <= 0) throw new Error(`הערך של "${raw.trim()}" צריך להיות חיובי`);
  return m[3] === undefined ? { kind, value: value! } : { kind, value: value!, phase: Number(m[3]) };
}
/** "A-0: 12V, 3; A-B: 10; B-0: 5". */
export function readBranches(source: string): Branch[] {
  const list = source.split(/[;\n]/).map((s) => s.trim()).filter(Boolean).map((line) => {
    const m = /^([A-Z0])\s*-\s*([A-Z0])\s*:\s*(.+)$/i.exec(line);
    if (!m) throw new Error(`לא הצלחתי לקרוא את הענף "${line}". כותבים למשל A-0: 12V, 3`);
    const [from, to] = [m[1].toUpperCase(), m[2].toUpperCase()];
    if (from === to) throw new Error(`הענף "${line}" מתחיל ומסתיים באותו צומת`);
    const items = m[3].split(",").map(readItem);
    if (items.filter((i) => i.kind === "I").length > 1) throw new Error("בענף אחד יכול להיות רק מקור זרם אחד");
    return { from, to, items };
  });
  if (!list.length) throw new Error("כותבים לפחות ענף אחד, למשל A-0: 12V, 3");
  if (!list.some((b) => b.from === "0" || b.to === "0")) throw new Error("צריך צומת אדמה: לפחות ענף אחד שמחובר לצומת 0");
  return list;
}
export const nodesOf = (list: readonly Branch[]) => [...new Set(list.flatMap((b) => [b.from, b.to]))].filter((x) => x !== "0").sort();

export const impedance = (i: Item, w: number): Cx => (i.z ? i.z : i.kind === "R" ? cx(i.value) : i.kind === "L" ? cx(0, w * i.value) : i.kind === "C" ? cx(0, -1 / (w * i.value)) : cx(0));
export const source = (i: Item): Cx => polar(i.value, i.phase ?? 0);

/** A branch as numbers: V(from) − V(to) = E + I·Z, or a given current. */
export interface Wire { from: string; to: string; Z: Cx; E: Cx; I: Cx | null; cut: boolean; branch: Branch }
export function wires(list: readonly Branch[], w: number): Wire[] {
  return list.map((branch) => {
    const flow = branch.items.find((i) => i.kind === "I");
    const cut = w === 0 && branch.items.some((i) => i.kind === "C");
    return {
      ...branch, branch, cut,
      Z: cut ? cx(0) : add(...branch.items.map((i) => impedance(i, w))),
      E: add(...branch.items.filter((i) => i.kind === "V").map(source)),
      // a capacitor lets no direct current through
      I: cut ? cx(0) : flow ? source(flow) : null,
    };
  });
}
export interface Solved { V: Record<string, Cx>; I: Cx[] }
const ideal = (w: Wire) => !w.I && abs(w.Z) === 0;

/** Modified nodal analysis: the voltages of the nodes and the currents of the ideal sources are found together. */
export function solveWires(list: readonly Wire[], extra: { at: string; I: Cx }[] = []): Solved | null {
  const names = [...new Set(list.flatMap((b) => [b.from, b.to]))].filter((x) => x !== "0").sort();
  const free = list.filter(ideal);
  const n = names.length + free.length;
  const A = Array.from({ length: n }, () => Array.from({ length: n }, () => cx(0)));
  const b = Array.from({ length: n }, () => cx(0));
  const at = (x: string) => names.indexOf(x);
  const put = (r: number, c: number, v: Cx) => { if (r >= 0 && c >= 0) A[r][c] = add(A[r][c], v); };
  const give = (r: number, v: Cx) => { if (r >= 0) b[r] = add(b[r], v); };
  for (const w of list) {
    const [f, t] = [at(w.from), at(w.to)];
    if (w.I) { give(f, neg(w.I)); give(t, w.I); continue; }
    if (ideal(w)) {
      const k = names.length + free.indexOf(w);
      put(f, k, cx(1)); put(t, k, cx(-1)); put(k, f, cx(1)); put(k, t, cx(-1)); b[k] = w.E;
      continue;
    }
    const y = inv(w.Z);
    put(f, f, y); put(t, t, y); put(f, t, neg(y)); put(t, f, neg(y));
    give(f, mul(w.E, y)); give(t, neg(mul(w.E, y)));
  }
  for (const e of extra) give(at(e.at), e.I);
  const x = gauss(A, b);
  if (!x) return null;
  const V: Record<string, Cx> = { "0": cx(0), ...Object.fromEntries(names.map((name, i) => [name, x[i]])) };
  return { V, I: list.map((w) => w.I ?? (ideal(w) ? x[names.length + free.indexOf(w)] : div(sub(sub(V[w.from], V[w.to]), w.E), w.Z))) };
}

const plus = (terms: string[]) => terms.map((t, i) => (i && !t.startsWith("-") ? `+${t}` : t)).join("") || "0";
/** The equations of the nodes as they are written by hand, and their solution. Returns the voltages. */
function write(n: Notes, list: readonly Wire[], extra: { at: string; I: Cx }[] = []): Record<string, Cx> {
  const names = [...new Set(list.flatMap((b) => [b.from, b.to]))].filter((x) => x !== "0").sort();
  // nodes that an ideal source ties together are one group
  const group: Record<string, string> = Object.fromEntries(["0", ...names].map((x) => [x, x]));
  for (const w of list.filter(ideal)) { const [a, b] = [group[w.from], group[w.to]]; for (const x of Object.keys(group)) if (group[x] === b) group[x] = a; }
  const rows: { row: Cx[]; right: Cx }[] = [];
  const zero = () => names.map(() => cx(0));
  const known: Record<string, Cx> = { "0": cx(0) };
  const V = (x: string) => (x === "0" ? "" : `V_${x}`);
  for (const w of list.filter(ideal)) {
    const E = clean(w.E);
    n.say(abs(E) ? "מקור מתח אידאלי קובע את ההפרש" : "חוט, או סליל בזרם ישר: אין הפרש מתחים", `${plus([V(w.from), w.to === "0" ? "" : `-${V(w.to)}`].filter(Boolean))}=${rect(E)}`);
    const row = zero();
    if (w.from !== "0") row[names.indexOf(w.from)] = cx(1);
    if (w.to !== "0") row[names.indexOf(w.to)] = cx(-1);
    rows.push({ row, right: E });
    if (w.to === "0") known[w.from] = E;
    if (w.from === "0") known[w.to] = neg(E);
  }
  for (const g of [...new Set(names.map((x) => group[x]))].filter((x) => x !== group["0"])) {
    const members = names.filter((x) => group[x] === g);
    const row = zero();
    let right = cx(0);
    const terms: string[] = [];
    for (const w of list) {
      const out = members.includes(w.from);
      const into = members.includes(w.to);
      if (out === into || ideal(w)) continue;
      const [me, other, sign] = out ? [w.from, w.to, 1] : [w.to, w.from, -1];
      if (w.I) {
        if (w.cut) continue;
        const I = sign > 0 ? w.I : neg(w.I);
        terms.push(isReal(I) ? amount(clean(I).re) : `${sign > 0 ? "" : "-"}${paren(w.I)}`);
        right = sub(right, I);
        continue;
      }
      const E = clean(sign > 0 ? w.E : neg(w.E));
      const top = plus([V(me), other === "0" ? "" : `-${V(other)}`, abs(E) ? (isReal(E) ? amount(-E.re) : `-${paren(E)}`) : ""].filter(Boolean));
      terms.push(`\\frac{${top}}{${rect(w.Z)}}`);
      const y = inv(w.Z);
      row[names.indexOf(me)] = add(row[names.indexOf(me)], y);
      if (other !== "0") row[names.indexOf(other)] = sub(row[names.indexOf(other)], y);
      right = add(right, mul(E, y));
    }
    for (const e of extra) if (members.includes(e.at)) { terms.push(isReal(e.I) ? amount(-e.I.re) : `-${paren(e.I)}`); right = add(right, e.I); }
    if (!terms.length) throw new Error(`אי אפשר לקבוע את המתח של הצומת ${members.join(", ")}`);
    n.say(members.length > 1 ? `צומת-על ${members.join(", ")}: סכום הזרמים שיוצאים ממנו` : `צומת $${members[0]}$: סכום הזרמים שיוצאים ממנו`, `${plus(terms)}=0`);
    rows.push({ row, right });
  }
  const x = gauss(rows.map((r) => r.row), rows.map((r) => r.right));
  if (!x) throw new Error("למעגל אין פתרון יחיד. ייתכן שיש צומת מנותק, שני מקורות מתח אידאליים במקביל, או מקורות זרם שסותרים זה את זה");
  const unknown = names.filter((name) => !known[name]);
  if (unknown.length > 1) {
    const lines = rows.filter((r) => unknown.some((u) => abs(r.row[names.indexOf(u)]) > 0)).map((r) => {
      let right = r.right;
      const terms: string[] = [];
      names.forEach((name, i) => {
        const c = clean(r.row[i], Math.max(...r.row.map(abs)));
        if (!abs(c)) return;
        if (known[name]) { right = sub(right, mul(c, known[name])); return; }
        const k = rect(c);
        terms.push(isReal(c) ? `${c.re === 1 ? "" : c.re === -1 ? "-" : k}V_${name}` : `${paren(c)}V_${name}`);
      });
      return `${plus(terms)}&=${rect(right)}`;
    });
    n.say("מסדרים", `\\begin{cases}${lines.join("\\\\ ")}\\end{cases}`);
  }
  const volts: Record<string, Cx> = { "0": cx(0), ...Object.fromEntries(names.map((name, i) => [name, x[i]])) };
  for (const u of unknown) n.say(unknown.indexOf(u) ? "" : unknown.length > 1 ? "פתרון המערכת" : "מכאן", `V_${u}${eq(volts[u], "V")}`);
  return volts;
}

const CIRCUIT = "הזרמים נתונים במקור הזרם, ובכל נגד מחשבים לפי חוק אוהם";
export interface NodalOptions { w: number; a?: string; b?: string; load?: number | null }
/** The voltages of the nodes and the currents, or the Thévenin and Norton equivalents between two nodes. */
export function nodal(branches: Branch[], { w, a, b = "0", load = null }: NodalOptions): Answer & { V: Record<string, Cx>; I: Cx[]; Vth?: Cx; Zth?: Cx } {
  const ac = w > 0;
  if (!ac && branches.some((x) => x.items.some((i) => i.kind === "Z" || i.phase))) throw new Error("עכבות ומופעים מופיעים רק בזרם חילופין. כותבים את התדירות הזוויתית ω, או משאירים ω ריק ומשתמשים בנגדים");
  const list = wires(branches, w);
  const names = nodesOf(branches);
  const n = new Notes();
  if (a) for (const x of [a, b]) if (x !== "0" && !names.includes(x)) throw new Error(`הצומת ${x} לא מופיע במעגל`);
  if (a && a === b) throw new Error("ההדקים צריכים להיות שני צמתים שונים");
  if (ac) {
    n.tell(`**עוברים לפאזורים** בתדירות $\\omega=${of(w, "rad/s")}$. סליל: $Z=j\\omega L$. קבל: $Z=\\frac{1}{j\\omega C}$.`);
    const parts = branches.flatMap((x) => x.items).filter((i) => i.kind === "L" || i.kind === "C");
    for (const i of parts) n.say(i.kind === "L" ? `הסליל $${pre(i.value, "H")}$` : `הקבל $${pre(i.value, "F")}$`, i.kind === "L" ? `Z_L=j\\omega L${eqZ(impedance(i, w))}` : `Z_C=\\frac{1}{j\\omega C}${eqZ(impedance(i, w))}`);
  } else {
    if (list.some((x) => x.cut)) n.tell("**במצב יציב** קבל הוא נתק: אין זרם בענף שלו, והוא לא מופיע במשוואות.");
    if (branches.some((x) => x.items.some((i) => i.kind === "L"))) n.tell("**במצב יציב** סליל הוא חוט: ההתנגדות שלו אפס.");
  }
  n.tell(`**צומת 0 הוא האדמה,** $V_0=0$. בכל צומת אחר סכום הזרמים שיוצאים ממנו הוא אפס.`);
  if (a) n.tell("**שלב ראשון: המתח בין ההדקים הפתוחים.**");
  const V = write(n, list);
  const exactly = solveWires(list);
  if (!exactly) throw new Error("למעגל אין פתרון יחיד");
  const size = Math.max(...Object.values(exactly.V).map(abs), 1e-12);
  let ok = Object.keys(V).every((x) => near(V[x], exactly.V[x], size));
  // the power that the sources give is the power that the rest takes
  const powers = list.map((x, i) => mul(sub(exactly.V[x.from], exactly.V[x.to]), conj(exactly.I[i])));
  const total = powers.reduce((s, p) => s + abs(p), 0);
  ok = ok && abs(add(...powers)) <= 1e-7 * (total + 1e-12);

  const said = branches.map((x) => `$${x.from}\\text{–}${x.to}$: ${x.items.map((i) => itemTex(i)).join(" בטור עם ")}`).join("; ");
  const where = `המעגל מורכב מהענפים הבאים (צומת 0 הוא האדמה). ${said}.${branches.some((x) => x.items.some((i) => i.kind === "V")) ? " ההדק החיובי של כל מקור מתח הוא בצומת הראשון שנכתב." : ""}${branches.some((x) => x.items.some((i) => i.kind === "I")) ? " מקור זרם מזרים מהצומת הראשון אל השני." : ""}${ac ? ` $\\omega=${of(w, "rad/s")}$.` : ""}`;
  const figure = netPicture(branches, a ? [a, b] : undefined);
  if (!a) {
    if (list.some((x) => !x.cut)) n.tell(`**הזרמים בענפים,** בכיוון שבו כתבנו כל ענף${list.some((x) => x.I && !x.cut) ? `. ${CIRCUIT}` : ""}.`);
    list.forEach((x, i) => {
      const name = `I_{${x.from}${x.to}}`;
      if (x.cut) {
        const drop = sub(sub(V[x.from], V[x.to]), x.E);
        n.say(`הענף עם הקבל, $${x.from}\\text{–}${x.to}$`, `${name}=0,\\qquad V_C${eq(drop, "V")}`);
      } else if (x.I) n.say("", `${name}${eq(x.I, "A")}`);
      else if (ideal(x)) n.say(`דרך המקור $${x.from}\\text{–}${x.to}$, מחוק הצמתים`, `${name}${eq(clean(exactly.I[i], Math.max(...exactly.I.map(abs))), "A")}`);
      else {
        const E = clean(x.E);
        const top = plus([x.from === "0" ? "" : `V_${x.from}`, x.to === "0" ? "" : `-V_${x.to}`, abs(E) ? (isReal(E) ? amount(-E.re) : `-${paren(E)}`) : ""].filter(Boolean));
        n.say("", `${name}=\\frac{${top}}{${rect(x.Z)}}${eq(clean(exactly.I[i], Math.max(...exactly.I.map(abs))), "A")}`);
      }
    });
    if (ac) for (const x of names) n.say(x === names[0] ? "וחזרה לזמן" : "", `v_${x}(t)=${wave(V[x], w, "V")}`);
    return { question: `${where} מצא את המתח בכל צומת ואת הזרם בכל ענף.`, steps: n.steps, verified: ok, open: true, figure, V: exactly.V, I: exactly.I };
  }

  const Vth = clean(sub(V[a], V[b]), size);
  const th = ac ? "\\mathbf V_{th}" : "V_{th}";
  n.say("המתח בין ההדקים", `${th}=V_${a}${b === "0" ? "" : `-V_${b}`}${eq(Vth, "V")}`);
  // the sources are switched off, and 1 A is pushed in at a and taken out at b
  const swap = (x: string) => (x === b ? "0" : x === "0" ? b : x);
  let off = list.filter((x) => !x.I).map((x) => ({ ...x, E: cx(0), from: swap(x.from), to: swap(x.to) }));
  const A = swap(a);
  const reach = new Set(["0"]);
  for (let grew = true; grew;) { grew = false; for (const x of off) if (reach.has(x.from) !== reach.has(x.to)) { reach.add(x.from); reach.add(x.to); grew = true; } }
  if (!reach.has(A)) throw new Error("כשמאפסים את המקורות אין מסלול בין ההדקים. במצב כזה יש רק מקור זרם, בלי שקול תוונן");
  off = off.filter((x) => reach.has(x.from));
  n.tell(`**שלב שני: ${ac ? "העכבה" : "ההתנגדות"} מההדקים.** מאפסים את המקורות: מקור מתח הופך לחוט, ומקור זרם לנתק. מכניסים בהדק $${a}$ זרם של $1\\,\\mathrm A$, ואז המתח בין ההדקים שווה במספר ל${ac ? "עכבה" : "התנגדות"}.${b !== "0" ? ` עכשיו $${b}$ הוא האדמה.` : ""}`);
  const names2 = new Notes();
  const test = write(names2, off, [{ at: A, I: cx(1) }]);
  // the names go back to those of the circuit
  const back = (s?: string) => (b === "0" ? s : s?.replace(/V_([A-Z0])/g, (_, x: string) => `V_${swap(x)}`).replace(/(צומת \$)([A-Z0])/g, (_, h: string, x: string) => `${h}${swap(x)}`));
  for (const s of names2.steps) n.steps.push({ ...s, latex: back(s.latex), why: back(s.why), text: back(s.text) });
  const Zth = clean(test[A]);
  const again = solveWires(off, [{ at: A, I: cx(1) }]);
  ok = ok && !!again && near(again.V[A], Zth);
  if (Zth.re < 0) throw new Error("ההתנגדות יצאה שלילית");
  const [R, sym] = ac ? ["Z_{th}", "Z_L"] : ["R_{th}", "R_L"];
  n.say("ולכן", `${R}${eq(Zth, "Ω")}`);
  const In = abs(Zth) ? clean(div(Vth, Zth)) : null;
  if (In) {
    n.say("שקול נורטון: אותה התנגדות, וזרם הקצר", `I_N=\\frac{${th}}{${R}}${eq(In, "A")}`);
    // a short between the terminals, solved from the start
    const short = solveWires([...list, { from: a, to: b, Z: cx(0), E: cx(0), I: null, cut: false, branch: { from: a, to: b, items: [] } }]);
    ok = ok && !!short && near(short.I[list.length], In, 1e-6);
  }
  if (load !== null) {
    if (load <= 0) throw new Error("התנגדות העומס צריכה להיות חיובית");
    const I = clean(div(Vth, add(Zth, cx(load))));
    n.say(`מחברים עומס $${sym}=${pre(load, "Ω")}$`, `I=\\frac{${th}}{${R}+${sym}}${eq(I, "A")}`);
    if (!ac) n.say("ההספק בעומס", `P=I^2R_L=${amount(I.re)}^2\\cdot ${amount(load)}${isPre(I.re ** 2 * load, "W")}`.replace(/=(-[^^]*)\^2/, "=($1)^2"));
    else n.say("ההספק הממוצע בעומס, כשהפאזורים הם ערכי שיא", `P=\\tfrac12|I|^2R_L${isPre((abs(I) ** 2 * load) / 2, "W")}`);
    const loaded = solveWires([...list, { from: a, to: b, Z: cx(load), E: cx(0), I: null, cut: false, branch: { from: a, to: b, items: [] } }]);
    ok = ok && !!loaded && near(loaded.I[list.length], I, 1e-6);
  }
  if (Zth.re > 0 && abs(Vth)) {
    if (ac) n.say("הספק מרבי: עומס צמוד", `Z_L=Z_{th}^{*}=${rect(conj(Zth))}${unit("Ω")},\\qquad P_{\\max}=\\frac{|V_{th}|^2}{8R_{th}}${isPre(abs(Vth) ** 2 / (8 * Zth.re), "W")}`);
    else n.say("הספק מרבי מתקבל כש-$R_L=R_{th}$", `P_{\\max}=\\frac{V_{th}^2}{4R_{th}}${isPre(Vth.re ** 2 / (4 * Zth.re), "W")}`);
  }
  n.tell(`**תשובה:** $${th}=${phasor(Vth, "V")}$, $${R}=${rect(Zth)}${unit("Ω")}$${In ? `, $I_N${eqShort(In)}$` : ""}.`);
  return { question: `${where} מצא את שקול תוונן ואת שקול נורטון בין ההדקים $${a}$ ו-$${b}$${load === null ? "" : `, ואת הזרם בעומס של ${sayPre(load, "Ω")}`}.`, steps: n.steps, verified: ok, open: true, figure, V: exactly.V, I: exactly.I, Vth, Zth };
}
const eqZ = (z: Cx) => `${exact(z) ? "=" : "\\approx "}${rect(z)}${unit("Ω")}`;
const eqShort = (z: Cx) => (isReal(z) ? isPre(z.re, "A") : `\\approx ${phasor(z, "A")}`);
/** 5cos(100t+30°). */
export const wave = (z: Cx, w: number, u: string) => {
  const p = arg(z);
  return `${amount(abs(z))}\\cos\\left(${w === 1 ? "" : amount(w)}t${p ? `${p > 0 ? "+" : "-"}${amount(Math.abs(p))}^{\\circ}` : ""}\\right)${unit(u)}`;
};
const NAMES: Record<Item["kind"], string> = { R: "נגד", L: "סליל", C: "קבל", Z: "עכבה", V: "מקור מתח", I: "מקור זרם" };
const UNITS: Record<Item["kind"], string> = { R: "Ω", L: "H", C: "F", Z: "Ω", V: "V", I: "A" };
const itemTex = (i: Item) => `${NAMES[i.kind]} $${i.z ? `${rect(i.z)}${unit("Ω")}` : i.phase ? `${amount(i.value)}\\angle{${angle(source(i))}}${unit(UNITS[i.kind])}` : i.value < 0 ? of(i.value, UNITS[i.kind]) : pre(i.value, UNITS[i.kind])}$`;

const over = (top: string, R: number, sum = false) => (R === 1 ? (sum ? `(${top})` : top) : `\\frac{${top}}{${amount(R)}}`);
/** Two nodes and several branches between them, by the two laws of Kirchhoff. */
export function twoNodes(rows: readonly (readonly [number, number])[]): Answer & { U: number; I: number[] } {
  if (rows.length < 2) throw new Error("צריך לפחות שני ענפים");
  if (rows.some(([, R]) => R <= 0)) throw new Error("ההתנגדות של כל ענף צריכה להיות חיובית");
  if (rows.every(([e]) => !e)) throw new Error("צריך לפחות מקור אחד");
  const n = new Notes();
  const k = rows.map((_, i) => i + 1);
  n.tell("**בוחרים כיוון:** כל הזרמים זורמים כלפי מעלה, אל הצומת $A$. זרם שיצא שלילי זורם בעצם כלפי מטה.");
  n.say("חוק הצמתים ב-$A$", `${k.map((i) => `I_${i}`).join("+")}=0`);
  n.tell("**המתח** $U=V_A-V_B$ **משותף לכל הענפים.** בכל ענף: $U=\\varepsilon-IR$.");
  rows.forEach(([e, R], i) => n.say(`ענף ${i + 1}`, `U=${e ? amount(e) : ""}-${R === 1 ? "" : amount(R)}I_${i + 1}\\ \\Rightarrow\\ I_${i + 1}=${over(`${e ? amount(e) : ""}-U`, R)}`));
  const G = rows.reduce((s, [, R]) => s + 1 / R, 0);
  const U = rows.reduce((s, [e, R]) => s + e / R, 0) / G;
  n.say("מציבים בחוק הצמתים", `${rows.map(([e, R]) => over(`${e ? amount(e) : ""}-U`, R, true)).join("+")}=0`);
  n.say("ומכאן", `U${is(Math.abs(U) < 1e-12 ? 0 : U, "V")}`);
  const I = rows.map(([e, R]) => { const v = (e - U) / R; return Math.abs(v) < 1e-12 * (1 + Math.abs(U)) ? 0 : v; });
  I.forEach((v, i) => n.say(i ? "" : "הזרמים", `I_${i + 1}=${over(`${amount(rows[i][0])}-${br(U)}`, rows[i][1])}${is(v, "A")}`));
  const down = k.filter((i) => I[i - 1] < 0);
  if (down.length) n.tell(`${down.map((i) => `$I_${i}$`).join(", ")} ${down.length > 1 ? "שליליים" : "שלילי"}, ולכן הכיוון בפועל הוא כלפי מטה${down.some((i) => rows[i - 1][0] > 0) ? `. מקור בענף כזה **נטען**` : ""}.`);
  const heat = rows.reduce((s, [, R], i) => s + I[i] ** 2 * R, 0);
  const given = rows.reduce((s, [e], i) => s + e * I[i], 0);
  n.say("בדיקה: ההספק של המקורות שווה לחום בנגדים", `\\sum\\varepsilon I${isPre(given, "W")},\\qquad\\sum I^2R${isPre(heat, "W")}`);
  const branches: Branch[] = rows.map(([e, R]) => ({ from: "A", to: "0", items: [...(e ? [{ kind: "V" as const, value: e }] : []), { kind: "R" as const, value: R }] }));
  const s = solveWires(wires(branches, 0));
  return {
    question: `בין הצמתים $A$ ו-$B$ מחוברים במקביל ${rows.length} ענפים. ${rows.map(([e, R], i) => `ענף ${i + 1}: ${e ? `מקור של $${of(e, "V")}$ בטור עם ` : ""}נגד של $${of(R, "Ω")}$`).join(". ")}. ${rows.some(([e]) => e < 0) ? "מקור עם מינוס מחובר הפוך. " : ""}ההדק החיובי של המקורות פונה אל $A$. מצא את הזרם בכל ענף ואת המתח $V_{AB}$.`,
    steps: n.steps, verified: !!s && near(s.V.A, cx(U), 1) && I.every((v, i) => near(s.I[i], cx(-v), 1)), open: true, figure: netPicture(branches, undefined, { ground: "B" }), U, I,
  };
}
