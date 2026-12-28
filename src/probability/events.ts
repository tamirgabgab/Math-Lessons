import { exactly, equal, valueTex, wordTex } from "./branches";
import { add, formatFraction, formatProb, frac, parseProb, toNumber, type Fraction, type ProbValue } from "./fraction";

/** Events over two or three sets: from regions of a Venn diagram to the shortest way to write them, from what is typed to regions, and the calculation. Pure. */

export type Event = { op: "set"; i: number } | { op: "all" } | { op: "none" } | { op: "not"; of: Event } | { op: "and" | "or" | "minus"; a: Event; b: Event };
type Pair = Extract<Event, { b: Event }>;

const isPair = (e: Event): e is Pair => "b" in e;
/** The regions of an event, a bit for each. The number of a region says in which sets it is. */
export function regionsOf(e: Event, sets: number): number {
  const every = 2 ** (2 ** sets) - 1;
  if (e.op === "set") return Array.from({ length: 2 ** sets }, (_, r) => ((r >> e.i) & 1) << r).reduce((x, y) => x | y, 0);
  if (e.op === "all") return every;
  if (e.op === "none") return 0;
  if (e.op === "not") return every & ~regionsOf(e.of, sets);
  const [a, b] = [regionsOf(e.a, sets), regionsOf(e.b, sets)];
  return e.op === "and" ? a & b : e.op === "or" ? a | b : a & ~b;
}
const listOf = (bits: number) => Array.from({ length: 8 }, (_, r) => r).filter((r) => (bits >> r) & 1);
export const bitsOf = (regions: readonly number[]) => regions.reduce((bits, r) => bits | (1 << r), 0);

// ---------- the shortest way to write an event ----------

/** `order`: the sets as they are read, "021". Of two that are as short, the one in the order of the letters is taken. */
interface Known { e: Event; cost: number; order: string }
const tables = new Map<number, Known[]>();
/** The simplest event for every choice of regions, found once: short events are joined until nothing gets shorter. */
function simplest(sets: number): Known[] {
  const ready = tables.get(sets);
  if (ready) return ready;
  const every = 2 ** (2 ** sets) - 1;
  const best: Known[] = [];
  best[every] = { e: { op: "all" }, cost: 10, order: "9" };
  best[0] = { e: { op: "none" }, cost: 10, order: "9" };
  for (let i = 0; i < sets; i++) best[regionsOf({ op: "set", i }, sets)] = { e: { op: "set", i }, cost: 20, order: String(i) };
  let better = true;
  const offer = (bits: number, cost: number, order: string, make: () => Event) => {
    const old = best[bits];
    if (old && (old.cost < cost || (old.cost === cost && old.order <= order))) return;
    best[bits] = { e: make(), cost, order };
    better = true;
  };
  // parentheses, and a line over a whole event inside another one, make it longer to read
  const inside = (e: Event, op: Pair["op"]) => (isPair(e) ? (e.op === op ? 0 : 10) : e.op === "not" && isPair(e.of) ? 15 : 0);
  while (better) {
    better = false;
    const all = Object.entries(best).map(([bits, known]) => ({ bits: Number(bits), ...known }));
    for (const x of all) {
      if (x.e.op !== "not") offer(every & ~x.bits, x.cost + (isPair(x.e) ? 19 : 10), x.order, () => ({ op: "not", of: x.e }));
      for (const y of all) {
        if (x.order > y.order || x === y) continue;
        for (const op of ["and", "or"] as const)
          offer(op === "and" ? x.bits & y.bits : x.bits | y.bits, x.cost + y.cost + 10 + inside(x.e, op) + inside(y.e, op), x.order + y.order, () => ({ op, a: x.e, b: y.e }));
      }
    }
  }
  tables.set(sets, best);
  return best;
}
export const eventOf = (bits: number, sets: number): Event => simplest(sets)[bits].e;
/** Inside the condition: A, and not A∩B, when B is given. */
export function eventInside(bits: number, given: number, sets: number): Event {
  return simplest(sets).filter((_, all) => (all & given) === bits).reduce((x, y) => (y.cost < x.cost ? y : x)).e;
}

const SIGNS = { and: "\\cap ", or: "\\cup ", minus: "\\setminus " };
export function eventTex(e: Event, names: readonly string[]): string {
  if (e.op === "set") return wordTex(names[e.i]);
  if (e.op === "all") return "\\Omega ";
  if (e.op === "none") return "\\emptyset ";
  if (e.op === "not") return `\\overline{${eventTex(e.of, names)}}`;
  const side = (x: Event) => (isPair(x) && (x.op !== e.op || e.op === "minus") ? `\\left(${eventTex(x, names)}\\right)` : eventTex(x, names));
  return `${side(e.a)}${SIGNS[e.op]}${side(e.b)}`;
}

// ---------- what is typed ----------

/** (A∪B)', A∩B', A\B. ∩ and \ come before ∪. Throws a message for the teacher. */
export function readEvent(typed: string, names: readonly string[]): Event {
  // Ā is A'
  const text = typed.normalize("NFD").replace(/[\u0304\u0305]/g, "'").replace(/[\u200e\u200f\u2066-\u2069\s]/g, "");
  const known = names.map((name, i) => ({ name: name.normalize("NFD").replace(/[\u0304\u0305]/g, "'").replace(/\s/g, ""), i })).sort((a, b) => b.name.length - a.name.length);
  let k = 0;
  const wrong = () => new Error(k < text.length ? `לא ברור מה כתוב ב-"${text.slice(k)}". כותבים למשל A∪B או (A∩B)'` : "הביטוי לא גמור");
  const atom = (): Event => {
    let e: Event;
    const rest = text.slice(k);
    const set = known.find((n) => rest.startsWith(n.name)) ?? known.find((n) => rest.toLowerCase().startsWith(n.name.toLowerCase()));
    if (set) {
      k += set.name.length;
      e = { op: "set", i: set.i };
    } else if (/^[Ω∅]/.test(rest)) {
      k++;
      e = { op: rest[0] === "Ω" ? "all" : "none" };
    } else if (rest[0] === "(") {
      k++;
      e = union();
      if (text[k++] !== ")") throw new Error("חסר סוגר");
    } else throw wrong();
    while (/['’′]/.test(text[k] ?? "")) {
      k++;
      e = { op: "not", of: e };
    }
    return e;
  };
  const meet = (): Event => {
    let e = atom();
    while (/[∩\\]/.test(text[k] ?? "")) e = { op: text[k++] === "∩" ? "and" : "minus", a: e, b: atom() };
    return e;
  };
  const union = (): Event => {
    let e = meet();
    while (text[k] === "∪") {
      k++;
      e = { op: "or", a: e, b: meet() };
    }
    return e;
  };
  const e = union();
  if (k < text.length) throw wrong();
  return e;
}

// ---------- the calculation ----------

const flat = (e: Event, op: Pair["op"]): Event[] => (isPair(e) && e.op === op ? [...flat(e.a, op), ...flat(e.b, op)] : [e]);
interface Part { sign: 1 | -1; e: Event | "one" }
/** P(A∪B)=P(A)+P(B)-P(A∩B), P(A∩B̄)=P(A)-P(A∩B) and P(Ā)=1-P(A). null when the regions are simply added. */
function formulaOf(e: Event, sets: number): Part[] | null {
  const bits = (x: Event) => regionsOf(x, sets);
  const both = (...list: Event[]) => list.map(bits).reduce((x, y) => x & y);
  const plus = (x: Event): Part => ({ sign: 1, e: x });
  const minus = (x: number): Part => ({ sign: -1, e: eventOf(x, sets) });
  const without = (rest: Event, out: Event) => { const common = both(rest, out); return common && common !== bits(rest) ? [plus(rest), minus(common)] : null; };
  if (e.op === "not") return e.of.op === "all" || e.of.op === "none" ? null : [{ sign: 1, e: "one" }, { sign: -1, e: e.of }];
  if (e.op === "minus") return without(e.a, e.b);
  if (e.op === "and") {
    const parts = flat(e, "and");
    const out = parts.filter((x) => x.op === "not");
    const rest = parts.filter((x) => x.op !== "not");
    return out.length === 1 && rest.length ? without(rest.reduce((a, b) => ({ op: "and", a, b })), (out[0] as Extract<Event, { op: "not" }>).of) : null;
  }
  if (e.op !== "or") return null;
  const parts = flat(e, "or");
  const pairs = parts.flatMap((x, i) => parts.slice(i + 1).map((y) => both(x, y)));
  if (parts.length > 3 || parts.some((x, i) => !bits(x) || parts.some((y, j) => i !== j && both(x, y) === bits(x)))) return null;
  if (pairs.every((p) => !p)) return parts.map(plus);
  if (parts.length === 2) return [...parts.map(plus), minus(pairs[0])];
  const all = both(...parts);
  return pairs.every(Boolean) && all ? [...parts.map(plus), ...pairs.map(minus), { sign: 1, e: eventOf(all, sets) }] : null;
}

export interface Venn {
  names: string[];
  /** What is written in each region, by its number. */
  values: string[];
  /** There is a frame around the circles, so something can be outside. */
  framed: boolean;
}
type Style = "fraction" | "decimal";

/** The numbers of the regions. Counts are divided by the total. null: nothing is written in the diagram. */
function numbersOf({ values, framed }: Venn) {
  const list = values.map(parseProb);
  if (list.every((v) => v.kind === "empty")) return null;
  const number = (v: ProbValue) => (v.kind === "number" ? v.value : null);
  const counts = list.every((v) => v.kind !== "number" || v.value.d === 1) && list.some((v) => v.kind === "number" && toNumber(v.value) > 1);
  const inner = list.slice(1).map(number);
  const sum = inner.every((v) => v) ? inner.reduce<Fraction>((x, y) => add(x, y!), frac(0)) : null;
  if (list[0].kind === "empty") {
    if (counts && framed) throw new Error("כדי לחלק בסך הכול צריך גם את המספר שמחוץ לעיגולים. כותבים אותו בתוך המלבן.");
    const outside = counts ? frac(0) : sum && add(frac(1), frac(-sum.n, sum.d));
    if (outside && outside.n < 0) throw new Error(`סכום ההסתברויות בדיאגרמה הוא ${formatFraction(sum!, "decimal")}, יותר מ-1. כדאי לבדוק את המספרים.`);
    if (outside) list[0] = { kind: "number", value: outside, style: list.every((v) => v.kind !== "number" || v.style === "fraction") ? "fraction" : "decimal" };
  }
  const outside = number(list[0]);
  const total = sum && outside && add(sum, outside);
  if (!counts && total && Math.abs(toNumber(total) - 1) > 0.02) throw new Error(`סכום ההסתברויות בדיאגרמה הוא ${formatFraction(total, "decimal")}, ולא 1. כדאי לבדוק את המספרים.`);
  if (counts && !total) throw new Error("כדי לחלק בסך הכול צריך מספר בכל אזור. באזור ריק כותבים 0.");
  return { list, total: counts ? total : null };
}

interface Asked { bits: number; /** As it was typed. */ typed?: Event | null }
/** P(A∪B)=P(A)+P(B)-P(A∩B)=0.5+0.4-0.2=0.7, and with a condition P(A|B)=P(A∩B)/P(B). Throws a message for the teacher. */
export function vennTex(venn: Venn, asked: Asked, given: Asked | null): string {
  const sets = venn.names.length;
  const known = numbersOf(venn);
  // what is outside of the circles has no place to click on without a frame, but it counts in an event that was typed
  const all = given ? (given.typed ? regionsOf(given.typed, sets) : given.bits) : -1;
  const bits = asked.typed ? regionsOf(asked.typed, sets) & all : asked.bits;
  const P = (e: Event) => `P(${eventTex(e, venn.names).trim()})`;
  /** The regions one by one, without dividing by the total. */
  const amounts = (bits: number) => listOf(bits).map((r) => {
    const v = known!.list[r];
    if (v.kind === "empty") throw new Error("באחד האזורים שסומנו אין מספר. כותבים אותו בדיאגרמה, ואז לוחצים שוב.");
    return v;
  });
  const total = known?.total;
  const sum = (bits: number) => {
    const list = amounts(bits);
    const value = list.every((v) => v.kind === "number") ? list.reduce((x, v) => add(x, (v as { value: Fraction }).value), frac(0)) : null;
    const style: Style = total || (list.length && list.every((v) => v.kind === "number" && v.style === "fraction")) ? "fraction" : "decimal";
    return { list, value, style };
  };
  const written = (v: Fraction, style: Style) => (total ? `\\frac{${formatFraction(v, "decimal")}}{${formatFraction(total, "decimal")}}` : valueTex(exactly(v, style)));
  const added = (bits: number) => sum(bits).list.map((v) => (v.kind === "number" ? written(v.value, v.style) : valueTex(formatProb(v)))).join("+") || "0";
  const end = (v: Fraction, style: Style, before: string) => { const text = formatFraction(v, style); return before.endsWith(`=${valueTex(text)}`) ? before : `${before}${equal(v, text)}${valueTex(text)}`; };
  const over = (v: Fraction) => (total ? frac(v.n * total.d, v.d * total.n) : v);

  if (given) {
    const [top, bottom] = [eventOf(bits, sets), given.typed ?? eventOf(all, sets)];
    const start = `P(${eventTex(asked.typed ?? eventInside(bits, all, sets), venn.names)}\\mid ${eventTex(bottom, venn.names)})=\\frac{${P(top)}}{${P(bottom)}}`;
    if (!known) return start;
    const [x, y] = [sum(bits), sum(all)];
    const plain = (s: typeof x) => s.list.map((v) => (total && v.kind === "number" ? formatFraction(v.value, "decimal") : valueTex(formatProb(v)))).join("+") || "0";
    const first = `${start}=\\frac{${plain(x)}}{${plain(y)}}`;
    if (!x.value || !y.value) return first;
    if (!y.value.n) throw new Error("ההסתברות של התנאי היא 0, ולכן אי אפשר לחלק בה.");
    const text = (s: typeof x) => (total ? formatFraction(s.value!, "decimal") : valueTex(exactly(s.value!, s.style)));
    const middle = `=\\frac{${text(x)}}{${text(y)}}`;
    return end(frac(x.value.n * y.value.d, x.value.d * y.value.n), x.style === "fraction" && y.style === "fraction" ? "fraction" : "decimal", first.endsWith(middle) ? first : first + middle);
  }

  const e = asked.typed ?? eventOf(bits, sets);
  const empty = (of: number) => Boolean(known) && listOf(of).some((r) => known!.list[r].kind === "empty");
  const formula = formulaOf(e, sets);
  // 0.3 in a region is enough for it, also when the regions of a formula aren't known
  const parts = formula && !empty(bits) && formula.some((p) => p.e !== "one" && empty(regionsOf(p.e, sets))) ? null : formula;
  const join = (write: (e: Part["e"]) => string) => parts!.map(({ sign, e }, i) => `${sign < 0 ? "-" : i ? "+" : ""}${write(e)}`).join("");
  const start = `${P(e)}${parts ? `=${join((x) => (x === "one" ? "1" : P(x)))}` : ""}`;
  if (!known) return start;
  const own = parts?.map((p) => (p.e === "one" ? null : sum(regionsOf(p.e, sets))));
  if (parts && own!.every((s) => !s || s.value)) {
    const style: Style = own!.every((s) => !s || s.style === "fraction") ? "fraction" : "decimal";
    const value = parts.reduce((x, { sign }, i) => { const v = own![i] ? over(own![i]!.value!) : frac(1); return add(x, frac(sign * v.n, v.d)); }, frac(0));
    return end(value, style, `${start}=${join((x) => (x === "one" ? "1" : written(sum(regionsOf(x, sets)).value!, style)))}`);
  }
  // with a letter, only 1-P(A) is needed when the outside isn't written
  if (e.op === "not" && known.list[0].kind === "empty") return `${start}=1-\\left(${added(regionsOf(e.of, sets))}\\right)`;
  const { value, style } = sum(bits);
  const line = `${start}=${added(bits)}`;
  return value ? end(over(value), style, line) : line;
}
