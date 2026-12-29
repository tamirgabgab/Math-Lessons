import { useEffect, useRef, type RefObject } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { loadSetting } from "../settings";
import { setDropTarget } from "./drag";
import { focusBoard, scenePoint } from "./overlay";
import { joinAt, type Point } from "./placement";
import { isNote } from "./sceneUtils";
import { setSpot } from "./spot";
import { boxOf } from "./units";
import { onScreen } from "./useBarPlace";

/** What is dragged from a panel can be let go on this board. */
export function useDropTarget(api: ExcalidrawImperativeAPI | null, board: RefObject<HTMLElement | null>, before: () => void) {
  const latest = useRef(before);
  latest.current = before;
  useEffect(() => {
    if (!api) return;
    const joinOf = (at: Point) => {
      const all = api.getSceneElements().filter((el) => !isNote(el)).map((el) => ({ id: el.id, kind: (el.customData as { kind?: string } | undefined)?.kind, ...boxOf([el]) }));
      return joinAt(scenePoint(api, { clientX: at.x, clientY: at.y }), all.filter((b) => b.kind === "math" || b.kind === "para"), all, loadSetting("lineGap"));
    };
    setDropTarget({
      look: (at, line) => {
        const r = board.current?.getBoundingClientRect();
        if (!r || at.x < r.left || at.x > r.right || at.y < r.top || at.y > r.bottom || document.elementsFromPoint(at.x, at.y).some((el) => el.closest(".tool-panel"))) return null;
        const join = line ? joinOf(at) : null;
        const el = join && api.getSceneElements().find((x) => x.id === join.id);
        if (!join || !el) return { guide: null };
        const s = api.getAppState();
        const b = onScreen(s, boxOf([el]));
        const half = (loadSetting("lineGap") * s.zoom.value) / 2;
        return { guide: { x: b.x + s.offsetLeft, y: b.y + s.offsetTop + (join.side === "below" ? b.height + half : -half), width: b.width, height: 0 } };
      },
      drop: (at, line, run) => {
        latest.current();
        setSpot(api, { ...scenePoint(api, { clientX: at.x, clientY: at.y }), middle: true, join: (line && joinOf(at)) || undefined });
        run();
        setSpot(api, null);
        focusBoard();
      },
    });
    return () => setDropTarget(null);
  }, [api, board]);
}
