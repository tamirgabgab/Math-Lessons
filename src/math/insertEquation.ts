import { CaptureUpdateAction, convertToExcalidrawElements } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { ensureVisible, placeNewItem } from "../board/sceneUtils";
import { addFile, PIXEL_SCALE, redrawn, upsertSvg, type FileStore } from "../board/svgElement";
import type { CaseMark } from "../cases/columns";
import type { SplitMark } from "../substitute/fractions";
import { framed, roomOf } from "./frame";
import { latexToSvg } from "./latexToSvg";
import { dressed } from "../board/numbers";
import { loadSetting, type FrameStyle } from "../settings";
import { startOf } from "../writer/even";
import { atRelation, breaksOf, inTwoRows, readParts, withIds, withoutColors, write } from "./parts";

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
  /** The frame of a final answer. */
  frame?: FrameStyle;
  /** Drawn in two rows. The LaTeX is still one line, and the place is found again when it changes. */
  broken?: boolean;
  /** Its part in an equation that was divided into cases. */
  case?: CaseMark;
  /** A line in the middle of partial fractions, to go on from it. */
  split?: SplitMark;
  /** An answer that is drawn as a box until it's clicked. */
  covered?: boolean;
  /** Written by the student: when their turn on the board began. */
  student?: number;
}

/** What a new equation starts with. */
export const equationDefaults = (): Omit<EquationValue, "latex"> => ({ fontSize: loadSetting("equationSize"), color: loadSetting("equationColor") });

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

/** Where the second row of an equation begins: the rows should be as even as they can, and an = is a better place than a +. null: it can't be broken. */
export function breakOf(latex: string): ReturnType<typeof breaksOf>[number] | null {
  const width = (tex: string) => latexToSvg(tex, { fontSize: 100, color: "#000" }).width;
  const all = breaksOf(latex);
  if (!all.length) return null;
  const [whole, left] = [width(latex), atRelation(latex)?.left];
  const indent = left ? width(left) : 0;
  const longest = ({ at, relation, sign }: (typeof all)[number]) => {
    const first = width(write(readParts(latex), undefined, [], 0, at));
    return Math.max(first, whole - first + (sign ? indent : 200)) * (relation && sign ? 0.75 : 1);
  };
  return all.map((b) => [longest(b), b] as const).reduce((a, b) => (b[0] < a[0] ? b : a))[1];
}
/** The LaTeX that is drawn. `ids`: with an id on every part. */
function written({ latex, broken }: Pick<EquationValue, "latex" | "broken">, ids?: string): string {
  const at = broken ? breakOf(latex)?.at : undefined;
  return ids !== undefined ? withIds(latex, ids, at) : at ? inTwoRows(latex, at) : latex;
}

/** The picture of an equation, and what its element remembers. */
export function renderEquation({ latex, fontSize, color, number, mark, from, frame, broken, case: part, split, covered, student }: EquationValue, ids?: string) {
  const draw = (tex: string) => latexToSvg(tex, { fontSize, color, pixelScale: PIXEL_SCALE });
  const drawn = written({ latex, broken }, ids);
  const { full, tail } = dressed(drawn, { number, mark, from });
  const bare = draw(full);
  const before = full === tail ? 0 : bare.width - draw(tail).width;
  const rendered = frame ? framed(bare, frame, { fontSize, color, from: before, to: mark ? before + draw(drawn).width : bare.width, scale: PIXEL_SCALE }) : bare;
  const lead = before + ((rendered as { shift?: number }).shift ?? 0);
  const data: MathData = { kind: "math", latex, fontSize, color, baseWidth: rendered.width, ...(number ? { number } : {}), ...(mark ? { mark } : {}), ...(from ? { from } : {}), ...(frame ? { frame } : {}), ...(broken ? { broken } : {}), ...(part ? { case: part } : {}), ...(split ? { split } : {}), ...(covered ? { covered } : {}), ...(student ? { student } : {}), ...(lead ? { lead } : {}) };
  return { rendered: covered ? { ...rendered, svg: cover(rendered.width, rendered.height) } : rendered, data };
}
/** A box in the size of the equation that is under it. */
const cover = (w: number, h: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w * PIXEL_SCALE}" height="${h * PIXEL_SCALE}" viewBox="0 0 ${w} ${h}"><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="6" fill="#f1f3f5" stroke="#868e96" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${w / 2}" y="${h / 2}" dy="0.35em" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${Math.min(22, h * 0.7)}" fill="#495057">?</text></svg>`;

/** How far the relation sign of an equation is from its left side, at scale 1. null: it has none. */
export function signAt({ latex, fontSize, lead = 0, broken }: Pick<MathData, "latex" | "fontSize" | "lead" | "broken">): number | null {
  if (broken && breakOf(latex)?.sign === false) return null;
  const at = atRelation(withoutColors(latex));
  return at && lead + startOf({ group: 0, left: at.left, gap: at.gap }, fontSize);
}

const startsAt = (d: MathData) => latexToSvg(dressed(written(d), d).full, { fontSize: d.fontSize, color: d.color });
/** How far down a picture has to move so that what is written stays on its line. */
function lowered(old: MathData, data: MathData): number {
  const [a, b] = [startsAt(old), startsAt(data)];
  return a.height + a.verticalAlign + roomOf(old.frame, old.fontSize).top - b.height - b.verticalAlign - roomOf(data.frame, data.fontSize).top;
}

/** Adds a new equation (under the selected element, or on free space), or re-renders an existing one, which keeps its number and its frame. */
export function upsertEquation(api: ExcalidrawImperativeAPI, input: EquationValue, existing?: ExcalidrawImageElement) {
  const old = existing && getMathData(api.getSceneElements().find((el) => el.id === existing.id) ?? existing);
  const { rendered, data } = renderEquation({ ...old, ...input });
  return upsertSvg(api, rendered, data, existing, "left", { down: old && old.latex === data.latex && old.fontSize === data.fontSize ? lowered(old, data) : 0 });
}

/** Several new equations, one under the other, in one step of undo. */
export function insertEquations(api: ExcalidrawImperativeAPI, list: readonly string[]) {
  const all = list.map((latex) => renderEquation({ latex, ...equationDefaults() }));
  const gap = loadSetting("lineGap");
  const at = placeNewItem(api, Math.max(...all.map((x) => x.rendered.width)), all.reduce((s, x) => s + x.rendered.height + gap, -gap));
  let y = at.y;
  const items = convertToExcalidrawElements(all.map(({ rendered, data }) => {
    const top = y;
    y += rendered.height + gap;
    return { type: "image" as const, fileId: addFile(api, rendered.svg), x: at.x, y: top, width: rendered.width, height: rendered.height, status: "saved" as const, customData: data };
  }));
  api.updateScene({
    elements: [...api.getSceneElementsIncludingDeleted(), ...items],
    appState: { selectedElementIds: Object.fromEntries(items.map((el) => [el.id, true as const])), selectedGroupIds: {} },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  ensureVisible(api, items);
}

/** The element with another equation in it, on the same line. An equation of another size keeps its top. */
export function redrawEquation(store: FileStore, el: ExcalidrawImageElement, value: EquationValue): ExcalidrawImageElement {
  const old = getMathData(el)!;
  const { rendered, data } = renderEquation(value);
  return redrawn(store, el, rendered, data, "left", old.fontSize === data.fontSize ? lowered(old, data) : 0);
}

/** An operation that is written beside an equation, and the line that comes out of it, with its relation sign under the one above. */
export function addLine(api: ExcalidrawImperativeAPI, el: ExcalidrawImageElement, { mark, next, from, above: again }: { mark?: string; next: string; from?: string; /** The equation itself, with other colours. */ above?: string }): string {
  const math = getMathData(el)!;
  let above = el;
  if (mark || again) {
    const { rendered, data } = renderEquation({ ...math, mark: mark ?? math.mark, latex: again ?? math.latex });
    above = redrawn(api, el, rendered, data, "left", lowered(math, data));
  }
  const { rendered, data } = renderEquation({ latex: next, fontSize: math.fontSize, color: math.color, from });
  const now = getMathData(above)!;
  const [sign, own] = [signAt(now), signAt(data)];
  const x = sign !== null && own !== null ? above.x + (sign * above.width) / now.baseWidth - own : undefined;
  return upsertSvg(api, rendered, data, undefined, "left", { x, above });
}
