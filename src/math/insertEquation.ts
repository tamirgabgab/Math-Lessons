import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { PIXEL_SCALE, upsertSvg } from "../board/svgElement";
import { latexToSvg } from "./latexToSvg";
import { withoutColors } from "./parts";

export interface EquationValue {
  latex: string;
  fontSize: number;
  color: string;
}

export const EQUATION_DEFAULTS: Omit<EquationValue, "latex"> = { fontSize: 28, color: "#1e1e1e" };

export interface MathData extends EquationValue {
  kind: "math";
  /** Width the equation had when rendered at scale 1 — used to keep the user's resize on edit. */
  baseWidth: number;
}

export function getMathData(el: ExcalidrawElement | null | undefined): MathData | null {
  const data = el?.customData as MathData | undefined;
  return el?.type === "image" && data?.kind === "math" ? data : null;
}

/** The LaTeX of a selected equation, for the tools that read it. */
export function plainLatex(el: ExcalidrawElement | null | undefined): string | null {
  const math = getMathData(el);
  return math && withoutColors(math.latex);
}

export function isMathElement(el: ExcalidrawElement | null | undefined): el is ExcalidrawImageElement {
  return getMathData(el) !== null;
}

/** The picture of an equation, and what its element remembers. */
export function renderEquation({ latex, fontSize, color }: EquationValue) {
  const rendered = latexToSvg(latex, { fontSize, color, pixelScale: PIXEL_SCALE });
  const data: MathData = { kind: "math", latex, fontSize, color, baseWidth: rendered.width };
  return { rendered, data };
}

/** Adds a new equation (under the selected element, or on free space), or re-renders an existing one. */
export function upsertEquation(api: ExcalidrawImperativeAPI, input: EquationValue, existing?: ExcalidrawImageElement) {
  const { rendered, data } = renderEquation(input);
  upsertSvg(api, rendered, data, existing);
}
