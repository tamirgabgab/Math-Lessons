import { CaptureUpdateAction, convertToExcalidrawElements, newElementWith } from "@excalidraw/excalidraw";
import type { BinaryFileData, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement, FileId } from "@excalidraw/excalidraw/element/types";
import { axesPicture, curvePicture, readAxes, written, type AxesConfig, type Picture } from "../axes/axes";
import type { Drawn } from "../instruments/geometry";
import { svgToDataURL } from "../math/latexToSvg";
import type { Wall } from "./fill";
import { keepGoto } from "./links";
import { magnetsOf } from "./magnet";
import { overlaps } from "./placement";
import { ensureVisible, placementCenter, viewBox } from "./sceneUtils";

/**
 * Empty axes on the board. The picture is locked, so that the pen writes on it and the eraser takes only the ink.
 * A function that was revealed is a second picture, exactly over the first one and over the ink.
 */
export interface AxesData {
  kind: "axes";
  config: AxesConfig;
  baseWidth: number;
}
interface CurveData {
  kind: "axes-curve";
  /** The axes it lies on. */
  of: string;
  index: number;
}

export function getAxesData(el: ExcalidrawElement | null | undefined): AxesData | null {
  const data = el?.customData as AxesData | undefined;
  return el?.type === "image" && data?.kind === "axes" ? data : null;
}
/** The two axes as lines, for whatever works with lines on the board. */
export const axesLines = (elements: readonly ExcalidrawElement[]): Drawn[] =>
  elements.flatMap((el) => {
    const data = getAxesData(el);
    if (!data) return [];
    const { plane, width, height } = readAxes(data.config);
    const k = el.width / data.baseWidth;
    const line = (x1: number, y1: number, x2: number, y2: number): Drawn => ({ type: "line", x: el.x + k * x1, y: el.y + k * y1, width: k * (x2 - x1), height: k * (y2 - y1), angle: 0, points: [[0, 0], [k * (x2 - x1), k * (y2 - y1)]] });
    const [x, y] = [plane.X(0), plane.Y(0)];
    return [...(x > 0 && x < width ? [line(x, 0, x, height)] : []), ...(y > 0 && y < height ? [line(0, y, width, y)] : [])];
  });
/** The axes as walls that an area or a line ends at. */
export const axesWalls = (elements: readonly ExcalidrawElement[]): Wall[] => axesLines(elements).map((l) => ({ id: "axes", points: l.points!.map(([x, y]) => ({ x: l.x + x, y: l.y + y })) }));
/** What a tool over the board can snap to: everything, with the axes. */
export const magnetsOn = (elements: readonly ExcalidrawElement[]) => magnetsOf([...elements, ...axesLines(elements)]);
/** The empty axes that are on the screen now (the top ones, if there are several). */
export const visibleAxes = (api: ExcalidrawImperativeAPI) => api.getSceneElements().filter((el) => getAxesData(el) && overlaps(el, viewBox(api))).at(-1);
function curveData(el: ExcalidrawElement): CurveData | null {
  const data = el.customData as CurveData | undefined;
  return data?.kind === "axes-curve" ? data : null;
}
export const isCurve = (el: ExcalidrawElement) => curveData(el) !== null;
/** The axes that a function was revealed on. */
export const curveOf = (el: ExcalidrawElement) => curveData(el)?.of;
/** Which functions are on the screen now. */
export const revealed = (elements: readonly ExcalidrawElement[], id: string) => elements.filter((el) => !el.isDeleted && curveData(el)?.of === id).map((el) => curveData(el)!.index);

function addFile(api: ExcalidrawImperativeAPI, { svg }: Picture): FileId {
  const id = crypto.randomUUID() as FileId;
  api.addFiles([{ id, dataURL: svgToDataURL(svg) as BinaryFileData["dataURL"], mimeType: "image/svg+xml", created: Date.now() }]);
  return id;
}

const image = (fileId: FileId, box: Pick<ExcalidrawElement, "x" | "y" | "width" | "height">, customData: AxesData | CurveData, locked: boolean, groupIds: readonly string[] = []) =>
  convertToExcalidrawElements([{ type: "image", fileId, x: box.x, y: box.y, width: box.width, height: box.height, status: "saved", customData: customData as unknown as Record<string, unknown>, locked, groupIds }])[0];

/** Adds axes on a free place, or changes the ones that the tool was opened from. */
export function insertAxes(api: ExcalidrawImperativeAPI, config: AxesConfig, replace?: string) {
  const axes = readAxes(config);
  const picture = axesPicture(axes);
  const data: AxesData = { kind: "axes", config: { ...config, functions: written(config) }, baseWidth: picture.width };
  const scene = api.getSceneElementsIncludingDeleted();
  const old = scene.find((el) => el.id === replace && !el.isDeleted) as ExcalidrawImageElement | undefined;
  const fileId = addFile(api, picture);
  if (old) {
    const k = old.width / (getAxesData(old)?.baseWidth ?? old.width);
    const next = newElementWith(old, { fileId, width: picture.width * k, height: picture.height * k, customData: keepGoto(old, data), status: "saved" });
    // what was revealed belongs to the axes as they were
    api.updateScene({ elements: scene.map((el) => (el === old ? next : curveData(el)?.of === old.id ? newElementWith(el, { isDeleted: true }) : el)), captureUpdate: CaptureUpdateAction.IMMEDIATELY });
    return;
  }
  const c = placementCenter(api, picture.width, picture.height);
  const el = image(fileId, { x: c.x - picture.width / 2, y: c.y - picture.height / 2, width: picture.width, height: picture.height }, data, true);
  api.updateScene({ elements: [...scene, el], appState: { selectedElementIds: {} }, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
  ensureVisible(api, [el]);
}

/** Puts the exact graph over what was drawn by hand, or takes it off. It isn't a step of Ctrl+Z, which stays for the ink. */
export function toggleCurve(api: ExcalidrawImperativeAPI, id: string, index: number) {
  const scene = api.getSceneElementsIncludingDeleted();
  const el = scene.find((e) => e.id === id && !e.isDeleted);
  const data = getAxesData(el);
  if (!el || !data) return;
  const there = scene.filter((e) => !e.isDeleted && curveData(e)?.of === id && curveData(e)?.index === index);
  const elements = there.length
    ? scene.map((e) => (there.includes(e) ? newElementWith(e, { isDeleted: true }) : e))
    : [...scene, image(addFile(api, curvePicture(readAxes(data.config), index)), el, { kind: "axes-curve", of: id, index }, el.locked, el.groupIds)];
  api.updateScene({ elements, captureUpdate: CaptureUpdateAction.NEVER });
}

/** Unlocked axes can be moved, resized and deleted, together with the functions on them. What was drawn inside them is selected too, so it moves along. */
export function setAxesLocked(api: ExcalidrawImperativeAPI, id: string, locked: boolean) {
  const group = crypto.randomUUID();
  const mine = new Set<string>();
  const elements = api.getSceneElementsIncludingDeleted().map((el) => {
    if (el.isDeleted || (el.id !== id && curveData(el)?.of !== id)) return el;
    mine.add(el.id);
    return newElementWith(el, { locked, groupIds: locked ? [] : [group] });
  });
  const box = elements.find((el) => el.id === id);
  const within = (el: ExcalidrawElement) => box && !el.isDeleted && !el.locked && el.x >= box.x && el.y >= box.y && el.x + el.width <= box.x + box.width && el.y + el.height <= box.y + box.height;
  for (const el of elements) if (within(el) && el.groupIds.length === 0) mine.add(el.id);
  if (!locked) api.setActiveTool({ type: "selection" });
  api.updateScene({
    elements,
    appState: locked ? { selectedElementIds: {}, selectedGroupIds: {} } : { selectedElementIds: Object.fromEntries([...mine].map((x) => [x, true])), selectedGroupIds: { [group]: true } },
    captureUpdate: CaptureUpdateAction.NEVER,
  });
}
