/**
 * A simulation is a pure description: its state is plain JSON, and `draw` turns a state into a picture.
 * The same picture is used on the board, over the whole screen and in the PDF, so nothing here touches the DOM.
 */
export type SimId =
  | "inscribed" | "secant" | "riemann" | "unit-wave" | "trials" | "geo"
  | "limit" | "taylor" | "mean-value" | "solid"
  | "ivt" | "ftc" | "uniform" | "inverse"
  | "cobweb" | "sequence" | "integral-test"
  | "clt" | "bayes" | "normal" | "arrivals"
  | "bounds" | "poisson" | "sum"
  | "coverage" | "power"
  | "markov" | "walk"
  | "linear-map" | "det" | "eigen" | "projection"
  | "level" | "lagrange" | "sweep" | "work" | "flow"
  | "slope" | "spring" | "heat" | "string" | "phase" | "optimum"
  | "motion" | "motion-graphs" | "projectile" | "pendulum" | "collision"
  | "charges" | "circuit" | "rc" | "cyclotron" | "resonance"
  | "series-area" | "stairs" | "complex-product" | "complex-power" | "slope-graph" | "parameters"
  | "body" | "section" | "lines" | "uvw" | "locus" | "transform" | "fourier" | "roots" | "area-rules"
  | "tracer" | "rates" | "triple" | "compose" | "objective" | "paths" | "ellipse" | "power-steps" | "two-triangles" | "regression" | "two-bases" | "cone-cut" | "river" | "improper" | "directional" | "density" | "converge" | "warp" | "p-value" | "beam" | "gram" | "cross" | "four-spaces" | "waves" | "circles" | "sandwich" | "arc-length" | "slice" | "mapping" | "grid-paths" | "word-motion" | "reflect" | "numberline" | "compare";

export type SimState = Record<string, string | number | boolean>;

/** Size of every picture, in its own units. */
export const W = 640;
export const H = 380;

/** A value that stays covered until the teacher reveals it. */
export interface Fact {
  id: string;
  label: string;
  value: string;
}

export interface Handle {
  id: string;
  /** What the point is, for screen readers. */
  label: string;
  x: number;
  y: number;
  color: string;
  /** An empty circle: the point itself is left out. */
  hollow?: boolean;
}

export interface SimView {
  /** SVG markup, W×H, in light colours. */
  svg: string;
  handles: Handle[];
  facts: Fact[];
  /** Something the teacher should know, such as a function that isn't defined there. */
  note?: string;
  /** What to do next, while something is being built. */
  hint?: string;
}

export type Control<S> =
  | { kind: "choice"; label: string; value: string; options: readonly (readonly [string, string])[]; set: (value: string) => S }
  | { kind: "slider"; label: string; value: number; text: string; min: number; max: number; step: number; set: (value: number) => S }
  | { kind: "check"; label: string; value: boolean; set: (value: boolean) => S }
  | { kind: "tools"; label: string; value: string; options: readonly (readonly [string, string])[]; set: (value: string) => S }
  | { kind: "text"; label: string; value: string; /** Room for an equation. */ wide?: boolean; set: (value: string) => S }
  | { kind: "button"; label: string; apply: () => S }
  /** A file with a picture, which arrives as grey levels (circles/grey.ts). */
  | { kind: "picture"; label: string; set: (grey: string) => S };

export interface Sim<S extends SimState> {
  id: SimId;
  title: string;
  /** What it shows, in one line. */
  about: string;
  /** What the play button does. */
  play: string;
  initial: S;
  draw: (s: S, shown: (fact: string) => boolean) => SimView;
  controls: (s: S) => Control<S>[];
  drag: (s: S, handle: string, x: number, y: number) => S;
  /** A click on a point, without dragging it. */
  tap?: (s: S, handle: string) => S;
  /** What that click does, for screen readers. */
  tapDoes?: string;
  /** A press anywhere on the picture. null: nothing special, so points are dragged as usual. */
  press?: (s: S, x: number, y: number) => S | null;
  /** Drawing by hand on the picture, while `on`. A line arrives when it ends. */
  pen?: { on: (s: S) => boolean; add: (s: S, line: [number, number][]) => S };
  /** Dragging an empty place turns what is drawn, by so much to the right and down. */
  turn?: (s: S, dx: number, dy: number) => S;
  /** Before playing, e.g. back to the beginning when the last run has ended. */
  start?: (s: S) => S;
  step: (s: S, dt: number) => { state: S; done: boolean };
}

/** A saved state may come from an older version or from a backup file: keeps only values of the right type. */
export function readState<S extends SimState>(initial: S, saved: Partial<SimState> | undefined): S {
  const out: SimState = { ...initial };
  for (const key of Object.keys(initial)) {
    const v = saved?.[key];
    if (typeof v === typeof initial[key] && (typeof v !== "number" || Number.isFinite(v))) out[key] = v!;
  }
  return out as S;
}
