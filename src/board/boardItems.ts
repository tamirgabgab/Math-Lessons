import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { getGraphData, renderEmbeddable, validateEmbeddable } from "../graph/graphs";
import { isMathElement } from "../math/insertEquation";
import { isParaElement } from "../para/insertParagraph";
import { SIMS } from "../sim";
import { getSimData, isSimLink, renderSim } from "../sim/simElement";
import { getPhotoData } from "./photoActions";

export const isEditable = (el: ExcalidrawElement | null | undefined): el is ExcalidrawImageElement => isMathElement(el) || isParaElement(el);

export const dialogOpen = () => document.querySelector(".modal, .dropdown, .graph-focus") !== null;

export const isTypingTarget = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "MATH-FIELD"].includes(t.tagName));

/** Which of our own item types is this? They get the floating actions instead of Excalidraw's properties. */
export function customKind(el: ExcalidrawElement | null | undefined): "math" | "para" | "graph" | "sim" | "photo" | "picture" | null {
  if (isMathElement(el)) return "math";
  if (isParaElement(el)) return "para";
  if (getGraphData(el)) return "graph";
  if (getSimData(el)) return "sim";
  if ((el?.customData as { kind?: string } | undefined)?.kind === "picture") return "picture";
  return getPhotoData(el) ? "photo" : null;
}

/** Graphs and simulations are both live items inside the board. */
export const isKnownEmbed = (link: string) => isSimLink(link) || validateEmbeddable(link);
export const renderEmbed: typeof renderEmbeddable = (el, appState) => renderSim(el, appState) ?? renderEmbeddable(el, appState);

export const simTitle = (api: ExcalidrawImperativeAPI | null, id: string) => {
  const data = getSimData(api?.getSceneElements().find((el) => el.id === id));
  return data ? SIMS[data.sim].title : "הדמיה";
};
