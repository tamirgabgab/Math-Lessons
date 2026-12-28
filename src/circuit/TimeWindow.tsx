import { useEffect, useMemo, useRef, useState } from "react";
import type { BoardActions } from "../board/boardActions";
import { focusBoard, leaveOnEnter, passWheel } from "../board/overlay";
import type { Point } from "../board/placement";
import { cx } from "../electricity/complex";
import { addSteps } from "../linalg/ui/parts";
import { MathView } from "../math/MathView";
import { plainName } from "../math/names";
import { axesBox } from "../physics/draw";
import { scaled } from "../physics/core";
import { COLORS } from "../probability/shapes";
import { answersHidden } from "../settings";
import { axes, planeOf, type Box } from "../sim/plane";
import { dot, INK, line, poly, text } from "../sim/svg";
import { Icon } from "../ui/icons";
import { useFloating, type Place } from "../ui/useFloating";
import { valueOf, type Circuit, type Part } from "./circuit";
import { answerOf, answerPlace, STEP } from "./picture";
import { graphOf, isStain, lawOf, MOMENTS, shownOf, timeText, transient, wayOf, type Graph } from "./transient";

const [W, H] = [324, 190];
const BOX: Box = { x: 14, y: 16, w: W - 28, h: H - 34 };
/** The whole change takes this long on the screen. */
const SECONDS = 6;
const kept = { place: null as Place | null };

function drawn({ before, after, steady, x, y }: Graph, k: number): string {
  const ys = [...before, ...after, ...steady].map((p) => p[1]);
  const [low, high] = [Math.min(0, ...ys), Math.max(0, ...ys)];
  const pad = (high - low || 2) * 0.12;
  const p = planeOf(before[0]?.[0] ?? 0, after[MOMENTS][0], low - pad, high + pad, BOX);
  const at = ([a, b]: readonly [number, number]) => [p.X(a), p.Y(b)] as const;
  const now = at(after[k]);
  return axes(p) + poly(before.map(at), { color: INK.soft, width: 2.5 }) + (steady.length ? poly(steady.map(at), { color: INK.green, width: 1.5, dashed: true }) : "")
    + poly(after.map(at), { color: INK.blue, width: 1.5, opacity: 0.35 }) + poly(after.slice(0, k + 1).map(at), { color: INK.blue, width: 3 })
    + line([now[0], BOX.y], [now[0], BOX.y + BOX.h], { color: INK.red, width: 1, dashed: true }) + dot(now, INK.red, 5)
    + text(W - 6, H - 6, x, { size: 13, anchor: "end" }) + text(8, 9, y, { size: 13, anchor: "start" });
}

/** The circuit after the switch was moved: the numbers on the drawing at one moment, a graph of one of them, and a slider of time. */
export function TimeWindow({ circuit, mover, board, px, onMove, onWay, onClose }: {
  circuit: Circuit;
  mover: Part;
  board: BoardActions;
  /** From the grid to the screen. */
  px: (p: readonly [number, number]) => Point;
  onMove: () => void;
  /** Before lines are written under the circuit. */
  onWay: () => void;
  onClose: () => void;
}) {
  const [given, setGiven] = useState<ReadonlyMap<number, string>>(new Map());
  const [k, setK] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [chosen, setChosen] = useState("");
  const [seen, setSeen] = useState(!answersHidden());
  const [place, setPlace] = useState(kept.place);
  const { box, header } = useFloating(setPlace);
  kept.place = place;
  const { r, error } = useMemo(() => {
    try {
      return { r: transient(circuit, mover.id, new Map([...given].map(([id, value]) => { const v = valueOf({ kind: "V", value }); if (v === null) throw new Error("המתח ההתחלתי הוא לא מספר"); return [id, v]; }))), error: "" };
    } catch (e) {
      return { r: null, error: (e as Error).message };
    }
  }, [circuit, mover.id, given]);

  // the switch was moved on the drawing: this is t = 0
  const was = useRef(mover.open);
  useEffect(() => {
    if (was.current === mover.open) return;
    was.current = mover.open;
    setK(0);
    setPlaying(true);
  }, [mover.open]);
  useEffect(() => {
    if (!playing) return;
    let last = 0;
    let passed = 0;
    let frame = requestAnimationFrame(function next(now: number) {
      if (last) passed += ((now - last) * MOMENTS) / (1000 * SECONDS);
      last = now;
      const steps = Math.floor(passed);
      passed -= steps;
      setK((k) => Math.min(MOMENTS, k + steps));
      frame = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  useEffect(() => { if (k >= MOMENTS) setPlaying(false); }, [k]);

  const options = r ? circuit.parts.filter((p) => r.of.has(p.id)).flatMap((p) => shownOf(p).filter((s) => r.of.get(p.id)![s] && !isStain(r, p, s)).map((s) => ({ key: `${s}${p.id}`, p, s }))) : [];
  const first = r?.one?.part ?? circuit.parts.find((p) => p.kind === "C" || p.kind === "L");
  const now = options.find((o) => o.key === chosen) ?? options.find((o) => o.p.id === first?.id && o.s === (first.kind === "C" ? "V" : "I")) ?? options[0];
  const graph = r && now ? graphOf(r, now.p, now.s) : null;
  const law = r?.one ? lawOf(r.one) : null;
  const play = () => { if (!playing && k >= MOMENTS) setK(0); setPlaying(!playing); };
  // it opens on the side that is further from the circuit
  const ends = circuit.parts.map((p) => px(p.a).x);
  const away = Math.min(...ends) < (document.querySelector(".hand-layer")?.clientWidth ?? 0) - Math.max(...ends);
  const title = `${plainName(mover.name) || "המפסק"} ${mover.open ? "נפתח" : "נסגר"} ברגע t = 0`;

  return (
    <>
      {r && [...r.of].map(([id, { V, I }]) => {
        const p = circuit.parts.find((x) => x.id === id)!;
        const [v, i] = [V && V[k], I[k]];
        const flat = p.a[1] === p.b[1];
        const on = flat ? p.b[0] > p.a[0] === i > 0 : p.b[1] > p.a[1] === i > 0;
        const [x, y] = answerPlace(p);
        const at = px([x / STEP, (y - 8) / STEP]);
        return (
          <span key={id} className="circuit-now" dir="ltr" style={{ left: at.x, top: at.y, transform: flat ? "translateX(-50%)" : undefined }}>
            {i !== 0 && shownOf(p).includes("I") && <b aria-hidden="true">{flat ? (on ? "→" : "←") : on ? "↓" : "↑"} </b>}
            {answerOf(p, { V: v === null ? null : cx(v), I: cx(i) }, false)}
          </span>
        );
      })}
      <section ref={box} className={`calculator circuit-time${place || !away ? "" : " away"}`} aria-label="המעגל בזמן" dir="rtl" style={place ? { left: place.x, top: place.y } : undefined} onKeyDown={(e) => e.stopPropagation()} onWheel={passWheel}>
        <header {...header}>
          <h2>{title}</h2>
          <button className="icon-btn small" aria-label="סגור את החלון של הזמן" title="סגור" onClick={onClose}><Icon name="close" size={16} /></button>
        </header>
        {error && <p className="tool-warning" role="alert">{error}</p>}
        {graph && now && (
          <>
            <svg className="sim-picture" direction="ltr" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`גרף של ${graph.y}`} dangerouslySetInnerHTML={{ __html: drawn(graph, k) }} />
            <div className="circuit-row">
              <button className="btn small primary" onClick={play}><Icon name={playing ? "pause" : "play"} size={15} /> {playing ? "עצור" : "הפעל"}</button>
              <input type="range" dir="ltr" min={0} max={MOMENTS} value={k} aria-label="הזמן" aria-valuetext={timeText((k * r!.T) / MOMENTS, r!.T)} onChange={(e) => { setPlaying(false); setK(Number(e.target.value)); }} />
              <bdi dir="ltr">{timeText((k * r!.T) / MOMENTS, r!.T)}</bdi>
            </div>
            <div className="circuit-row">
              <label>בגרף <select value={now.key} aria-label="מה מוצג בגרף" onChange={(e) => setChosen(e.target.value)}>{options.map((o) => <option key={o.key} value={o.key}>{o.s === "V" ? "המתח על" : "הזרם דרך"} {plainName(o.p.name)}</option>)}</select></label>
            </div>
          </>
        )}
        <div className="circuit-row">
          <button className="btn small" title="המפסק חוזר לצד השני, והזמן מתחיל מחדש" onClick={onMove}>{mover.open ? "סגור" : "פתח"} את המפסק</button>
          {circuit.parts.filter((p) => p.kind === "C").map((p) => (
            <label key={p.id} title="המתח על הקבל ברגע t = 0. ריק: כמו שהיה אחרי זמן רב במצב הקודם">מתח התחלתי <bdi>{plainName(p.name)}</bdi>
              <input dir="ltr" value={given.get(p.id) ?? ""} placeholder={r ? short(r.start.get(p.id)!) : "0"} spellCheck={false} autoComplete="off" onKeyDown={leaveOnEnter}
                onChange={(e) => { const next = new Map(given); if (e.target.value.trim()) next.set(p.id, e.target.value); else next.delete(p.id); setGiven(next); setK(0); }} /><bdi>V</bdi></label>
          ))}
        </div>
        {graph && r!.w > 0 && <p className="tool-hint">המקור הוא <bdi dir="ltr">E·cos(ωt+φ)</bdi>, ולכן המופע שלו קובע מתי במחזור המפסק זז. {graph.steady.length > 0 && "הקו המקווקו הוא המצב היציב. "}{r!.cut && "התנודות מהירות לעומת השינוי, ולכן רואים רק 20 מחזורים."}</p>}
        {r && !r.before && ![...given.values()].length && <p className="tool-hint">המצב שלפני ידוע רק חלקית, ולכן מתחילים מאפס. אפשר לכתוב מתח התחלתי.</p>}
        {law && (seen
          ? <div className="lin-formula" dir="ltr"><MathView latex={law.tau} fontSize={15} /><MathView latex={law.formula} fontSize={15} /></div>
          : <button className="btn small" onClick={() => setSeen(true)}>גלה את τ ואת הנוסחה</button>)}
        {graph && (
          <footer>
            <button className="btn small" onClick={() => { board.diagram(onBoard(graph)); focusBoard(); }}>הגרף ללוח</button>
            {r!.one && <button className="btn small" onClick={() => { onWay(); void addSteps(board, wayOf(circuit, mover.id, r!), true); }}>הדרך ללוח</button>}
          </footer>
        )}
      </section>
    </>
  );
}

/** What was before, the steady swing, and the real curve over them. */
function onBoard(graph: Graph) {
  const thin = (c: Graph["after"]) => c.filter((_, i) => i % (graph.steady.length ? 2 : 5) === 0);
  const curves = [[graph.before, COLORS.muted], [thin(graph.steady), COLORS.sets[2]], [thin(graph.after), COLORS.sets[0]]].filter(([c]) => c.length) as [Graph["after"], string][];
  return axesBox(curves.map(([c]) => c), graph, { marks: false, colors: curves.map(([, color]) => color) });
}
const short = (v: number) => { const [m, u] = scaled(v, ""); return `${Number(m.toPrecision(4))}${u}`; };
