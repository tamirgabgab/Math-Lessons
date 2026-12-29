import { useSyncExternalStore } from "react";
import { SIMS } from "./index";
import { readState, type SimId, type SimState } from "./types";

/**
 * The simulations that are open right now, by element id. The board and the full screen show the same entry, so
 * they always agree. The element on the board gets the state shortly after it stops changing (`save`).
 */
export interface OpenSim {
  sim: SimId;
  state: SimState;
  shown: string[];
  playing: boolean;
}

const open = new Map<string, OpenSim>();
const dirty = new Set<string>();
const listeners = new Set<() => void>();
let save: ((key: string, entry: OpenSim) => void) | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let frame = 0;
let before = 0;

export const onSimSave = (fn: typeof save) => {
  save = fn;
};
const changed = () => listeners.forEach((fn) => fn());

/** Writes what is still waiting. The board calls it before it saves or leaves a page. */
export function flushSims() {
  clearTimeout(timer);
  const keys = [...dirty];
  dirty.clear();
  for (const key of keys) {
    const entry = open.get(key);
    if (entry) save?.(key, entry);
  }
}

function touch(key: string) {
  dirty.add(key);
  clearTimeout(timer);
  timer = setTimeout(flushSims, 400);
}

/** An undo of the board brought back an old state, and the simulation goes on from its own. */
export function keepSim(key: string, state: SimState | undefined, shown: string[] = []) {
  const entry = open.get(key);
  if (!entry || dirty.has(key) || (entry.state === state && entry.shown === shown)) return;
  if (JSON.stringify([entry.state, entry.shown]) !== JSON.stringify([state, shown])) touch(key);
}

export function openSim(key: string, sim: SimId, state: Partial<SimState> | undefined, shown: string[]) {
  dirty.delete(key);
  open.set(key, { sim, state: readState(SIMS[sim].initial, state), shown, playing: false });
  changed();
}
/** The item left the board. What it was still waiting to save is saved first. */
export function closeSim(key: string) {
  if (dirty.has(key)) flushSims();
  open.delete(key);
}

export function patchSim(key: string, patch: Partial<OpenSim>) {
  const entry = open.get(key);
  if (!entry) return;
  open.set(key, { ...entry, ...patch });
  if (patch.state || patch.shown) touch(key);
  changed();
}

function tick(now: number) {
  const dt = Math.min(0.05, (now - before) / 1000);
  before = now;
  let playing = false;
  for (const [key, entry] of open) {
    if (!entry.playing) continue;
    const { state, done } = SIMS[entry.sim].step(entry.state, dt);
    open.set(key, { ...entry, state, playing: !done });
    touch(key);
    playing ||= !done;
  }
  changed();
  frame = playing ? requestAnimationFrame(tick) : 0;
}

export function playSim(key: string, playing: boolean) {
  const entry = open.get(key);
  if (!entry) return;
  const sim = SIMS[entry.sim];
  patchSim(key, { playing, ...(playing && sim.start ? { state: sim.start(entry.state) } : {}) });
  if (playing && !frame) {
    before = performance.now();
    frame = requestAnimationFrame(tick);
  }
}

export const useOpenSim = (key: string): OpenSim | undefined =>
  useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, () => open.get(key));
