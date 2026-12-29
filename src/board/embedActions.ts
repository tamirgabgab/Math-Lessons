import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { loadSetting } from "../settings";
import { getGraphData } from "../graph/graphs";
import { getSimData, simHeight, SIM_LEAST } from "../sim/simElement";
import { clickOf, makeRoom, sideOf, sized, widthOf, type EmbedSize, type Resized } from "./embedSize";
import { keepInView, viewBox } from "./sceneUtils";
import { units } from "./tidyPage";
import { boxOf } from "./units";

/** From the end of the item to the end of the screen. */
const EDGE = 20;

/** Gives a graph or a simulation one of the three sizes, and what is under it makes room, in one step of undo. */
export function resizeEmbed(api: ExcalidrawImperativeAPI, id: string, size: EmbedSize) {
  const el = api.getSceneElements().find((e) => e.id === id);
  if (!el) return;
  const s = api.getAppState();
  const edge = EDGE / s.zoom.value;
  const seen = viewBox(api);
  const view = { ...seen, x: seen.x + edge, width: seen.width - 2 * edge };
  const sim = getSimData(el);
  const pixels = widthOf(size, s.width - 2 * EDGE, sim ? SIM_LEAST : 360 * (getGraphData(el)?.uiScale ?? 1));
  // the bar of the selected item needs a free strip above or below
  const most = Math.max(sim ? 400 : 240, seen.height * s.zoom.value - 140);
  const height = Math.min(most, sim ? simHeight(sim, pixels) : pixels * 0.62);
  const last = clickOf(el, el.customData?.resized);
  const side = sideOf(el, view, last);
  const now = sized(el, view, side, pixels / s.zoom.value, height / s.zoom.value);
  const page = units(api);
  const others = new Map([...page].filter(([, els]) => !els.includes(el)).map(([key, els]) => [key, boxOf(els)]));
  const { moves, by } = makeRoom(others, el, now, loadSetting("itemGap"), last);
  const down = new Map([...moves].flatMap(([key, dy]) => page.get(key)!.map((e) => [e.id, dy] as const)));
  const resized: Resized = { by, box: now, side };
  api.updateScene({
    elements: api.getSceneElementsIncludingDeleted().map((e) =>
      e.id === id ? newElementWith(e, { ...now, customData: { ...e.customData, resized } }) : down.has(e.id) ? newElementWith(e, { y: e.y + down.get(e.id)! }) : e),
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  keepInView(api, now);
}
