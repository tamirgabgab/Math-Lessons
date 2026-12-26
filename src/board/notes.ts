import { CaptureUpdateAction, convertToExcalidrawElements, FONT_FAMILY, getCommonBounds, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { notePlace, type Box } from "./placement";
import { ensureVisible } from "./sceneUtils";

/** A short text with an arrow to a part of an equation. They are one group with the equation, so they move together. */
export function addNote(api: ExcalidrawImperativeAPI, id: string, part: Box, text: string, color: string, fontSize: number) {
  const scene = api.getSceneElementsIncludingDeleted();
  const item = scene.find((el) => el.id === id);
  if (!item || !text.trim()) return;
  const [note] = convertToExcalidrawElements([{ type: "text", x: 0, y: 0, text: text.trim(), fontSize, fontFamily: FONT_FAMILY.Helvetica, strokeColor: color, textAlign: "center" }]);
  const others = scene.filter((el) => !el.isDeleted && el.id !== id).map((el): Box => {
    const [x1, y1, x2, y2] = getCommonBounds([el]);
    return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
  });
  const place = notePlace(item, part, note, others, item.customData?.kind === "para");
  const [start] = place.arrow;
  const [arrow] = convertToExcalidrawElements([
    {
      type: "arrow",
      x: start.x,
      y: start.y,
      points: place.arrow.map((p) => [p.x - start.x, p.y - start.y]),
      strokeColor: color,
      strokeWidth: 2,
      roughness: 0,
      endArrowhead: "arrow",
      ...(place.arrow.length > 2 ? { roundness: { type: 2 } } : {}),
    } as never,
  ]);
  const groupIds = item.groupIds.length ? item.groupIds : [crypto.randomUUID()];
  const added = [{ ...note, x: place.x, y: place.y }, arrow].map((el) => ({ ...el, groupIds, customData: { note: true } }) as ExcalidrawElement);
  const elements = [...scene.map((el) => (el.id === id ? newElementWith(el, { groupIds }) : el)), ...added];
  const group = groupIds[groupIds.length - 1];
  api.updateScene({
    elements,
    appState: { selectedElementIds: Object.fromEntries(elements.filter((el) => !el.isDeleted && el.groupIds.includes(group)).map((el) => [el.id, true])), selectedGroupIds: { [group]: true } },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  ensureVisible(api, [added[0]]);
}
