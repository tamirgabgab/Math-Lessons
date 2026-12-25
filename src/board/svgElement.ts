import { CaptureUpdateAction, convertToExcalidrawElements, newElementWith } from "@excalidraw/excalidraw";
import type { BinaryFileData, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawImageElement, FileId } from "@excalidraw/excalidraw/element/types";
import { svgToDataURL } from "../math/latexToSvg";
import { ensureVisible, placeNewItem } from "./sceneUtils";

/** Intrinsic SVG resolution multiplier, so pictures stay sharp when zoomed in. */
export const PIXEL_SCALE = 3;

/**
 * Adds a rendered SVG (equation, paragraph) to the board, or replaces an existing one in place.
 * `data.baseWidth` is the width at scale 1; it keeps the user's own resizing when editing.
 */
export function upsertSvg(
  api: ExcalidrawImperativeAPI,
  rendered: { svg: string; width: number; height: number },
  data: { kind: string; baseWidth: number },
  existing?: ExcalidrawImageElement,
  align: "left" | "right" = "left",
) {
  const file: BinaryFileData = {
    id: crypto.randomUUID() as FileId,
    dataURL: svgToDataURL(rendered.svg) as BinaryFileData["dataURL"],
    mimeType: "image/svg+xml",
    created: Date.now(),
  };
  api.addFiles([file]);
  const elements = api.getSceneElementsIncludingDeleted();

  if (existing) {
    const current = (elements.find((el) => el.id === existing.id) ?? existing) as ExcalidrawImageElement;
    const old = current.customData as { baseWidth?: number } | undefined;
    const userScale = old?.baseWidth ? current.width / old.baseWidth : 1;
    const width = rendered.width * userScale;
    const next = newElementWith(current, {
      fileId: file.id,
      // Hebrew text grows to the left: its right edge stays where it was
      x: align === "right" ? current.x + current.width - width : current.x,
      width,
      height: rendered.height * userScale,
      customData: data,
      status: "saved",
    });
    api.updateScene({
      elements: elements.map((el) => (el.id === existing.id ? next : el)),
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
    return;
  }

  const pos = placeNewItem(api, rendered.width, rendered.height, { align });
  const [el] = convertToExcalidrawElements([
    { type: "image", fileId: file.id, x: pos.x, y: pos.y, width: rendered.width, height: rendered.height, status: "saved", customData: data },
  ]);
  api.updateScene({
    elements: [...elements, el],
    appState: { selectedElementIds: { [el.id]: true } },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  ensureVisible(api, [el]);
}
