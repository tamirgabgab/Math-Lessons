import { useEffect, useReducer, useRef, useState, type PointerEvent as Pointer } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { focusBoard, leaveField, leaveOnEnter, passWheel, scenePoint, useInHand } from "../board/overlay";
import type { BoardActions } from "../board/boardActions";
import type { Point } from "../board/placement";
import { answersHidden } from "../settings";
import { toast } from "../ui/dialogs";
import { Icon } from "../ui/icons";
import { changed, drawn, dropped, flipped, KINDS, moved, partAt, route, without, type Circuit, type Kind, type Part, type Place, type Spot } from "./circuit";
import { readCircuit, selectCircuit, solved, straighten, writeCircuit } from "./circuitActions";
import { answerPlace, STEP } from "./picture";
import { isAc, stepsOf, type Steps } from "./solve";
import { TimeWindow } from "./TimeWindow";

type Drag = { kind: Kind; from: Spot; at: Place; to: Place } | { part: Part; at: Place; to: Place };
const nearest = (p: Place): Spot => [Math.round(p[0]), Math.round(p[1])];
const far = (p: Place, q: Place) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.25;

/** A circuit that is drawn on the board: parts from the bar, wires from point to point, and the solution on the drawing itself. */
export function CircuitTool({ api, groupId, fresh, board, onSteps, onClose }: { api: ExcalidrawImperativeAPI; groupId: string; board: BoardActions; /** It isn't on the board yet. */ fresh: boolean; onSteps: (steps: Steps) => void; onClose: (done: boolean) => void }) {
  const [kind, setKind] = useState<Kind | null>(fresh ? "V" : null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [mouse, setMouse] = useState<Place | null>(null);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  /** The part that was added now, and waits for its value. */
  const [added, setAdded] = useState<number | null>(null);
  /** The switch that is moved at t = 0, while the window of time is open. */
  const [timed, setTimed] = useState<number | null>(null);
  const field = useRef<HTMLInputElement>(null);
  useInHand(api, () => (api.getAppState().activeTool.type !== "selection" ? onClose(false) : drag ? setDrag(null) : chosen !== null ? setChosen(null) : kind ? setKind(null) : onClose(false)));
  useEffect(() => {
    api.updateScene({ appState: { selectedElementIds: {}, selectedGroupIds: {} } });
    straighten(api, groupId);
    const off = [api.onChange(redraw), api.onScrollChange(() => queueMicrotask(redraw))];
    return () => off.forEach((f) => f());
  }, [api, groupId]);
  useEffect(() => { if (added !== null) field.current?.focus(); }, [added]);

  const here = readCircuit(api, groupId);
  const { circuit, origin, scale } = here;
  const current = circuit.parts.find((p) => p.id === chosen) ?? null;
  const { answers, error } = solved(circuit);
  const mover = circuit.parts.find((p) => p.id === timed && p.kind === "S");
  const switches = circuit.parts.filter((p) => p.kind === "S");
  const covered = answers ? circuit.parts.filter((p) => answers.of.has(p.id) && !circuit.seen.includes(p.id)) : [];
  const write = (next: Circuit) => writeCircuit(api, groupId, next, readCircuit(api, groupId));
  /** Runs a change that may not fit, and says why. */
  const tried = <T,>(run: () => T): T | null => {
    try {
      return run();
    } catch (e) {
      toast((e as Error).message);
      return null;
    }
  };
  const change = (id: number, to: Partial<Part>) => write(changed(readCircuit(api, groupId).circuit, id, to));

  const s = api.getAppState();
  const square = STEP * scale * s.zoom.value;
  const corner: Point = { x: (origin.x + s.scrollX) * s.zoom.value, y: (origin.y + s.scrollY) * s.zoom.value };
  const px = ([x, y]: Place) => ({ x: corner.x + x * square, y: corner.y + y * square });
  const placeOf = (e: { clientX: number; clientY: number }): Place => { const p = scenePoint(api, e); return [(p.x - origin.x) / (STEP * scale), (p.y - origin.y) / (STEP * scale)]; };

  const add = (made: { circuit: Circuit; id: number | null } | null) => {
    if (!made) return;
    write(made.circuit);
    setChosen(made.id);
    setAdded(made.id);
  };
  const down = (e: Pointer) => {
    if (e.button !== 0) return;
    e.preventDefault();
    focusBoard(); // what was typed is saved
    e.currentTarget.setPointerCapture(e.pointerId);
    const at = placeOf(e);
    const now = readCircuit(api, groupId).circuit;
    const hit = partAt(now, at);
    if (kind) return setDrag({ kind, from: nearest(at), at, to: at });
    if (hit) return setDrag({ part: hit, at, to: at });
    setChosen(null);
  };
  const move = (e: Pointer) => {
    const to = placeOf(e);
    setMouse(to);
    if (drag) setDrag({ ...drag, to });
  };
  const up = () => {
    if (!drag) return;
    setDrag(null);
    const { at, to } = drag;
    if (!far(at, to) || ("part" in drag && nearest([to[0] - at[0], to[1] - at[1]]).every((x) => x === 0))) return click(at);
    if ("part" in drag) {
      const next = tried(() => moved(circuit, drag.part, Math.round(to[0] - at[0]), Math.round(to[1] - at[1])));
      if (next) { write(next); setChosen(drag.part.id); }
      return;
    }
    const end = nearest(to);
    if (end.join() !== drag.from.join()) add(tried(() => drawn(circuit, drag.kind, drag.from, end)));
  };
  const click = (at: Place) => {
    const hit = partAt(circuit, at);
    // with a part in the hand a click on another one still chooses it, and a click on a wire puts the new part in it
    if (kind && kind !== "W" && (!hit || hit.kind === "W")) return add(tried(() => dropped(circuit, kind, at)));
    if (hit?.kind === "S") { change(hit.id, { open: !hit.open }); if (mover) setTimed(hit.id); }
    setChosen(hit?.id ?? null);
  };

  // what is going to be there: dashed until the mouse is up
  const ghosts = ((): { a: Spot; b: Spot }[] => {
    try {
      if (drag && "part" in drag) {
        const [dx, dy] = nearest([drag.to[0] - drag.at[0], drag.to[1] - drag.at[1]]);
        const { a, b } = drag.part;
        return dx || dy ? [{ a: [a[0] + dx, a[1] + dy], b: [b[0] + dx, b[1] + dy] }] : [];
      }
      if (drag && far(drag.at, drag.to)) return route(circuit, drag.from, nearest(drag.to));
      if (!kind || kind === "W" || !mouse) return [];
      const hit = partAt(circuit, mouse);
      return hit && hit.kind !== "W" ? [] : [dropped(circuit, kind, mouse).circuit.parts.at(-1)!];
    } catch {
      return [];
    }
  })();
  const line = (p: { a: Spot; b: Spot }, i: number, className: string) => { const [a, b] = [px(p.a), px(p.b)]; return <line key={i} className={className} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />; };

  const remove = () => {
    if (!current) return;
    write(without(circuit, current.id));
    setChosen(null);
    focusBoard();
  };
  const onChosen = (e: KeyboardEvent) => {
    if (!current || (e.target as Element).closest?.("input, textarea, select, math-field, [contenteditable]")) return;
    // a number goes to the value of the part. For the board it's the key of a shape
    if (/^\d$/.test(e.key) && !e.ctrlKey && !e.altKey) { e.stopPropagation(); return field.current?.focus(); }
    if (e.key !== "Delete" && e.key !== "Backspace") return;
    e.preventDefault();
    e.stopPropagation();
    remove();
  };
  const latest = useRef(onChosen);
  latest.current = onChosen;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => latest.current(e);
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const solve = () => {
    if (circuit.solved) return write({ ...circuit, solved: false, seen: [] });
    const { answers, error } = solved({ ...circuit, solved: true });
    if (!answers) return toast(error);
    setTimed(null);
    write({ ...circuit, solved: true, seen: answersHidden() ? [] : [...answers.of.keys()] });
  };
  /** The numbers of the steady state go away: in time there are others in their place. */
  const inTime = () => {
    if (mover) return setTimed(null);
    if (circuit.solved) write({ ...circuit, solved: false, seen: [] });
    setKind(null);
    setTimed((switches.find((p) => p.id === chosen) ?? switches[0]).id);
  };
  const steps = () => {
    const found = tried(() => stepsOf(circuit));
    if (!found) return;
    // the letters of the nodes are on the drawing too, so that the steps can be followed
    if (found.letters.length && !circuit.lettered) write({ ...circuit, lettered: true });
    onSteps(found);
  };
  const info = current && KINDS[current.kind];
  const text = (name: "name" | "value" | "phase", label: string, unit = "") => current && (
    <label>{label} <input ref={name === "value" ? field : undefined} key={`${current.id} ${current[name]}`} dir="ltr" defaultValue={current[name] ?? ""} spellCheck={false} autoComplete="off" aria-label={label} onFocus={(e) => e.target.select()}
      onBlur={(e) => { const v = e.target.value.trim(); if (v !== (current[name] ?? "")) change(current.id, { [name]: v }); }} onKeyDown={leaveOnEnter} />{unit && <bdi dir="ltr">{unit}</bdi>}</label>
  );

  return (
    <>
      <div className="hand-layer brush" aria-label="הרשת של המעגל" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)} onPointerLeave={() => setMouse(null)} onWheel={passWheel}
        style={{ cursor: kind ? undefined : "default", backgroundImage: "radial-gradient(circle, var(--primary) 1.5px, transparent 2px)", backgroundSize: `${square}px ${square}px`, backgroundPosition: `${corner.x - square / 2}px ${corner.y - square / 2}px` }}>
        <svg className="force-ghost" aria-hidden="true">
          {current && line(current, 0, "chosen")}
          {ghosts.map((g, i) => line(g, i, ""))}
          {kind && mouse && !drag && (() => { const p = px(nearest(mouse)); return <circle cx={p.x} cy={p.y} r={5} />; })()}
        </svg>
      </div>
      {covered.map((p) => {
        const [x, y] = answerPlace(p);
        const at = px([(p.a[1] === p.b[1] ? x : x + 14) / STEP, (y + 4) / STEP]);
        return <button key={p.id} type="button" className="circuit-ask" style={{ left: at.x, top: at.y }} title="לחיצה מגלה את הזרם והמתח" aria-label={`גלה את התשובה של ${p.name || KINDS[p.kind].title}`} onMouseDown={leaveField} onClick={() => write({ ...circuit, seen: [...circuit.seen, p.id] })} onWheel={passWheel}>?</button>;
      })}
      {mover && <TimeWindow key={mover.id} circuit={circuit} mover={mover} board={board} px={px} onMove={() => change(mover.id, { open: !mover.open })} onWay={() => selectCircuit(api, groupId)} onClose={() => { setTimed(null); focusBoard(); }} />}
      <div className="hand-bar wide" role="toolbar" aria-label="מעגל חשמלי" onMouseDown={leaveField}>
        <button type="button" className={kind ? "" : "on"} aria-pressed={!kind} title="לחיצה בוחרת רכיב, וגרירה מזיזה אותו" onClick={() => setKind(null)}>בחירה</button>
        {(Object.keys(KINDS) as Kind[]).map((k) => (
          <button key={k} type="button" className={kind === k ? "on" : ""} aria-pressed={kind === k} title={k === "W" ? "גוררים מנקודה לנקודה" : "גוררים מנקודה לנקודה, לוחצים על חוט או במקום ריק, או גוררים מכאן ללוח"}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setKind(k); }}
            onPointerMove={(e) => { if (e.buttons && onGrid(e)) setMouse(placeOf(e)); }}
            onPointerUp={(e) => { if (k !== "W" && onGrid(e)) add(tried(() => dropped(circuit, k, placeOf(e)))); }}
            onClick={() => setKind(k)}>{KINDS[k].title}</button>
        ))}
        <span className="divider" />
        <button type="button" onClick={() => onClose(true)}>סיום (Esc)</button>
        <span className="hand-row">
          {current && info ? (
            <>
              <b>{info.title}</b>
              {info.letter && text("name", "שם")}
              {info.unit && text("value", "ערך", info.unit)}
              {(current.kind === "E" || (current.kind === "I" && isAc(circuit))) && text("phase", "מופע", "°")}
              {current.kind === "S" && <button type="button" onClick={() => change(current.id, { open: !current.open })}>{current.open ? "סגור" : "פתח"} את המפסק</button>}
              {"VEI".includes(current.kind) && <button type="button" title="הפלוס והמינוס מתחלפים" onClick={() => write(flipped(circuit, current))}><Icon name="swap" size={16} /> הפוך כיוון</button>}
              <button type="button" aria-label="מחק את הרכיב" title="מחק את הרכיב (Delete)" onClick={remove}><Icon name="trash" size={16} /></button>
            </>
          ) : <span className="hint">{kind === "W" ? "גוררים חוט מנקודה לנקודה" : kind ? "גוררים מנקודה לנקודה, או לוחצים על חוט או במקום ריק" : "לחיצה בוחרת רכיב, וגרירה מזיזה אותו"}</span>}
          {isAc(circuit) && <label>ω או תדירות <input key={circuit.w} dir="ltr" defaultValue={circuit.w} spellCheck={false} autoComplete="off" aria-label="ω או תדירות" onFocus={(e) => e.target.select()} onBlur={(e) => { const w = e.target.value.trim(); if (w !== circuit.w) write({ ...readCircuit(api, groupId).circuit, w }); }} onKeyDown={leaveOnEnter} /></label>}
        </span>
        {circuit.parts.length > 0 && (
          <span className="hand-row">
            <button type="button" className={circuit.solved ? "on" : ""} aria-pressed={circuit.solved} title="הזרמים והמתחים נכתבים על הציור" onClick={solve}>{circuit.solved ? "הסתר פתרון" : "פתור"}</button>
            {covered.length > 0 && <button type="button" onClick={() => write({ ...circuit, seen: [...answers!.of.keys()] })}>גלה הכול</button>}
            {switches.length > 0 && !isAc(circuit) && circuit.parts.some((p) => p.kind === "C" || p.kind === "L") && <button type="button" className={mover ? "on" : ""} aria-pressed={Boolean(mover)} title="הזרם והמתח מרגע שהמפסק זז, עם גרף ומחוון של זמן" onClick={inTime}>בזמן</button>}
            <button type="button" title="פותח את הכלי של המעגלים, עם המעגל הזה" onClick={steps}>פתור בצעדים</button>
            {error && <span className="hint" role="status">{error}</span>}
          </span>
        )}
      </div>
    </>
  );
}

const onGrid = (e: { clientX: number; clientY: number }) => Boolean(document.elementFromPoint(e.clientX, e.clientY)?.closest(".hand-layer"));
