import type { Point } from "../board/placement";
import { CaptureUpdateAction, convertToExcalidrawElements, newElementWith } from "@excalidraw/excalidraw";
import { loadSetting, saveSetting } from "../settings";
import type { AppState, BinaryFileData, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type {
  ExcalidrawElement,
  ExcalidrawEmbeddableElement,
  FileId,
  NonDeleted,
} from "@excalidraw/excalidraw/element/types";
import { useSyncExternalStore } from "react";
import type { FigureSource, GraphLink } from "../board/boardActions";
import { embedElement, insertEmbed } from "../board/embed";
import { EmbedSizes } from "../board/EmbedSizes";
import { wrapRaster, type PhotoData } from "../board/photo";
import { answersHidden } from "../settings";
import { currentTheme, type Theme } from "../theme/theme";
import { Icon } from "../ui/icons";
import { mergeExpressions, type GraphExpression } from "./fromLatex";
import type { DesmosItem } from "./list";
import type { GraphSeed } from "./seed";
import { keepGoto } from "../board/links";
import { selectionWith } from "../board/inkActions";
import { ensureVisible, viewBox } from "../board/sceneUtils";
import { findFreeSpot, overlaps, type Box } from "../board/placement";
import { FIRST_WINDOW, windowOver, type Window } from "./window";

export type GraphEngine = "geogebra" | "desmos";
export type GgbApp = "graphing" | "3d";

export interface GraphData {
  kind: "ggb";
  /** Missing on graphs created before Desmos support — those are GeoGebra. */
  engine?: GraphEngine;
  app: GgbApp;
  /** GeoGebra file contents (ggbApplet.getBase64). */
  base64?: string;
  /** Desmos calculator state (JSON of calculator.getState()). */
  state?: string;
  /** What a new Desmos graph starts with, until it has a saved state of its own. */
  seed?: GraphSeed;
  /** The seed is newer than the saved state: the tool changed it while the graph wasn't loaded. */
  pending?: boolean;
  /** Set on a graph that a tool made: which one it is, and how to open the tool again. */
  link?: string;
  source?: FigureSource;
  /** Bumped to reload the iframe when it couldn't be updated in place. */
  rev?: number;
  /** PNG snapshot used for page thumbnails and PDF export. */
  snapshot?: string;
  /** Size of the graph's own text/UI (1 = normal). */
  uiScale?: number;
}

export const ENGINE_LABEL: Record<GraphEngine, string> = { geogebra: "GeoGebra", desmos: "Desmos" };

/** Link stored on the element; only used so Excalidraw accepts it as an embeddable. */
const LINKS: Record<GraphEngine, string> = {
  geogebra: "https://www.geogebra.org/graphing",
  desmos: "https://www.desmos.com/calculator",
};

const PAGES: Record<GraphEngine, string> = {
  geogebra: `${import.meta.env.BASE_URL}ggb.html`,
  desmos: `${import.meta.env.BASE_URL}desmos.html`,
};

export const engineOf = (data: GraphData): GraphEngine => data.engine ?? "geogebra";

export function getGraphData(el: ExcalidrawElement | null | undefined): GraphData | null {
  const data = el?.customData as GraphData | undefined;
  return el?.type === "embeddable" && data?.kind === "ggb" ? data : null;
}

export const validateEmbeddable = (link: string) =>
  link.startsWith("https://www.geogebra.org/") || link.startsWith("https://www.desmos.com/") ? true : undefined;

// ---------- text size inside graphs ----------

export const GRAPH_SCALES = [0.8, 1, 1.25, 1.5, 1.75, 2];
let apiGetter: (() => ExcalidrawImperativeAPI | null) | null = null;
/** Set by the board: opens a graph over the whole screen. */
let focusRequest: ((elementId: string, app: GgbApp) => void) | null = null;
/** Set by the board: turns a graph into a picture and picks up the pen. */
let freezeRequest: ((elementId: string) => void) | null = null;
export const onGraphFreeze = (fn: typeof freezeRequest) => {
  freezeRequest = fn;
  return () => {
    freezeRequest = null;
  };
};
export const onGraphFocus = (fn: typeof focusRequest) => {
  focusRequest = fn;
  return () => {
    focusRequest = null;
  };
};

// ---------- a graph beside the board ----------

let docked: string | null = null;
const dockListeners = new Set<() => void>();
/** The graph that is open beside the board, if any. Its place on the board shows a note meanwhile. */
export const useDocked = () =>
  useSyncExternalStore(
    (fn) => {
      dockListeners.add(fn);
      return () => void dockListeners.delete(fn);
    },
    () => docked,
  );
export function dockGraph(id: string | null) {
  if (docked === id) return;
  flushGraphs(); // the frame moves, and a moved iframe starts again from what was saved
  docked = id;
  dockListeners.forEach((fn) => fn());
}

/** What desmos.html offers to the board. */
interface GraphWindow {
  calculator?: { getState: () => DesmosState; setState: (s: unknown) => void; setExpression: (e: object) => void; removeExpression: (e: { id: string }) => void; setMathBounds: (b: NonNullable<GraphSeed["bounds"]>) => void };
  applySeed?: (seed: GraphSeed) => void;
  takePicture?: (width: number, height: number) => Promise<string>;
  flushSave?: () => void;
  /** What it said last. */
  sent?: GraphData;
}
const frameOf = (key: string) => document.querySelector<HTMLIFrameElement>(`iframe.graph-frame[data-key="${CSS.escape(key)}"]`);
const windowOf = (key: string) => (frameOf(key)?.contentWindow ?? null) as GraphWindow | null;

/** Saves changes that graphs are still holding, before their page or their frame goes away. */
export const flushGraphs = () =>
  document.querySelectorAll<HTMLIFrameElement>("iframe.graph-frame").forEach((frame) => (frame.contentWindow as GraphWindow | null)?.flushSave?.());

export const graphSrc = (id: string, data: GraphData) =>
  `${PAGES[engineOf(data)]}?key=${encodeURIComponent(id)}&app=${data.app}${data.rev ? `&rev=${data.rev}` : ""}`;

function GraphFrame({ id, data }: { id: string; data: GraphData }) {
  const engine = engineOf(data);
  if (useDocked() === id)
    return (
      <div className="graph-away">
        <span>הגרף פתוח לצד הלוח</span>
        <button className="btn small" onClick={() => dockGraph(null)}>החזר לכאן</button>
      </div>
    );
  return <iframe data-key={id} className={`graph-frame ${engine}`} title={ENGINE_LABEL[engine]} src={graphSrc(id, data)} />;
}

/** Set by the board: opens the tool that made a graph, with its values. */
let toolRequest: ((graph: GraphData) => void) | null = null;
export const onGraphTool = (fn: typeof toolRequest) => {
  toolRequest = fn;
  return () => {
    toolRequest = null;
  };
};

/** Changes how big the graph's own UI (equations, axes, labels) is drawn. */
function setGraphScale(elementId: string, scale: number) {
  const api = apiGetter?.();
  if (!api) return;
  saveSetting("graphScale", scale); // the next graph starts with it
  api.updateScene({
    elements: api.getSceneElementsIncludingDeleted().map((e) => {
      const data = e.id === elementId ? getGraphData(e) : null;
      return data ? newElementWith(e, { customData: { ...data, uiScale: scale } }) : e;
    }),
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
}

function stepScale(current: number, dir: 1 | -1) {
  const i = GRAPH_SCALES.findIndex((s) => s >= current - 1e-6);
  const next = Math.min(GRAPH_SCALES.length - 1, Math.max(0, (i < 0 ? 1 : i) + dir));
  return GRAPH_SCALES[next];
}

/**
 * The graph is always interactive: the iframe receives the mouse directly (no "click to
 * activate"). The bar on top lets clicks fall through to the board, so dragging it moves
 * the graph and clicking it selects the graph (to resize from the corners or delete).
 *
 * Excalidraw scales embeds with the board zoom, which made the graph's own text tiny when
 * zoomed out. The content is counter-scaled so it is always laid out at real screen size,
 * times the graph's chosen text size (uiScale).
 */
export function renderEmbeddable(el: NonDeleted<ExcalidrawEmbeddableElement>, appState: AppState) {
  const data = getGraphData(el);
  if (!data) return null;
  const engine = engineOf(data);
  const zoom = appState.zoom.value;
  const ui = data.uiScale ?? 1;
  const factor = ui / zoom; // CSS scale that turns layout size into the element's size
  return (
    <div
      className="graph-embed"
      style={{ width: `${100 / factor}%`, height: `${100 / factor}%`, transform: `scale(${factor})` }}
    >
      <div className="graph-embed-header">
        <span className="graph-grip">⠿</span>
        <span className="graph-name">
          {ENGINE_LABEL[engine]} · {data.app === "3d" ? "תלת-ממד" : "דו-ממד"}
        </span>
        <span className="graph-hint">גרירה מכאן מזיזה · לחיצה כאן ואז הצדדים והפינות משנים גודל</span>
        <EmbedSizes id={el.id} />
        <span className="graph-zoom" title="גודל הכתב והסימנים בתוך הגרף">
          <button onClick={() => setGraphScale(el.id, stepScale(ui, -1))} disabled={ui <= GRAPH_SCALES[0]} aria-label="הקטן">
            A−
          </button>
          <span>{Math.round(ui * 100)}%</span>
          <button
            onClick={() => setGraphScale(el.id, stepScale(ui, 1))}
            disabled={ui >= GRAPH_SCALES[GRAPH_SCALES.length - 1]}
            aria-label="הגדל"
          >
            A+
          </button>
        </span>
        {engine === "desmos" && (
          <>
            {data.source && (
              <button className="graph-expand" onClick={() => toolRequest?.(data)} title="פותח את הכלי שיצר את הגרף. הגרף יתעדכן עם כל שינוי בכלי">
                <Icon name="edit" size={14} /> ערוך בכלי
              </button>
            )}
            <button className="graph-expand" onClick={() => freezeRequest?.(el.id)} title="הופך את הגרף לתמונה שאפשר לצייר עליה. אפשר לחזור לגרף אחר כך">
              <Icon name="pen" size={14} /> צייר עליו
            </button>
            <button className="graph-expand" onClick={() => dockGraph(el.id)} title="חצי מסך לוח, חצי מסך גרף">
              <Icon name="columns" size={14} /> לצד הלוח
            </button>
            <button className="graph-expand" onClick={() => { dockGraph(null); focusRequest?.(el.id, data.app); }} title="פתיחת הגרף על כל המסך">
              <Icon name="expand" size={14} /> מסך מלא
            </button>
          </>
        )}
      </div>
      <GraphFrame id={el.id} data={data} />
    </div>
  );
}

/** What the element of a new graph holds. */
export function graphEmbed(app: GgbApp, seed?: GraphSeed, extra?: Pick<GraphData, "link" | "source">) {
  const data: GraphData = { kind: "ggb", engine: "desmos", app, uiScale: loadSetting("graphScale"), ...(seed ? { seed } : {}), ...extra };
  return { link: LINKS.desmos, data: data as unknown as Record<string, unknown> };
}

export function insertGraph(api: ExcalidrawImperativeAPI, app: GgbApp = "graphing", seed?: GraphSeed, extra?: Pick<GraphData, "link" | "source">, beside = docked !== null): string {
  const s = api.getAppState();
  const zoom = s.zoom.value;
  // an empty page gets a graph that fills it; next to other work it leaves room for the work
  const empty = api.getSceneElements().length === 0;
  const width = beside ? 420 / zoom : ((s.width - 40) / zoom) * (empty ? 0.92 : 0.6);
  const height = beside ? 300 / zoom : ((s.height - 40) / zoom) * (empty ? 0.8 : 0.7);
  const embed = { width, height, ...graphEmbed(app, seed, extra) };
  if (!beside) return insertEmbed(api, embed);
  // the graph is used beside the board; its place on the board is a small one, low on the side that stays visible
  const view = viewBox(api);
  const side = docked ? view : { ...view, x: view.x + view.width / 2, width: view.width / 2 };
  const id = insertEmbed(api, embed, findFreeSpot({ ...side, y: side.y + side.height * 0.4, height: side.height * 0.5 }, api.getSceneElements(), width, height));
  dockGraph(id);
  return id;
}

/** The graph beside the board, if nothing was drawn in it yet. */
function blankDocked(api: ExcalidrawImperativeAPI) {
  const el = docked ? api.getSceneElements().find((e) => e.id === docked) : null;
  const data = getGraphData(el);
  const list = docked ? windowOf(docked)?.calculator?.getState().expressions?.list : null;
  return el && data?.app === "graphing" && !data.seed && list && !list.some((e) => e.latex) ? el : null;
}

/** Adds the graph of a tool, or changes the one that the tool already has on this page. */
export function linkGraph(api: ExcalidrawImperativeAPI, seed: GraphSeed, app: GgbApp, { key, update, source }: GraphLink) {
  const el = api.getSceneElements().filter((e) => getGraphData(e)?.link === key).pop() ?? (update || app !== "graphing" ? null : blankDocked(api));
  if (!el) {
    if (!update) insertGraph(api, app, seed, { link: key, source });
    return;
  }
  const data = getGraphData(el)!;
  const frame = windowOf(el.id);
  const live = Boolean(frame?.applySeed);
  replaceData(api, el.id, { ...data, seed, link: key, source: source ?? data.source, pending: !live });
  if (live) frame!.applySeed!(seed); // fires "change", which saves the new state
  if (!update) {
    api.updateScene({ appState: { selectedElementIds: { [el.id]: true } } });
    ensureVisible(api, [el]);
  }
}

function replaceData(api: ExcalidrawImperativeAPI, id: string, data: GraphData) {
  api.updateScene({
    elements: api.getSceneElementsIncludingDeleted().map((e) => (e.id === id ? newElementWith(e, { customData: keepGoto(e, data) }) : e)),
    captureUpdate: CaptureUpdateAction.NEVER,
  });
}

// ---------- drawing on a graph ----------

/** A live graph always covers the ink, so to draw on it the graph becomes a picture that remembers the graph. */
export interface FrozenGraph extends PhotoData {
  graph: GraphData;
  /** The size of the graph with its bar; the picture is only the part under the bar. */
  size: { width: number; height: number };
}
export function getFrozenGraph(el: ExcalidrawElement | null | undefined): FrozenGraph | null {
  const data = el?.customData as FrozenGraph | undefined;
  return el?.type === "image" && data?.kind === "photo" && data.graph ? data : null;
}

/** Puts `next` in the place of the element. It's still the same one for what is drawn on it, for its pin, for links and for braces. One undo brings it back. */
function swapElement(api: ExcalidrawImperativeAPI, id: string, next: ExcalidrawElement, select: boolean) {
  const elements = api.getSceneElementsIncludingDeleted().map((e) => (e.id === id ? newElementWith({ ...next, id, index: e.index, groupIds: e.groupIds, version: e.version } as ExcalidrawElement, { boundElements: e.boundElements }, true) : e));
  api.updateScene({
    elements,
    appState: (select ? selectionWith(elements, new Set([id])) : { selectedElementIds: {}, selectedGroupIds: {} }) as AppState,
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
}

export async function freezeGraph(api: ExcalidrawImperativeAPI, id: string): Promise<void> {
  const take = windowOf(id)?.takePicture;
  if (!take) throw new Error("הגרף עוד נטען. נסה שוב בעוד רגע");
  flushGraphs();
  const el = api.getSceneElements().find((e) => e.id === id);
  const data = getGraphData(el);
  if (!el || !data) return;
  let place: Box = el;
  if (docked === id) {
    // the place that a graph beside the board keeps on it is too small to draw on
    const view = viewBox(api);
    const [w, h] = [Math.max(el.width, view.width * 0.8), Math.max(el.height, view.height * 0.6)];
    const spot = findFreeSpot(view, api.getSceneElements().filter((e) => e.id !== id), w, h);
    place = { x: spot.x - w / 2, y: spot.y - h / 2, width: w, height: h };
  }
  // the bar takes the top 28 pixels of the graph's own scale, which is what the picture is measured in
  const scale = (data.uiScale ?? 1) / api.getAppState().zoom.value;
  const bar = 28 * scale;
  const [width, height] = [Math.round(place.width / scale), Math.round((place.height - bar) / scale)];
  const png = await take(width, height);
  // clicked twice, or taken away in the meantime
  if (!getGraphData(api.getSceneElements().find((e) => e.id === id))) return;
  dockGraph(null);
  const fileId = crypto.randomUUID() as FileId;
  api.addFiles([{ id: fileId, dataURL: wrapRaster(png, width * 2, height * 2) as BinaryFileData["dataURL"], mimeType: "image/svg+xml", created: Date.now() }]);
  const [image] = convertToExcalidrawElements([
    { type: "image", fileId, x: place.x, y: place.y + bar, width: place.width, height: place.height - bar, status: "saved" },
  ]);
  const { snapshot: _, ...graph } = data;
  swapElement(api, id, { ...image, customData: keepGoto<FrozenGraph>(el, { kind: "photo", colors: "board", graph, size: { width: place.width, height: place.height } }) }, false);
}

/** The picture goes back to being a live graph. What was drawn on it stays on the board, under the graph. */
export function thawGraph(api: ExcalidrawImperativeAPI, el: ExcalidrawElement) {
  const frozen = getFrozenGraph(el);
  if (!frozen) return;
  const { width, height } = frozen.size;
  swapElement(api, el.id, embedElement({ x: el.x + (el.width - width) / 2, y: el.y + el.height - height, width, height, link: LINKS.desmos, data: keepGoto(el, frozen.graph as unknown as Record<string, unknown>) }), true);
}

interface DesmosState {
  graph?: { viewport?: Window };
  expressions?: { list?: DesmosItem[] };
}

/** A 2D graph of Desmos, the one that the panels work with. */
export const isPlaneGraph = (el: ExcalidrawElement) => {
  const data = getGraphData(el);
  return data !== null && engineOf(data) === "desmos" && data.app === "graphing";
};
/** The 2D Desmos graph that is on the screen now (the top one, if there are several). */
export function visibleGraph(api: ExcalidrawImperativeAPI): string | null {
  const view = viewBox(api);
  const found = api.getSceneElements().filter((el) => isPlaneGraph(el) && overlaps(el, view));
  return found[found.length - 1]?.id ?? null;
}

/** Adds expressions to a graph on the board. false: they were all there already. */
export function addToGraph(api: ExcalidrawImperativeAPI, key: string, added: readonly GraphExpression[]): boolean {
  const live = windowOf(key)?.calculator;
  const data = getGraphData(api.getSceneElements().find((el) => el.id === key));
  if (!data) return false;
  const saved: DesmosState | null = live ? live.getState() : data.state ? (JSON.parse(data.state) as DesmosState) : null;
  const before = saved ? (saved.expressions?.list ?? []).map((e) => e.latex ?? "") : (data.seed?.expressions ?? []).map((e) => e.latex);
  const next = mergeExpressions(before, added);
  if (!next.length) return false;
  const items = next.map((e) => ({ id: `board-${crypto.randomUUID()}`, latex: e.latex, ...(e.color ? { color: e.color } : {}), ...(e.label ? { label: e.label, showLabel: true } : {}), ...(e.slider ? { slider: e.slider } : {}) }));
  if (live) {
    items.forEach(({ slider, ...e }) => live.setExpression({ ...e, ...(slider ? { sliderBounds: { min: slider.min, max: slider.max, step: slider.step ?? "" } } : {}) })); // fires "change", which saves the new state
    return true;
  }
  // the graph hasn't loaded yet: change what it is going to start with
  const list = items.map(({ slider, ...e }) => ({ type: "expression", ...e, ...(slider ? { slider: { hardMin: true, hardMax: true, min: String(slider.min), max: String(slider.max), step: String(slider.step ?? "") } } : {}) }));
  const patch: Partial<GraphData> = saved
    ? { state: JSON.stringify({ ...saved, expressions: { ...saved.expressions, list: [...(saved.expressions?.list ?? []), ...list] } }) }
    : { seed: { ...data.seed, expressions: [...(data.seed?.expressions ?? []), ...next] } };
  api.updateScene({
    elements: api.getSceneElementsIncludingDeleted().map((e) => (e.id === key ? newElementWith(e, { customData: { ...data, ...patch, rev: (data.rev ?? 0) + 1 } }) : e)),
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  return true;
}

const savedList = (data: GraphData): DesmosItem[] => {
  const state = data.state ? (JSON.parse(data.state) as DesmosState) : null;
  // the ids that desmos.html gives to a seed
  return state ? (state.expressions?.list ?? []) : (data.seed?.expressions ?? []).map((e, i) => ({ type: "expression", id: e.id ?? `seed${i}`, latex: e.latex, color: e.color, ...(e.slider ? { slider: { min: String(e.slider.min), max: String(e.slider.max) } } : {}) }));
};
/** The rows of a graph as they are now. */
export function readGraph(api: ExcalidrawImperativeAPI, key: string): DesmosItem[] {
  const data = getGraphData(api.getSceneElements().find((el) => el.id === key));
  return windowOf(key)?.calculator?.getState().expressions?.list ?? (data ? savedList(data) : []);
}

/** Which part of the plane is seen in a graph. */
export const seenIn = (key: string) => windowOf(key)?.calculator?.getState().graph?.viewport ?? FIRST_WINDOW;

const NOT_LOADED = "הגרף עוד לא נטען. אפשר לנסות שוב כשהוא מופיע על המסך";
/** All of these graphs show the same part of the plane, which contains what each of them showed. Afterwards each one moves alone. */
export function sameWindow(keys: readonly string[]): Window {
  const live = keys.map((key) => windowOf(key)?.calculator);
  if (!live.every((c) => c !== undefined)) throw new Error(NOT_LOADED);
  const all = windowOver(keys.map(seenIn));
  for (const c of live) c.setMathBounds({ left: all.xmin, right: all.xmax, bottom: all.ymin, top: all.ymax });
  return all;
}

/** The next click on the graph gives its place, instead of doing what it does in Desmos. null: it's not waited for any more. */
export const pickOn = (key: string, done: ((at: Point) => void) | null) => void (picking = done && { key, done });
/** Kept here and not in the graph, which loads again when it moves beside the board. */
let picking: { key: string; done: (at: Point) => void } | null = null;

/** Changes, adds and removes rows by their id. Everything else in the graph stays as it is. */
export function changeGraph(key: string, seed: GraphSeed) {
  const live = windowOf(key)?.calculator;
  if (!live) throw new Error(NOT_LOADED);
  const known = new Set((live.getState().expressions?.list ?? []).map((e) => e.id));
  for (const id of seed.removed ?? []) if (known.has(id)) live.removeExpression({ id });
  for (const e of seed.expressions) {
    live.setExpression({
      id: e.id, latex: e.latex,
      ...(e.color ? { color: e.color } : {}),
      ...(e.label && (e.fixed || !known.has(e.id)) ? { label: e.label, showLabel: true } : {}),
      ...(e.fixed ? { dragMode: "NONE" } : {}),
      ...(e.hidden ? { hidden: true } : {}),
      ...(e.open ? { pointStyle: "OPEN" } : {}),
      ...(e.thick ? { lineWidth: "7" } : {}),
      ...(e.slider ? { sliderBounds: { min: String(e.slider.min), max: String(e.slider.max), step: e.slider.step ? String(e.slider.step) : "" } } : {}),
    });
  }
}

/**
 * Excalidraw keeps all the data of an item in its steps of undo, so an undo of a move brings back also the old content of the graph,
 * while the graph itself goes on showing the new one. What the graph said last is the right one.
 */
export function keepLive(api: ExcalidrawImperativeAPI) {
  for (const el of api.getSceneElements()) {
    const data = getGraphData(el);
    const sent = data && windowOf(el.id)?.sent;
    if (!data || !sent || sent.rev !== data.rev || (sent.state === data.state && sent.base64 === data.base64)) continue;
    replaceData(api, el.id, { ...data, state: sent.state, base64: sent.base64, snapshot: sent.snapshot });
  }
}

/** Set by the board: something in a graph moves now, such as a slider. It comes many times in a second. */
let moved: ((key: string) => void) | null = null;
export const onGraphMove = (fn: typeof moved) => {
  moved = fn;
  return () => {
    moved = null;
  };
};

/** Shows a state that was changed in full screen in the small graph on the board. */
export function pushDesmosState(key: string, state: string) {
  const calculator = windowOf(key)?.calculator;
  try {
    if (!calculator) throw new Error("not loaded");
    calculator.setState(JSON.parse(state)); // fires "change", which also saves a fresh snapshot
  } catch {
    const api = apiGetter?.();
    api?.updateScene({
      elements: api.getSceneElementsIncludingDeleted().map((e) => {
        const data = e.id === key ? getGraphData(e) : null;
        return data ? newElementWith(e, { customData: { ...data, rev: (data.rev ?? 0) + 1 } }) : e;
      }),
      captureUpdate: CaptureUpdateAction.NEVER,
    });
  }
}

// ---------- bridge used by public/ggb.html and public/desmos.html (same-origin iframes) ----------

declare global {
  interface Window {
    mlGgbBridge?: {
      getInitial: (key: string) => (Pick<GraphData, "app" | "base64" | "state" | "seed" | "pending"> & { engine: GraphEngine; covered: boolean }) | null;
      /** `data` is the GeoGebra base64 file or the Desmos state JSON, depending on the engine. */
      onChange: (key: string, data: string, snapshot: string | null) => void;
      /** Asked again by the iframe whenever a setting changes (it gets a "storage" event). */
      theme: () => Theme;
      /** Esc was pressed inside the full-screen graph. */
      closeFocus?: () => void;
      /** The next click is waited for, and this is its place. */
      isPicking: (key: string) => boolean;
      picked: (key: string, at: Point) => void;
      moved: (key: string) => void;
    };
  }
}

export function installGgbBridge(getApi: () => ExcalidrawImperativeAPI | null) {
  apiGetter = getApi;
  const find = (key: string) =>
    getApi()?.getSceneElementsIncludingDeleted().find((el) => el.id === key) ?? null;

  window.mlGgbBridge = {
    theme: currentTheme,
    isPicking: (key) => picking?.key === key,
    moved: (key) => moved?.(key),
    picked(key, at) {
      const done = picking?.key === key && picking.done;
      picking = null;
      if (done) done(at);
    },
    getInitial(key) {
      const data = getGraphData(find(key));
      return data ? { engine: engineOf(data), app: data.app, base64: data.base64, state: data.state, seed: data.seed, pending: data.pending, covered: answersHidden() } : null;
    },
    onChange(key, payload, snapshot) {
      const api = getApi();
      const el = find(key);
      const data = getGraphData(el);
      if (!api || !el || !data) return;
      const field = engineOf(data) === "desmos" ? "state" : "base64";
      const next: GraphData = { ...data, [field]: payload, snapshot: snapshot ?? data.snapshot, pending: undefined };
      const win = windowOf(key);
      if (win) win.sent = next;
      if (next[field] === data[field] && next.snapshot === data.snapshot && !data.pending) return;
      api.updateScene({
        elements: api
          .getSceneElementsIncludingDeleted()
          .map((e) => (e.id === key ? newElementWith(e, { customData: next }) : e)),
        // graph edits have their own undo inside the graph; don't pollute the board history
        captureUpdate: CaptureUpdateAction.NEVER,
      });
    },
  };
  return () => {
    delete window.mlGgbBridge;
    apiGetter = null;
  };
}
