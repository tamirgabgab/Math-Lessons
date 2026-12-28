import { abs, add, cx, polar, sub, type Cx } from "../electricity/complex";
import { solveWires, type Wire } from "../electricity/nodal";
import { KINDS, nodesOf, omegaOf, same, valueOf, type Circuit, type Kind, type Part, type Spot } from "./circuit";
import { plainName } from "../math/names";

/** The currents and the voltages of a circuit that was drawn, and the text that the tool "מעגלי חשמל בצעדים" reads. Pure. */

/** From a to b. null when the voltage can't be known, between two circuits that aren't connected. */
export interface Reading { V: Cx | null; I: Cx }
export interface Readings { ac: boolean; of: ReadonlyMap<number, Reading> }

export const isClosed = (p: Part) => p.kind === "S" && !p.open;
const isSource = (kind: Kind) => kind === "V" || kind === "E" || kind === "I";
export const isAc = (circuit: Circuit) => circuit.parts.some((p) => p.kind === "E");

/** Goes up and down with the frequency of the circuit. In a circuit with an alternating source, a source of current is alternating too. */
export const alternates = (circuit: Circuit, p: Part) => p.kind === "E" || (p.kind === "I" && isAc(circuit));

/** The numbers of the circuit. Throws a message for the teacher about what is missing. `alone`: it may have no source, when a capacitor is full at the start. `mixed`: a battery may stand beside an alternating source. */
export function numbersOf(circuit: Circuit, alone = false, mixed = false): { w: number; value: (p: Part) => number; phase: (p: Part) => number } {
  const ac = isAc(circuit);
  if (!alone && !circuit.parts.some((p) => isSource(p.kind))) throw new Error("אין מקור במעגל. מוסיפים סוללה או מקור זרם");
  if (ac && !mixed && circuit.parts.some((p) => p.kind === "V")) throw new Error("יש במעגל גם סוללה וגם מקור חילופין. פותרים מעגל עם סוג אחד של מקורות");
  const values = new Map<number, number>();
  for (const p of circuit.parts) {
    if (!KINDS[p.kind].unit) continue;
    const v = valueOf(p);
    const name = plainName(p.name) || KINDS[p.kind].title;
    if (v === null) throw new Error(p.value.trim() ? `הערך של ${name} הוא לא מספר` : `חסר ערך ל-${name}`);
    if (v <= 0 && !isSource(p.kind)) throw new Error(`הערך של ${name} צריך להיות חיובי`);
    values.set(p.id, v);
  }
  const w = ac ? omegaOf(circuit.w) : 0;
  if (w === null) throw new Error("כותבים את התדירות של המעגל: 314 (ω), או 50Hz");
  const phaseOf = (p: Part) => {
    if (!ac || !isSource(p.kind)) return 0;
    const phase = Number((p.phase || "0").replace(/[°\s]/g, "").replace(",", ".").replace("−", "-"));
    if (!Number.isFinite(phase)) throw new Error(`המופע של ${plainName(p.name)} הוא לא מספר`);
    return phase;
  };
  return { w, value: (p) => values.get(p.id)!, phase: phaseOf };
}

export interface Edge { from: string; to: string; Z: Cx; E: Cx; I: Cx | null }
/** Solves every connected part of a network by itself. `ground` is the node that is zero, where it is. */
export function solveAll(edges: readonly Edge[], ground: string): { V: Map<string, Cx>; I: Cx[]; island: Map<string, string> } | null {
  const island = new Map<string, string>();
  for (const e of edges) for (const x of [e.from, e.to]) island.set(x, x);
  for (const e of edges) { const [p, q] = [island.get(e.from)!, island.get(e.to)!]; if (p !== q) for (const [x, i] of island) if (i === q) island.set(x, p); }
  const V = new Map<string, Cx>();
  const I: Cx[] = edges.map(() => cx(0));
  for (const id of new Set(island.values())) {
    const zero = island.get(ground) === id ? ground : id;
    const mine = edges.flatMap((e, i) => (island.get(e.from) === id && e.from !== e.to ? [{ e, i }] : []));
    const name = (x: string) => (x === zero ? "0" : x);
    const solved = solveWires(mine.map(({ e }) => ({ ...e, from: name(e.from), to: name(e.to), cut: false }) as Wire));
    if (!solved) return null;
    for (const [x, i] of island) if (i === id) V.set(x, solved.V[name(x)] ?? cx(0));
    mine.forEach(({ i }, k) => { I[i] = solved.I[k]; });
  }
  return { V, I, island };
}

export const NONE = "למעגל אין פתרון. בודקים אם יש קצר (מקור מתח שמחובר בחוט לעצמו, או שתי סוללות שונות במקביל), או מקור זרם שהמעגל שלו פתוח";
/** Every current and every voltage. In direct current a capacitor is full and an inductor is a wire. `only`: what one kind of sources does, when the others are zero. Throws a message for the teacher. */
export function readings(circuit: Circuit, only?: "dc" | "ac"): Readings {
  const { w: omega, value, phase } = numbersOf(circuit, false, !!only);
  const w = only === "dc" ? 0 : omega;
  const source = (p: Part) => (only && (only === "ac") !== alternates(circuit, p) ? cx(0) : polar(value(p), phase(p)));
  const at = nodesOf(circuit.parts, isClosed);
  const live = circuit.parts.filter((p) => p.kind !== "W" && p.kind !== "S" && p.kind !== "U");
  const caps = w ? [] : live.filter((p) => p.kind === "C");
  const active = live.filter((p) => !caps.includes(p));
  const zero = cx(0);
  const edges = active.map((p): Edge => {
    const Z = p.kind === "R" || p.kind === "B" ? cx(value(p)) : p.kind === "L" ? cx(0, w * value(p)) : p.kind === "C" ? cx(0, -1 / (w * value(p))) : zero;
    return { from: at(p.a), to: at(p.b), Z, E: p.kind === "V" || p.kind === "E" ? source(p) : zero, I: p.kind === "I" ? source(p) : null };
  });
  if (edges.some((e) => e.from === e.to && abs(e.E))) throw new Error(NONE);
  const first = active.find((p) => isSource(p.kind))!;
  const main = solveAll(edges, at(first.b));
  if (!main) throw new Error(NONE);
  // the parts of the circuit that only capacitors connect: the charge that goes into each of them is zero
  const most = Math.max(...caps.map(value));
  const V = (x: string) => main.V.get(x) ?? zero;
  const islandOf = (x: string) => main.island.get(x) ?? x;
  const bridges = caps.map((p): Edge => { const [f, t] = [at(p.a), at(p.b)]; return { from: islandOf(f), to: islandOf(t), Z: cx(most / value(p)), E: sub(V(t), V(f)), I: null }; });
  const lift = solveAll(bridges.filter((b) => b.from !== b.to), islandOf(at(first.b)));
  if (!lift) throw new Error(NONE);
  const height = (x: string) => add(V(x), lift.V.get(islandOf(x)) ?? zero);
  const whole = (x: string) => lift.island.get(islandOf(x)) ?? islandOf(x);
  const between = (p: Part) => { const [f, t] = [at(p.a), at(p.b)]; return f === t ? zero : whole(f) === whole(t) ? sub(height(f), height(t)) : null; };
  // through a wire and a switch the current isn't one number that can be read, unless there is a meter
  return { ac: w > 0, of: new Map([...active.map((p, i): [number, Reading] => [p.id, { V: between(p), I: main.I[i] }]), ...circuit.parts.filter((p) => caps.includes(p) || p.kind === "U" || (p.kind === "S" && p.open)).map((p): [number, Reading] => [p.id, { V: between(p), I: zero }])]) };
}

// ---------- to the tool that solves in steps ----------

export interface Chain { from: string; to: string; items: { part: Part; sign: 1 | -1 }[] }
const turned = (c: Chain): Chain => ({ from: c.to, to: c.from, items: [...c.items].reverse().map((i) => ({ ...i, sign: i.sign === 1 ? -1 : 1 })) });
/** The parts that current can go through, without what hangs on one end. A meter of current is a wire here, and when there is no current (`still`) a resistor is one too. */
export function chainsOf(circuit: Circuit, still: boolean): { chains: Chain[]; at: (s: Spot) => string } {
  const at = nodesOf(circuit.parts, (p) => isClosed(p) || p.kind === "A" || (still && "RBL".includes(p.kind)));
  let chains = circuit.parts.filter((p) => !"WSAU".includes(p.kind)).map((p): Chain => ({ from: at(p.a), to: at(p.b), items: [{ part: p, sign: 1 }] })).filter((c) => c.from !== c.to);
  const ends = (x: string) => chains.filter((c) => c.from === x || c.to === x).length;
  for (let before = -1; before !== chains.length; ) {
    before = chains.length;
    chains = chains.filter((c) => ends(c.from) > 1 && ends(c.to) > 1);
  }
  return { chains, at };
}

const text = (p: Part, value: number, sign: 1 | -1, phase: number) => `${short(isSource(p.kind) ? sign * value : value)}${{ V: "V", E: "V", I: "A", C: "F", L: "H" }[p.kind as string] ?? ""}${phase ? `<${phase}` : ""}`;
/** 2200 → 2.2k, in a way that the tool can read. */
export function short(v: number): string {
  const size = Math.abs(v);
  const [k, letter] = ([[1e6, "M"], [1e3, "k"], [1, ""], [1e-3, "m"], [1e-6, "u"], [1e-9, "n"], [1e-12, "p"]] as const).find(([k]) => size >= k * (1 - 1e-12)) ?? [1, ""];
  return `${Number((v / k).toPrecision(10))}${letter}`;
}

/** Resistors and lamps with one battery, in series and in parallel: 4+(6||3). null for another kind of circuit. */
export function network(chains: readonly Chain[], value: (p: Part) => number, only: readonly Kind[]): { expr: string; emf: number } | null {
  const sources = chains.filter((c) => isSource(c.items[0].part.kind));
  if (sources.length !== 1 || sources[0].items[0].part.kind !== "V" || chains.some((c) => c !== sources[0] && !only.includes(c.items[0].part.kind))) return null;
  const { from: top, to: low } = sources[0];
  const emf = Math.abs(value(sources[0].items[0].part));
  if (!emf) return null;
  let edges = chains.filter((c) => c !== sources[0]).map((c) => ({ from: c.from, to: c.to, expr: short(value(c.items[0].part)), op: "" }));
  if (edges.length > 9) return null;
  /** A sum is in brackets inside a parallel, and the other way. */
  const inner = (e: { expr: string; op: string }, op: string) => (e.op && e.op !== op ? `(${e.expr})` : e.expr);
  for (let busy = true; busy; ) {
    busy = false;
    for (let i = 0; i < edges.length && !busy; i++) for (let j = i + 1; j < edges.length && !busy; j++) {
      const [e, g] = [edges[i], edges[j]];
      const mates = [e.from, e.to].filter((x) => x === g.from || x === g.to);
      const meet = mates.length === 1 && mates[0] !== top && mates[0] !== low && edges.filter((x) => x.from === mates[0] || x.to === mates[0]).length === 2;
      if (mates.length !== 2 && !meet) continue;
      const op = meet ? "+" : "||";
      const far = (x: typeof e) => (x.from === mates[0] ? x.to : x.from);
      const next = { from: meet ? far(e) : e.from, to: meet ? far(g) : e.to, expr: `${inner(e, op)}${op}${inner(g, op)}`, op };
      edges = edges.flatMap((x, k) => (k === i ? [next] : k === j ? [] : [x]));
      busy = true;
    }
  }
  const [one] = edges;
  return edges.length === 1 && [top, low].includes(one.from) && [top, low].includes(one.to) ? { expr: one.expr, emf } : null;
}

export interface Steps {
  subject: string;
  task: string;
  values: Record<string, Record<string, string>>;
  /** Where the letters of the nodes are on the drawing. */
  letters: [string, Spot][];
}
/** The circuit as the tool of circuits reads it. A simple one goes to series and parallel, and any other to the voltages of the nodes. */
export function stepsOf(circuit: Circuit): Steps {
  const { w, value, phase } = numbersOf(circuit);
  const still = !w && circuit.parts.some((p) => p.kind === "C") && [...readings(circuit).of.values()].every((r) => abs(r.I) < 1e-12);
  const { chains: all, at } = chainsOf(circuit, still);
  const first = all.find((c) => isSource(c.items[0].part.kind));
  if (!first) throw new Error("אין מעגל סגור עם מקור, ולכן אין זרם");
  const ground = first.to;
  let chains = all;
  const flows = (c: Chain) => c.items.some((i) => i.part.kind === "I");
  // two parts that follow each other are one branch
  for (let busy = true; busy; ) {
    busy = false;
    for (const x of new Set(chains.flatMap((c) => [c.from, c.to]))) {
      const mine = chains.filter((c) => c.from === x || c.to === x);
      if (x === ground || mine.length !== 2 || (flows(mine[0]) && flows(mine[1]))) continue;
      const [p, q] = [mine[0].to === x ? mine[0] : turned(mine[0]), mine[1].from === x ? mine[1] : turned(mine[1])];
      if (p.from === q.to) continue;
      chains = chains.flatMap((c) => (c === mine[0] ? [{ from: p.from, to: q.to, items: [...p.items, ...q.items] }] : c === mine[1] ? [] : [c]));
      busy = true;
      break;
    }
  }
  const reach = (list: readonly Chain[]) => {
    const out = new Set([ground]);
    for (let size = 0; size !== out.size; ) { size = out.size; for (const c of list) if (out.has(c.from) || out.has(c.to)) out.add(c.from).add(c.to); }
    return out;
  };
  const reached = reach(chains);
  if (chains.some((c) => !reached.has(c.from))) throw new Error("יש על הרשת שני מעגלים נפרדים. בצעדים פותרים כל אחד בציור משלו");
  // the letters go from left to right, as they are read
  const spots = circuit.parts.flatMap((p) => [p.a, p.b]);
  const ends = (s: Spot) => spots.filter((q) => same(q, s)).length;
  const place = (x: string) => spots.filter((s) => at(s) === x).sort((p, q) => ends(q) - ends(p) || p[1] - q[1] || p[0] - q[0])[0];
  const names = [...reached].filter((x) => x !== ground).map((x) => ({ x, spot: place(x) })).sort((p, q) => p.spot[0] - q.spot[0] || p.spot[1] - q.spot[1]);
  if (names.length > 26) throw new Error("יותר מדי צמתים בשביל פתרון בצעדים");
  const letter = new Map([[ground, "0"], ...names.map(({ x }, i): [string, string] => [x, String.fromCharCode(65 + i)])]);
  // a branch starts at a letter, as it's written by hand
  const branch = (c: Chain) => { const b = letter.get(c.from) === "0" ? turned(c) : c; return `${letter.get(b.from)}-${letter.get(b.to)}: ${b.items.map(({ part, sign }) => text(part, value(part), sign, phase(part))).join(", ")}`; };
  const net = chains.map(branch).join("; ");
  const letters: Steps["letters"] = [...letter].map(([x, name]) => [name, place(x)]);
  if (w) return { subject: "ac", task: "acnodal", values: { acnodal: { net, w: short(w), a: "", b: "", load: "" } }, letters };
  const nodal = { nodal: { net } };
  const plain = network(all, value, ["R", "B"]);
  if (plain) return { subject: "dc", task: "net", values: { ...nodal, net: { expr: plain.expr, emf: short(plain.emf), r: "0" } }, letters: [] };
  const caps = network(all, value, ["C"]);
  if (caps) return { subject: "capacitor", task: "caps", values: { ...nodal, caps: { expr: caps.expr, V: short(caps.emf) } }, letters: [] };
  if (reach(chains.filter((c) => c.items.every((i) => i.part.kind !== "C"))).size < reached.size) throw new Error("יש כאן צומת שרק קבלים מחוברים אליו, ומעגל כזה לא נפתר בצעדים. הכפתור ״פתור״ מראה את המתחים");
  return { subject: "nodes", task: "nodal", values: nodal, letters };
}
