import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type {
  ExcalidrawElement,
  ExcalidrawEmbeddableElement,
  NonDeleted,
} from "@excalidraw/excalidraw/element/types";
import { insertEmbed } from "../board/embed";
import { currentTheme, type Theme } from "../theme/theme";
import { Icon } from "../ui/icons";
import { mergeExpressions, type GraphExpression } from "./fromLatex";
import type { DesmosItem } from "./list";
import type { GraphSeed } from "./seed";
import { viewBox } from "../board/sceneUtils";
import { overlaps } from "../board/placement";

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
const SCALE_KEY = "math-lessons:graphScale";
const DEFAULT_SCALE = 1;

function preferredScale(): number {
  try {
    const v = Number(localStorage.getItem(SCALE_KEY));
    return GRAPH_SCALES.includes(v) ? v : DEFAULT_SCALE;
  } catch {
    return DEFAULT_SCALE;
  }
}

let apiGetter: (() => ExcalidrawImperativeAPI | null) | null = null;
/** Set by the board: opens a graph over the whole screen. */
let focusRequest: ((elementId: string, app: GgbApp) => void) | null = null;
export const onGraphFocus = (fn: typeof focusRequest) => {
  focusRequest = fn;
  return () => {
    focusRequest = null;
  };
};

/** Changes how big the graph's own UI (equations, axes, labels) is drawn. */
function setGraphScale(elementId: string, scale: number) {
  const api = apiGetter?.();
  if (!api) return;
  try {
    localStorage.setItem(SCALE_KEY, String(scale));
  } catch {
    // not available — the choice just isn't remembered for new graphs
  }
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
          <button className="graph-expand" onClick={() => focusRequest?.(el.id, data.app)} title="פתיחת הגרף על כל המסך">
            <Icon name="expand" size={14} /> מסך מלא
          </button>
        )}
      </div>
      <iframe
        data-key={el.id}
        className={`graph-frame ${engine}`}
        title={ENGINE_LABEL[engine]}
        src={`${PAGES[engine]}?key=${encodeURIComponent(el.id)}&app=${data.app}${data.rev ? `&rev=${data.rev}` : ""}`}
      />
    </div>
  );
}

export function insertGraph(api: ExcalidrawImperativeAPI, app: GgbApp = "graphing", engine: GraphEngine = "desmos", seed?: GraphSeed) {
  const s = api.getAppState();
  const zoom = s.zoom.value;
  // an empty page gets a graph that fills it; next to other work it leaves room for the work
  const empty = api.getSceneElements().length === 0;
  const width = ((s.width - 40) / zoom) * (empty ? 0.92 : 0.6);
  const height = ((s.height - 40) / zoom) * (empty ? 0.8 : 0.7);
  const data: GraphData = { kind: "ggb", engine, app, uiScale: preferredScale(), ...(seed ? { seed } : {}) };
  insertEmbed(api, { width, height, link: LINKS[engine], data: data as unknown as Record<string, unknown> });
}

interface DesmosState {
  expressions?: { list?: DesmosItem[] };
}
/** The calculator inside a graph on the board, once it has loaded. */
interface Calculator {
  getState: () => DesmosState;
  setExpression: (e: object) => void;
  removeExpression: (e: { id: string }) => void;
}
const calculatorOf = (key: string): Calculator | undefined =>
  (document.querySelector<HTMLIFrameElement>(`iframe.graph-frame[data-key="${CSS.escape(key)}"]`)?.contentWindow as { calculator?: Calculator } | null)?.calculator;

/** The 2D Desmos graph that is on the screen now (the top one, if there are several). */
export function visibleGraph(api: ExcalidrawImperativeAPI): string | null {
  const view = viewBox(api);
  const found = api.getSceneElements().filter((el) => {
    const data = getGraphData(el);
    return data && engineOf(data) === "desmos" && data.app === "graphing" && overlaps(el, view);
  });
  return found[found.length - 1]?.id ?? null;
}

/** Adds expressions to a graph on the board. false: they were all there already. */
export function addToGraph(api: ExcalidrawImperativeAPI, key: string, added: readonly GraphExpression[]): boolean {
  const live = calculatorOf(key);
  const data = getGraphData(api.getSceneElements().find((el) => el.id === key));
  if (!data) return false;
  const saved: DesmosState | null = live ? live.getState() : data.state ? (JSON.parse(data.state) as DesmosState) : null;
  const before = saved ? (saved.expressions?.list ?? []).map((e) => e.latex ?? "") : (data.seed?.expressions ?? []).map((e) => e.latex);
  const next = mergeExpressions(before, added);
  if (!next.length) return false;
  const items = next.map((e) => ({ id: `board-${crypto.randomUUID()}`, latex: e.latex, ...(e.color ? { color: e.color } : {}), ...(e.label ? { label: e.label, showLabel: true } : {}) }));
  if (live) {
    items.forEach((e) => live.setExpression(e)); // fires "change", which saves the new state
    return true;
  }
  // the graph hasn't loaded yet: change what it is going to start with
  const list = items.map((e) => ({ type: "expression", ...e }));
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
  return calculatorOf(key)?.getState().expressions?.list ?? (data ? savedList(data) : []);
}

/** Changes, adds and removes rows by their id. Everything else in the graph stays as it is. */
export function changeGraph(key: string, seed: GraphSeed) {
  const live = calculatorOf(key);
  if (!live) throw new Error("הגרף עוד לא נטען. אפשר לנסות שוב כשהוא מופיע על המסך");
  const known = new Set((live.getState().expressions?.list ?? []).map((e) => e.id));
  for (const id of seed.removed ?? []) if (known.has(id)) live.removeExpression({ id });
  for (const e of seed.expressions) {
    live.setExpression({
      id: e.id, latex: e.latex,
      ...(e.color ? { color: e.color } : {}),
      ...(e.label && !known.has(e.id) ? { label: e.label, showLabel: true } : {}),
      ...(e.slider ? { sliderBounds: { min: String(e.slider.min), max: String(e.slider.max), step: e.slider.step ? String(e.slider.step) : "" } } : {}),
    });
  }
}

/** Shows a state that was changed in full screen in the small graph on the board. */
export function pushDesmosState(key: string, state: string) {
  const frame = document.querySelector<HTMLIFrameElement>(`iframe.graph-frame[data-key="${CSS.escape(key)}"]`);
  const calculator = (frame?.contentWindow as { calculator?: { setState: (s: unknown) => void } } | null)?.calculator;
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
      getInitial: (key: string) => (Pick<GraphData, "app" | "base64" | "state" | "seed"> & { engine: GraphEngine }) | null;
      /** `data` is the GeoGebra base64 file or the Desmos state JSON, depending on the engine. */
      onChange: (key: string, data: string, snapshot: string | null) => void;
      /** Asked again by the iframe whenever a setting changes (it gets a "storage" event). */
      theme: () => Theme;
      /** Esc was pressed inside the full-screen graph. */
      closeFocus?: () => void;
    };
  }
}

export function installGgbBridge(getApi: () => ExcalidrawImperativeAPI | null) {
  apiGetter = getApi;
  const find = (key: string) =>
    getApi()?.getSceneElementsIncludingDeleted().find((el) => el.id === key) ?? null;

  window.mlGgbBridge = {
    theme: currentTheme,
    getInitial(key) {
      const data = getGraphData(find(key));
      return data ? { engine: engineOf(data), app: data.app, base64: data.base64, state: data.state, seed: data.seed } : null;
    },
    onChange(key, payload, snapshot) {
      const api = getApi();
      const el = find(key);
      const data = getGraphData(el);
      if (!api || !el || !data) return;
      const field = engineOf(data) === "desmos" ? "state" : "base64";
      const next: GraphData = { ...data, [field]: payload, snapshot: snapshot ?? data.snapshot };
      if (next[field] === data[field] && next.snapshot === data.snapshot) return;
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
