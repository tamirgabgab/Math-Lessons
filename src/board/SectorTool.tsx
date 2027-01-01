import { useMemo, useState } from "react";
import { hashElementsVersion } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { angleTo, at, dist, turn } from "../instruments/geometry";
import { loadSetting, saveSetting } from "../settings";
import { toast } from "../ui/dialogs";
import { magnetsOn } from "./axesActions";
import { pulled } from "./magnet";
import { leaveField, leaveOnEnter, focusBoard, onScreen, passWheel, scenePoint, seenAt, useBoardChanges, useInHand } from "./overlay";
import type { Point } from "./placement";
import { between, outlineOf, readAngle, rest, shownAngle, type SectorText } from "./sector";
import { addSector, changeSector, circlesOn, sectorAt, sectorOf, writeSector, type Circle } from "./sectorActions";

/** On the screen: how near a circle or a corner the mouse is. */
const NEAR = 14;

/** Two clicks on a circle colour the sector between them, or the segment. A click inside one opens it again. */
export function SectorTool({ api, onClose }: { api: ExcalidrawImperativeAPI; onClose: () => void }) {
  const [mouse, setMouse] = useState<Point | null>(null);
  const [start, setStart] = useState<{ circle: Circle; from: number } | null>(null);
  const [segment, setSegment] = useState(false);
  const [radians, setRadians] = useState(() => loadSetting("sectorRadians"));
  const [id, setId] = useState<string | null>(null);
  useBoardChanges(api);
  useInHand(api, () => (start ? setStart(null) : now ? setId(null) : onClose()));
  const scene = api.getSceneElements();
  const version = hashElementsVersion(scene);
  const { circles, magnets } = useMemo(() => ({ circles: circlesOn(scene), magnets: magnetsOn(scene) }), [api, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const now = id ? sectorOf(scene, id) : null;
  const reach = NEAR / api.getAppState().zoom.value;
  const far = ({ arc }: Circle, p: Point) => Math.abs(dist(arc.c, p) - arc.r);
  // a thin segment is all near its circle, and a click in it opens it
  const circleAt = (p: Point) => circles.filter((c) => far(c, p) <= (sectorAt(scene, p) ? reach / 3 : reach)).sort((a, b) => far(a, p) - far(b, p))[0] ?? null;
  /** Where on the circle: a corner or a crossing that is on it, or a whole degree from `zero`. */
  const placeOn = (circle: Circle, p: Point, zero = 0): number => {
    const corner = pulled(p, magnets, reach);
    if (corner && far(circle, corner) < 1.5) return angleTo(circle.arc.c, corner);
    return zero + Math.round(turn(angleTo(circle.arc.c, p) - zero));
  };
  const near = mouse && !start ? circleAt(mouse) : null;
  const arc = start && mouse && between(start.circle.arc, start.from, placeOn(start.circle, mouse, start.from));
  const dot = start ? at(start.circle.arc.c, start.circle.arc.r, start.from) : near && mouse && at(near.arc.c, near.arc.r, placeOn(near, mouse));

  const press = (p: Point) => {
    if (start) {
      const made = between(start.circle.arc, start.from, placeOn(start.circle, p, start.from));
      if (!made) return;
      setId(addSector(api, start.circle.id, made, { segment, radians, angle: "", r: "r" }));
      return setStart(null);
    }
    const circle = circleAt(p);
    if (circle) setStart({ circle, from: placeOn(circle, p) });
    const old = circle ? null : sectorAt(scene, p);
    setId(old?.id ?? null);
    if (old) {
      setSegment(old.text.segment);
      setRadians(old.text.radians);
    }
  };
  const change = (text: Partial<SectorText>) => now && changeSector(api, now.id, { text });
  const shown = now ? shownAngle(now.arc.sweep, now.text) : "";
  const typed = (text: string) => {
    if (!now || text === shown) return;
    try {
      const { sweep, angle } = readAngle(text, radians);
      changeSector(api, now.id, { text: { angle }, arc: sweep ? { ...now.arc, sweep } : now.arc });
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  return (
    <>
      <div
        className="hand-layer turn"
        aria-label="גזרה במעגל"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          focusBoard();
          press(scenePoint(api, e));
        }}
        onPointerMove={(e) => setMouse(scenePoint(api, e))}
        onPointerLeave={() => setMouse(null)}
        onWheel={passWheel}
      >
        <svg aria-hidden="true">
          {arc && <path className="side" d={`M${onScreen(api, outlineOf(arc, segment)).join("L")}`} />}
          {dot && <circle cx={seenAt(api, dot).x} cy={seenAt(api, dot).y} r={4} />}
        </svg>
      </div>
      <div className="hand-bar wide" role="toolbar" aria-label="גזרה במעגל" onMouseDown={leaveField}>
        {[false, true].map((s) => <button key={String(s)} type="button" className={segment === s ? "on" : ""} aria-pressed={segment === s} title={s ? "השטח שבין המיתר לקשת" : "השטח שבין שני רדיוסים לקשת"} onClick={() => { setSegment(s); change({ segment: s }); }}>{s ? "מקטע" : "גזרה"}</button>)}
        <span className="divider" />
        {[false, true].map((rad) => <button key={String(rad)} type="button" className={radians === rad ? "on" : ""} aria-pressed={radians === rad} onClick={() => { setRadians(rad); saveSetting("sectorRadians", rad); change({ radians: rad }); }}>{rad ? "רדיאנים" : "מעלות"}</button>)}
        <span className="divider" />
        <button type="button" onClick={onClose}>סיום (Esc)</button>
        {now ? (
          <div className="hand-row">
            <label>זווית<input key={`a${shown}`} dir="ltr" defaultValue={shown} spellCheck={false} onFocus={(e) => e.target.select()} onBlur={(e) => typed(e.target.value)} onKeyDown={leaveOnEnter} /></label>
            <label>רדיוס<input key={`r${now.text.r}`} dir="ltr" defaultValue={now.text.r} spellCheck={false} onFocus={(e) => e.target.select()} onBlur={(e) => { const r = e.target.value.trim(); if (r !== now.text.r) change({ r }); }} onKeyDown={leaveOnEnter} /></label>
            <button type="button" onClick={() => changeSector(api, now.id, { arc: rest(now.arc) })}>{now.arc.sweep > 180 ? "הקשת הקטנה" : "הקשת הגדולה"}</button>
            <button type="button" onClick={() => { const fresh = sectorOf(api.getSceneElements(), now.id); if (fresh) writeSector(api, fresh); onClose(); }}>כתוב אורך קשת ושטח</button>
          </div>
        ) : (
          <span className="hint">{start ? "לוחצים על הקצה השני של הקשת" : circles.length ? "לוחצים על שתי נקודות על מעגל. לחיצה בתוך גזרה שכבר צוירה פותחת אותה שוב" : "אין מעגל בעמוד. מציירים אחד עם O ו-Shift, או עם המחוגה"}</span>
        )}
      </div>
    </>
  );
}
