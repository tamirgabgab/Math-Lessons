import { useMemo, useState } from "react";
import { hashElementsVersion } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { between, dist } from "../instruments/geometry";
import { Icon } from "../ui/icons";
import { magnetsOn } from "./axesActions";
import { addDimension, dimensionAt, removeDimension, setSize, sidesOf, sizeAt, type Dimension } from "./dimensionActions";
import { pulled } from "./magnet";
import { focusBoard, keepFocus, onScreen, passWheel, scenePoint, useBoardChanges, useInHand } from "./overlay";
import type { Point } from "./placement";
import { SizeField } from "./SizeField";

/** On the screen: how near a place the mouse is, and a drag that is long enough to be a line. */
const NEAR = 14;
const LONG = 12;

/** Dimension lines: a click on a side puts one beside it, and a drag stretches one between two places. Then its size is typed. */
export function DimensionTool({ api, onClose }: { api: ExcalidrawImperativeAPI; onClose: () => void }) {
  const [mouse, setMouse] = useState<Point | null>(null);
  const [from, setFrom] = useState<Point | null>(null);
  const [writing, setWriting] = useState<Dimension | null>(null);
  useBoardChanges(api);
  const write = (next: Dimension | null) => {
    setWriting(next);
    if (!next) focusBoard();
  };
  useInHand(api, () => (writing ? write(null) : from ? setFrom(null) : onClose()));
  const version = hashElementsVersion(api.getSceneElements());
  const magnets = useMemo(() => magnetsOn(api.getSceneElements()), [api, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const sides = useMemo(() => sidesOf(api.getSceneElements()), [api, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoom = api.getAppState().zoom.value;
  const snap = (p: Point, start?: Point) => pulled(p, { ...magnets, arcs: [] }, NEAR / zoom, start) ?? p;
  const isLong = (a: Point, b: Point) => dist(a, b) * zoom > LONG;
  const end = mouse && from && isLong(from, mouse) ? snap(mouse, snap(from)) : null;
  const side = mouse && !end ? dimensionAt(sides, mouse, NEAR / zoom) : null;
  const lit = end ? [snap(from!), end] : side && [side.a, side.b];

  const act = (p: Point) => {
    const start = from!;
    setFrom(null);
    setMouse(null);
    if (isLong(start, p)) {
      const a = snap(start);
      return write(addDimension(api, a, snap(p, a)));
    }
    const at = dimensionAt(sides, p, NEAR / zoom);
    if (!at) return;
    if (!sizeAt(api, at)) setSize(api, at, "");
    write(at);
  };

  return (
    <>
      <div
        className="hand-layer turn"
        aria-label="קו מידה"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          write(null);
          e.currentTarget.setPointerCapture(e.pointerId);
          const p = scenePoint(api, e);
          setMouse(p);
          setFrom(p);
        }}
        onPointerMove={(e) => setMouse(scenePoint(api, e))}
        onPointerUp={(e) => from && act(scenePoint(api, e))}
        onPointerCancel={() => setFrom(null)}
        onPointerLeave={() => !from && setMouse(null)}
        onWheel={passWheel}
      >
        <svg aria-hidden="true">{lit && <path className={end ? "mirror" : "side"} d={`M${onScreen(api, lit).join("L")}`} />}</svg>
      </div>
      {writing && (
        <SizeField
          key={`${writing.id} ${writing.key}`} api={api} at={between(writing.a, writing.b, 0.5)} text={sizeAt(api, writing)} name="המידה" placeholder="5, x, h"
          onSave={(text) => setSize(api, writing, text)} onDone={() => write(null)}
        >
          <button type="button" className="icon-btn" title="מחק את קו המידה" aria-label="מחק את קו המידה" onMouseDown={keepFocus} onClick={() => { write(null); removeDimension(api, writing); }}><Icon name="trash" /></button>
        </SizeField>
      )}
      <div className="hand-bar wide" role="toolbar" aria-label="קו מידה" onMouseDown={keepFocus}>
        <span className="hint">לוחצים על צלע, או גוררים בין שתי נקודות, וכותבים מספר או אות</span>
        <span className="divider" />
        <button type="button" onClick={onClose}>סיום (Esc)</button>
      </div>
    </>
  );
}
