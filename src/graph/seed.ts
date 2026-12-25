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
    /** Range of a slider, for a row such as a=1. */
    slider?: { min: number; max: number; step?: number };
  }[];
  /** Ids to take out, when an existing graph is changed. */
  removed?: string[];
  bounds?: { left: number; right: number; bottom: number; top: number };
}
