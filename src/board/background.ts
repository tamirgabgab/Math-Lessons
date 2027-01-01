import { loadSetting, type PageBackground } from "../settings";

/** What is drawn behind a page: squares, lines, dots or nothing. Pure, apart from the sizes in the settings. */

export const WHITE = "#ffffff";
export const BACKGROUNDS: { id: PageBackground; title: string }[] = [
  { id: "squares", title: "משבצות" },
  { id: "lines", title: "שורות" },
  { id: "dots", title: "נקודות" },
  { id: "plain", title: "חלק" },
];
export const backgroundTitle = (id: PageBackground | undefined) => BACKGROUNDS.find((b) => b.id === (id ?? "squares"))!.title;

/** Papers that ink is still clear on, in both themes. */
export const PAPERS: { color: string; title: string }[] = [
  { color: WHITE, title: "לבן" },
  { color: "#fff8db", title: "שמנת" },
  { color: "#e7f5ff", title: "תכלת" },
  { color: "#ebfbee", title: "ירקרק" },
  { color: "#fff0f6", title: "ורדרד" },
  { color: "#f1f3f5", title: "אפור" },
];

/** Excalidraw draws squares by itself, and items hold on to them. Everything else is ours, behind a canvas without a colour. */
export const isCanvasGrid = (id: PageBackground | undefined) => (id ?? "squares") === "squares" && loadSetting("snapGrid");
export const canvasLook = ({ background: id, color = WHITE }: { background?: PageBackground; color?: string }) => {
  const own = isCanvasGrid(id);
  return { gridModeEnabled: own, gridSize: loadSetting("gridSize"), gridStep: 5, viewBackgroundColor: own || id === "plain" ? color : "transparent" };
};

/** What is seen: the place of the top left corner on the board, and the size of the picture in pixels. */
export interface Look { x: number; y: number; zoom: number; width: number; height: number }
type Pen = Pick<CanvasRenderingContext2D, "fillStyle" | "fillRect">;

/** The places of the lines on the screen, from the first one that is seen. `n` counts from the zero of the board. */
export function* ticks(from: number, length: number, zoom: number, step: number): Generator<{ at: number; n: number }> {
  for (let n = Math.ceil(from / step); (n * step - from) * zoom <= length; n++) yield { at: (n * step - from) * zoom, n };
}

/** Draws the background in light colours. `px` is the width of a thin line. */
export function drawBackground(ctx: Pen, id: PageBackground | undefined, { x, y, zoom, width, height }: Look, px = 1, sizes = { grid: loadSetting("gridSize"), ruled: loadSetting("ruledSize") }) {
  const thin = Math.max(px, 1);
  if (id === "plain") return;
  if (id === "lines") {
    // very far away the lines would be a grey page
    const step = sizes.ruled * zoom < 6 * px ? sizes.ruled * 5 : sizes.ruled;
    ctx.fillStyle = "#ccd9e6";
    for (const { at } of ticks(y, height, zoom, step)) ctx.fillRect(0, Math.round(at), width, thin);
    return;
  }
  const small = sizes.grid * zoom >= 10 * px;
  const step = small ? sizes.grid : sizes.grid * 5;
  if (id === "dots") {
    const size = Math.max(2 * px, Math.min(4 * px, 2 * zoom));
    ctx.fillStyle = "#b4bcc6";
    for (const row of ticks(y, height, zoom, step)) for (const col of ticks(x, width, zoom, step)) ctx.fillRect(Math.round(col.at - size / 2), Math.round(row.at - size / 2), Math.round(size), Math.round(size));
    return;
  }
  // the bold lines last, so that nothing crosses them
  for (const bold of [false, true]) {
    ctx.fillStyle = bold ? "#dddddd" : "#efefef";
    const mine = (n: number) => !small || n % 5 === 0;
    for (const { at, n } of ticks(x, width, zoom, step)) if (mine(n) === bold) ctx.fillRect(Math.round(at), 0, thin, height);
    for (const { at, n } of ticks(y, height, zoom, step)) if (mine(n) === bold) ctx.fillRect(0, Math.round(at), width, thin);
  }
}
