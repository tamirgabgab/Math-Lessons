import { evaluate, num, type Expr } from "../investigate/expr";
import { plainName } from "../math/names";
import { clock as spoken, COLUMNS, complete, eachSlot, HEADERS, LETTERS, readRelation, solveProblem, valuesAt, type Column, type Problem } from "../words/model";
import { TEMPLATES } from "../words/templates";
import { pickExample, type Example } from "./examples";
import { run, slider } from "./mechanics";
import { axes, clipped, exactly, niceStep, planeOf, plain, rounded, type Box } from "./plane";
import { circle, dot, INK, line, ltr, raised, rect, text, type P } from "./svg";
import type { Control, Fact, Sim } from "./types";

/** A motion problem of the tool "בעיות מילוליות" that runs: the road, and the graph of the place by the time. Instead of the solution x can be guessed. */
type State = {
  /** The problem as JSON, as it came from the tool. */
  problem: string;
  /** The numbers of the problem after they were changed here, in the order of `numbersOf`. Empty: as they came. */
  data: string;
  /** Empty: by what is given in the table. */
  leave: string;
  guess: boolean; x: number; y: number;
  graph: boolean; t: number;
};
type Values = Record<Column, number>;

const COLORS = [INK.blue, INK.red, INK.green, INK.purple];
const UNITS: Record<string, string> = { v: "קמ״ש", t: "שעות", s: "ק״מ" };
const MOTIONS = TEMPLATES.filter((t) => t.subject === "motion");
const asText = ({ subject, rows, relations, x, y, drawing }: Problem) => JSON.stringify({ subject, rows, relations, x, y, drawing });

// ---------- the numbers of the problem ----------

/** 2:30 or 20, and not the numbers of s1, x_{2} and x^2. */
const NUMBER = /\d+:[0-5]\d|(?<![\^_a-zA-Z\d.]|[\^_]\{)\d+(?:\.\d+)?/g;
const valueOf = (raw: string) => { const [h, m] = raw.split(":").map(Number); return m === undefined ? h : h + m / 60; };
const like = (raw: string, v: number) => { const m = Math.round(v * 60); return raw.includes(":") ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}` : String(Number(v.toFixed(3))); };
/** Every text of the problem that may have numbers and letters in it. */
const textsOf = (p: Problem) => [...p.rows.flatMap((r) => COLUMNS.map((c) => r[c])), ...p.relations];
/** The numbers as they are written. 0 isn't one of them: s1-s2=0 has nothing to change. */
const numbersIn = (raw: string) => [...raw.matchAll(NUMBER)].map(([n]) => n).filter(valueOf);

/** What came from the tool. Something else, from an old file, is the first example. */
function original(s: State): Problem {
  try {
    const p = JSON.parse(s.problem) as Problem;
    if (Array.isArray(p.rows) && p.rows.length && Array.isArray(p.relations) && p.rows.every((r) => COLUMNS.every((c) => typeof r[c] === "string"))) return p;
  } catch {
    // not a problem at all
  }
  return MOTIONS[0];
}
export const numbersOf = (p: Problem) => textsOf(p).flatMap(numbersIn).map(valueOf);
export function problemOf(s: State): Problem {
  const p = original(s);
  const data = s.data.split(";").map(Number);
  if (data.length !== numbersOf(p).length || !s.data || !data.every((v) => v > 0)) return p;
  let i = 0;
  const f = (raw: string) => raw.replace(NUMBER, (n) => (valueOf(n) ? like(n, data[i++]) : n));
  return { ...p, rows: p.rows.map((r) => ({ ...r, rate: f(r.rate), time: f(r.time), amount: f(r.amount) })), relations: p.relations.map(f) };
}

// ---------- the motion ----------

interface Answer { values: Values[] | null; unknowns: Record<string, number>; why: string }
function solved(p: Problem): Answer {
  try {
    const { values, unknowns = {} } = solveProblem(p);
    return { values, unknowns, why: values ? "" : "עם הנתונים האלה אין פתרון שמתאים לבעיה. אפשר לנסות ניחוש, ולראות למה." };
  } catch (e) {
    return { values: null, unknowns: {}, why: (e as Error).message };
  }
}
const answers = new Map<string, Answer>();
function answerOf(p: Problem): Answer {
  const key = asText(p);
  let answer = answers.get(key);
  if (!answer) {
    // every step of a slider is another problem
    if (answers.size > 60) answers.clear();
    answers.set(key, (answer = solved(p)));
  }
  return answer;
}
const lettersIn = (p: Problem) => (["x", "y"] as const).filter((l) => textsOf(p).some((raw) => raw.includes(l)));

const oneBody = (p: Problem) => p.drawing === "back" || p.drawing === "chain";
/** Who leaves when: two times that are given in the table are of a pursuit or of a meeting, and two distances of a race. */
const leaves = (s: State, p: Problem) => s.leave || (p.rows.slice(0, 2).every((r) => r.time.trim()) ? "end" : "start");

/** One way of a body, with a constant velocity. `row` is its line in the table. */
interface Trip { row: number; from: number; to: number; start: number; end: number }
/** `whole`: the road between the two that come toward each other. */
function tripsOf(p: Problem, values: readonly Values[], leave: string, whole: number): Trip[] {
  if (oneBody(p)) {
    let [place, now] = [0, 0];
    return values.map((v, row) => {
      const [from, start] = [place, now];
      place += p.drawing === "back" && row % 2 ? -v.amount : v.amount;
      now += v.time;
      return { row, from, to: place, start, end: now };
    });
  }
  // what is under two bodies in the table is another case of the same problem
  const own = p.drawing === "same" ? values : values.slice(0, 2);
  const last = Math.max(...own.map((v) => v.time));
  return own.map((v, row) => {
    const start = leave === "end" ? last - v.time : 0;
    const [from, way] = p.drawing === "toward" && row ? [whole, -1] : [0, 1];
    return { row, from, to: from + way * v.amount, start, end: start + v.time };
  });
}
const placeAt = (w: Trip, t: number) => w.from + (w.to - w.from) * Math.min(1, Math.max(0, (t - w.start) / (w.end - w.start)));
const endOf = (trips: readonly Trip[]) => Math.max(...trips.map((w) => w.end));
/** Where the first two are at the same place, after both have left. null for one body, and for different roads. */
function meetingOf(p: Problem, [a, b]: readonly Trip[]): { time: number; place: number } | null {
  if (oneBody(p) || p.drawing === "corner" || !b) return null;
  const speed = (w: Trip) => (w.to - w.from) / (w.end - w.start);
  const both = speed(a) - speed(b);
  if (Math.abs(both) < 1e-12) return null;
  const time = (b.from - speed(b) * b.start - (a.from - speed(a) * a.start)) / both;
  return time > Math.max(a.start, b.start) + 1e-9 && time <= Math.min(a.end, b.end) + 1e-9 ? { time, place: placeAt(a, time) } : null;
}

// ---------- the condition ----------

interface Condition { said: string; left: number; right: number; /** The right side is only a number. */ given: boolean; unit: string }
const pretty = (raw: string) => raw.replace(/([vts])_?\{?(\d)\}?/gi, (_, l: string, d: string) => plainName(l.toLowerCase() + d)).replace(/\^\{?(\d)\}?/g, (_, d: string) => raised(Number(d))).replace(/\*/g, "·").replace(/\s*([=+−-])\s*/g, " $1 ").trim();
function conditionsOf(p: Problem, values: readonly Values[], unknowns: Record<string, number>): Condition[] {
  const at = (e: Expr) => evaluate(eachSlot(p, e, (i, c) => num(values[i][c])), unknowns);
  const own = p.relations.filter((r) => r.trim()).map((raw): Condition => {
    const { L, R } = readRelation(raw, p);
    const kinds = [...new Set([...raw.toLowerCase().matchAll(/([vts])_?\{?\d/g)].map((m) => m[1]))];
    return { said: pretty(raw), left: at(L), right: at(R), given: !/[a-z]/i.test(raw.split("=")[1]), unit: kinds.length === 1 && !raw.includes("^") ? UNITS[kinds[0]] : "" };
  });
  // a full row is an equation of its own
  const rows = p.rows.flatMap((r, i): Condition[] => (COLUMNS.every((c) => r[c].trim()) ? [{ said: pretty(`v${i + 1}*t${i + 1}=${r.amount}`), left: values[i].rate * values[i].time, right: values[i].amount, given: !/[a-z]/i.test(r.amount), unit: UNITS.s }] : []));
  return [...own, ...rows];
}
const holds = (c: Condition) => Math.abs(c.left - c.right) <= 1e-6 * (1 + Math.abs(c.left) + Math.abs(c.right));
function verdict(c: Condition): string {
  if (holds(c)) return "✓ מתקיים";
  const by = `${plain(Math.abs(c.left - c.right), 2)}${c.unit ? ` ${c.unit}` : ""}`;
  return c.given ? `יוצא ${ltr(plain(c.left, 2))}, ${c.left < c.right ? "חסרים" : "עודף של"} ${by}` : `${ltr(plain(c.left, 2))} מול ${ltr(plain(c.right, 2))}, הפרש של ${by}`;
}

// ---------- the guess ----------

/** 1, 2 or 5 times a power of ten, with room above the value. */
const roomFor = (v: number) => niceStep(1.6 * v, 1);
/** The end of the slider of a letter. It comes from the problem as it was, so that it moves with the numbers only when the answer has to fit in it. */
const rangeOf = (s: State, l: string) => Math.max(roomFor(answerOf(original(s)).unknowns[l] || 60), roomFor(answerOf(problemOf(s)).unknowns[l] || 1));
const guessOf = (s: State, l: "x" | "y") => s[l] || rangeOf(s, l) / 5;
const isTime = (p: Problem, l: string) => p.rows.some((r) => r.time.trim() === l);
const hours = (v: number) => spoken(v) ?? (Math.abs(v - 1) < 1e-9 ? "שעה" : Math.abs(v - 2) < 1e-9 ? "שעתיים" : `${rounded(v, 2)} שעות`);
const valueText = (p: Problem, l: string, v: number) => (isTime(p, l) && spoken(v) ? `${exactly(v)} (${spoken(v)})` : exactly(v));

/** Everything that the picture and the controls need. */
function look(s: State) {
  const p = problemOf(s);
  const answer = answerOf(p);
  const letters = lettersIn(p);
  const guessed = s.guess && letters.length > 0;
  const unknowns = guessed ? Object.fromEntries(letters.map((l) => [l, guessOf(s, l)])) : answer.unknowns;
  const values = guessed ? valuesAt(complete(p), unknowns) : answer.values;
  const bad = values?.findIndex((v) => !COLUMNS.every((c) => v[c] > 1e-9 && Number.isFinite(v[c]))) ?? -1;
  const leave = leaves(s, p);
  const two = (v: readonly Values[]) => v[0].amount + (v[1]?.amount ?? 0);
  const whole = answer.values ? two(answer.values) : values ? two(values) : 1;
  const right = answer.values && tripsOf(p, answer.values, leave, whole);
  const trips = values && bad < 0 ? tripsOf(p, values, leave, whole) : null;
  return { p, answer, letters, guessed, unknowns, values, bad, leave, trips, right };
}

function factsOf(p: Problem, { unknowns, values }: Answer, trips: readonly Trip[] | null): Fact[] {
  if (!values || !trips) return [];
  const facts: Fact[] = Object.entries(unknowns).map(([l, v]) => ({ id: l, label: `${l}: ${p[l as "x" | "y"].trim() || "הנעלם"}`, value: valueText(p, l, v) }));
  const end = endOf(trips);
  const km = (v: number) => `${exactly(v, 2)} ק״מ`;
  if (oneBody(p)) return [...facts, { id: "time", label: "הזמן של כל הדרך", value: hours(end) }, { id: "place", label: "כל הדרך", value: km(values.reduce((a, v) => a + v.amount, 0)) }];
  if (p.drawing === "corner") return [...facts, { id: "place", label: "המרחק ביניהם בסוף", value: km(Math.hypot(trips[0].to, trips[1]?.to ?? 0)) }];
  const meet = meetingOf(p, trips);
  if (!meet) return [...facts, ...trips.map((w) => ({ id: `time${w.row}`, label: `מתי סיים: ${p.rows[w.row].name}`, value: `אחרי ${hours(w.end)}` }))];
  return [...facts, { id: "time", label: "הפגישה, אחרי היציאה הראשונה", value: hours(meet.time) }, { id: "place", label: `מקום הפגישה, מהיציאה של ${p.rows[0].name}`, value: km(meet.place) }];
}

// ---------- the picture ----------

const ROAD = { left: 34, right: 606 };
/** `all`: everything that has to fit, so that the road doesn't change its scale with the guess. */
function road(p: Problem, trips: readonly Trip[], all: readonly Trip[], ends: readonly [number, number], T: number, rowText: (i: number) => string): string {
  const X = (v: number) => ROAD.left + ((v - ends[0]) / (ends[1] - ends[0])) * (ROAD.right - ROAD.left);
  const way = (w: Trip, at: (v: number) => P) => {
    const color = COLORS[w.row];
    const now = at(placeAt(w, T));
    return line(at(w.from), at(w.to), { color: INK.soft, width: 2 }) + line(at(w.from), now, { color, width: 5 }) + circle(at(w.from), 4, { color, fill: "#ffffff", width: 2 }) + (oneBody(p) && (T < w.start || (T >= w.end && w !== trips[trips.length - 1])) ? "" : dot(now, color, 9));
  };
  if (p.drawing === "corner") {
    const k = Math.min(...all.map((w) => (w.row ? 250 : 108) / w.to));
    const at = [(v: number): P => [60, 130 - k * v], (v: number): P => [60 + k * v, 130]];
    return trips.map((w) => way(w, at[w.row])).join("") + (trips[1] && T > 0 ? line(at[0](placeAt(trips[0], T)), at[1](placeAt(trips[1], T)), { color: INK.orange, dashed: true }) : "") + trips.map((w) => text(470, 26 + 24 * w.row, rowText(w.row), { size: 15, color: COLORS[w.row] })).join("");
  }
  if (p.drawing === "toward")
    return line([ROAD.left, 84], [ROAD.right, 84], { color: INK.soft, width: 2 }) + trips.map((w) => way(w, (v) => [X(v), 84]) + text(w.row ? ROAD.right : ROAD.left, 34, rowText(w.row), { size: 15, color: COLORS[w.row], anchor: w.row ? "end" : "start" })).join("");
  const gap = trips.length > 3 ? 32 : 42;
  return trips.map((w) => way(w, (v) => [X(v), 36 + gap * w.row]) + text(ROAD.left, 18 + gap * w.row, rowText(w.row), { size: 14, color: COLORS[w.row], anchor: "start" })).join("");
}

const START = { data: "", leave: "", guess: false, x: 0, y: 0, t: 0 };
/** A problem as the state of the simulation, from the tool and from the cards. */
export const stateOf = (p: Problem) => ({ ...START, problem: asText(p) });
export const motionCard = (id: string) => stateOf(MOTIONS.find((t) => t.id === id)!);
const EXAMPLES: Example<State>[] = MOTIONS.map((t) => ({ title: t.title, state: stateOf(t) }));
/** Where the graph is. It goes down with what is written above it. */
const boxAt = (lines: number): Box => { const y = 148 + 20 * lines; return { x: 66, y, w: 546, h: 352 - y }; };

/** What is written between the road and the graph. */
function said({ p, letters, guessed, unknowns, values, bad }: ReturnType<typeof look>): { text: string; color: string }[] {
  const names = letters.filter((l) => p[l].trim()).map((l) => ({ text: `${ltr(guessed ? `${l} = ${plain(unknowns[l])}` : l)}: ${p[l].trim()}`, color: INK.line }));
  const rows = values ?? p.rows.map(() => ({ rate: 1, time: 1, amount: 1 }));
  return [...names, ...conditionsOf(p, rows, unknowns).map((c) => (guessed && bad < 0 ? { text: `${ltr(c.said)}: ${verdict(c)}`, color: holds(c) ? INK.green : INK.orange } : { text: ltr(c.said), color: INK.line }))];
}

export const wordMotion: Sim<State> = {
  id: "word-motion",
  title: "בעיית תנועה",
  about: "בעיית תנועה שרצה על הכביש, עם גרף של המקום לפי הזמן. אפשר לנחש את x ולראות כמה חסר עד שהתנאי מתקיים",
  play: "מריץ את הנסיעה",
  initial: { ...(EXAMPLES[0].state as State), graph: false },
  draw(s, shown) {
    const now = look(s);
    const { p, answer, guessed, values, bad, trips, right } = now;
    const lines = said(now);
    const box = boxAt(lines.length);
    const facts = factsOf(p, answer, right);
    const note = bad >= 0 ? `עם הניחוש הזה יש ל"${p.rows[bad].name}" מהירות, זמן או דרך שלא חיוביים.` : !answer.values ? answer.why : undefined;
    const words = lines.map((l, i) => text(320, 142 + 20 * i + 8, l.text, { size: 15, color: l.color, bold: l.color === INK.green })).join("");
    const cover = s.graph ? "" : rect(box.x, box.y, box.w, box.h, { color: INK.soft, fill: "#f1f3f5", width: 1.5, dashed: true }) + text(box.x + box.w / 2, box.y + box.h / 2, "לחיצה מציגה את הגרף של המקום לפי הזמן", { size: 16, color: INK.soft });
    if (!trips) return { svg: words + cover, handles: [], facts, note };
    // the guess and the answer share the axes, so that the picture doesn't move with x
    const all = [...trips, ...(right ?? [])];
    const places = all.flatMap((w) => [w.from, w.to]);
    const [low, high, last] = [Math.min(0, ...places), Math.max(...places), endOf(all)];
    const T = s.t * endOf(trips);
    const known = guessed || Object.keys(answer.unknowns).every((l) => shown(l));
    const rowText = (i: number) => {
      const r = p.rows[i];
      return `${r.name}: ${ltr(COLUMNS.flatMap((c) => (known || r[c].trim() ? [`${LETTERS.motion[c]} = ${known ? plain(values![i][c], 2) : r[c].trim()}`] : [])).join(", "))}`;
    };
    const plane = planeOf(0, last * 1.06, low, low + (high - low) * 1.1, box);
    const at = (t: number, v: number): P => [plane.X(t), plane.Y(v)];
    const meet = !guessed && shown("time") && shown("place") ? meetingOf(p, trips) : null;
    const graph = s.graph ? [
      axes(plane, 4),
      clipped(trips.map((w) => {
        const color = COLORS[w.row];
        return (w.start > 0 && !oneBody(p) ? line(at(0, w.from), at(w.start, w.from), { color, dashed: true }) : "") + line(at(w.start, w.from), at(w.end, w.to), { color, width: 3 });
      }).join("") + (meet ? line(at(meet.time, low), at(meet.time, meet.place), { color: INK.green, dashed: true }) + line(at(0, meet.place), at(meet.time, meet.place), { color: INK.green, dashed: true }) : ""), { ...box, y: box.y - 4, h: box.h + 8 }),
      line([plane.X(T), box.y], [plane.X(T), box.y + box.h], { color: INK.orange, width: 1.5 }),
      ...trips.filter((w) => !oneBody(p) || (T >= w.start && T <= w.end)).map((w) => dot(at(T, placeAt(w, T)), COLORS[w.row], 5)),
      meet ? dot(at(meet.time, meet.place), INK.green, 6) : "",
      text(box.x + 8, box.y + 4, "s (km)", { size: 13, color: INK.soft, anchor: "start" }), text(box.x + box.w, box.y + box.h - 10, "t (h)", { size: 13, color: INK.soft, anchor: "end" }),
    ].join("") : cover;
    const time = guessed || shown("time") || shown("time0") ? text(320, 112 + (p.drawing === "toward" ? 6 : 12), `אחרי ${hours(T)}`, { size: 14, color: INK.orange }) : "";
    return { svg: road(p, trips, all, [low, high], T, rowText) + (p.rows.length < 3 && p.drawing !== "corner" && T > 0 ? time : "") + words + graph, handles: [], facts, note };
  },
  controls(s) {
    const { p, letters, guessed, leave, trips, values } = look(s);
    const first = original(s);
    const [was, now] = [numbersOf(first), numbersOf(p)];
    const labels = [...p.rows.flatMap((r) => COLUMNS.map((c) => `${r.name}: ${HEADERS.motion[c]}`)), ...p.relations.map((_, k) => (p.relations.length > 1 ? `משוואה ${k + 1}` : "המשוואה"))];
    let i = 0;
    const data = textsOf(first).flatMap((raw, k) => numbersIn(raw).map((n): Control<State> => {
      const at = i++;
      const max = roomFor(was[at]);
      const step = n.includes(":") ? 1 / 12 : max / 100;
      return { kind: "slider", label: labels[k], value: now[at], text: ltr(pretty(textsOf(p)[k])), min: step, max, step, set: (v) => ({ ...s, data: now.map((old, j) => (j === at ? Number(v.toFixed(4)) : old)).join(";") }) };
    }));
    const guess = (l: "x" | "y"): Control<State> => {
      const max = rangeOf(s, l);
      const answer = answerOf(p).unknowns[l];
      // the answer itself may be between two steps of the slider
      const set = (v: number) => ({ ...s, [l]: Math.abs(v - answer) <= max / 200 ? answer : Number(v.toFixed(4)) });
      return { kind: "slider", label: `הניחוש של ${l}`, value: guessOf(s, l), text: valueText(p, l, guessOf(s, l)), min: max / 100, max, step: max / 100, set };
    };
    const differ = trips && !oneBody(p) && trips.length > 1 && Math.abs(values![0].time - values![1].time) > 1e-9;
    return [
      pickExample(s, EXAMPLES, ["problem", "data"], "הבעיה שלי"),
      ...(letters.length ? [{ kind: "check" as const, label: "ניחוש", value: s.guess, set: (on: boolean) => ({ ...s, guess: on, t: on ? 1 : 0 }) }] : []),
      ...(guessed ? letters.map(guess) : []),
      { kind: "check", label: "גרף", value: s.graph, set: (graph) => ({ ...s, graph }) },
      ...(differ ? [{ kind: "choice" as const, label: "מתי יצאו", value: leave, options: [["start", "יצאו יחד"], ["end", "הגיעו יחד"]] as const, set: (v: string) => ({ ...s, leave: v }) }] : []),
      ...data,
      { ...slider(s, "t", "חלק מהנסיעה", 0, 1, 0.005), text: `${Math.round(s.t * 100)}%` } as Control<State>,
    ];
  },
  press(s, x, y) {
    const b = boxAt(said(look(s)).length);
    return !s.graph && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h ? { ...s, graph: true } : null;
  },
  drag: (s) => s,
  ...run<State>(() => 6),
};
