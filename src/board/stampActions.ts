import { CaptureUpdateAction, convertToExcalidrawElements, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { getMathData } from "../math/insertEquation";
import { getParaData } from "../para/insertParagraph";
import { parseParagraph } from "../para/parse";
import { renderParagraph } from "../para/renderParagraph";
import { loadSetting } from "../settings";
import type { Picture } from "./brace";
import type { Point } from "./placement";
import { ensureVisible, isNote } from "./sceneUtils";
import { besideLine, lineOf, stampPicture, type Stamp } from "./stamps";
import { addFile, PIXEL_SCALE } from "./svgElement";
import { boxOf } from "./units";

/** Stamps on the board. A stamp beside an equation is one of its notes: they move together, and the equation can still be chosen alone. */

interface StampData { kind: "stamp"; stamp: string; note: true; baseWidth: number }
const getStampData = (el: ExcalidrawElement | null | undefined): StampData | null => {
  const data = el?.customData as StampData | undefined;
  return el?.type === "image" && data?.kind === "stamp" ? data : null;
};
export const isStamp = (el: ExcalidrawElement | null | undefined) => getStampData(el) !== null;

export function drawStamp(stamp: Stamp, size: number): Picture {
  if (stamp.mark) return stampPicture(stamp, size, null, PIXEL_SCALE);
  const words = (text: string) => renderParagraph(parseParagraph(`**${text.replace(/\*/g, "")}**`), { fontSize: size * 0.72, color: stamp.color, width: size * 30, pixelScale: PIXEL_SCALE });
  try {
    return stampPicture(stamp, size, words(stamp.label), PIXEL_SCALE);
  } catch {
    // a formula that isn't finished, in one of the teacher's own
    return stampPicture(stamp, size, words(stamp.label.replace(/[\\$]/g, "")), PIXEL_SCALE);
  }
}

/** The size of the letters of an item, as they are seen. */
const lettersOf = (el: ExcalidrawElement): number => {
  const data = getMathData(el) ?? getParaData(el);
  return data ? (data.fontSize * el.width) / data.baseWidth : loadSetting("equationSize");
};
const isLine = (el: ExcalidrawElement) => Boolean(getMathData(el) ?? getParaData(el));

function make(api: ExcalidrawImperativeAPI, stamp: Stamp, picture: Picture, at: Point): ExcalidrawElement {
  const data: StampData = { kind: "stamp", stamp: stamp.id, note: true, baseWidth: picture.width };
  const [el] = convertToExcalidrawElements([{ type: "image", fileId: addFile(api, picture.svg), ...at, width: picture.width, height: picture.height, status: "saved", customData: data }]);
  return el;
}

/** What a stamp would go beside. Several equations get one each, and any other selection gets one for all of it. */
export function stampTargets(api: ExcalidrawImperativeAPI): ExcalidrawElement[][] {
  const { selectedElementIds } = api.getAppState();
  const chosen = api.getSceneElements().filter((el) => selectedElementIds[el.id] && !isNote(el));
  const lines = chosen.filter(isLine);
  return lines.length ? lines.map((el) => [el]) : chosen.length ? [chosen] : [];
}

/** Puts the stamp beside every selected line, or takes it away when all of them have it. Says which, and `on` asks for one of the two. */
export function stampSelected(api: ExcalidrawImperativeAPI, stamp: Stamp, on?: boolean): boolean {
  const targets = stampTargets(api);
  const scene = api.getSceneElements();
  const gone = new Set<string>();
  const grouped = new Map<string, string>();
  const added: ExcalidrawElement[] = [];
  const mine = (el: ExcalidrawElement) => scene.find((x) => getStampData(x)?.stamp === stamp.id && x.groupIds.some((g) => el.groupIds.includes(g)));
  const have = targets.map(([el]) => (isLine(el) ? mine(el) : undefined));
  const adding = on ?? !have.every(Boolean);
  if (!adding) have.forEach((el) => el && gone.add(el.id));
  else
    targets.forEach((els, i) => {
      if (have[i]) return;
      const [el] = els;
      const line = isLine(el);
      const picture = drawStamp(stamp, lettersOf(el));
      const others = [...scene.filter((x) => !els.includes(x)), ...added].map((x) => boxOf([x]));
      const next = make(api, stamp, picture, besideLine(boxOf(els), picture, others, getParaData(el) ? "left" : "right"));
      const groupIds = line ? (el.groupIds.length ? el.groupIds : [grouped.get(el.id) ?? crypto.randomUUID()]) : [];
      if (line && !el.groupIds.length) grouped.set(el.id, groupIds[0]);
      added.push({ ...next, groupIds } as ExcalidrawElement);
    });
  put(api, { gone, grouped, added, select: true });
  if (added.length) ensureVisible(api, added);
  return adding;
}

/** Puts the stamp where the board was clicked. One that is on a line, or close to its end, goes with it. */
export function stampAt(api: ExcalidrawImperativeAPI, stamp: Stamp, at: Point) {
  const line = lineOf(at, api.getSceneElements().filter(isLine).map((el) => ({ el, box: boxOf([el]) })))?.el;
  const picture = drawStamp(stamp, line ? lettersOf(line) : loadSetting("equationSize"));
  const el = make(api, stamp, picture, { x: at.x - picture.width / 2, y: at.y - picture.height / 2 });
  const groupIds = line ? (line.groupIds.length ? line.groupIds : [crypto.randomUUID()]) : [];
  put(api, { gone: new Set(), grouped: new Map(line && !line.groupIds.length ? [[line.id, groupIds[0]]] : []), added: [{ ...el, groupIds } as ExcalidrawElement], select: false });
}

function put(api: ExcalidrawImperativeAPI, { gone, grouped, added, select }: { gone: ReadonlySet<string>; grouped: ReadonlyMap<string, string>; added: ExcalidrawElement[]; select: boolean }) {
  const elements = [
    ...api.getSceneElementsIncludingDeleted().map((el) => (gone.has(el.id) ? newElementWith(el, { isDeleted: true }) : grouped.has(el.id) ? newElementWith(el, { groupIds: [grouped.get(el.id)!] }) : el)),
    ...added,
  ];
  // the lines stay selected, each one with its stamps
  const { selectedElementIds } = api.getAppState();
  const chosen = elements.filter((el) => !el.isDeleted && selectedElementIds[el.id]);
  const groups = new Set(chosen.map((el) => el.groupIds.at(-1)).filter((g) => g !== undefined));
  api.updateScene({
    elements,
    ...(select
      ? { appState: { selectedElementIds: Object.fromEntries(elements.filter((el) => !el.isDeleted && (selectedElementIds[el.id] || groups.has(el.groupIds.at(-1)!))).map((el) => [el.id, true as const])), selectedGroupIds: Object.fromEntries([...groups].map((g) => [g, true])) } }
      : {}),
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  api.addFiles([]); // draws the new pictures now
}
