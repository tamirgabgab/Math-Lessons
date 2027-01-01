import { useEffect, useState } from "react";
import { CaptureUpdateAction, hashElementsVersion, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { ladder, readParts } from "../math/parts";
import { apart, bondsOf, isSame, lineAt, placesAt, samePart, samePlace, texOf, toggled, type Bond, type Place, type Shape } from "./bond";
import { inside, wider } from "./ink";
import { drawnLine } from "./inkActions";
import { labelOf, labelsOn, MOST } from "./labelActions";
import { keepFocus, onScreen, passWheel, scenePoint, useBoardChanges, useInHand } from "./overlay";
import type { Box, Point } from "./placement";
import { isStroke } from "./sceneUtils";
import { useParts, type Spot } from "./useParts";

let known: { scene: readonly ExcalidrawElement[]; version: number; shapes: Shape[] } | null = null;
/** Everything that is drawn, also in a ready figure. Kept until the board changes, because every move of the mouse asks. */
function shapesIn(api: ExcalidrawImperativeAPI): Shape[] {
  const scene = api.getSceneElements();
  const version = hashElementsVersion(scene);
  if (known?.scene === scene && known.version === version) return known.shapes;
  const shapes = scene.filter((el) => isStroke(el) && !labelOf(el)).map((el) => {
    const line = drawnLine(el); // a line that is bent has many points too
    return { id: el.id, line, labels: [...labelsOn(scene, el).keys()], whole: el.type === "ellipse" || el.type === "freedraw" || line.length > MOST };
  });
  known = { scene, version, shapes };
  return shapes;
}
const REACH = 11;
const placesUnder = (api: ExcalidrawImperativeAPI, p: Point) => placesAt(p, shapesIn(api), REACH / api.getAppState().zoom.value);

/** A bond, and where its part is on the picture of the equation. */
interface Seen { bond: Bond; box: Box }

/** Places of drawings in their colours. */
function Marks({ api, places }: { api: ExcalidrawImperativeAPI; places: readonly (Place & { color?: string })[] }) {
  const shapes = places.length ? shapesIn(api) : [];
  return (
    <svg className="bond-marks" aria-hidden="true">
      {places.map((place, i) => {
        const shape = shapes.find((x) => x.id === place.shape);
        const line = shape && lineAt(shape, place.key);
        const angle = /^a\d|[abq]$/.test(place.key);
        return line && <polyline key={i} className={angle ? "angle" : undefined} style={{ stroke: place.color, fill: angle ? place.color : undefined }} points={onScreen(api, line).join(" ")} />;
      })}
    </svg>
  );
}

/** The bonds of an equation that are chosen by `which`, each with both of its ends in its colour. */
function Lit({ api, id, which, onGone }: { api: ExcalidrawImperativeAPI; id: string; which: (seen: readonly Seen[], zoom: number) => readonly Seen[]; onGone: () => void }) {
  const view = useParts(api, id, () => true, onGone);
  useBoardChanges(api);
  if (!view) return null;
  const lit = which(bondsOf(view.el).filter((b) => isSame(b, view.item.formulas)).flatMap((bond) => { const box = view.boxOf(bond.range, bond.formula); return box ? [{ bond, box }] : []; }), view.zoom);
  return (
    <>
      {view.layer([])}
      {lit.map(({ bond, box }, i) => <span key={i} className="bond-part" style={{ left: view.left + box.x - 3, top: view.top + box.y - 3, width: box.width + 6, height: box.height + 6, ["--bond" as string]: bond.color }} />)}
      <Marks api={api} places={lit.map((x) => x.bond)} />
    </>
  );
}

/** A click on a part of an equation, or on a place of a drawing, lights what it's connected to. A click anywhere else puts it out. */
export function BondLights({ api }: { api: ExcalidrawImperativeAPI }) {
  const [lit, setLit] = useState<{ ids: string[]; at: Point; places: Place[] } | null>(null);
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!(e.target instanceof HTMLCanvasElement) || e.button !== 0) return;
      const equations = api.getAppState().activeTool.type === "selection" ? api.getSceneElements().filter((el) => bondsOf(el).length > 0 && !el.angle) : [];
      if (!equations.length) return setLit(null);
      const at = scenePoint(api, e);
      const on = equations.filter((el) => inside(at, el)).at(-1);
      if (on) return setLit({ ids: [on.id], at, places: [] });
      const places = placesUnder(api, at);
      const ids = equations.filter((el) => bondsOf(el).some((b) => places.some((p) => samePlace(b, p)))).map((el) => el.id);
      setLit(ids.length ? { ids, at, places } : null);
    };
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  }, [api]);
  if (!lit) return null;
  const { at, places } = lit;
  const pick = (el: ExcalidrawElement | undefined) => (seen: readonly Seen[], zoom: number) => {
    if (places.length) return seen.filter(({ bond }) => places.some((p) => samePlace(bond, p)));
    if (!el) return [];
    // the smallest part that the click was on, with everything that it's connected to
    const p = { x: (at.x - el.x) * zoom, y: (at.y - el.y) * zoom };
    const [first] = seen.filter(({ box }) => inside(p, wider(box, 4))).sort((a, b) => a.box.width * a.box.height - b.box.width * b.box.height);
    return first ? seen.filter(({ bond }) => samePart(bond, first.bond)) : [];
  };
  return <>{lit.ids.map((id) => <Lit key={`${id}${at.x},${at.y}`} api={api} id={id} which={pick(api.getSceneElements().find((el) => el.id === id))} onGone={() => setLit(null)} />)}</>;
}

/** Connecting: a click on a part of the equation, and then on a side, a corner or an angle of any drawing. */
export function BondTool({ api, id, onClose }: { api: ExcalidrawImperativeAPI; id: string; onClose: () => void }) {
  const [pick, setPick] = useState<{ spot: Spot; level: number } | null>(null);
  const [over, setOver] = useState<Place | null>(null);
  useInHand(api, onClose);
  const view = useParts(api, id, () => true, onClose);
  if (!view) return null;
  const { el, item } = view;
  const formula = pick?.spot.formula ?? 0;
  const steps = pick ? ladder(readParts(item.formulas[formula]), pick.spot.path) : [];
  const range = pick && steps.length ? steps[pick.level % steps.length] : null;
  const bonds = bondsOf(el).filter((b) => isSame(b, item.formulas));
  const write = (next: Bond[]) =>
    api.updateScene({ elements: api.getSceneElementsIncludingDeleted().map((x) => { const { bonds: _, ...data } = x.customData ?? {}; return x.id === id ? newElementWith(x, { customData: next.length ? { ...data, bonds: next } : data }) : x; }), captureUpdate: CaptureUpdateAction.IMMEDIATELY });
  const part = range && { formula, range, tex: texOf(item.formulas[formula], range) };
  const mine = part ? apart(bonds, part) : bonds;
  return (
    <>
      <div
        className="hand-layer bond"
        aria-label="לחיצה על צלע, קודקוד או זווית"
        onPointerMove={(e) => {
          const next = range && (placesUnder(api, scenePoint(api, e))[0] ?? null);
          setOver((old) => (old && next && samePlace(old, next) ? old : next));
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          const places = placesUnder(api, scenePoint(api, e));
          if (!part || !places.length) return setPick(null);
          write(toggled(bonds, part, places));
        }}
        onWheel={passWheel}
      />
      <div className="bond-parts">
        {view.layer([range ? view.boxOf(range, formula) : null], { onClick: (spot) => setPick(pick?.spot.formula === spot.formula && pick.spot.path.join() === spot.path.join() ? { spot, level: pick.level + 1 } : { spot, level: 0 }) })}
      </div>
      <Lit api={api} id={id} which={(seen) => seen} onGone={onClose} />
      {over && <Marks api={api} places={[over]} />}
      <div className="hand-bar wide" role="toolbar" aria-label="קשר לציור" onMouseDown={keepFocus}>
        <span className="hint">{range ? "עכשיו לוחצים על צלע, קודקוד, זווית או עיגול בציור. לחיצה נוספת על האיבר מסמנת יותר" : "לוחצים על איבר במשוואה"}</span>
        {mine.length < bonds.length && <button type="button" onClick={() => write(mine)}>נתק את האיבר</button>}
        <span className="divider" />
        <button type="button" onClick={onClose}>סיום (Esc)</button>
      </div>
    </>
  );
}
