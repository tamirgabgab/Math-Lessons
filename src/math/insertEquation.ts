import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { PIXEL_SCALE, redrawn, upsertSvg } from "../board/svgElement";
import { latexToSvg } from "./latexToSvg";
import { dressed } from "../board/numbers";
import { startOf } from "../writer/even";
import { atRelation, withoutColors } from "./parts";

export interface EquationValue {
  latex: string;
  fontSize: number;
  color: string;
  /** (1), when the equation is numbered. */
  number?: number;
  /** The operation on both sides that is written after a bar: +3. */
  mark?: string;
  /** How it came out of numbered equations: (1)-2·(2). */
  from?: string;
}

export const EQUATION_DEFAULTS: Omit<EquationValue, "latex"> = { fontSize: 28, color: "#1e1e1e" };

export interface MathData extends EquationValue {
  kind: "math";
  /** Width the equation had when rendered at scale 1 — used to keep the user's resize on edit. */
  baseWidth: number;
  /** Width of what is written before the equation itself, at scale 1. */
  lead?: number;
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
export function renderEquation({ latex, fontSize, color, number, mark, from }: EquationValue) {
  const draw = (tex: string) => latexToSvg(tex, { fontSize, color, pixelScale: PIXEL_SCALE });
  const { full, tail } = dressed(latex, { number, mark, from });
  const rendered = draw(full);
  const lead = full === tail ? 0 : rendered.width - draw(tail).width;
  const data: MathData = { kind: "math", latex, fontSize, color, baseWidth: rendered.width, ...(number ? { number } : {}), ...(mark ? { mark } : {}), ...(from ? { from } : {}), ...(lead ? { lead } : {}) };
  return { rendered, data };
}

/** How far the relation sign of an equation is from its left side, at scale 1. null: it has none. */
export function signAt({ latex, fontSize, lead = 0 }: Pick<MathData, "latex" | "fontSize" | "lead">): number | null {
  const at = atRelation(withoutColors(latex));
  return at && lead + startOf({ group: 0, left: at.left, gap: at.gap }, fontSize);
}

const startsAt = (d: MathData) => latexToSvg(dressed(d.latex, d).full, { fontSize: d.fontSize, color: d.color });
/** How far down a picture has to move, so that the same equation with something new beside it stays on its line. */
function lowered(old: MathData, data: MathData): number {
  if (old.latex !== data.latex || old.fontSize !== data.fontSize) return 0;
  const [a, b] = [startsAt(old), startsAt(data)];
  return a.height + a.verticalAlign - b.height - b.verticalAlign;
}

/** Adds a new equation (under the selected element, or on free space), or re-renders an existing one, which keeps its number. */
export function upsertEquation(api: ExcalidrawImperativeAPI, input: EquationValue, existing?: ExcalidrawImageElement) {
  const old = existing && getMathData(api.getSceneElements().find((el) => el.id === existing.id) ?? existing);
  const { rendered, data } = renderEquation({ ...(old ? { number: old.number, mark: old.mark, from: old.from } : {}), ...input });
  return upsertSvg(api, rendered, data, existing, "left", { down: old ? lowered(old, data) : 0 });
}

/** An operation that is written beside an equation, and the line that comes out of it, with its relation sign under the one above. */
export function addLine(api: ExcalidrawImperativeAPI, el: ExcalidrawImageElement, { mark, next, from }: { mark: string; next: string; from?: string }): string {
  const math = getMathData(el)!;
  let above = el;
  if (mark) {
    const { rendered, data } = renderEquation({ ...math, mark });
    above = redrawn(api, el, rendered, data, "left", lowered(math, data));
  }
  const { rendered, data } = renderEquation({ latex: next, fontSize: math.fontSize, color: math.color, from });
  const now = getMathData(above)!;
  const [sign, own] = [signAt(now), signAt(data)];
  const x = sign !== null && own !== null ? above.x + (sign * above.width) / now.baseWidth - own : undefined;
  return upsertSvg(api, rendered, data, undefined, "left", { x, above });
}
