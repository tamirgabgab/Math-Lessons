import { useMemo, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { Icon } from "../ui/icons";
import { ALL, drawSim, isShown, SIMS } from "./index";
import { patchSim, playSim, useOpenSim } from "./store";
import { H, W, type SimState } from "./types";

/** The picture with its draggable points, the covered values and the controls. Used on the board and over the whole screen. */
export function SimBody({ id }: { id: string }) {
  const open = useOpenSim(id);
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef<string | null>(null);
  /** Where a point was pressed, until it moves: a point that didn't move was clicked. */
  const pressed = useRef<[number, number] | null>(null);
  const turning = useRef<[number, number] | null>(null);
  const drawn = useMemo(() => (open ? drawSim(open.sim, open.state, open.shown) : null), [open?.sim, open?.state, open?.shown]);
  if (!open || !drawn) return null;
  const sim = SIMS[open.sim];
  const { state, view, controls } = drawn;
  const set = (next: SimState) => patchSim(id, { state: next, playing: false });
  const shown = isShown(open.shown);
  const ids = view.facts.map((f) => f.id);
  const allShown = ids.every(shown);
  const toggle = (fact: string) => patchSim(id, { shown: shown(fact) ? (open.shown.includes(ALL) ? ids : open.shown).filter((f) => f !== fact) : [...open.shown, fact] });

  /** From the screen to the picture, whatever the zoom of the board is. */
  const place = (e: PointerEvent): [number, number] => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
    return [p.x, p.y];
  };
  const nudge = (e: KeyboardEvent, handle: { id: string; x: number; y: number }) => {
    if (sim.tap && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      return set(sim.tap(state, handle.id));
    }
    const step = { ArrowLeft: [-7, 0], ArrowRight: [7, 0], ArrowUp: [0, -7], ArrowDown: [0, 7] }[e.key];
    if (!step) return;
    e.preventDefault();
    set(sim.drag(state, handle.id, handle.x + step[0], handle.y + step[1]));
  };

  return (
    // keys pressed in here aren't shortcuts of the board
    <div className="sim-body" dir="rtl" onKeyDown={(e) => e.key !== "Escape" && e.stopPropagation()}>
      <svg
        ref={svg}
        className="sim-picture"
        viewBox={`0 0 ${W} ${H}`}
        direction="ltr"
        aria-label={sim.title}
        style={sim.turn ? { cursor: "move" } : sim.press && view.handles.length === 0 ? { cursor: "crosshair" } : undefined}
        onPointerDown={(e) => {
          if (e.button === 0 && sim.turn && !dragging.current) {
            e.preventDefault();
            turning.current = place(e);
            svg.current!.setPointerCapture(e.pointerId);
            return;
          }
          const next = e.button === 0 && sim.press ? sim.press(state, ...place(e)) : null;
          if (!next) return;
          e.preventDefault();
          set(next);
        }}
        onPointerMove={(e) => {
          if (dragging.current) {
            const p = place(e);
            if (sim.tap && pressed.current && Math.hypot(p[0] - pressed.current[0], p[1] - pressed.current[1]) < 5) return;
            pressed.current = null;
            return set(sim.drag(state, dragging.current, ...p));
          }
          if (!turning.current || !sim.turn) return;
          const [now, before] = [place(e), turning.current];
          turning.current = now;
          set(sim.turn(state, now[0] - before[0], now[1] - before[1]));
        }}
        onPointerUp={() => {
          if (dragging.current && pressed.current && sim.tap) set(sim.tap(state, dragging.current));
          dragging.current = turning.current = pressed.current = null;
        }}
        onPointerCancel={() => (dragging.current = turning.current = pressed.current = null)}
      >
        <g dangerouslySetInnerHTML={{ __html: view.svg }} />
        {view.handles.map((h) => (
          <g
            key={h.id}
            className="sim-handle"
            role="button"
            tabIndex={0}
            aria-label={`${h.label}, אפשר לגרור או להזיז עם החיצים${sim.tap ? ", ו-Enter מחליף בין עיגול מלא לריק" : ""}`}
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.focus();
              dragging.current = h.id;
              pressed.current = place(e);
              svg.current!.setPointerCapture(e.pointerId);
            }}
            onKeyDown={(e) => nudge(e, h)}
          >
            <circle cx={h.x} cy={h.y} r={20} fill="transparent" />
            <circle className="sim-dot" cx={h.x} cy={h.y} r={8.5} fill={h.hollow ? "#ffffff" : h.color} stroke={h.hollow ? h.color : "#ffffff"} strokeWidth={h.hollow ? 3 : 2.5} />
          </g>
        ))}
      </svg>
      {view.hint && <p className="sim-hint" role="status">{view.hint}</p>}
      {view.note && <p className="tool-warning" role="status">{view.note}</p>}
      {view.facts.length > 0 && (
        <div className="sim-facts">
          {view.facts.map((f) => (
            <button key={f.id} className={`sim-fact ${shown(f.id) ? "on" : ""}`} aria-pressed={shown(f.id)} onClick={() => toggle(f.id)} title={shown(f.id) ? "לחיצה מסתירה את הערך" : "לחיצה חושפת את הערך"}>
              <span>{f.label}</span>
              <bdi dir={/[א-ת]/.test(f.value) ? "rtl" : "ltr"}>{shown(f.id) ? f.value : "?"}</bdi>
            </button>
          ))}
          <button className="chip-btn" onClick={() => patchSim(id, { shown: allShown ? [] : [ALL] })}>{allShown ? "הסתר הכול" : "חשוף הכול"}</button>
        </div>
      )}
      <div className="sim-controls">
        <button className="btn primary small sim-play" onClick={() => playSim(id, !open.playing)} title={sim.play} disabled={!view.svg}>
          <Icon name={open.playing ? "pause" : "play"} size={15} /> {open.playing ? "עצור" : "הפעל"}
        </button>
        {controls.map((c) =>
          c.kind === "choice" ? (
            <label key={c.label} className="mini-field">
              {c.label}
              <select value={c.value} onChange={(e) => set(c.set(e.target.value))}>
                {c.options.map(([value, title]) => <option key={value} value={value}>{title}</option>)}
              </select>
            </label>
          ) : c.kind === "slider" ? (
            <label key={c.label} className="mini-field sim-slider">
              {c.label}
              <input type="range" dir="ltr" min={c.min} max={c.max} step={c.step} value={c.value} onChange={(e) => set(c.set(Number(e.target.value)))} />
              {c.text && <output dir="ltr">{c.text}</output>}
            </label>
          ) : c.kind === "check" ? (
            <label key={c.label} className="check-label"><input type="checkbox" checked={c.value} onChange={(e) => set(c.set(e.target.checked))} /> {c.label}</label>
          ) : c.kind === "tools" ? (
            <div key={c.label} className="chips sim-tools" role="group" aria-label={c.label}>
              {c.options.map(([value, title]) => <button key={value} className={`chip-btn ${value === c.value ? "on" : ""}`} aria-pressed={value === c.value} onClick={() => set(c.set(value))}>{title}</button>)}
            </div>
          ) : c.kind === "text" ? (
            <label key={c.label} className="mini-field">{c.label}<input className={`sim-text ${c.wide ? "wide" : ""}`} dir="auto" value={c.value} onChange={(e) => set(c.set(e.target.value))} /></label>
          ) : (
            <button key={c.label} className="btn small" onClick={() => set(c.apply())}>{c.label}</button>
          ),
        )}
      </div>
    </div>
  );
}
