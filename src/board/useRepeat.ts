import { useEffect, useRef } from "react";
import { CaptureUpdateAction } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { getMathData } from "../math/insertEquation";
import { toast } from "../ui/dialogs";
import { changeOf, withChange, type LookChange } from "./look";
import { applyLook, lookOf } from "./lookActions";
import { isNote, singleSelected } from "./sceneUtils";

/** An action on items, ready to be done again on others. Says how many of them took it. */
type Again = (api: ExcalidrawImperativeAPI, items: readonly ExcalidrawElement[]) => number;

const restyled = (change: LookChange): Again => (api, items) => applyLook(api, items, (el) => withChange(lookOf(el), change));
/** For what is done on one equation at a time. All of them are one step of undo, and one that it doesn't fit is left as it is. */
export const onEquations = (run: (api: ExcalidrawImperativeAPI, el: ExcalidrawImageElement) => unknown): Again => (api, items) => {
  const equations = items.filter(getMathData);
  const later: ExcalidrawImperativeAPI = { ...api, updateScene: (scene) => api.updateScene({ ...scene, captureUpdate: CaptureUpdateAction.EVENTUALLY }) };
  const before = api.getSceneElementsIncludingDeleted();
  const errors: unknown[] = [];
  for (const el of equations) {
    try {
      run(later, el as ExcalidrawImageElement);
    } catch (e) {
      errors.push(e);
    }
  }
  const done = equations.length - errors.length;
  if (errors.length && !done) throw errors[0];
  // Excalidraw doesn't put in a step of undo what is already on the board
  const after = api.getSceneElementsIncludingDeleted();
  api.updateScene({ elements: before, captureUpdate: CaptureUpdateAction.EVENTUALLY });
  api.updateScene({ elements: after, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
  if (errors.length) toast(`נעשה ב-${done} מתוך ${equations.length} משוואות. בשאר זה לא מתאים.`);
  return done;
};

/** The last thing that was done on an item, for the key that does it again on what is selected now. */
export function useRepeat(api: ExcalidrawImperativeAPI | null) {
  const last = useRef<Again | null>(null);
  const remember = (again: Again) => void (last.current = again);
  // resizing by hand is Excalidraw's own
  useEffect(() => {
    if (!api) return;
    let resizing = false;
    return api.onChange((_, s) => {
      const size = resizing && !s.isResizing ? lookOf(singleSelected(api))?.size : undefined;
      if (size) remember(restyled({ size }));
      resizing = s.isResizing;
    });
  }, [api]);

  return {
    remember,
    /** Runs a change of an item, and remembers what it did to its style. */
    watch: (api: ExcalidrawImperativeAPI, el: ExcalidrawElement | undefined, run: () => void) => {
      const before = lookOf(el);
      run();
      const change = changeOf(before, lookOf(api.getSceneElements().find((x) => x.id === el?.id)));
      if (change) remember(restyled(change));
    },
    repeat: (api: ExcalidrawImperativeAPI) => {
      const { selectedElementIds } = api.getAppState();
      const items = api.getSceneElements().filter((el) => selectedElementIds[el.id] && !isNote(el));
      if (!last.current) toast("עוד אין פעולה לחזור עליה: מסגרת, גודל, צבע, חותמת, הצבה או פעולה על שני האגפים.");
      else if (!items.length) toast("מסמנים פריט, והפעולה האחרונה נעשית גם עליו.");
      else if (!last.current(api, items)) toast("הפעולה האחרונה לא מתאימה לפריט הזה.");
    },
  };
}
