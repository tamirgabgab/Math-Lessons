import { useEffect, useMemo, useReducer, useState, type PointerEvent as Pointer } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { focusBoard, leaveField, leaveOnEnter, passWheel, scenePoint, useInHand } from "../board/overlay";
import type { Point } from "../board/placement";
import { setSpot } from "../board/spot";
import { plainName } from "../math/names";
import { toast } from "../ui/dialogs";
import { Icon } from "../ui/icons";
import { addForce, besideForces, changeForce, FORCE_COLORS, forcesOn, removeForce, strokesOn } from "./forceActions";
import { angleNames, defaultAxes, equations, isSlope, KINDS, markedSurface, minus, plan, sameBody, slopeOf, snapped, split, type Axes, type Force, type ForceKind, type Motion, type OnBoard, type Surface } from "./forces";

const far = (a: Point, b: Point, by: number) => Math.hypot(a.x - b.x, a.y - b.y) > by;
const REST: [Motion, string] = ["rest", "במנוחה, או במהירות קבועה"];

/** What the mouse is doing: a new force that is pulled out of its point, the head of one that is there, or a line along the surface. */
type Drag = { do: "new" | "mark"; from: Point; to: Point | null } | { do: "head"; id: string; from: Point; to: Point | null };

/** Forces in the hand: a click on a body adds one, its head can be dragged, and a click on the head divides it. */
export function ForceTool({ api, onEquations, onClose }: { api: ExcalidrawImperativeAPI; onEquations: (list: string[]) => void; onClose: () => void }) {
  const [kind, setKind] = useState<ForceKind>("mg");
  const [chosen, setChosen] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);
  const [surface, setSurface] = useState<Surface | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [mouse, setMouse] = useState<Point | null>(null);
  /** The question before the equations are written. */
  const [asking, setAsking] = useState<{ axes: Axes; motion: Motion } | null>(null);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useInHand(api, () => (api.getAppState().activeTool.type !== "selection" ? onClose() : drag ? setDrag(null) : asking ? setAsking(null) : marking ? setMarking(false) : chosen ? setChosen(null) : onClose()));
  useEffect(() => {
    api.updateScene({ appState: { selectedElementIds: {}, selectedGroupIds: {} } });
    const off = [api.onChange(redraw), api.onScrollChange(() => queueMicrotask(redraw))];
    return () => off.forEach((f) => f());
  }, [api]);

  const scene = api.getSceneElements();
  const strokes = useMemo(() => strokesOn(api), [api, scene]);
  const forces = useMemo(() => forcesOn(api, strokes), [api, scene, strokes]);
  const current = forces.find((f) => f.id === chosen) ?? null;
  const s = api.getAppState();
  const onScreen = (p: Point) => ({ x: (p.x + s.scrollX) * s.zoom.value, y: (p.y + s.scrollY) * s.zoom.value });

  const change = (to: Partial<Force>) => current && changeForce(api, current.id, to);
  const divide = (f: OnBoard, axes: Axes | null) => {
    const other = (x: Axes): Axes => (x === "surface" ? "level" : "surface");
    let next = axes;
    // a force that lies on one of the axes can still be divided along the others
    if (next && !split(f.force, minus(f.to, f.from), next)) next = isSlope(f.force.surface) && split(f.force, minus(f.to, f.from), other(next)) ? other(next) : null;
    if (axes && !next) return toast(`הכוח ${plainName(f.force.name)} נמצא כבר על אחד הצירים, ואין לו רכיבים.`);
    // an angle that isn't like the one of another force on the body gets another letter
    const drawn = sameBody(forces, f.id).filter((x) => x.id === f.id || x.force.split).sort((a, b) => Number(a.id === f.id) - Number(b.id === f.id));
    const names = next && !f.force.angle && angleNames(drawn.flatMap((x) => {
      const parts = split(x.force, minus(x.to, x.from), x.id === f.id ? next : x.force.split!);
      return parts ? [{ id: x.id, parts, chosen: x.id !== f.id }] : [];
    })).get(f.id);
    changeForce(api, f.id, { split: next, ...(names && !"αθ".includes(names) ? { angle: names } : {}) });
  };

  /** Where the drag puts the head now. */
  const headOf = (d: Drag): Point | null => (!d.to ? null : d.do === "mark" ? d.to : snapped(d.from, d.to, d.do === "head" ? (forces.find((f) => f.id === d.id)?.force.surface ?? null) : (surface?.angle ?? plan(kind, d.from, strokes).force.surface)));
  const move = (e: Pointer) => {
    const p = scenePoint(api, e);
    setMouse(p);
    // a small movement is still a click
    if (drag && (drag.to || far(p, drag.do === "head" ? forces.find((f) => f.id === drag.id)!.to : drag.from, 6 / s.zoom.value))) setDrag({ ...drag, to: p });
  };
  const release = () => {
    if (!drag) return;
    setDrag(null);
    const head = headOf(drag);
    if (drag.do === "head") {
      const f = forces.find((x) => x.id === drag.id);
      if (!f) return;
      if (head) { setChosen(f.id); return changeForce(api, f.id, {}, head); }
      if (chosen !== f.id) return setChosen(f.id);
      return divide(f, f.force.split ? null : defaultAxes(f.force.surface));
    }
    if (drag.do === "mark") {
      if (!head) return;
      setMarking(false);
      return setSurface(markedSurface(drag.from, head));
    }
    const made = plan(kind, drag.from, strokes, surface);
    setAsking(null);
    setChosen(addForce(api, head ? { ...made, from: drag.from, to: head } : made));
  };
  const cancel = () => setDrag(null);
  const start = (e: Pointer, next: Drag) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    focusBoard(); // what was typed is saved
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag(next);
  };

  // the arrow that a click is going to add, or the one that is dragged now
  const head = drag && headOf(drag);
  const ghost = head ? { from: drag!.from, to: head } : !drag && mouse && !marking && !asking ? plan(kind, mouse, strokes, surface) : null;
  const lines = ghost && [onScreen(ghost.from), onScreen(ghost.to)];
  const body = current ? sameBody(forces, current.id) : [];
  const slope = slopeOf(body);
  const inclined = asking?.axes === "surface" && slope !== null;
  // along the slope the first axis goes to the right, and "up the slope" depends on where it rises
  const up: Motion = (slope ?? 0) > 0 ? "+x" : "-x";
  const motions: [Motion, string][] = inclined
    ? [REST, [up === "+x" ? "-x" : "+x", "מאיץ במורד"], [up, "מאיץ במעלה"]]
    : [REST, ["+x", "מאיץ ימינה"], ["-x", "מאיץ שמאלה"], ["+y", "מאיץ למעלה"], ["-y", "מאיץ למטה"]];
  const writeEquations = () => {
    if (!asking || !current) return;
    try {
      const list = equations(body, asking.axes, asking.motion);
      setAsking(null);
      setSpot(api, besideForces(api, current.id));
      onEquations(list);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  const parts = current?.force.split ? split(current.force, minus(current.to, current.from), current.force.split) : null;

  return (
    <>
      <div className="hand-layer brush" aria-label="לחיצה מוסיפה כוח" onPointerDown={(e) => start(e, { do: marking ? "mark" : "new", from: scenePoint(api, e), to: null })}
        onPointerMove={move} onPointerUp={release} onPointerCancel={cancel} onPointerLeave={() => setMouse(null)} onWheel={passWheel}>
        <svg className="force-ghost" aria-hidden="true">
          {lines && <line x1={lines[0].x} y1={lines[0].y} x2={lines[1].x} y2={lines[1].y} style={{ stroke: drag?.do === "mark" ? "var(--primary)" : FORCE_COLORS[drag?.do === "head" ? (forces.find((f) => f.id === drag.id)?.force.kind ?? kind) : kind] }} />}
          {lines && drag?.do !== "mark" && <circle cx={lines[1].x} cy={lines[1].y} r={5} style={{ fill: FORCE_COLORS[kind] }} />}
        </svg>
      </div>
      {forces.map((f) => {
        const p = onScreen(f.to);
        const name = plainName(f.force.name) || "בלי שם";
        return (
          <button key={f.id} type="button" className={`label-dot ${f.id === chosen ? "on" : ""}`} style={{ left: p.x, top: p.y }} data-force={f.force.name}
            aria-label={`הראש של ${name}`} title={`${name}: גרירה משנה כיוון ואורך, ולחיצה ${f.id === chosen ? "מפרקת לרכיבים" : "בוחרת"}`}
            onPointerDown={(e) => start(e, { do: "head", id: f.id, from: f.from, to: null })} onPointerMove={move} onPointerUp={release} onPointerCancel={cancel} onWheel={passWheel} />
        );
      })}
      <div className="hand-bar wide" role="toolbar" aria-label="כוחות" onMouseDown={leaveField}>
        {KINDS.map(([id, name]) => (
          <button key={id} type="button" className={`force-kind ${kind === id && !marking ? "on" : ""}`} aria-pressed={kind === id && !marking} title={name} onClick={() => { setKind(id); setMarking(false); }}><b style={{ color: FORCE_COLORS[id] }}>{id}</b> {name}</button>
        ))}
        <button type="button" className={marking || surface ? "on" : ""} aria-pressed={marking || surface !== null} title="בצילום אין קווים שאפשר לזהות. גוררים קו לאורך המשטח, והכוחות הבאים נצמדים אליו" onClick={() => { setMarking(!marking && !surface); setSurface(null); }}>
          {surface ? `משטח של ${Math.abs(Math.round(surface.angle))}°, בטל` : "סמן משטח"}
        </button>
        <span className="divider" />
        <button type="button" onClick={onClose}>סיום (Esc)</button>
        <span className="hand-row">
          {marking ? <span className="hint">גוררים קו לאורך המשטח</span> : !current ? <span className="hint">לוחצים על הנקודה שהכוח יוצא ממנה, או גוררים ממנה לכיוון אחר</span> : (
            <>
              <label>שם <input key={`name ${current.id}`} dir="ltr" defaultValue={current.force.name} spellCheck={false} autoComplete="off" aria-label="שם הכוח"
                onFocus={(e) => e.target.select()} onBlur={(e) => { if (e.target.value.trim() !== current.force.name) change({ name: e.target.value.trim() }); }} onKeyDown={leaveOnEnter} /></label>
              <button type="button" className={parts ? "on" : ""} aria-pressed={parts !== null} title="אפשר גם בלחיצה על ראש החץ" onClick={() => divide(current, current.force.split ? null : defaultAxes(current.force.surface))}>רכיבים</button>
              {parts && isSlope(current.force.surface) && <button type="button" onClick={() => divide(current, current.force.split === "surface" ? "level" : "surface")}>{current.force.split === "surface" ? "לפי המשטח" : "אופקי ואנכי"} <Icon name="swap" size={16} /></button>}
              {parts && (
                <label>זווית <input key={`angle ${current.id} ${parts.angle}`} dir="ltr" defaultValue={parts.angle} spellCheck={false} autoComplete="off" aria-label="שם הזווית"
                  onFocus={(e) => e.target.select()} onBlur={(e) => { if (e.target.value.trim() !== parts.angle) change({ angle: e.target.value.trim() }); }} onKeyDown={leaveOnEnter} /></label>
              )}
              <button type="button" aria-label="מחק את הכוח" title="מחק את הכוח" onClick={() => { removeForce(api, current.id); setChosen(null); setAsking(null); }}><Icon name="trash" size={16} /></button>
              <span className="divider" />
              <button type="button" className={asking ? "on" : ""} aria-pressed={asking !== null} title="סכום הכוחות בכל ציר, מכל הכוחות שעל הגוף הזה" onClick={() => setAsking(asking ? null : { axes: defaultAxes(slope), motion: "rest" })}>משוואות הכוחות</button>
            </>
          )}
        </span>
        {asking && current && (
          <span className="hand-row">
            <span className="hint">{body.length === 1 ? "כוח אחד על הגוף" : `${body.length} כוחות על הגוף`}</span>
            {slope !== null && <button type="button" onClick={() => setAsking({ axes: asking.axes === "surface" ? "level" : "surface", motion: "rest" })}>צירים: {asking.axes === "surface" ? "לפי המשטח" : "אופקי ואנכי"} <Icon name="swap" size={16} /></button>}
            <select aria-label="תנועת הגוף" value={asking.motion} onChange={(e) => setAsking({ ...asking, motion: e.target.value as Motion })}>
              {motions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
            <button type="button" className="on" onClick={writeEquations}>כתוב ללוח</button>
          </span>
        )}
      </div>
    </>
  );
}
