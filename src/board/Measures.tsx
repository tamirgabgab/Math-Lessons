import { useEffect, useRef, useState } from "react";
import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { unit } from "../instruments/geometry";
import { loadSetting } from "../settings";
import { isTypingTarget } from "./boardItems";
import { lineOf, startOf } from "./inkActions";
import { onPoints } from "./labelActions";
import { isClosed } from "./labels";
import { endFor, FIELDS, isTyped, kindOf, NOTHING, sizesOf, typing, type Kind } from "./measure";
import { asOneStep, moveMouse, MOVED, scenePoint, seenAt } from "./overlay";
import type { Point } from "./placement";

/** After something was drawn its sizes can still be typed for this long, from the last key. */
const STAY = 4000;

/**
 * The sizes of a line, an arrow, a rectangle or a circle, beside the mouse while it's drawn and for a moment after it.
 * What is typed is the size: 5, Tab, 30. Mounted before `MagnetLayer`, so a typed size comes before a place that a line is drawn to.
 */
export function Measures({ api }: { api: ExcalidrawImperativeAPI }) {
  const [view, setView] = useState<{ x: number; y: number; fields: { name: string; text: string; typed: boolean; on: boolean }[] } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    /** What is drawn now, or was drawn a moment ago (`done`). `from`: the corner that a shape began at. */
    let own: { id: string; kind: Kind; from: Point; corner: unknown; done: boolean } | null = null;
    let typed = NOTHING;
    /** The last place of the mouse itself, to draw again when only a key was pressed. */
    let mouse: PointerEventInit | null = null;
    /** As it was drawn, before anything was typed after it. */
    let before: ExcalidrawElement | null = null;
    let timer = 0;

    const drawing = () => { const s = api.getAppState(); return s.newElement ?? s.multiElement; };
    const now = (): ExcalidrawElement | undefined => own ? (own.done ? api.getSceneElements().find((el) => el.id === own!.id) : (drawing() ?? undefined)) : undefined;
    /** The last side of a line, or a shape from corner to corner. */
    const ends = (el: ExcalidrawElement): [Point, Point] => {
      if ("points" in el) {
        const line = lineOf(el);
        return [own!.done ? line[line.length - 2] : startOf(el), line[line.length - 1]];
      }
      const { from } = own!;
      return [from, { x: 2 * el.x + el.width - from.x, y: 2 * el.y + el.height - from.y }];
    };
    const show = () => {
      const el = now();
      if (!own || !el) return setView(null);
      const [from, to] = ends(el);
      const sizes = sizesOf(own.kind, from, to, unit());
      const next = { ...seenAt(api, to), fields: FIELDS[own.kind].map((name, i) => ({ name, text: typed.values[i] || sizes[i], typed: Boolean(typed.values[i]), on: isTyped(typed) && typed.at === i })) };
      setView((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    const end = () => {
      window.clearTimeout(timer);
      const was = before;
      own = before = null;
      typed = NOTHING;
      setView(null);
      if (was) asOneStep(api, new Map([[was.id, was]])); // all that was typed
    };
    const wait = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(end, STAY);
    };

    const onChange = () => {
      const el = drawing();
      if (el) {
        // the last corner that was put with a click
        const corner = "lastCommittedPoint" in el ? el.lastCommittedPoint : null;
        if (own?.id !== el.id || own.done) {
          if (own?.done) end();
          const kind = loadSetting("measures") ? kindOf(el.type) : null;
          own = kind && { id: el.id, kind, from: { x: el.x, y: el.y }, corner, done: false };
          typed = NOTHING;
        } else if (corner !== own.corner) {
          own.corner = corner;
          typed = NOTHING; // the next side of the line
        }
      } else if (own && !own.done) {
        own.done = true;
        const made = now();
        // the last corner of a closed shape is the first one too
        if (made && !("points" in made && isClosed(lineOf(made)))) wait();
        else end();
      }
      show();
    };
    const onPointer = (e: PointerEvent) => {
      if (MOVED.has(e)) return;
      if (e.type === "pointerdown" && own?.done) end();
      const { clientX, clientY, pointerId, pointerType, buttons } = e;
      mouse = { clientX, clientY, pointerId, pointerType, buttons, bubbles: true, cancelable: true };
      const el = own && !own.done && isTyped(typed) ? now() : undefined;
      if (!el) return;
      moveMouse(api, e, endFor(own!.kind, ends(el)[0], scenePoint(api, e), typed, unit()));
      Object.defineProperties(e, { shiftKey: { value: false }, altKey: { value: false } });
    };
    const onKey = (e: KeyboardEvent) => {
      if (!own || isTypingTarget(e.target) || ["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
      const next = e.ctrlKey || e.altKey || e.metaKey ? null : typing(typed, e, own.kind);
      const enter = e.key === "Enter" && isTyped(typed);
      if (next || enter) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      if (!next) return void (own.done && end());
      typed = next;
      const el = now();
      if (own.done && el) {
        const [from, to] = ends(el);
        const at = endFor(own.kind, from, to, typed, unit());
        const sized = "points" in el ? newElementWith(onPoints(el, [...lineOf(el).slice(0, -1), at]), { startBinding: null, endBinding: null } as object)
          : newElementWith(el, { x: Math.min(from.x, at.x), y: Math.min(from.y, at.y), width: Math.abs(at.x - from.x), height: Math.abs(at.y - from.y) });
        api.updateScene({ elements: api.getSceneElementsIncludingDeleted().map((x) => (x.id === el.id ? sized : x)), captureUpdate: CaptureUpdateAction.EVENTUALLY });
        before ??= el;
        wait();
      } else if (mouse) {
        // in the next frame, because Excalidraw takes only the first move of each one
        const again = new PointerEvent("pointermove", mouse);
        requestAnimationFrame(() => own && !own.done && ref.current?.parentElement!.querySelector("canvas.interactive")?.dispatchEvent(again));
      }
      show();
    };

    const off = [api.onChange(onChange), api.onScrollChange(() => queueMicrotask(show))];
    const events = ["pointerdown", "pointermove", "pointerup"] as const;
    for (const name of events) window.addEventListener(name, onPointer, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.clearTimeout(timer);
      off.forEach((f) => f());
      events.forEach((name) => window.removeEventListener(name, onPointer, true));
      window.removeEventListener("keydown", onKey, true);
    };
  }, [api]);
  return (
    <div ref={ref} className="magnet-layer" aria-hidden="true">
      {view && (
        <span className="measures" dir="rtl" style={{ left: view.x, top: view.y }}>
          {view.fields.map((f) => <span key={f.name} className={f.on ? "on" : undefined}>{f.name} <b dir="ltr" className={f.typed ? "typed" : undefined}>{f.text}</b></span>)}
        </span>
      )}
    </div>
  );
}
