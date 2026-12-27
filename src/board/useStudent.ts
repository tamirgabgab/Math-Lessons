import { useEffect, useRef, useState } from "react";
import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { loadSetting } from "../settings";
import { isTypingTarget } from "./boardItems";
import { actionOf, comboOf } from "./keys";
import { PASSED, pressKey } from "./overlay";
import { isStudents } from "./sceneUtils";

/**
 * The student has the mouse, through the remote control of Zoom. What is written then is marked with `student`, the time when the turn began,
 * and nothing else on the board can be moved or erased.
 */

type Scene = readonly ExcalidrawElement[];
export type StudentTool = "freedraw" | "line" | "eraser";
const TOOLS: readonly string[] = ["freedraw", "line", "eraser"] satisfies StudentTool[];
export const studentLook = () => ({ currentItemStrokeColor: loadSetting("studentColor"), currentItemStrokeWidth: loadSetting("studentWidth"), currentItemOpacity: 100, currentItemStrokeStyle: "solid" }) as Partial<AppState>;

/** The place and the size, so that sticking to an item isn't a step of undo. */
const placeOf = (el: ExcalidrawElement) => [el.id, el.x, el.y, el.width, el.height, "points" in el && el.points.length].join();
const same = (a: Scene, b: Scene) => a.length === b.length && a.every((el, i) => el === b[i] || placeOf(el) === placeOf(b[i]));

/** The same elements, where only these are the ones of the student. */
const withOnly = (all: Scene, his: Scene) => {
  const kept = new Map(his.map((el) => [el.id, el]));
  return all.map((el) => {
    const old = kept.get(el.id);
    if (old) return !el.isDeleted && placeOf(el) === placeOf(old) ? el : newElementWith(el, old as object);
    return isStudents(el) && !el.isDeleted ? newElementWith(el, { isDeleted: true }) : el;
  });
};

/** `turn`: when the student began, or null. */
export function useStudent(api: ExcalidrawImperativeAPI | null, turn: number | null, stop: () => void) {
  const on = turn !== null;
  const [tool, setTool] = useState<StudentTool>("freedraw");
  const [canUndo, setCanUndo] = useState(false);
  /** What the student had on this page after each step. The first is what was there before. */
  const steps = useRef<Scene[]>([]);
  const toolRef = useRef(tool);
  const choose = (next: StudentTool) => {
    setTool((toolRef.current = next));
    api?.setActiveTool({ type: next, locked: true });
  };

  useEffect(() => {
    if (!api || !on) return;
    steps.current = [];
    setCanUndo(false);
    let pressed = false;
    let waiting = false;
    const look = () => {
      waiting = false;
      const s = api.getAppState();
      if (s.isLoading || pressed) return;
      if (s.multiElement) return pressKey("Enter", "Enter"); // a click without dragging, which would go on as a broken line
      if (!TOOLS.includes(s.activeTool.type)) api.setActiveTool({ type: toolRef.current, locked: true });
      if (s.newElement) return;
      const now = api.getSceneElements().filter(isStudents);
      const last = steps.current.at(-1);
      if (last && same(last, now)) return;
      steps.current.push(now);
      setCanUndo(steps.current.length > 1);
    };
    const later = () => {
      if (waiting) return;
      waiting = true;
      queueMicrotask(look);
    };
    later();
    const off = api.onChange(later);

    const block = (e: Event) => {
      if (isTypingTarget(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const down = (e: PointerEvent) => {
      if (!(e.target instanceof HTMLCanvasElement)) return;
      if (e.button > 1) block(e); // the other end of a pen is an eraser of everything
      else pressed = true;
    };
    const up = () => {
      pressed = false;
      later();
    };
    const blocked = ["paste", "cut", "drop", "dragover", "dblclick", "contextmenu"];
    for (const name of blocked) window.addEventListener(name, block, true);
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      off();
      for (const name of blocked) window.removeEventListener(name, block, true);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
    };
  }, [api, on]);

  const undo = () => {
    if (!api || steps.current.length < 2) return;
    steps.current.pop();
    setCanUndo(steps.current.length > 1);
    api.updateScene({ elements: withOnly(api.getSceneElementsIncludingDeleted(), steps.current.at(-1)!), captureUpdate: CaptureUpdateAction.IMMEDIATELY });
  };
  /** The keyboard of the board: only undo, the way out, and Space that moves the board. */
  const onKey = (e: KeyboardEvent) => {
    if (PASSED.has(e) || isTypingTarget(e.target) || (e.target instanceof Element && e.target.closest(".sim-body"))) return;
    const run = actionOf(e) === "student" ? stop : comboOf(e) === "Ctrl+Z" ? undo : null;
    if (run) {
      e.preventDefault();
      run();
    }
    if (e.key !== " ") e.stopPropagation();
  };
  return { tool, choose, canUndo, undo, onKey: on ? onKey : null };
}
