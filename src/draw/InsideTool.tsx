import { useEffect, useReducer, useRef, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { focusBoard, keepFocus, leaveField, leaveOnEnter, passWheel, useInHand } from "../board/overlay";
import { findFigure } from "../probability/materialize";
import { isTurned, placeOf, redraw } from "../probability/redraw";
import { toast } from "../ui/dialogs";
import type { P } from "./figures";
import { NOTHING, placesOf, refreshed, rename, sizeNames, Space, toggleAngle, toggleDrop, toggleLine, toggleValue, type Inside, type Mode, type Place } from "./inside";
import { bodyOf, buildSolid, problemOf, type SolidConfig } from "./solids";

const MODES: [Mode, string, string, string][] = [
  ["lines", "קו", "לוחצים על שתי נקודות: קודקוד, אמצע מקצוע או מרכז פאה. שוב על אותן שתיים מוחק", "ועכשיו הנקודה השנייה"],
  ["drops", "גובה", "לוחצים על הנקודה שהגובה יוצא ממנה", "ועכשיו הפאה שהגובה יורד אליה"],
  ["angles", "זווית", "לוחצים על שני קווים, על קו ופאה או על שתי פאות", "ועכשיו הקו או הפאה השנייה"],
  ["values", "ערכים", "לחיצה על קו או על זווית מגלה כמה היא, ועוד לחיצה מסתירה", ""],
  ["names", "אותיות", "לוחצים על נקודה שנוספה וכותבים לה אות אחרת", ""],
];

const configOf = (kept: Record<string, unknown>): SolidConfig => ({
  kind: kept["solids.kind"] as SolidConfig["kind"], letters: String(kept["solids.letters"] ?? ""), vectors: Boolean(kept["solids.vectors"]), height: Boolean(kept["solids.height"]),
  size: { w: Number(kept["solids.w"]), d: Number(kept["solids.d"]), h: Number(kept["solids.h"]) }, inside: (kept["solids.inside"] as Inside | undefined) ?? NOTHING,
});

/** Lines, heights and angles inside a body on the board, by clicking on its points, its edges and its faces. */
export function InsideTool({ api, groupId, onClose }: { api: ExcalidrawImperativeAPI; groupId: string; onClose: (done: boolean) => void }) {
  const [mode, setMode] = useState<Mode>("lines");
  const [from, setFrom] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [naming, setNaming] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const [, again] = useReducer((n: number) => n + 1, 0);
  useInHand(api, () => (naming ? setNaming(null) : from ? setFrom(null) : onClose(api.getAppState().activeTool.type === "selection")));

  const figure = findFigure(api, groupId);
  const config = figure && configOf(figure.data.config);
  const body = config && bodyOf(config);
  const inside = body && refreshed(body, config.inside!);
  const place = () => { const [first] = buildSolid(config!); return placeOf(figure!, [first.x!, first.y!]); };
  const write = (next: Inside) => redraw(api, groupId, buildSolid({ ...config!, inside: next }), { tool: "solids", config: { ...figure!.data.config, "solids.inside": next } }, place());

  useEffect(() => {
    api.updateScene({ appState: { selectedElementIds: {}, selectedGroupIds: {} } });
    if (isTurned(api, groupId) && inside) write(inside);
    const off = [api.onChange(again), api.onScrollChange(() => queueMicrotask(again))];
    return () => off.forEach((f) => f());
  }, [api, groupId]); // eslint-disable-line react-hooks/exhaustive-deps
  // undo may take the whole body away
  const gone = !figure;
  useEffect(() => { if (gone) onClose(false); }, [gone]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!figure || !config || !body || !inside) return null;

  const s = api.getAppState();
  const { origin, scale } = place();
  const px = ([x, y]: P) => ({ x: (origin.x + x * scale + s.scrollX) * s.zoom.value, y: (origin.y + y * scale + s.scrollY) * s.zoom.value });
  const change = (run: () => Inside) => {
    setFrom(null);
    setOver(null);
    try {
      write(run());
    } catch (e) {
      toast((e as Error).message);
    }
  };
  const resized = (next: Inside) => refreshed(bodyOf({ ...config, inside: next }), next, new Space(body, inside));
  const problem = problemOf(config);
  const places = mode === "values" && problem ? [] : placesOf(body, inside, mode, from);
  const pick = ({ id }: Place) => {
    if (mode === "values") return change(() => toggleValue(inside, id));
    if (mode === "names") {
      // the field goes to the next point without losing what was typed
      if (field.current) save(field.current.value);
      return setNaming(id);
    }
    if (!from) {
      // when only one face is left, there is nothing to choose
      const faces = mode === "drops" ? placesOf(body, inside, "drops", id) : [];
      if (faces.length === 1) return change(() => toggleDrop(body, inside, id, Number(faces[0].id.slice(1))));
      setOver(null);
      return setFrom(id);
    }
    change(() => (mode === "lines" ? toggleLine(body, inside, from, id) : mode === "drops" ? toggleDrop(body, inside, from, Number(id.slice(1))) : toggleAngle(body, inside, from, id)));
  };
  const choose = (next: Mode) => { setMode(next); setFrom(null); setOver(null); setNaming(null); };
  const [, , first, second] = MODES.find(([id]) => id === mode)!;
  const everything = from ? placesOf(body, inside, mode, null) : [];
  const chosen = everything.find((x) => x.id === from);
  const hot = [chosen, places.find((x) => x.id === over)].filter((x) => x !== undefined);
  const renamed = places.find((x) => x.id === naming);
  const save = (name: string) => { if (renamed && name.trim() !== inside.names[renamed.id]) change(() => rename(body, inside, renamed.id, name)); };
  const pyramid = config.kind === "pyramid" || config.kind === "tetrahedron";
  const fields = sizeNames(config, body.names, inside.edge);

  return (
    <>
      <svg className="inside-hot">
        {hot.map(({ id, way, p, kind }) => (kind === "corner" || kind === "point"
          ? <circle key={id} cx={px(p).x} cy={px(p).y} r={9} />
          : <polygon key={id} className={kind} points={way.map((q) => `${px(q).x},${px(q).y}`).join(" ")} />))}
      </svg>
      {places.map((x) => {
        const on = mode === "values" && inside.shown.includes(x.id);
        return (
          <button key={x.id} type="button" className={`label-dot inside-dot ${x.kind} ${on || x === renamed ? "on" : ""}`} style={{ left: px(x.p).x, top: px(x.p).y }} title={x.name} aria-label={x.name} aria-pressed={mode === "values" ? on : undefined}
            onMouseDown={keepFocus} onClick={() => pick(x)} onMouseEnter={() => setOver(x.id)} onMouseLeave={() => setOver(null)} onWheel={passWheel} />
        );
      })}
      {renamed && (
        <input key={renamed.id} ref={field} className="label-field" dir="ltr" autoFocus defaultValue={inside.names[renamed.id]} spellCheck={false} autoComplete="off" aria-label="האות של הנקודה" style={{ left: px(renamed.p).x, top: px(renamed.p).y }}
          onFocus={(e) => e.target.select()} onKeyDown={leaveOnEnter} onBlur={(e) => { setNaming(null); save(e.target.value); }} />
      )}
      <div className="hand-bar wide" role="toolbar" aria-label="קווים וזוויות בגוף" onMouseDown={leaveField}>
        {MODES.map(([id, name]) => <button key={id} type="button" className={mode === id ? "on" : ""} aria-pressed={mode === id} disabled={id === "names" && !Object.keys(inside.names).length} onClick={() => choose(id)}>{name}</button>)}
        <span className="divider" />
        <button type="button" onClick={() => onClose(true)}>סיום (Esc)</button>
        <div className="hand-row"><span className="hint">{mode === "values" && problem ? problem : from ? second : first}</span></div>
        {mode === "values" && (
          <div className="hand-row">
            {fields.map((name, i) => (
              <label key={`${i} ${name} ${inside.sizes[i] ?? ""}`}><bdi>{name}</bdi>
                <input dir="ltr" defaultValue={inside.sizes[i] ?? ""} aria-label={`המידה ${name}`} placeholder={["6", "8", "10", "12"][i]} spellCheck={false} autoComplete="off" onKeyDown={leaveOnEnter}
                  onBlur={(e) => { const typed = e.target.value; if (typed !== (inside.sizes[i] ?? "")) change(() => { const sizes = fields.map((_, k) => (k === i ? typed : inside.sizes[k] ?? "")); return resized({ ...inside, sizes }); }); }} />
              </label>
            ))}
            {pyramid && (
              <select aria-label="מה נתון בפירמידה" value={inside.edge ? "edge" : "height"} onChange={(e) => { change(() => resized({ ...inside, edge: e.target.value === "edge" })); focusBoard(); }}>
                <option value="height">לפי הגובה</option>
                <option value="edge">לפי מקצוע צדדי</option>
              </select>
            )}
          </div>
        )}
      </div>
    </>
  );
}
