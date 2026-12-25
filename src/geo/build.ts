import { H, W } from "../sim/types";
import { dist, distanceTo, isCircle, isLine, isPoint, meets, place, refs, remove, slide, type Obj, type Shapes, type V } from "./model";

/** The construction tools: what each of them has to be given, and what it adds. */
type Need = "p" | "l" | "c";
export interface BuildTool {
  id: string;
  title: string;
  hint: string;
  needs: Need[];
  /** `ids` come in the order of `needs`. */
  make: (ids: string[], add: (o: Bare) => string, doc: readonly Obj[]) => void;
}
type WithoutId<T> = T extends unknown ? Omit<T, "id"> : never;
type Bare = WithoutId<Obj>;

export const BUILD_TOOLS: BuildTool[] = [
  { id: "point", title: "נקודה", hint: "לחיצה מוסיפה נקודה: חופשית, על קו או מעגל, או בחיתוך של שניים", needs: ["p"], make: () => undefined },
  { id: "seg", title: "קטע", hint: "לוחצים על שתי נקודות", needs: ["p", "p"], make: ([a, b], add) => void add({ k: "seg", a, b }) },
  { id: "line", title: "ישר", hint: "לוחצים על שתי נקודות", needs: ["p", "p"], make: ([a, b], add) => void add({ k: "line", a, b }) },
  { id: "ray", title: "קרן", hint: "לוחצים על נקודת ההתחלה ועל עוד נקודה", needs: ["p", "p"], make: ([a, b], add) => void add({ k: "ray", a, b }) },
  { id: "circle", title: "מעגל", hint: "לוחצים על המרכז ועל נקודה שהמעגל עובר בה", needs: ["p", "p"], make: ([o, a], add) => void add({ k: "circle", o, a }) },
  { id: "mid", title: "אמצע", hint: "לוחצים על שתי נקודות", needs: ["p", "p"], make: ([a, b], add) => void add({ k: "mid", a, b }) },
  {
    id: "median", title: "תיכון", hint: "לוחצים על קדקוד ועל הצלע שמולו", needs: ["p", "l"],
    make: ([p, l], add, doc) => {
      const s = doc.find((o) => o.id === l)!;
      if (s.k !== "seg") throw new Error("תיכון יורד לקטע. צריך ללחוץ על צלע");
      const m = add({ k: "mid", a: s.a, b: s.b });
      add({ k: "seg", a: p, b: m });
      add({ k: "eq", a: s.a, b: m, i: 1 });
      add({ k: "eq", a: m, b: s.b, i: 1 });
    },
  },
  {
    id: "altitude", title: "גובה", hint: "לוחצים על נקודה ועל הקו שאליו יורד הגובה", needs: ["p", "l"],
    make: ([p, l], add, doc) => {
      const d = add({ k: "foot", p, l });
      add({ k: "seg", a: p, b: d });
      const end = doc.find((o) => o.id === l)!;
      if ("a" in end) add({ k: "right", a: p, b: d, c: end.a });
    },
  },
  { id: "bis", title: "חוצה זווית", hint: "לוחצים על שלוש נקודות, והקדקוד באמצע", needs: ["p", "p", "p"], make: ([a, b, c], add) => void add({ k: "bis", a, b, c }) },
  { id: "mediator", title: "אנך אמצעי", hint: "לוחצים על שתי נקודות", needs: ["p", "p"], make: ([a, b], add) => void add({ k: "mediator", a, b }) },
  { id: "perp", title: "אנך", hint: "לוחצים על נקודה ועל קו", needs: ["p", "l"], make: ([p, l], add) => void add({ k: "perp", p, l }) },
  { id: "par", title: "מקביל", hint: "לוחצים על נקודה ועל קו", needs: ["p", "l"], make: ([p, l], add) => void add({ k: "par", p, l }) },
  {
    id: "tan", title: "משיק", hint: "לוחצים על מעגל ועל נקודה. מנקודה חיצונית יוצאים שני משיקים", needs: ["p", "c"],
    make: ([p, c], add, doc) => {
      const [point, circle] = [doc.find((o) => o.id === p)!, doc.find((o) => o.id === c)!];
      const all = place(doc);
      const [at, round] = [all.get(p), all.get(c)];
      if (at?.t !== "p" || round?.t !== "c") return;
      const lies = refs(circle).includes(p) && !("o" in circle && circle.o === p);
      if (lies || (point.k === "on" && point.on === c)) add({ k: "tan", p, c });
      else if (dist(at.p, round.o) <= round.r) throw new Error("הנקודה בתוך המעגל, ולכן אין ממנה משיק");
      else for (const i of [0, 1]) add({ k: "seg", a: p, b: add({ k: "touch", p, c, i }) });
    },
  },
  { id: "circum", title: "מעגל חוסם", hint: "לוחצים על שלושה קדקודים", needs: ["p", "p", "p"], make: ([a, b, c], add) => { add({ k: "center", a, b, c }); add({ k: "circum", a, b, c }); } },
  { id: "incircle", title: "מעגל חסום", hint: "לוחצים על שלושה קדקודים", needs: ["p", "p", "p"], make: ([a, b, c], add) => { add({ k: "incenter", a, b, c }); add({ k: "incircle", a, b, c }); } },
  { id: "angle", title: "מדידת זווית", hint: "לוחצים על שלוש נקודות, והקדקוד באמצע", needs: ["p", "p", "p"], make: ([a, b, c], add) => void add({ k: "angle", a, b, c }) },
  { id: "len", title: "מדידת אורך", hint: "לוחצים על שתי נקודות", needs: ["p", "p"], make: ([a, b], add) => void add({ k: "len", a, b }) },
  { id: "area", title: "שטח משולש", hint: "לוחצים על שלושה קדקודים", needs: ["p", "p", "p"], make: ([a, b, c], add) => void add({ k: "area", a, b, c }) },
];
export const NAME = "name";
export const DELETE = "del";
export const buildTool = (id: string) => BUILD_TOOLS.find((t) => t.id === id);

const NEAR_POINT = 15;
const NEAR_LINE = 11;

/** The visible object that is closest to q. */
function nearest(doc: readonly Obj[], all: Shapes, q: V, fits: (o: Obj) => boolean, limit: number): string | null {
  let best: { id: string; d: number } | null = null;
  for (const o of doc) {
    const s = all.get(o.id);
    if (!s || o.hide || !fits(o)) continue;
    const d = distanceTo(s, q);
    if (d <= limit && (!best || d < best.d)) best = { id: o.id, d };
  }
  return best?.id ?? null;
}
export const pointNear = (doc: readonly Obj[], all: Shapes, q: V) => nearest(doc, all, q, isPoint, NEAR_POINT);
export const curveNear = (doc: readonly Obj[], all: Shapes, q: V) => nearest(doc, all, q, (o) => isLine(o) || isCircle(o), NEAR_LINE);

const nextId = (doc: readonly Obj[]) => `o${1 + Math.max(0, ...doc.map((o) => Number(o.id.slice(1)) || 0))}`;

/** The first capital letter that isn't taken; then A₁, B₁… */
export function freeName(doc: readonly Obj[]): string {
  const taken = new Set(doc.map((o) => o.n));
  for (const digit of ["", "₁", "₂", "₃", "₄"]) for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") if (!taken.has(c + digit)) return c + digit;
  return "";
}

export function adder(doc: Obj[]) {
  return (o: Bare): string => {
    const id = nextId(doc);
    doc.push({ id, ...o, ...(isPoint({ id, ...o } as Obj) && !o.n ? { n: freeName(doc) } : {}) } as Obj);
    return id;
  };
}

/** The point at q, added when there isn't one: in a crossing, on a line or a circle, or a free one. */
export function pointAt(doc: Obj[], q: V): string {
  const all = place(doc);
  const there = pointNear(doc, all, q);
  if (there) return there;
  const add = adder(doc);
  const close = doc.filter((o) => (isLine(o) || isCircle(o)) && !o.hide && all.has(o.id) && distanceTo(all.get(o.id)!, q) <= NEAR_POINT);
  for (let i = 0; i < close.length; i++) for (let j = i + 1; j < close.length; j++) {
    // meets() orders the points by the line, whichever comes first
    const at = meets(all.get(close[i].id)!, all.get(close[j].id)!).findIndex((p) => p && dist(p, q) <= NEAR_POINT);
    if (at >= 0) return add({ k: "meet", l: close[i].id, m: close[j].id, i: at });
  }
  const on = curveNear(doc, all, q);
  if (on) return add({ k: "on", on, t: slide(all.get(on)!, q) });
  return add({ k: "free", x: Math.round(q[0]), y: Math.round(q[1]) });
}

export interface Built {
  doc: Obj[];
  picked: string[];
  note?: string;
}

/** One press with a construction tool. */
export function press(tool: BuildTool, before: readonly Obj[], picked: readonly string[], q: V): Built {
  const doc = [...before];
  const all = place(doc);
  const kind = (id: string): Need => { const o = doc.find((x) => x.id === id)!; return isPoint(o) ? "p" : isCircle(o) ? "c" : "l"; };
  const left = [...tool.needs];
  for (const id of picked) left.splice(left.indexOf(kind(id)), 1);
  const curve = nearest(doc, all, q, (o) => (left.includes("l") && isLine(o)) || (left.includes("c") && isCircle(o)), NEAR_LINE);
  const got = left.includes("p") ? pointNear(doc, all, q) ?? curve ?? pointAt(doc, q) : curve;
  if (!got) return { doc, picked: [...picked], note: left[0] === "c" ? "כאן צריך ללחוץ על מעגל" : "כאן צריך ללחוץ על קו" };
  if (picked.includes(got)) return { doc, picked: [...picked] };
  const now = [...picked, got];
  if (now.length < tool.needs.length) return { doc, picked: now };
  // back to the order that make() expects
  const ids = tool.needs.reduce<string[]>((out, need) => [...out, now.find((id) => kind(id) === need && !out.includes(id))!], []);
  try {
    tool.make(ids, adder(doc), doc);
    return { doc, picked: [] };
  } catch (e) {
    return { doc: [...before], picked: [], note: (e as Error).message };
  }
}

/** Removes what is at q: a value, a point, or a line. */
export function erase(doc: readonly Obj[], q: V, anchors: ReadonlyMap<string, V>): Obj[] {
  const all = place(doc);
  const value = [...anchors].find(([, p]) => dist(p, q) <= NEAR_POINT)?.[0];
  const id = pointNear(doc, all, q) ?? value ?? curveNear(doc, all, q);
  return id ? remove(doc, id) : [...doc];
}

const inPicture = (v: number, max: number) => Math.min(max - 12, Math.max(12, Math.round(v)));
/** Moves a point that can be moved. */
export function move(doc: readonly Obj[], id: string, q: V): Obj[] {
  return doc.map((o) => {
    if (o.id !== id) return o;
    if (o.k === "free") return { ...o, x: inPicture(q[0], W), y: inPicture(q[1], H) };
    const s = o.k === "on" ? place(doc).get(o.on) : undefined;
    return s ? ({ ...o, t: slide(s, q) } as Obj) : o;
  });
}

/** An older construction, with the points where they are now: undoing a step doesn't move anything. */
export function restore(old: readonly Obj[], now: readonly Obj[]): Obj[] {
  const byId = new Map(now.map((o) => [o.id, o]));
  return old.map((o) => {
    const n = byId.get(o.id);
    if (o.k === "free" && n?.k === "free") return { ...o, x: n.x, y: n.y };
    return o.k === "on" && n?.k === "on" ? { ...o, t: n.t } : o;
  });
}

