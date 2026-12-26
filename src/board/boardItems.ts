import { hashElementsVersion } from "@excalidraw/excalidraw";
import type { BinaryFiles, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { getGraphData, renderEmbeddable, validateEmbeddable } from "../graph/graphs";
import { isMathElement } from "../math/insertEquation";
import { isParaElement } from "../para/insertParagraph";
import { SIMS } from "../sim";
import { getSimData, isSimLink, renderSim } from "../sim/simElement";
import { getAxesData, isCurve } from "./axesActions";
import { isBrace } from "./braceActions";
import { getPhotoData } from "./photoActions";
import { isStamp } from "./stampActions";

export const isEditable = (el: ExcalidrawElement | null | undefined): el is ExcalidrawImageElement => isMathElement(el) || isParaElement(el);

/** Changes with every edit of the page, and not when it is only scrolled. */
export const contentKey = (elements: readonly ExcalidrawElement[], files: BinaryFiles) => hashElementsVersion(elements) + Object.keys(files).length * 7919;

export const dialogOpen = () => document.querySelector(".modal, .dropdown, .graph-focus") !== null;

export const isTypingTarget = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "MATH-FIELD"].includes(t.tagName));

/**
 * With a Hebrew keyboard the key P writes "פ", and Excalidraw only knows its shortcuts by the letter.
 * Gives the English letter that is printed on the key, or null when there is nothing to change.
 */
export function latinKey(e: Pick<KeyboardEvent, "key" | "code" | "shiftKey">): string | null {
  const letter = /^Key([A-Z])$/.exec(e.code)?.[1];
  if (!letter || e.key.length !== 1 || /[a-z]/i.test(e.key)) return null;
  return e.shiftKey ? letter : letter.toLowerCase();
}

/** Which of our own item types is this? They get the floating actions instead of Excalidraw's properties. */
export function customKind(el: ExcalidrawElement | null | undefined): "math" | "para" | "graph" | "sim" | "photo" | "picture" | null {
  if (isMathElement(el)) return "math";
  if (isParaElement(el)) return "para";
  if (getGraphData(el)) return "graph";
  if (getSimData(el)) return "sim";
  if ((el?.customData as { kind?: string } | undefined)?.kind === "picture" || isBrace(el) || isStamp(el) || getAxesData(el) || (el && isCurve(el))) return "picture";
  return getPhotoData(el) ? "photo" : null;
}

/** Graphs and simulations are both live items inside the board. */
export const isKnownEmbed = (link: string) => isSimLink(link) || validateEmbeddable(link);
export const renderEmbed: typeof renderEmbeddable = (el, appState) => renderSim(el, appState) ?? renderEmbeddable(el, appState);

export const simTitle = (api: ExcalidrawImperativeAPI | null, id: string) => {
  const data = getSimData(api?.getSceneElements().find((el) => el.id === id));
  return data ? SIMS[data.sim].title : "הדמיה";
};
