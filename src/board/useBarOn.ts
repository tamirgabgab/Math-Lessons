import { useEffect, useRef, type RefObject } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { boxOf } from "./units";
import { useBarPlace } from "./useBarPlace";
import { useBoardFocus } from "./useParts";

/** A bar that is open while these elements are selected. Returns them. */
export function useBarOn(api: ExcalidrawImperativeAPI, ref: RefObject<HTMLElement | null>, ids: readonly string[], onClose: () => void) {
  const find = () => { const { selectedElementIds: on } = api.getAppState(); return api.getSceneElements().filter((el) => on[el.id] && ids.includes(el.id)); };
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const check = () => { if (find().length !== ids.length || api.getAppState().activeTool.type !== "selection") close.current(); };
    check(); // the page may have changed under the bar
    return api.onChange(check);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, ids.join()]);
  useBoardFocus();
  useBarPlace(api, ref, () => { const els = find(); return els.length ? boxOf(els) : null; });
  return find();
}
