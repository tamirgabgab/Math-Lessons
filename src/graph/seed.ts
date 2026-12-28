/** What a new Desmos graph starts with. Kept apart from graphs.tsx, which needs the browser. */
export interface GraphSeed {
  expressions: {
    /** Id of the expression in the graph, when it was read from one. */
    id?: string;
    latex: string;
    color?: string;
    label?: string;
    dashed?: boolean;
    /** An open circle, for a hole in the graph. */
    open?: boolean;
    /** A point that is only shown: it can't be dragged, and its label is always ours. */
    fixed?: boolean;
    /** In the list of the graph, but not drawn. */
    hidden?: boolean;
    /** Over a graph that is already there. */
    thick?: boolean;
    slider?: GraphSlider;
  }[];
  /** Ways to look at the same graph, as buttons under it. Each one says which ids it hides and which are only a pale background. */
  modes?: { title: string; hidden: string[]; pale?: string[] }[];
  /** Ids to take out, when an existing graph is changed. */
  removed?: string[];
  bounds?: { left: number; right: number; bottom: number; top: number };
  /** Values that are written under the graph. They start covered when answers are hidden. */
  readouts?: { label: string; latex: string }[];
}

/** A number that the student watches changing: it gets a big slider and a play button under the graph. */
export interface GraphSlider {
  min: number;
  max: number;
  step?: number;
  /** What the number is, for example "מספר המלבנים". */
  caption?: string;
  /** Playing goes from max to min, such as an ε that shrinks. */
  down?: boolean;
  /** Playing starts slowly and speeds up, such as the number of rectangles. */
  log?: boolean;
  /** Values where something happens. Each gets a button that is covered until it's clicked, and moves the slider there. */
  stops?: { value: number; text: string }[];
}

/** A number for Desmos, which can't read 1e-7. */
export function desmosNumber(v: number, digits = 12): string {
  const [mantissa, exponent] = String(Number(v.toPrecision(digits))).split("e");
  return exponent ? `${mantissa}\\cdot10^{${Number(exponent)}}` : mantissa;
}
