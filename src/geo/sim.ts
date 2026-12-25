import { nice } from "../draw/nice";
import { rounded } from "../sim/plane";
import { arc, circle, dot, INK, line, poly, text } from "../sim/svg";
import { H, W, type Control, type Fact, type Sim } from "../sim/types";
import { BUILD_TOOLS, buildTool, DELETE, erase, move, NAME, pointNear, press, restore } from "./build";
import { along, degrees, dist, isMeasure, norm, place, readDoc, type Obj, type Shape, type Shapes, type V } from "./model";
import { buildDynamic } from "./templates";

/** `doc` is the construction. `past` holds the ones before it, a line each, for undoing steps. */
type State = { doc: string; past: string; build: boolean; tool: string; picked: string; note: string; run: string; phase: number };

const STEPS = 12;
const COLORS = [INK.red, INK.blue, INK.green, INK.orange, INK.purple];
const picks = (s: State) => s.picked.split(",").filter(Boolean);
const mid = (a: V, b: V): V => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const at = (o: V, r: number, deg: number): V => [o[0] + r * Math.cos((deg * Math.PI) / 180), o[1] - r * Math.sin((deg * Math.PI) / 180)];
const pt = (all: Shapes, id: string): V | null => { const s = all.get(id); return s?.t === "p" ? s.p : null; };
/** Angle between two directions, 0 to 180. */
const between = (a: number, b: number) => Math.min(norm(a - b), norm(b - a));

/** Where a point's name goes: away from every line and circle that passes through it. */
function nameSide(p: V, all: Shapes, doc: readonly Obj[]): number {
  const busy: number[] = [];
  const pulls: number[] = [];
  for (const o of doc) {
    const s = all.get(o.id);
    if (!s || o.hide) continue;
    if (s.t === "l") {
      const t = along(s, p);
      const foot: V = [s.p[0] + t * s.d[0], s.p[1] + t * s.d[1]];
      const slack = 2 / Math.hypot(...s.d);
      if (dist(foot, p) > 2 || t < s.from - slack || t > s.to + slack) continue;
      const deg = degrees([0, 0], s.d);
      if (t < s.to - slack) busy.push(deg);
      if (t > s.from + slack) busy.push(norm(deg + 180));
    } else if (s.t === "c" && Math.abs(dist(s.o, p) - s.r) < 2) {
      const out = degrees(s.o, p);
      busy.push(norm(out + 90), norm(out - 90));
      pulls.push(out);
    }
  }
  let best = { deg: 90, score: -Infinity };
  for (let deg = 0; deg < 360; deg += 15) {
    const room = Math.min(90, ...busy.map((b) => between(b, deg)));
    // outside a circle rather than inside it, and above rather than below when nothing else decides
    const score = room - pulls.reduce((sum, out) => sum + between(out, deg) / 6, 0) - between(90, deg) / 60;
    if (score > best.score) best = { deg, score };
  }
  return best.deg;
}

const nameOf = (doc: readonly Obj[], id: string) => doc.find((o) => o.id === id)?.n || "•";
function label(o: Obj, doc: readonly Obj[]): string {
  const n = (id: string) => nameOf(doc, id);
  if (o.n) return o.n;
  switch (o.k) {
    case "angle": return `∠${n(o.a)}${n(o.b)}${n(o.c)}`;
    case "arc": return `הזווית המרכזית ${n(o.a)}${n(o.o)}${n(o.c)}`;
    case "len": return `${n(o.a)}${n(o.b)}`;
    case "area": return `שטח ${n(o.a)}${n(o.b)}${n(o.c)}`;
    case "ratio": return `${n(o.a)}${n(o.b)} : ${n(o.c)}${n(o.d)}`;
    case "mul": return o.a === o.c && o.b === o.d ? `${n(o.a)}${n(o.b)}²` : `${n(o.a)}${n(o.b)} · ${n(o.c)}${n(o.d)}`;
    case "add": return [o.a, o.b, o.c].flatMap((id) => (id ? [label(doc.find((x) => x.id === id)!, doc)] : [])).join(" + ");
    default: return "";
  }
}

const isAngle = (o: Obj, doc: readonly Obj[]): boolean => o.k === "angle" || o.k === "arc" || (o.k === "add" && isAngle(doc.find((x) => x.id === o.a)!, doc));
function valueOf(o: Obj, v: number, doc: readonly Obj[]): string {
  if (isAngle(o, doc)) return `${rounded(v, 1)}°`;
  if (o.k === "ratio") { const r = nice(v); return r.exact && !/[√π]/.test(r.text) && !/\/\d{2}/.test(r.text) ? r.text : rounded(v, 3); }
  return rounded(v, 2);
}

/** Where the value of a measure is written on the picture. */
export function anchors(doc: readonly Obj[], all: Shapes): Map<string, V> {
  const out = new Map<string, V>();
  const used = new Map<string, number>();
  for (const o of doc) {
    if (!all.has(o.id)) continue;
    if (o.k === "angle" || o.k === "arc") {
      const vertex = o.k === "angle" ? o.b : o.o;
      const n = used.get(vertex) ?? 0;
      used.set(vertex, n + 1);
      const { from, sweep } = angleSpan(o, all)!;
      out.set(o.id, at(pt(all, vertex)!, angleRadius(o, doc) + (sweep < 45 ? 40 : 21), from + sweep / 2));
    } else if (o.k === "len") {
      const [a, b] = [pt(all, o.a)!, pt(all, o.b)!];
      const m = mid(a, b);
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const s = Math.hypot(dx, dy) || 1;
      out.set(o.id, [m[0] + (dy / s) * 17, m[1] - (dx / s) * 17]);
    } else if (o.k === "area") {
      const ps = [o.a, o.b, o.c].map((id) => pt(all, id)!);
      // off the centre, where medians and other points tend to be
      out.set(o.id, [0, 1].map((i) => 0.3 * ps[0][i] + 0.5 * ps[1][i] + 0.2 * ps[2][i]) as V);
    }
  }
  return out;
}

/** Angles with the same vertex get arcs of different sizes. */
function angleRadius(o: Obj, doc: readonly Obj[]): number {
  const vertex = (x: Obj) => (x.k === "angle" ? x.b : x.k === "arc" ? x.o : null);
  const index = doc.filter((x) => vertex(x) !== null && vertex(x) === vertex(o)).indexOf(o);
  return 26 + (index % 4) * 7;
}

function angleSpan(o: Obj, all: Shapes): { from: number; sweep: number } | null {
  if (o.k !== "angle" && o.k !== "arc") return null;
  const v = pt(all, o.k === "angle" ? o.b : o.o)!;
  const [a, c] = [degrees(v, pt(all, o.a)!), degrees(v, pt(all, o.c)!)];
  const sweep = norm(c - a);
  const m = all.get(o.id);
  const size = m?.t === "m" ? m.v : 0;
  return Math.abs(sweep - size) < 1e-6 ? { from: a, sweep } : { from: c, sweep: norm(a - c) };
}

function corner(v: V, a: V, b: V, color: string, size = 13): string {
  const u = (p: V): V => { const d = dist(v, p) || 1; return [((p[0] - v[0]) / d) * size, ((p[1] - v[1]) / d) * size]; };
  const [x, y] = [u(a), u(b)];
  return poly([[v[0] + x[0], v[1] + x[1]], [v[0] + x[0] + y[0], v[1] + x[1] + y[1]], [v[0] + y[0], v[1] + y[1]]], { color, width: 1.8 });
}

function drawLine(o: Obj, s: Extract<Shape, { t: "l" }>, color: string): string {
  const size = Math.hypot(...s.d);
  const point = (t: number): V => [s.p[0] + t * s.d[0], s.p[1] + t * s.d[1]];
  return line(point(Math.max(s.from, -3000 / size)), point(Math.min(s.to, 3000 / size)), { color, width: o.aux ? 1.6 : 2.4, dashed: o.aux });
}

/** The part of a side's extension that reaches a point outside it, such as the foot of an altitude. */
function extension(o: Obj, all: Shapes): string {
  if (o.k !== "foot" && o.k !== "on") return "";
  const [p, l] = [pt(all, o.id), all.get(o.k === "foot" ? o.l : o.on)];
  if (!p || l?.t !== "l") return "";
  const t = along(l, p);
  const end = t < l.from ? l.from : t > l.to ? l.to : null;
  return end === null ? "" : line([l.p[0] + end * l.d[0], l.p[1] + end * l.d[1]], p, { color: INK.soft, width: 1.6, dashed: true });
}

function draw(s: State, shown: (fact: string) => boolean) {
  const doc = readDoc(s.doc);
  const all = place(doc);
  const picked = new Set(picks(s));
  const seen = doc.filter((o) => all.has(o.id) && !o.hide);
  const labels = anchors(doc, all);
  const facts: Fact[] = [];
  const [areas, curves, marks, dots, names]: string[][] = [[], [], [], [], []];
  let angle = 0;
  let area = 0;
  for (const o of doc) {
    if (o.hide || !isMeasure(o)) continue;
    const m = all.get(o.id);
    facts.push({ id: o.id, label: label(o, doc), value: m?.t === "m" ? valueOf(o, m.v, doc) : "לא קיים כאן" });
  }
  for (const o of seen) {
    const shape = all.get(o.id)!;
    const color = picked.has(o.id) ? INK.orange : o.aux ? INK.soft : INK.line;
    if (shape.t === "l") curves.push(drawLine(o, shape, color));
    else if (shape.t === "c") curves.push(circle(shape.o, shape.r, { color, width: o.aux ? 1.6 : 2.4, dashed: o.aux }));
    else if (shape.t === "p") {
      curves.push(extension(o, all));
      if (o.k !== "free" && o.k !== "on") dots.push(dot(shape.p, picked.has(o.id) ? INK.orange : INK.line, 4));
      if (picked.has(o.id)) dots.push(circle(shape.p, 13, { color: INK.orange, width: 2.5 }));
      if (o.n) { const q = at(shape.p, 21, nameSide(shape.p, all, doc)); names.push(text(q[0], q[1], o.n, { size: 20, bold: true })); }
    } else if (o.k === "right") marks.push(corner(pt(all, o.b)!, pt(all, o.a)!, pt(all, o.c)!, INK.soft));
    else if (o.k === "eq") {
      const [a, b] = [pt(all, o.a)!, pt(all, o.b)!];
      const [m, d] = [mid(a, b), dist(a, b)];
      const [u, v]: V[] = [[(b[0] - a[0]) / d, (b[1] - a[1]) / d], [(a[1] - b[1]) / d, (b[0] - a[0]) / d]];
      for (let i = 0; i < o.i; i++) {
        const c: V = [m[0] + u[0] * (i - (o.i - 1) / 2) * 6, m[1] + u[1] * (i - (o.i - 1) / 2) * 6];
        marks.push(line([c[0] - v[0] * 7, c[1] - v[1] * 7], [c[0] + v[0] * 7, c[1] + v[1] * 7], { color: INK.soft, width: 2 }));
      }
    } else if (o.k === "angle" || o.k === "arc") {
      const ink = COLORS[angle++ % COLORS.length];
      const v = pt(all, o.k === "angle" ? o.b : o.o)!;
      const { from, sweep } = angleSpan(o, all)!;
      const r = angleRadius(o, doc);
      // the little square gives a right angle away, so it waits for the value
      marks.push(shown(o.id) && Math.abs(sweep - 90) < 0.05 ? corner(v, at(v, 50, from), at(v, 50, from + 90), ink, 15) : arc(v, r, from, sweep, { color: ink, fill: ink, opacity: 0.16, width: 2 }, true));
      const q = labels.get(o.id)!;
      if (shown(o.id)) names.push(text(q[0], q[1], valueOf(o, sweep, doc).replace("≈ ", ""), { size: 15, color: ink }));
    } else if (o.k === "area") {
      areas.push(poly([o.a, o.b, o.c].map((id) => pt(all, id)!), { color: "none", fill: COLORS[(1 + area++) % COLORS.length], opacity: 0.12 }, true));
      const q = labels.get(o.id)!;
      if (shown(o.id) && shape.t === "m") names.push(text(q[0], q[1], valueOf(o, shape.v, doc).replace("≈ ", ""), { size: 15, color: INK.soft }));
    } else if (o.k === "len" && shown(o.id) && shape.t === "m") {
      const q = labels.get(o.id)!;
      names.push(text(q[0], q[1], valueOf(o, shape.v, doc).replace("≈ ", ""), { size: 15, color: INK.purple }));
    }
  }
  const missing = doc.some((o) => !o.hide && !all.has(o.id));
  const tool = s.build ? buildTool(s.tool) : undefined;
  return {
    // a line has no end, so it is cut at the edge of the picture
    svg: `<svg x="0" y="0" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${[...areas, ...curves, ...marks, ...dots, ...names].join("")}</svg>`,
    handles: s.build && s.tool !== "move" ? [] : seen.flatMap((o) => {
      const p = o.k === "free" || o.k === "on" ? pt(all, o.id) : null;
      return p ? [{ id: o.id, label: o.n ? `הנקודה ${o.n}` : "נקודה שקובעת את גודל המעגל", x: p[0], y: p[1], color: o.k === "free" ? INK.blue : INK.orange }] : [];
    }),
    facts,
    ...(s.note ? { note: s.note } : missing ? { note: "חלק מהסרטוט לא קיים במצב הזה, למשל נקודת חיתוך של קווים שלא נחתכים. גרירה מחזירה אותו." } : {}),
    ...(s.build
      ? { hint: tool ? `${tool.title}: ${tool.hint}${picks(s).length ? ` (נבחרו ${picks(s).length} מתוך ${tool.needs.length})` : ""}` : s.tool === DELETE ? "לחיצה על נקודה, קו או ערך מוחקת אותם ואת מה שנבנה מהם" : s.tool === NAME ? "לוחצים על נקודה וכותבים לה שם" : "כחול: נקודה חופשית. כתום: נקודה שנעה על קו או מעגל" }
      : doc.length === 0 ? { hint: "הלוח ריק. סימון של \"בנייה חופשית\" פותח את הכלים" } : {}),
  };
}

/** Saves the construction as a step that can be undone. */
const step = (s: State, doc: readonly Obj[], rest: Partial<State> = {}): State => {
  const next = JSON.stringify(doc);
  return { ...s, ...rest, doc: next, past: next === s.doc ? s.past : [...s.past.split("\n").filter(Boolean), s.doc].slice(-STEPS).join("\n") };
};
const choose = (s: State, tool: string): State => ({ ...s, tool, picked: "", note: "" });

/** The point that "play" moves: the last one that was dragged, or one that runs along a line or a circle. */
function runner(s: State, doc: readonly Obj[]): Obj | undefined {
  const movable = doc.filter((o) => !o.hide && (o.k === "free" || o.k === "on"));
  return movable.find((o) => o.id === s.run) ?? movable.find((o) => o.k === "on") ?? movable.find((o) => o.n) ?? movable[0];
}

export const geo: Sim<State> = {
  id: "geo",
  title: "גאומטריה דינמית",
  about: "גוררים נקודות, והתיכונים, הגבהים, המעגלים והמידות מתעדכנים",
  play: "מזיז את הנקודה האחרונה שגררת",
  initial: { doc: JSON.stringify(buildDynamic("triangle")), past: "", build: false, tool: "move", picked: "", note: "", run: "", phase: 0 },
  draw,
  controls(s): Control<State>[] {
    const doc = readDoc(s.doc);
    const chosen = s.tool === NAME ? doc.find((o) => o.id === picks(s)[0]) : undefined;
    return [
      { kind: "check", label: "בנייה חופשית", value: s.build, set: (build) => ({ ...choose(s, "move"), build }) },
      ...(s.build
        ? [
            { kind: "tools", label: "כלי הבנייה", value: s.tool, options: [["move", "גרירה"], ...BUILD_TOOLS.map((t) => [t.id, t.title] as const), [NAME, "שם לנקודה"], [DELETE, "מחיקה"]], set: (tool) => choose(s, tool) } as Control<State>,
            ...(chosen ? [{ kind: "text", label: "שם הנקודה", value: chosen.n ?? "", set: (n) => ({ ...s, doc: JSON.stringify(doc.map((o) => (o.id === chosen.id ? { ...o, n: n.trim().slice(0, 4) } : o))) }) } as Control<State>] : []),
            ...(s.past ? [{ kind: "button", label: "בטל צעד", apply: () => {
              const past = s.past.split("\n");
              return { ...s, picked: "", note: "", doc: JSON.stringify(restore(readDoc(past[past.length - 1]), doc)), past: past.slice(0, -1).join("\n") };
            } } as Control<State>] : []),
          ]
        : []),
    ];
  },
  press(s, x, y) {
    if (!s.build || s.tool === "move") return null;
    const doc = readDoc(s.doc);
    const q: V = [x, y];
    if (s.tool === DELETE) return step(s, erase(doc, q, anchors(doc, place(doc))), { note: "" });
    if (s.tool === NAME) return { ...s, picked: pointNear(doc, place(doc), q) ?? "" };
    const tool = buildTool(s.tool);
    if (!tool) return null;
    const built = press(tool, doc, picks(s), q);
    return step(s, built.doc, { picked: built.picked.join(","), note: built.note ?? "" });
  },
  drag: (s, handle, x, y) => ({ ...s, note: "", run: handle, doc: JSON.stringify(move(readDoc(s.doc), handle, [x, y])) }),
  step(s, dt) {
    const doc = readDoc(s.doc);
    const o = runner(s, doc);
    if (!o) return { state: s, done: true };
    const all = place(doc);
    const p = pt(all, o.id);
    if (!p) return { state: s, done: true };
    let phase = s.phase + dt;
    let next: Obj = o;
    if (o.k === "free") {
      // a round trip that ends where it began
      const turn = phase * 1.1;
      next = { ...o, x: Math.min(W - 12, Math.max(12, o.x - Math.sin(turn) * 75 * dt)), y: Math.min(H - 12, Math.max(12, o.y + Math.cos(turn) * 60 * dt)) };
    } else if (o.k === "on") {
      const path = all.get(o.on);
      if (path?.t === "c") next = { ...o, t: norm(o.t + 30 * dt) };
      else if (path?.t === "l") {
        const size = Math.hypot(...path.d);
        const low = path.from + 14 / size;
        const high = path.to - 14 / size;
        const forward = Math.floor(s.phase / 1000) % 2 === 0;
        const t = o.t + ((forward ? 1 : -1) * 70 * dt) / size;
        const spot: V = [path.p[0] + t * path.d[0], path.p[1] + t * path.d[1]];
        const out = (forward ? t > high : t < low) || (Number.isFinite(t) && (spot[0] < 12 || spot[0] > W - 12 || spot[1] < 12 || spot[1] > H - 12) && dist(spot, [W / 2, H / 2]) > dist(p, [W / 2, H / 2]));
        // the thousands of the phase remember the direction
        if (out) phase += 1000;
        else next = { ...o, t };
      }
    }
    return { state: { ...s, phase, run: o.id, doc: JSON.stringify(doc.map((x) => (x.id === o.id ? next : x))) }, done: false };
  },
};

export const geoState = (doc: readonly Obj[], build = false): Partial<State> => ({ doc: JSON.stringify(doc), build });
