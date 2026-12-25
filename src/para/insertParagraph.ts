import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { PIXEL_SCALE, upsertSvg } from "../board/svgElement";
import { parseParagraph } from "./parse";
import { renderParagraph } from "./renderParagraph";

export interface ParagraphValue {
  source: string;
  fontSize: number;
  color: string;
  /** Wrap width in board pixels. */
  width: number;
}

export interface ParaData extends ParagraphValue {
  kind: "para";
  baseWidth: number;
}

export const PARA_DEFAULTS: Omit<ParagraphValue, "source"> = { fontSize: 22, color: "#1e1e1e", width: 640 };

export function getParaData(el: ExcalidrawElement | null | undefined): ParaData | null {
  const data = el?.customData as ParaData | undefined;
  return el?.type === "image" && data?.kind === "para" ? data : null;
}

export function isParaElement(el: ExcalidrawElement | null | undefined): el is ExcalidrawImageElement {
  return getParaData(el) !== null;
}

export function upsertParagraph(api: ExcalidrawImperativeAPI, input: ParagraphValue, existing?: ExcalidrawImageElement) {
  const { source, fontSize, color, width } = input;
  const rendered = renderParagraph(parseParagraph(source), { fontSize, color, width, pixelScale: PIXEL_SCALE });
  const data: ParaData = { kind: "para", source, fontSize, color, width, baseWidth: rendered.width };
  upsertSvg(api, rendered, data, existing, "right");
}
