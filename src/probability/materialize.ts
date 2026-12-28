import {
  CaptureUpdateAction,
  FONT_FAMILY,
  convertToExcalidrawElements,
  exportToSvg,
  getCommonBounds,
  newElementWith,
} from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { Anchor, Skeleton } from "./shapes";
import type { FigureSource } from "../board/boardActions";
import { keepGoto } from "../board/links";
import { ensureVisible, placementCenter } from "../board/sceneUtils";

/** Excalidraw's Nunito draws √ as Ã and lacks Hebrew and the geometry signs, so those texts use another font. */
const SYMBOLS = /[\u0590-\u05FF\u2070-\u209F\u2190-\u25FF\u0370-\u03FF]/;

/**
 * Turns skeletons into real elements: centres texts vertically (Excalidraw handles only
 * the horizontal alignment) and puts everything in one group.
 */
export function materialize(skeletons: Skeleton[], groupId: string = crypto.randomUUID()): ExcalidrawElement[] {
  const withDefaults = skeletons.map((s) =>
    s.type === "text" ? { fontFamily: SYMBOLS.test(s.text) ? FONT_FAMILY.Helvetica : FONT_FAMILY.Nunito, ...s, groupIds: [groupId] } : { ...s, groupIds: [groupId] },
  ) as Skeleton[];
  return convertToExcalidrawElements(withDefaults).map((el) => {
    const { anchor, ...rest } = (el.customData ?? {}) as { anchor?: Anchor };
    if (el.type !== "text" || !anchor) return el;
    return { ...el, y: el.y - el.height / 2, customData: Object.keys(rest).length ? rest : undefined };
  });
}

/** What a figure keeps about itself. It sits on the first element of the group. */
export interface FigureData extends FigureSource {
  kind: "figure";
  /** Width when it was made, to keep the teacher's own resizing when it is changed. */
  baseWidth: number;
}

/** The figure that is selected as a whole group, if it can be opened again in its tool. */
export function selectedFigure(api: ExcalidrawImperativeAPI) {
  const groups = Object.entries(api.getAppState().selectedGroupIds).filter(([, on]) => on);
  return groups.length === 1 ? findFigure(api, groups[0][0]) : null;
}

/** The figure inside a group. Things the teacher grouped with it later aren't part of it. */
export function findFigure(api: ExcalidrawImperativeAPI, groupId: string) {
  const all = api.getSceneElements();
  const holders = all.filter((el) => el.groupIds.includes(groupId) && (el.customData as FigureData | undefined)?.kind === "figure");
  // two figures that were grouped together: it isn't clear which one is meant
  if (holders.length !== 1) return null;
  const own = holders[0].groupIds[0];
  return { groupId: own, groupIds: holders[0].groupIds, elements: all.filter((el) => el.groupIds.includes(own)), data: holders[0].customData as FigureData };
}

/** The same shape, k times bigger. */
export const resized = (el: ExcalidrawElement, k: number): ExcalidrawElement =>
  ({
    ...el,
    x: el.x * k,
    y: el.y * k,
    width: el.width * k,
    height: el.height * k,
    ...("points" in el ? { points: el.points.map(([x, y]) => [x * k, y * k]) } : {}),
    ...(el.type === "text" ? { fontSize: el.fontSize * k } : {}),
  }) as ExcalidrawElement;

/** Adds the diagram on a free spot, selected as one group, or puts it in place of the figure it was opened from. */
export function insertDiagram(api: ExcalidrawImperativeAPI, skeletons: Skeleton[], source?: FigureSource, replace?: string) {
  const old = replace ? findFigure(api, replace) : null;
  const groupId = old?.groupId ?? crypto.randomUUID();
  const natural = materialize(skeletons, groupId);
  if (natural.length === 0) return;
  const box = getCommonBounds(natural);
  const baseWidth = box[2] - box[0];
  const before = old && getCommonBounds(old.elements);
  const k = before && old.data.baseWidth > 0 ? (before[2] - before[0]) / old.data.baseWidth : 1;
  const elements = Math.abs(k - 1) < 0.01 ? natural : natural.map((el) => resized(el, k));
  const [minX, minY, maxX, maxY] = getCommonBounds(elements);
  const center = before ? { x: (before[0] + before[2]) / 2, y: (before[1] + before[3]) / 2 } : placementCenter(api, maxX - minX, maxY - minY);
  const dx = center.x - (minX + maxX) / 2;
  const dy = center.y - (minY + maxY) / 2;
  const data: FigureData | null = source ? keepGoto<FigureData>(old?.elements.find((el) => el.customData?.kind === "figure"), { kind: "figure", ...source, baseWidth }) : null;
  const placed = elements.map((el, i) => ({ ...el, x: el.x + dx, y: el.y + dy, groupIds: old?.groupIds ?? el.groupIds, ...(i === 0 && data ? { customData: data } : {}) }) as ExcalidrawElement);
  const scene = api.getSceneElementsIncludingDeleted();
  const gone = new Set(old?.elements.map((el) => el.id));
  // a changed figure stays under what was drawn on top of it
  const at = old ? scene.findIndex((el) => gone.has(el.id)) : scene.length;
  const rest = scene.map((el) => (gone.has(el.id) ? newElementWith(el, { isDeleted: true }) : el));
  api.updateScene({
    elements: [...rest.slice(0, at), ...placed, ...rest.slice(at)],
    appState: {
      selectedElementIds: Object.fromEntries(placed.map((el) => [el.id, true])),
      selectedGroupIds: { [placed[0].groupIds[placed[0].groupIds.length - 1]]: true },
    },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  ensureVisible(api, placed);
}

let previews = 0;
/** SVG preview for the dialog. */
export async function previewSvg(skeletons: Skeleton[]): Promise<SVGSVGElement | null> {
  const elements = materialize(skeletons);
  if (elements.length === 0) return null;
  const svg = await exportToSvg({
    elements,
    files: null,
    appState: { exportBackground: false, viewBackgroundColor: "#ffffff" },
    exportPadding: 12,
  });
  // Excalidraw anchors a Hebrew text that is aligned to the right by its "end", and in RTL that is its left side
  // it brings only the letters that it needs, under the name of the whole font, and the board would lose the others
  const family = `preview${++previews}`;
  for (const s of svg.querySelectorAll("style")) s.textContent = s.textContent!.replace(/(font-family:\s*)Nunito/g, `$1${family}`);
  for (const t of svg.querySelectorAll('text[font-family^="Nunito"]')) t.setAttribute("font-family", `${family}, ${t.getAttribute("font-family")}`);
  for (const t of svg.querySelectorAll('text[direction="rtl"][text-anchor="end"]')) if (Number(t.getAttribute("x")) > 0) t.setAttribute("text-anchor", "start");
  return svg;
}
