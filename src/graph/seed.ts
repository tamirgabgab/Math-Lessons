/** What a new Desmos graph starts with. Kept apart from graphs.tsx, which needs the browser. */
export interface GraphSeed {
  expressions: {
    latex: string;
    color?: string;
    label?: string;
    dashed?: boolean;
    /** An open circle, for a hole in the graph. */
    open?: boolean;
  }[];
  bounds?: { left: number; right: number; bottom: number; top: number };
}
