import { useEffect, useRef, useState, type PointerEvent as Pointer, type SVGProps } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { loadSetting } from "../settings";
import { Icon, type IconName } from "../ui/icons";
import { drawAngle, drawArc, drawSegment, penOf } from "./draw";
import { along, angleTo, arcPoints, at, between, dist, shapesOf, snap, snapAngle, turn, unit, written, type Drawn, type Point, type Shapes } from "./geometry";

type Kind = "ruler" | "compass" | "protractor";
/** The places are in the coordinates of the board, so that the instruments stay on the drawing when it moves. */
interface State {
  ruler: { a: Point; b: Point } | null;
  compass: { c: Point; p: Point } | null;
  /** The two arms, as directions. */
  protractor: { v: Point; a: number; b: number } | null;
}
/** What happens from the press on a part until it is released. `hold` puts a point on the nearest point of the drawing. */
type Start = (from: Point, shapes: Shapes, hold: (p: Point) => Point) => (p: Point, done: boolean) => void;
type Handle = (kind: Kind, start: Start) => Pick<SVGProps<SVGElement>, "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel">;
interface View { zoom: number; x: number; y: number; width: number; height: number }

const NAMES: Record<Kind, { title: string; icon: IconName }> = { ruler: { title: "סרגל", icon: "ruler" }, compass: { title: "מחוגה", icon: "compass" }, protractor: { title: "מד־זווית", icon: "protractor" } };
const KINDS = Object.keys(NAMES) as Kind[];
/** The width of the ruler on the screen, in pixels. */
const BODY = 52;

/** The ruler, the compass and the protractor, over the board. They aren't part of the page: only what is drawn with them is. */
export function Instruments({ api, onClose }: { api: ExcalidrawImperativeAPI; onClose: () => void }) {
  const [state, setState] = useState<State>({ ruler: null, compass: null, protractor: null });
  const [last, setLast] = useState<Kind | null>(null);
  const [measured, setMeasured] = useState(false);
  /** What is drawn right now, before the mouse is released. */
  const [draft, setDraft] = useState<{ points: Point[]; text: string; at: Point } | null>(null);
  const [view, setView] = useState<View>(() => viewOf(api));
  const drag = useRef<((p: Point, done: boolean) => void) | null>(null);

  useEffect(() => {
    const read = () => setView((old) => { const next = viewOf(api); return JSON.stringify(old) === JSON.stringify(next) ? old : next; });
    read();
    const off = [api.onChange(read), api.onScrollChange(() => queueMicrotask(read))];
    return () => off.forEach((f) => f());
  }, [api]);

  const { zoom } = view;
  const toScreen = (p: Point): Point => ({ x: (p.x + view.x) * zoom, y: (p.y + view.y) * zoom });
  const pointOf = (e: Pointer): Point => {
    const s = api.getAppState();
    return { x: (e.clientX - s.offsetLeft) / s.zoom.value - s.scrollX, y: (e.clientY - s.offsetTop) / s.zoom.value - s.scrollY };
  };
  const set = <K extends Kind>(kind: K, value: State[K]) => setState((s) => ({ ...s, [kind]: value }));

  const toggle = (kind: Kind) => {
    if (state[kind]) {
      set(kind, null);
      setLast(KINDS.find((k) => k !== kind && state[k]) ?? null);
      return;
    }
    const units = Math.max(1, Math.round(loadSetting("rulerLength") / (unit() * zoom))) * unit();
    const round = (n: number) => Math.round(n / 20) * 20;
    // a little apart, when more than one is out
    const shift = KINDS.filter((k) => state[k]).length * 70;
    const mid = { x: round(view.width / 2 / zoom - view.x), y: round((view.height / 2 + shift) / zoom - view.y) };
    if (kind === "ruler") set("ruler", { a: { x: mid.x - units / 2, y: mid.y }, b: { x: mid.x + units / 2, y: mid.y } });
    if (kind === "compass") set("compass", { c: mid, p: { x: mid.x + Math.max(unit(), units - unit()), y: mid.y } });
    if (kind === "protractor") set("protractor", { v: mid, a: 0, b: -60 });
    setLast(kind);
  };

  /** A part that is dragged. `start` gets what is on the board now, and returns what to do with every place of the mouse. */
  const handle: Handle = (kind, start) => ({
    onPointerDown: (e) => {
      if (e.button !== 0) return;
      e.preventDefault(); // the keyboard stays with the board, for Ctrl+Z
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      setLast(kind);
      const shapes = shapesOf(api.getSceneElements() as unknown as Drawn[]);
      const grid = api.getAppState().gridModeEnabled ? loadSetting("gridSize") : undefined;
      drag.current = start(pointOf(e), shapes, (p) => snap(p, shapes.points, 11 / zoom, grid));
    },
    onPointerMove: (e) => drag.current?.(pointOf(e), false),
    onPointerUp: (e) => { drag.current?.(pointOf(e), true); drag.current = null; },
    onPointerCancel: () => { drag.current = null; setDraft(null); },
  });

  const { ruler, compass, protractor } = state;
  const pen = penOf(api);
  const reading = last === "ruler" && ruler ? dist(ruler.a, ruler.b) / unit() : last === "compass" && compass ? dist(compass.c, compass.p) / unit() : last === "protractor" && protractor ? Math.abs(turn(protractor.b - protractor.a)) : null;
  const change = (n: number) => {
    if (!(n > 0)) return;
    if (last === "ruler" && ruler) set("ruler", { ...ruler, b: at(ruler.a, n * unit(), angleTo(ruler.a, ruler.b)) });
    if (last === "compass" && compass) set("compass", { ...compass, p: at(compass.c, n * unit(), angleTo(compass.c, compass.p)) });
    if (last === "protractor" && protractor && n <= 180) set("protractor", { ...protractor, b: protractor.a + (turn(protractor.b - protractor.a) < 0 ? -n : n) });
  };

  return (
    <>
      <svg className="instruments" onWheel={(e) => document.querySelector(".excalidraw canvas.interactive")?.dispatchEvent(new WheelEvent("wheel", e.nativeEvent))}>
        {protractor && <ProtractorView value={protractor} place={toScreen} handle={handle} onChange={(p) => set("protractor", p)} />}
        {ruler && (
          <RulerView value={ruler} place={toScreen} zoom={zoom} handle={handle} onChange={(r) => set("ruler", r)}
            onDraw={(a, b, done) => { setDraft(done ? null : { points: [a, b], text: written(dist(a, b) / unit()), at: at(b, 30 / zoom, angleTo(ruler.a, ruler.b) - 90) }); if (done) drawSegment(api, a, b, measured); }} />
        )}
        {compass && (
          <CompassView value={compass} place={toScreen} handle={handle} onChange={(c) => set("compass", c)}
            onDraw={(from, sweep, done) => {
              const arc = { c: compass.c, r: dist(compass.c, compass.p), from, sweep };
              setDraft(done ? null : { points: arcPoints(arc), text: `${written(Math.abs(sweep), 0)}°`, at: at(arc.c, arc.r + 66 / zoom, from + sweep) });
              if (done) drawArc(api, arc, measured);
            }} />
        )}
        {draft && (
          <>
            <polyline className="draft" points={draft.points.map(toScreen).map((p) => `${p.x},${p.y}`).join(" ")} stroke={pen.color} strokeWidth={pen.width * zoom} />
            <Reading p={toScreen(draft.at)} text={draft.text} />
          </>
        )}
      </svg>
      <div className="instruments-bar" role="toolbar" aria-label="מכשירי שרטוט" onPointerDown={(e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); }}>
        {KINDS.map((k) => (
          <button key={k} className={`icon-btn ${state[k] ? "on" : ""}`} aria-pressed={state[k] !== null} title={NAMES[k].title} aria-label={NAMES[k].title} onClick={() => toggle(k)}><Icon name={NAMES[k].icon} /></button>
        ))}
        {last && reading !== null && (
          <>
            <span className="divider" />
            <label>{last === "ruler" ? "אורך" : last === "compass" ? "רדיוס" : "זווית"} <Value key={last} value={reading} digits={last === "protractor" ? 1 : 2} onChange={change} /></label>
            {last === "ruler" && ruler && <button className="btn small" onClick={() => drawSegment(api, ruler.a, ruler.b, measured)} title="קטע מ-0 עד הסוף. אפשר גם לגרור לאורך השפה">שרטט קטע</button>}
            {last === "compass" && compass && <button className="btn small" onClick={() => drawArc(api, { c: compass.c, r: dist(compass.c, compass.p), from: 0, sweep: 360 }, measured)}>מעגל שלם</button>}
            {last === "protractor" && protractor && (
              <>
                <button className="btn small" onClick={() => drawAngle(api, protractor.v, protractor.a, turn(protractor.b - protractor.a), 2 * unit(), { rays: true, measured: true })} title="שתי קרניים, קשת והגודל">שרטט זווית</button>
                <button className="btn small" onClick={() => drawAngle(api, protractor.v, protractor.a, turn(protractor.b - protractor.a), 0, { rays: false, measured: true })} title="קשת והגודל, על קווים שכבר בלוח">סמן זווית</button>
              </>
            )}
            {last !== "protractor" && <button className={`btn small ${measured ? "on" : ""}`} aria-pressed={measured} onClick={() => setMeasured(!measured)} title="המידה נכתבת גם על הלוח, ליד השרטוט">עם המידה</button>}
          </>
        )}
        {!last && <span className="muted small">{unit() === 5 * loadSetting("gridSize") ? "משבצת גדולה = 1" : `${written(unit() / loadSetting("gridSize"), 1)} משבצות = 1`}</span>}
        <button className="icon-btn" onClick={onClose} title="סגור" aria-label="סגור את מכשירי השרטוט"><Icon name="close" size={16} /></button>
      </div>
    </>
  );
}

const viewOf = (api: ExcalidrawImperativeAPI): View => {
  const s = api.getAppState();
  return { zoom: s.zoom.value, x: s.scrollX, y: s.scrollY, width: s.width, height: s.height };
};

/** The measure, which can also be typed. */
function Value({ value, digits, onChange }: { value: number; digits: number; onChange: (n: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const send = () => {
    if (typed !== null) onChange(Number(typed.replace(",", ".")));
    setTyped(null);
  };
  return <input dir="ltr" inputMode="decimal" value={typed ?? written(value, digits)} onFocus={(e) => e.target.select()} onChange={(e) => setTyped(e.target.value)} onBlur={send}
    onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") { if (e.key === "Escape") setTyped(null); else send(); document.querySelector<HTMLElement>(".excalidraw-container")?.focus(); } }} />;
}

/** A measure beside an instrument, always the right way up. */
const Reading = ({ p, text }: { p: Point; text: string }) => {
  const width = text.length * 9 + 16;
  return (
    <g className="reading" transform={`translate(${p.x} ${p.y})`}>
      <rect x={-width / 2} y={-13} width={width} height={26} rx={7} />
      <text dy="0.35em">{text}</text>
    </g>
  );
};

type Place = (p: Point) => Point;
const add = (p: Point, d: Point, k = 1): Point => ({ x: p.x + d.x * k, y: p.y + d.y * k });

/** Moves the whole instrument, and lets one of its points hold on to the drawing. */
const moved = (from: Point, p: Point, points: Point[], hold: (p: Point) => Point): Point => {
  const d = add(p, from, -1);
  for (const q of points) {
    const [to, held] = [add(q, d), hold(add(q, d))];
    if (held.x !== to.x || held.y !== to.y) return add(held, q, -1);
  }
  return d;
};

function RulerView({ value: { a, b }, place, zoom, handle, onChange, onDraw }: { value: NonNullable<State["ruler"]>; place: Place; zoom: number; handle: Handle; onChange: (r: { a: Point; b: Point }) => void; onDraw: (a: Point, b: Point, done: boolean) => void }) {
  const [p, q] = [place(a), place(b)];
  const [length, angle] = [dist(p, q), angleTo(p, q)];
  const flipped = Math.abs(turn(angle)) > 90;
  const one = unit() * zoom;
  const small = one >= 50 ? 10 : one >= 20 ? 2 : 1;
  const ticks = Array.from({ length: Math.min(1000, Math.floor((length / one) * small + 1e-6) + 1) }, (_, i) => i);
  const every = Math.max(1, Math.ceil(26 / one));
  const end = (which: "a" | "b") =>
    handle("ruler", (_, __, hold) => (to) => {
      const next = hold(to);
      if (dist(next, which === "a" ? b : a) > 5) onChange(which === "a" ? { a: next, b } : { a, b: next });
    });
  return (
    <g>
      <g transform={`translate(${p.x} ${p.y}) rotate(${angle})`}>
        <rect className="body" x={-16} y={0} width={length + 32} height={BODY} rx={5} {...handle("ruler", (from, _, hold) => (to) => { const d = moved(from, to, [a, b], hold); onChange({ a: add(a, d), b: add(b, d) }); })} />
        {ticks.map((i) => <line key={i} className="tick" x1={(i * one) / small} x2={(i * one) / small} y1={0} y2={i % small === 0 ? 15 : i % (small / 2) === 0 ? 11 : 7} />)}
        {ticks.filter((i) => i % (small * every) === 0).map((i) => <text key={i} className="scale" transform={`translate(${(i * one) / small} 27)${flipped ? " rotate(180)" : ""}`} dy="0.35em">{i / small}</text>)}
        <line className="edge" x1={0} x2={length} y1={-3} y2={-3}
          {...handle("ruler", (from, shapes, _) => {
            const spot = (to: Point) => {
              // a point of the drawing on the edge, or a tenth of a unit
              const line = angleTo(a, b);
              const near = shapes.points.find((s) => dist(s, to) < 14 / zoom && Math.abs(dist(a, s) * Math.sin(((angleTo(a, s) - line) * Math.PI) / 180)) < 2);
              return near ?? at(a, along(a, b, to) * unit(), angleTo(a, b));
            };
            const first = spot(from);
            return (to, done) => onDraw(first, spot(to), done);
          })}><title>גרירה לאורך השפה משרטטת קו ישר</title></line>
      </g>
      <Grip p={p} {...end("a")} />
      <Grip p={q} {...end("b")} />
      <Reading p={at(between(p, q, 0.5), BODY + 18, angle + 90)} text={written(dist(a, b) / unit())} />
    </g>
  );
}

const Grip = ({ p, title, ...rest }: { p: Point; title?: string } & Partial<ReturnType<Handle>>) => (
  <g className="grip" transform={`translate(${p.x} ${p.y})`} {...rest}>
    <circle r={15} className="reach" />
    <circle r={6.5} />
    {title && <title>{title}</title>}
  </g>
);

function CompassView({ value: { c, p }, place, handle, onChange, onDraw }: { value: NonNullable<State["compass"]>; place: Place; handle: Handle; onChange: (v: { c: Point; p: Point }) => void; onDraw: (from: number, sweep: number, done: boolean) => void }) {
  const [needle, pencil] = [place(c), place(p)];
  const angle = angleTo(needle, pencil);
  const open = dist(needle, pencil);
  const leg = Math.max(150, open / 2 + 30);
  const up = Math.sqrt(leg ** 2 - (open / 2) ** 2);
  // the head is over the drawing, whichever way the legs point
  const side = Math.abs(turn(angle)) > 90 ? 90 : -90;
  const head = at(between(needle, pencil, 0.5), up, angle + side);
  const grab = at(needle, open + 30, angle);
  const move = handle("compass", (from, _, hold) => (to) => { const d = moved(from, to, [c], hold); onChange({ c: add(c, d), p: add(p, d) }); });
  return (
    <g>
      <g {...move} className="legs">
        <line className="reach" x1={head.x} y1={head.y} x2={needle.x} y2={needle.y} />
        <line className="leg" x1={head.x} y1={head.y} x2={needle.x} y2={needle.y} />
        <line className="reach" x1={head.x} y1={head.y} x2={pencil.x} y2={pencil.y} />
        <line className="leg" x1={head.x} y1={head.y} x2={pencil.x} y2={pencil.y} />
        <circle className="head" cx={head.x} cy={head.y} r={10} />
        <title>גרירה מזיזה את המחוגה בלי לשנות את הפתיחה</title>
      </g>
      <line className="opening" x1={needle.x} y1={needle.y} x2={pencil.x} y2={pencil.y} />
      <Grip p={needle} title="החוד: מזיז את המחוגה בלי לשנות את הפתיחה" {...move} />
      <Grip p={pencil} title="פתיחת המחוגה" {...handle("compass", (_, __, hold) => (to) => { const next = hold(to); if (dist(next, c) > 5) onChange({ c, p: next }); })} />
      <g className="grip draw" transform={`translate(${grab.x} ${grab.y})`} {...handle("compass", (from) => {
        const first = angleTo(c, p);
        let [before, sweep] = [angleTo(c, from), 0];
        return (to, done) => {
          const now = angleTo(c, to);
          sweep = Math.max(-360, Math.min(360, sweep + turn(now - before)));
          before = now;
          onChange({ c, p: at(c, dist(c, p), first + sweep) });
          onDraw(first, Math.abs(sweep) > 354 ? 360 : sweep, done);
        };
      })}>
        <circle r={16} className="reach" />
        <circle r={12} />
        <path d="M4 20l1-4L16 5l3 3L8 19z" transform="scale(.62) translate(-11.500 -12.500)" />
        <title>גרירה סביב החוד משרטטת קשת</title>
      </g>
      <Reading p={at(between(needle, pencil, 0.5), 20, angle - side)} text={`r = ${written(dist(c, p) / unit())}`} />
    </g>
  );
}

function ProtractorView({ value: { v, a, b }, place, handle, onChange }: { value: NonNullable<State["protractor"]>; place: Place; handle: Handle; onChange: (p: { v: Point; a: number; b: number }) => void }) {
  const DISC = loadSetting("protractorSize");
  const ARM = DISC + 40;
  const o = place(v);
  const sweep = turn(b - a);
  const way = sweep < 0 ? -1 : 1;
  const ray = (r: number, degrees: number) => at(o, r, a + way * degrees);
  const line = (key: string | number, className: string, p: Point, q: Point) => <line key={key} className={className} x1={p.x} y1={p.y} x2={q.x} y2={q.y} />;
  const [s, e] = [ray(DISC, 0), ray(DISC, 180)];
  const arm = (which: "a" | "b") =>
    handle("protractor", (_, shapes) => (to) => {
      if (dist(to, v) < 5) return;
      const next = snapAngle(angleTo(v, to), v, shapes, which === "a" ? 0 : a);
      onChange(which === "a" ? { v, a: next, b } : { v, a, b: next });
    });
  const wedge = arcPoints({ c: o, r: 34, from: a, sweep });
  return (
    <g>
      <path className="body" d={`M${s.x} ${s.y}A${DISC} ${DISC} 0 0 ${way > 0 ? 1 : 0} ${e.x} ${e.y}Z`} {...handle("protractor", (from, _, hold) => (to) => onChange({ v: add(v, moved(from, to, [v], hold)), a, b }))} />
      {Array.from({ length: 37 }, (_, i) => i * 5).map((d) => line(d, "tick", ray(DISC, d), ray(DISC - (d % 10 ? 6 : d % 90 ? 11 : 18), d)))}
      {Array.from({ length: 7 }, (_, i) => i * 30).map((d) => { const p = ray(DISC - 26, d); return d % 180 ? <text key={`t${d}`} className="scale" x={p.x} y={p.y} dy="0.35em">{d}</text> : null; })}
      <polygon className="wedge" points={[o, ...wedge].map((p) => `${p.x},${p.y}`).join(" ")} />
      {line("a", "arm", o, at(o, ARM, a))}
      {line("b", "arm", o, at(o, ARM, b))}
      <Grip p={o} title="הקודקוד" {...handle("protractor", (_, __, hold) => (to) => onChange({ v: hold(to), a, b }))} />
      <Grip p={at(o, ARM, a)} title="השוק הראשונה: מסובבת את המד" {...arm("a")} />
      <Grip p={at(o, ARM, b)} title="השוק השנייה" {...arm("b")} />
      <Reading p={at(o, 72, a + sweep / 2)} text={`${written(Math.abs(sweep), 1)}°`} />
    </g>
  );
}
