import { pairOf } from "../compare/pairs";
import { latexToSvg } from "../math/latexToSvg";
import type { Box } from "./plane";
import { formula, INK, line, text } from "./svg";
import type { Sim } from "./types";

/** `t` is the shared slider. While playing it may be between two steps; the picture uses the step. */
type State = { pair: string; t: number };

/** The first of the pair is on the right. */
const BOXES: [Box, Box] = [{ x: 336, y: 68, w: 286, h: 288 }, { x: 18, y: 68, w: 286, h: 288 }];
/** Seconds from one end of the slider to the other. */
const LONG = 8;

const widths = new Map<string, number>();
const middle = (box: Box, latex: string) => {
  if (!widths.has(latex)) widths.set(latex, latexToSvg(latex, { fontSize: 16, color: INK.line }).width);
  return box.x + (box.w - widths.get(latex)!) / 2;
};
/** The value of the slider, on one of its steps. */
export const stepped = (s: State): number => {
  const { min, max, step } = pairOf(s.pair).slider;
  return Number(Math.min(max, Math.max(min, min + Math.floor((s.t - min) / step + 1e-6) * step)).toFixed(6));
};
export const compareState = (pair: string): State => ({ pair, t: pairOf(pair).slider.start });

export const compareSim: Sim<State> = {
  id: "compare",
  title: "השוואה זה מול זה",
  about: "שני גרפים זה מול זה, עם מחוון אחד שמזיז את שניהם",
  play: "מזיז את המחוון מקצה לקצה",
  initial: compareState("derivative"),
  draw(s, _shown) {
    const pair = pairOf(s.pair);
    const t = stepped(s);
    const drawn = pair.sides.map((side, i) => ({ side, box: BOXES[i], ...side.draw(t, BOXES[i]) }));
    return {
      svg: [
        line([320, 8], [320, 372], { color: INK.grid, width: 1.5 }),
        ...drawn.map(({ side, box, svg }) => svg + text(box.x + box.w / 2, side.latex ? 16 : 32, side.title, { size: 17, bold: true }) + (side.latex ? formula(middle(box, side.latex), 32, side.latex, INK.line, 16) : "")),
      ].join(""),
      handles: drawn.flatMap(({ side, point }, i) => (point ? [{ id: String(i), label: side.title, x: point[0], y: point[1], color: INK.orange }] : [])),
      facts: pair.facts(t),
    };
  },
  controls: (s) => {
    const { slider } = pairOf(s.pair);
    const t = stepped(s);
    return [{ kind: "slider", label: slider.label, value: t, text: slider.text?.(t) ?? String(t), min: slider.min, max: slider.max, step: slider.step, set: (v) => ({ ...s, t: v }) }];
  },
  drag(s, handle, px) {
    const pair = pairOf(s.pair);
    const side = pair.sides[Number(handle)];
    const read = side?.draw(stepped(s), BOXES[Number(handle)]).read;
    if (!read) return s;
    const { min, max, step } = pair.slider;
    return { ...s, t: Number(Math.min(max, Math.max(min, min + Math.round((read(px) - min) / step) * step)).toFixed(6)) };
  },
  start: (s) => (s.t >= pairOf(s.pair).slider.max - 1e-9 ? { ...s, t: pairOf(s.pair).slider.min } : s),
  step(s, dt) {
    const { min, max } = pairOf(s.pair).slider;
    const t = s.t + ((max - min) / LONG) * dt;
    return t >= max ? { state: { ...s, t: max }, done: true } : { state: { ...s, t }, done: false };
  },
};
