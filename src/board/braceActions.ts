import { useEffect } from "react";
import { CaptureUpdateAction, convertToExcalidrawElements, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { parseParagraph } from "../para/parse";
import { renderParagraph } from "../para/renderParagraph";
import { loadSetting } from "../settings";
import { besideItems, bracePicture, follow, sameBox, type Side } from "./brace";
import type { Box } from "./placement";
import { ensureVisible, isNote } from "./sceneUtils";
import { addFile, PIXEL_SCALE, type FileStore } from "./svgElement";
import { boxOf } from "./units";

/** A brace with an explanation, beside the items that it belongs to. It isn't in one group with them, so each of them stays an item of its own. */

export interface BraceValue { source: string; fontSize: number; color: string; side: Side }
export interface BraceData extends BraceValue {
  kind: "brace";
  baseWidth: number;
  /** The items beside it. */
  of: string[];
  /** Where they were when it was drawn. */
  at: Box;
}

/** A brace beside something that was cut is beside all of its pieces. `added`: the new pieces of each one. */
export function withPieces(el: ExcalidrawElement, added: ReadonlyMap<string, readonly string[]>): ExcalidrawElement {
  const of = getBraceData(el)?.of;
  return of?.some((id) => added.get(id)?.length) ? newElementWith(el, { customData: { ...el.customData, of: of.flatMap((id) => [id, ...(added.get(id) ?? [])]) } }) : el;
}
export function getBraceData(el: ExcalidrawElement | null | undefined): BraceData | null {
  const data = el?.customData as BraceData | undefined;
  return el?.type === "image" && data?.kind === "brace" ? data : null;
}
export const isBrace = (el: ExcalidrawElement | null | undefined): el is ExcalidrawImageElement => getBraceData(el) !== null;

/** A long explanation goes on to more lines. */
const WIDTH = 15;

function render({ source, fontSize, color, side }: BraceValue, span: number) {
  const text = source.trim() ? renderParagraph(parseParagraph(source.trim()), { fontSize, color, width: fontSize * WIDTH, pixelScale: PIXEL_SCALE }) : null;
  return bracePicture({ span, side, fontSize, color, text, scale: PIXEL_SCALE });
}

/** The same brace with something else in it, or beside other items. Its size by hand isn't kept, because its height comes from the items. */
export function redrawBrace(store: FileStore, el: ExcalidrawImageElement, change: Partial<BraceValue & Pick<BraceData, "of" | "at">>): ExcalidrawImageElement {
  const old = getBraceData(el)!;
  const next = { ...old, ...change };
  const picture = render(next, next.at.height);
  const place = next.side !== old.side || change.of ? besideItems(next.at, picture, next.side) : follow(el, old.at, next.at, picture, next.side);
  return newElementWith(el, { ...place, width: picture.width, height: picture.height, fileId: addFile(store, picture.svg), status: "saved", customData: { ...next, baseWidth: picture.width } });
}

/** What a brace would go beside: the selected items, without the notes of an equation and without another brace. */
export function bracedItems(api: ExcalidrawImperativeAPI): { items: ExcalidrawElement[]; brace: ExcalidrawImageElement | null } {
  const { selectedElementIds } = api.getAppState();
  const chosen = api.getSceneElements().filter((el) => selectedElementIds[el.id] && !el.locked);
  return { items: chosen.filter((el) => !isNote(el) && !isBrace(el) && !("containerId" in el && el.containerId)), brace: (chosen.find(isBrace) as ExcalidrawImageElement | undefined) ?? null };
}

export const braceDefaults = (): Omit<BraceValue, "source"> => ({ fontSize: loadSetting("paragraphSize"), color: loadSetting("paragraphColor"), side: "right" });

const put = (api: ExcalidrawImperativeAPI, el: ExcalidrawElement) => {
  api.updateScene({
    elements: api.getSceneElementsIncludingDeleted().map((old) => (old.id === el.id ? el : old)),
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  api.addFiles([]); // draws the new picture now
};

export function addBrace(api: ExcalidrawImperativeAPI, items: readonly ExcalidrawElement[], source: string) {
  const value = { ...braceDefaults(), source };
  const at = boxOf(items);
  const picture = render(value, at.height);
  const data: BraceData = { kind: "brace", ...value, baseWidth: picture.width, of: items.map((el) => el.id), at };
  const [el] = convertToExcalidrawElements([{ type: "image", fileId: addFile(api, picture.svg), ...besideItems(at, picture, value.side), width: picture.width, height: picture.height, status: "saved", customData: data }]);
  api.updateScene({
    elements: [...api.getSceneElementsIncludingDeleted(), el],
    appState: { selectedElementIds: { [el.id]: true }, selectedGroupIds: {} },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  ensureVisible(api, [el]);
}

/** Another text or side, or other items (`items`). */
export function changeBrace(api: ExcalidrawImperativeAPI, id: string, change: Partial<BraceValue>, items?: readonly ExcalidrawElement[]) {
  const el = api.getSceneElements().find((x) => x.id === id);
  if (isBrace(el)) put(api, redrawBrace(api, el, { ...change, ...(items ? { of: items.map((x) => x.id), at: boxOf(items) } : {}) }));
}

/**
 * Keeps every brace beside its items when they move, grow or are deleted. This isn't a step of undo: when the items go back, the brace follows them again.
 * A brace that was moved by hand keeps the distance that it was given.
 */
export function useBraces(api: ExcalidrawImperativeAPI | null) {
  useEffect(() => {
    if (!api) return;
    // each brace as it was seen last, with the place of its items
    const seen = new Map<string, { of: string; brace: Box; at: Box }>();
    const fit = () => {
      const s = api.getAppState();
      if (s.isLoading || s.selectedElementsAreBeingDragged || s.isResizing || s.isRotating || s.newElement) return;
      const scene = api.getSceneElements();
      const braces = scene.filter(isBrace);
      if (!braces.length) return;
      const byId = new Map(scene.map((el) => [el.id, el]));
      const taken = new Set<string>();
      const next = new Map<string, ExcalidrawElement>();
      for (const el of braces) {
        const data = getBraceData(el)!;
        const key = data.of.join();
        const items = data.of.flatMap((id) => byId.get(id) ?? []);
        // a copy of a brace still has the items of the first one, and stays where it is
        if (!items.length || taken.has(key)) continue;
        taken.add(key);
        const now = boxOf(items);
        const last = seen.get(el.id);
        const before = last?.of === key ? last : { brace: el, at: data.at };
        let fitted = el;
        if (!sameBox(now, before.at)) {
          const own = { ...el, x: before.brace.x, y: before.brace.y, width: before.brace.width, height: before.brace.height, customData: { ...data, at: before.at } } as ExcalidrawImageElement;
          if (Math.abs(now.height - data.at.height) > 0.5) fitted = newElementWith(el, pick(redrawBrace(api, own, { at: now })));
          else fitted = newElementWith(el, { ...follow(own, before.at, now, el, data.side), customData: { ...data, at: now } });
          next.set(el.id, fitted);
        } else if (!sameBox(now, data.at)) next.set(el.id, newElementWith(el, { customData: { ...data, at: now } }));
        seen.set(el.id, { of: key, brace: { x: fitted.x, y: fitted.y, width: fitted.width, height: fitted.height }, at: now });
      }
      if (!next.size) return;
      api.updateScene({ elements: api.getSceneElementsIncludingDeleted().map((el) => next.get(el.id) ?? el), captureUpdate: CaptureUpdateAction.NEVER });
      api.addFiles([]);
    };
    let waiting = false;
    const later = () => {
      if (waiting) return;
      waiting = true;
      queueMicrotask(() => {
        waiting = false;
        fit();
      });
    };
    later();
    return api.onChange(later);
  }, [api]);
}

const pick = ({ x, y, width, height, fileId, status, customData }: ExcalidrawImageElement) => ({ x, y, width, height, fileId, status, customData });
