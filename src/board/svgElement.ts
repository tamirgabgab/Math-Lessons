import { CaptureUpdateAction, convertToExcalidrawElements, newElementWith } from "@excalidraw/excalidraw";
import type { BinaryFileData, BinaryFiles, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement, FileId } from "@excalidraw/excalidraw/element/types";
import { svgToDataURL } from "../math/latexToSvg";
import { withInk } from "./inkActions";
import { keepGoto } from "./links";
import type { Point } from "./placement";
import { ensureVisible, placeNewItem } from "./sceneUtils";

/** Intrinsic SVG resolution multiplier, so pictures stay sharp when zoomed in. */
export const PIXEL_SCALE = 3;

type Rendered = { svg: string; width: number; height: number };
type SvgData = { kind: string; baseWidth: number; lead?: number };

/** Where new pictures go: the board, or a page that isn't on it now. */
export type FileStore = Pick<ExcalidrawImperativeAPI, "addFiles">;

/** A lesson that isn't on the board. */
export const storeIn = (files: BinaryFiles): FileStore => ({ addFiles: (list) => list.forEach((f) => { files[f.id] = f; }) });

export function addFile(api: FileStore, svg: string): FileId {
  const file: BinaryFileData = { id: crypto.randomUUID() as FileId, dataURL: svgToDataURL(svg) as BinaryFileData["dataURL"], mimeType: "image/svg+xml", created: Date.now() };
  api.addFiles([file]);
  return file.id;
}

/** A new element for a picture, at any place. */
export const pictureElement = (fileId: FileId, { width, height }: { width: number; height: number }, customData: object, { x, y }: Point = { x: 0, y: 0 }): ExcalidrawImageElement =>
  convertToExcalidrawElements([{ type: "image", fileId, x, y, width, height, status: "saved", customData: { ...customData } }])[0] as ExcalidrawImageElement;

/**
 * The same element with another picture, in the user's own size. `down`: how far the picture moves at scale 1,
 * so that what is written stays where it was.
 */
export function redrawn(api: FileStore, current: ExcalidrawImageElement, rendered: Rendered, data: SvgData, align: "left" | "right" = "left", down = 0): ExcalidrawImageElement {
  const old = current.customData as { baseWidth?: number; lead?: number } | undefined;
  const userScale = old?.baseWidth ? current.width / old.baseWidth : 1;
  const width = rendered.width * userScale;
  return newElementWith(current, {
    fileId: addFile(api, rendered.svg),
    // Hebrew text grows to the left: its right edge stays where it was. An equation stays in place when it gets a number
    x: align === "right" ? current.x + current.width - width : current.x + ((old?.lead ?? 0) - (data.lead ?? 0)) * userScale,
    y: current.y + down * userScale,
    width,
    height: rendered.height * userScale,
    customData: keepGoto(current, data),
    status: "saved",
  });
}

/**
 * Adds a rendered SVG (equation, paragraph) to the board, or replaces an existing one in place.
 * `data.baseWidth` is the width at scale 1; it keeps the user's own resizing when editing.
 */
export function upsertSvg(
  api: ExcalidrawImperativeAPI,
  rendered: Rendered,
  data: SvgData,
  existing?: ExcalidrawImageElement,
  align: "left" | "right" = "left",
  /** `x`: where a line under the item above starts. `above`: that item, which changes in the same step of undo. `corner`: the exact place of its right upper corner. */
  { x, above, down, corner }: { x?: number; above?: ExcalidrawImageElement; down?: number; corner?: Point } = {},
): string {
  const elements = api.getSceneElementsIncludingDeleted();
  if (existing) {
    const current = (elements.find((el) => el.id === existing.id) ?? existing) as ExcalidrawImageElement;
    const next = redrawn(api, current, rendered, data, align, down);
    const changed = withInk(elements, new Map([[current.id, next]]));
    api.updateScene({ elements: elements.map((el) => changed.get(el.id) ?? el), captureUpdate: CaptureUpdateAction.IMMEDIATELY });
    return existing.id;
  }

  const pos = corner ? { x: corner.x - rendered.width, y: corner.y } : placeNewItem(api, rendered.width, rendered.height, { align, x, above });
  const el = pictureElement(addFile(api, rendered.svg), rendered, data, pos);
  api.updateScene({
    elements: [...elements.map((old) => (old.id === above?.id ? above : old)), el],
    appState: { selectedElementIds: { [el.id]: true } },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  ensureVisible(api, [el]);
  return el.id;
}

/** A box in the size of what is under it. */
export const coverPicture = (w: number, h: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w * PIXEL_SCALE}" height="${h * PIXEL_SCALE}" viewBox="0 0 ${w} ${h}"><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="6" fill="#f1f3f5" stroke="#868e96" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${w / 2}" y="${h / 2}" dy="0.35em" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${Math.min(22, h * 0.7)}" fill="#495057">?</text></svg>`;
/** An equation or a paragraph that is still under its box. */
export const isCovered = (el: ExcalidrawElement) => Boolean(el.customData?.covered);
