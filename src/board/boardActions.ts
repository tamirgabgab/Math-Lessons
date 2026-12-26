import type { AxesConfig } from "../axes/axes";
import type { GraphSeed } from "../graph/seed";
import type { Skeleton } from "../probability/shapes";
import type { ToolId } from "../profiles/profiles";
import type { SimId, SimState } from "../sim/types";

/** Where a figure came from, so that it can be opened again in the same tool with the same values. */
export interface FigureSource {
  tool: ToolId;
  config: Record<string, unknown>;
}

/** Ties a graph to the tool that made it, so that the tool can go on changing it. */
export interface GraphLink {
  key: string;
  /** Only change the graph that is there; never add one. */
  update?: boolean;
  source?: FigureSource;
}

/** What a tool can add to the board. New lines go under the selected item. */
export interface BoardActions {
  paragraph: (source: string) => void;
  equation: (latex: string, fontSize?: number) => void;
  diagram: (skeletons: Skeleton[], source?: FigureSource) => void;
  graph: (seed: GraphSeed, app?: "graphing" | "3d", link?: GraphLink) => void;
  picture: (picture: { svg: string; width: number; height: number }) => void;
  simulation: (sim: SimId, state?: SimState) => void;
  /** Empty axes to draw on by hand. */
  axes: (config: AxesConfig) => void;
}

export interface ToolProps {
  board: BoardActions;
  onClose: () => void;
  /** LaTeX of the equation that was selected when the tool was opened. */
  selected?: string;
  /** The tool was opened from an item on the board, and changes it instead of adding another one. */
  editing?: boolean;
}
