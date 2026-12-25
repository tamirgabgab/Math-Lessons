import type { GraphSeed } from "../graph/seed";
import type { Skeleton } from "../probability/shapes";

/** What a tool can add to the board. New lines go under the selected item. */
export interface BoardActions {
  paragraph: (source: string) => void;
  equation: (latex: string, fontSize?: number) => void;
  diagram: (skeletons: Skeleton[]) => void;
  graph: (seed: GraphSeed, app?: "graphing" | "3d") => void;
  picture: (picture: { svg: string; width: number; height: number }) => void;
}

export interface ToolProps {
  board: BoardActions;
  onClose: () => void;
  /** LaTeX of the equation that was selected when the tool was opened. */
  selected?: string;
}
