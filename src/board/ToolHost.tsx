import { useMemo, useState, type ComponentType } from "react";
import type { ToolId } from "../profiles/profiles";
import { InvestigatePanel } from "../investigate/InvestigatePanel";
import { BinomialPanel, GrowthPanel, SequencePanel, TablePanel, TrianglePanel, VectorsPanel } from "../draw/CalcPanels";
import { GaussPanel, GeometryPanel, SolidsPanel, UnitCirclePanel } from "../draw/FigurePanels";
import { ProofPanel } from "../draw/ProofPanel";
import { RelatedPanel } from "../investigate/RelatedPanel";
import { EpsilonPanel } from "../analysis/ui/EpsilonPanel";
import { IntegralPanel } from "../analysis/ui/IntegralPanel";
import { RiemannPanel } from "../analysis/ui/RiemannPanel";
import { SeriesPanel } from "../analysis/ui/SeriesPanel";
import { TaylorPanel } from "../analysis/ui/TaylorPanel";
import { CltPanel } from "../stats/ui/CltPanel";
import { CountingPanel } from "../stats/ui/CountingPanel";
import { DistributionPanel } from "../stats/ui/DistributionPanel";
import { JointPanel } from "../stats/ui/JointPanel";
import { TransformPanel } from "../stats/ui/TransformPanel";
import { KeptScope } from "../draw/ui";
import { DynamicPanel } from "../geo/DynamicPanel";
import { GraphsPanel } from "../graph/GraphsPanel";
import { SimsPanel } from "../sim/SimsPanel";
import { PanelNote } from "../ui/ToolPanel";
import type { BoardActions, ToolProps } from "./boardActions";

/** Tools that open beside the board. */
const PANELS: Partial<Record<ToolId, ComponentType<ToolProps>>> = {
  investigate: InvestigatePanel,
  related: RelatedPanel,
  geometry: GeometryPanel,
  proof: ProofPanel,
  solids: SolidsPanel,
  "unit-circle": UnitCirclePanel,
  triangle: TrianglePanel,
  gauss: GaussPanel,
  sequence: SequencePanel,
  binomial: BinomialPanel,
  table: TablePanel,
  growth: GrowthPanel,
  vectors: VectorsPanel,
  series: SeriesPanel,
  epsilon: EpsilonPanel,
  taylor: TaylorPanel,
  integral: IntegralPanel,
  riemann: RiemannPanel,
  distribution: DistributionPanel,
  counting: CountingPanel,
  transform: TransformPanel,
  joint: JointPanel,
  clt: CltPanel,
  sims: SimsPanel,
  dynamic: DynamicPanel,
  graphs: GraphsPanel,
};

export const hasPanel = (id: ToolId) => id in PANELS;

export function ToolHost({ id, board, ...props }: ToolProps & { id: ToolId }) {
  const Panel = PANELS[id];
  const [kept] = useState(() => new Map<string, unknown>());
  // a figure remembers the settings it was made with
  const actions = useMemo<BoardActions>(() => ({ ...board, diagram: (skeletons) => board.diagram(skeletons, { tool: id, config: Object.fromEntries(kept) }) }), [board, id, kept]);
  return Panel ? (
    <KeptScope.Provider value={kept}>
      {/* some tools have a few buttons that add a drawing, so what they do now is said once for all of them */}
      <PanelNote.Provider value={props.editing && id !== "sims" && id !== "graphs" ? "הכלי נפתח מציור שעל הלוח. הוספה של ציור תחליף אותו. כדי להוסיף ציור נפרד, פותחים את הכלי מהתפריט." : null}>
        <Panel board={actions} {...props} />
      </PanelNote.Provider>
    </KeptScope.Provider>
  ) : null;
}
