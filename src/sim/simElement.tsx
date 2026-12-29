import { useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { AppState, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { insertEmbed } from "../board/embed";
import { EmbedSizes } from "../board/EmbedSizes";
import { answersHidden } from "../settings";
import { Icon } from "../ui/icons";
import { ALL, drawSim, SIMS } from "./index";
import { SimBody } from "./SimBody";
import { closeSim, flushSims, keepSim, onSimSave, openSim, patchSim } from "./store";
import { H, readState, W, type SimId, type SimState } from "./types";

/** A simulation on the board: an embeddable element that holds the state. */
export interface SimData {
  kind: "sim";
  sim: SimId;
  state?: SimState;
  /** Ids of the revealed values. */
  shown?: string[];
}

/** Only there because Excalidraw wants every embeddable to have a link. */
const LINK = "https://math-lessons-xi.vercel.app/";
export const isSimLink = (link: string) => link === LINK;

export function getSimData(el: ExcalidrawElement | null | undefined): SimData | null {
  const data = el?.customData as SimData | undefined;
  return el?.type === "embeddable" && data?.kind === "sim" && data.sim in SIMS ? data : null;
}

let focusRequest: ((elementId: string) => void) | null = null;

/** Connects the open simulations to the board's elements. */
export function installSims(getApi: () => ExcalidrawImperativeAPI | null, onFocus: (elementId: string) => void) {
  focusRequest = onFocus;
  onSimSave((key, { state, shown }) => {
    const api = getApi();
    api?.updateScene({
      elements: api.getSceneElementsIncludingDeleted().map((el) => {
        const data = el.id === key ? getSimData(el) : null;
        return data ? newElementWith(el, { customData: { ...data, state, shown } }) : el;
      }),
      // like a graph: playing with it doesn't fill the undo history of the board
      captureUpdate: CaptureUpdateAction.NEVER,
    });
  });
  return () => {
    focusRequest = null;
    onSimSave(null);
  };
}

/** After a change of the board: an undo doesn't take a simulation back. */
export function keepSims(api: ExcalidrawImperativeAPI) {
  for (const el of api.getSceneElements()) {
    const data = getSimData(el);
    if (data) keepSim(el.id, data.state, data.shown);
  }
}

/** What the element of a new simulation holds. */
export function simEmbed(sim: SimId, state?: SimState) {
  const data: SimData = { kind: "sim", sim, state: readState(SIMS[sim].initial, state), shown: answersHidden() ? [] : [ALL] };
  return { link: LINK, data: data as unknown as Record<string, unknown> };
}

export const SIM_LEAST = 420;
/** Room for the bar, and for the values and the controls, about two in a row, in pixels. */
function aroundSim(sim: SimId, state?: SimState) {
  const { view, controls } = drawSim(sim, state, [ALL]);
  return Math.max(150, 50 + 40 * (Math.ceil((view.facts.length + 1) / 2) + Math.ceil(controls.length / 2)));
}
/** How high a simulation of this width is. */
export const simHeight = ({ sim, state }: Pick<SimData, "sim" | "state">, width: number) => (width * H) / W + aroundSim(sim, state);

export function insertSim(api: ExcalidrawImperativeAPI, sim: SimId, state?: SimState) {
  const s = api.getAppState();
  const empty = api.getSceneElements().length === 0;
  const around = aroundSim(sim, state);
  // the bar of the selected item needs a free strip above or below, or it covers the last controls
  const most = Math.max(400, s.height - 140);
  const width = Math.max(SIM_LEAST, Math.min(s.width - 40, (s.width - 40) * (empty ? 0.8 : 0.6), ((most - around) * W) / H));
  insertEmbed(api, { width: width / s.zoom.value, height: Math.min(most, simHeight({ sim, state }, width)) / s.zoom.value, ...simEmbed(sim, state) });
}

/** Gives a simulation on the board another function, without touching its size or place. */
export function updateSim(id: string, state: SimState) {
  patchSim(id, { state, playing: false });
  flushSims();
}

export function renderSim(el: ExcalidrawElement, appState: AppState) {
  const data = getSimData(el);
  return data && <SimEmbed key={el.id} id={el.id} data={data} zoom={appState.zoom.value} />;
}

/** Same structure as a graph: the bar lets clicks through to the board, and the rest gets the mouse directly. */
function SimEmbed({ id, data, zoom }: { id: string; data: SimData; zoom: number }) {
  // an effect and not the render: a copy of the page has the same ids, and the old one closes first
  useLayoutEffect(() => {
    openSim(id, data.sim, data.state, data.shown ?? []);
    return () => closeSim(id);
    // the element only says how it starts; from here on the store is ahead of it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  return (
    <div className="graph-embed sim-embed" style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%`, transform: `scale(${1 / zoom})` }}>
      <div className="graph-embed-header">
        <span className="graph-grip">⠿</span>
        <span className="graph-name">{SIMS[data.sim].title}</span>
        <span className="graph-hint">גרירה מכאן מזיזה · לחיצה כאן ואז הצדדים והפינות משנים גודל</span>
        <EmbedSizes id={id} />
        <button className="graph-expand" onClick={() => focusRequest?.(id)} title="פתיחת ההדמיה על כל המסך"><Icon name="expand" size={14} /> מסך מלא</button>
      </div>
      <SimBody id={id} />
    </div>
  );
}

/** The same simulation over the whole screen. Nothing to write back: both show one entry of the store. */
export function SimFocus({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  return createPortal(
    <div className="graph-focus" role="dialog" aria-modal="true" aria-label={title}>
      <div className="graph-focus-header">
        <button className="btn small" onClick={onClose} autoFocus><Icon name="back" size={16} /> חזור ללוח</button>
        <strong>{title}</strong>
        <span className="muted small">כל שינוי כאן נשמר בהדמיה שעל הלוח</span>
      </div>
      <SimBody id={id} />
    </div>,
    document.body,
  );
}
