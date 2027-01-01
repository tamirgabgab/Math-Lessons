import { useMemo, useState, type ComponentType } from "react";
import type { ProfileId, ToolId } from "../profiles/profiles";
import { ProfileContext } from "../profiles/scope";
import { AnalyticPanel } from "../analytic/ui/AnalyticPanel";
import { ComplexPanel } from "../complex/ui/ComplexPanel";
import { ProgressionPanel } from "../progression/ui/ProgressionPanel";
import { SpatialPanel } from "../spatial/ui/SpatialPanel";
import { ParameterPanel } from "../parameter/ui/ParameterPanel";
import { TangentPanel } from "../tangent/ui/TangentPanel";
import { GrowthPanel } from "../growth/ui/GrowthPanel";
import { ApproachPanel } from "../approach/ui/ApproachPanel";
import { RegionPanel } from "../region/ui/RegionPanel";
import { PropertiesPanel } from "../properties/ui/PropertiesPanel";
import { PiecewisePanel } from "../piecewise/ui/PiecewisePanel";
import { PrimePanel } from "../fprime/ui/PrimePanel";
import { RevolvePanel } from "../revolve/ui/RevolvePanel";
import { ChancePanel } from "../chance/ui/ChancePanel";
import { PlanePanel } from "../plane/ui/PlanePanel";
import { ProofsPanel } from "../proofs/ui/ProofsPanel";
import { StudyPanel } from "../study/ui/StudyPanel";
import { TrigPanel } from "../trig/ui/TrigPanel";
import { InductionPanel } from "../induction/ui/InductionPanel";
import { OptimumPanel } from "../optimum/ui/OptimumPanel";
import { WordsPanel } from "../words/ui/WordsPanel";
import { SequencePanel, TrianglePanel } from "../draw/CalcPanels";
import { GaussPanel, GeometryPanel, SolidsPanel, UnitCirclePanel } from "../draw/FigurePanels";
import { ProofPanel } from "../draw/ProofPanel";
import { RelatedPanel } from "../investigate/RelatedPanel";
import { EpsilonPanel } from "../analysis/ui/EpsilonPanel";
import { LimitsPanel } from "../limits/ui/LimitsPanel";
import { IntegralPanel } from "../analysis/ui/IntegralPanel";
import { RiemannPanel } from "../analysis/ui/RiemannPanel";
import { SeriesPanel } from "../analysis/ui/SeriesPanel";
import { TaylorPanel } from "../analysis/ui/TaylorPanel";
import { DoublePanel } from "../multi/ui/DoublePanel";
import { FieldsPanel } from "../fields/ui/FieldsPanel";
import { PowersPanel } from "../powers/ui/PowersPanel";
import { NegatePanel } from "../negate/ui/NegatePanel";
import { PoissonPanel } from "../poisson/ui/PoissonPanel";
import { FourierPanel } from "../fourier/ui/FourierPanel";
import { SeparationPanel } from "../separation/ui/SeparationPanel";
import { NumericPanel } from "../numeric/ui/NumericPanel";
import { LaplacePanel } from "../laplace/ui/LaplacePanel";
import { OdePanel } from "../ode/ui/OdePanel";
import { SystemsPanel } from "../systems/ui/SystemsPanel";
import { FourPanel } from "../stats4/ui/FourPanel";
import { ChainPanel } from "../multi/ui/ChainPanel";
import { SurfacePanel } from "../multi/ui/SurfacePanel";
import { StepsPanel } from "../steps/ui/StepsPanel";
import { CltPanel } from "../stats/ui/CltPanel";
import { MarkovPanel } from "../markov/ui/MarkovPanel";
import { CountingPanel } from "../stats/ui/CountingPanel";
import { DataPanel } from "../stats/ui/DataPanel";
import { DistributionPanel } from "../stats/ui/DistributionPanel";
import { HypothesisPanel } from "../stats/ui/HypothesisPanel";
import { IntervalPanel } from "../stats/ui/IntervalPanel";
import { JointPanel } from "../stats/ui/JointPanel";
import { TransformPanel } from "../stats/ui/TransformPanel";
import { KeptScope, PreviewDrag } from "../draw/ui";
import { DynamicPanel } from "../geo/DynamicPanel";
import { FamilyPanel } from "../graph/FamilyPanel";
import { GraphsPanel } from "../graph/GraphsPanel";
import { GraphLinksContext, linksFrom } from "../graph/GraphButton";
import { MapPanel } from "../linalg/ui/MapPanel";
import { EigenPanel } from "../linalg/ui/EigenPanel";
import { CurvesPanel } from "../curves/ui/CurvesPanel";
import { ImplicitPanel } from "../implicit/ui/ImplicitPanel";
import { TriplePanel } from "../triple/ui/TriplePanel";
import { EigenQuestionsPanel } from "../linalg/ui/EigenQuestionsPanel";
import { FormPanel } from "../linalg/ui/FormPanel";
import { SvdPanel } from "../linalg/ui/SvdPanel";
import { ComplementPanel } from "../linalg/ui/ComplementPanel";
import { GramSchmidtPanel } from "../linalg/ui/GramSchmidtPanel";
import { MatrixPanel } from "../linalg/ui/MatrixPanel";
import { RowReducePanel } from "../linalg/ui/RowReducePanel";
import { SpacePanel } from "../linalg/ui/SpacePanel";
import { AxesPanel } from "../axes/ui/AxesPanel";
import { ComparePanel } from "../compare/ui/ComparePanel";
import { NumberlinePanel } from "../numberline/ui/NumberlinePanel";
import { SimsPanel } from "../sim/SimsPanel";
import { PanelNote } from "../ui/ToolPanel";
import { CircuitsPanel, ElectricPanel } from "../electricity/panels";
import { MechanicsPanel } from "../mechanics/MechanicsPanel";
import { UnitsPanel } from "../units/ui/UnitsPanel";
import type { BoardActions, ToolProps } from "./boardActions";

/** Tools that open beside the board. */
const PANELS: Partial<Record<ToolId, ComponentType<ToolProps>>> = {
  steps: StepsPanel,
  study: StudyPanel,
  numberline: NumberlinePanel,
  compare: ComparePanel,
  axes: AxesPanel,
  parameter: ParameterPanel,
  tangent: TangentPanel,
  piecewise: PiecewisePanel,
  properties: PropertiesPanel,
  region: RegionPanel,
  approach: ApproachPanel,
  fprime: PrimePanel,
  revolve: RevolvePanel,
  chance: ChancePanel,
  plane: PlanePanel,
  related: RelatedPanel,
  optimum: OptimumPanel,
  words: WordsPanel,
  induction: InductionPanel,
  analytic: AnalyticPanel,
  trig: TrigPanel,
  progression: ProgressionPanel,
  complex: ComplexPanel,
  spatial: SpatialPanel,
  geometry: GeometryPanel,
  proofs: ProofsPanel,
  proof: ProofPanel,
  solids: SolidsPanel,
  "unit-circle": UnitCirclePanel,
  triangle: TrianglePanel,
  gauss: GaussPanel,
  sequence: SequencePanel,
  growth: GrowthPanel,
  series: SeriesPanel,
  epsilon: EpsilonPanel, negate: NegatePanel,
  limits: LimitsPanel,
  taylor: TaylorPanel,
  integral: IntegralPanel,
  riemann: RiemannPanel,
  distribution: DistributionPanel,
  counting: CountingPanel,
  transform: TransformPanel,
  joint: JointPanel,
  clt: CltPanel, markov: MarkovPanel, poisson: PoissonPanel,
  interval: IntervalPanel,
  hypothesis: HypothesisPanel,
  data: DataPanel,
  stats4: FourPanel,
  sims: SimsPanel,
  dynamic: DynamicPanel,
  graphs: GraphsPanel,
  family: FamilyPanel,
  rowreduce: RowReducePanel,
  matrix: MatrixPanel,
  space: SpacePanel,
  linmap: MapPanel,
  eigen: EigenPanel,
  eigenq: EigenQuestionsPanel,
  quadform: FormPanel,
  svd: SvdPanel,
  complement: ComplementPanel,
  gramschmidt: GramSchmidtPanel,
  curves: CurvesPanel,
  implicit: ImplicitPanel,
  triple: TriplePanel,
  surface: SurfacePanel,
  chain: ChainPanel,
  ode: OdePanel,
  powers: PowersPanel,
  fourier: FourierPanel,
  separation: SeparationPanel,
  numeric: NumericPanel,
  laplace: LaplacePanel,
  systems: SystemsPanel,
  double: DoublePanel,
  fields: FieldsPanel,
  mechanics: MechanicsPanel,
  electric: ElectricPanel,
  circuits: CircuitsPanel,
  units: UnitsPanel,
};

export const hasPanel = (id: ToolId) => id in PANELS;

export function ToolHost({ id, board, linked, profile, ...props }: ToolProps & { id: ToolId; linked?: string; profile: ProfileId }) {
  const Panel = PANELS[id];
  const [kept] = useState(() => new Map<string, unknown>());
  const [links] = useState(() => linksFrom(linked));
  // a figure and a graph remember the settings they were made with
  const actions = useMemo<BoardActions>(() => {
    const source = () => ({ tool: id, config: Object.fromEntries(kept) });
    return {
      ...board,
      diagram: (skeletons) => board.diagram(skeletons, source()),
      graph: (seed, app, link) => board.graph(seed, app, link && { ...link, source: source() }),
    };
  }, [board, id, kept]);
  return Panel ? (
    <KeptScope.Provider value={kept}>
      {/* some tools have a few buttons that add a drawing, so what they do now is said once for all of them */}
      <PanelNote.Provider value={props.editing && id !== "sims" && id !== "graphs" ? "הכלי נפתח מציור שעל הלוח. הוספה של ציור תחליף אותו. כדי להוסיף ציור נפרד, פותחים את הכלי מהתפריט." : null}>
        <GraphLinksContext.Provider value={links}>
          <ProfileContext.Provider value={profile}>
            {/* in a tool that changes a figure of the board there is nothing to put elsewhere */}
            <PreviewDrag.Provider value={props.editing ? null : actions.diagram}>
              <Panel board={actions} {...props} />
            </PreviewDrag.Provider>
          </ProfileContext.Provider>
        </GraphLinksContext.Provider>
      </PanelNote.Provider>
    </KeptScope.Provider>
  ) : null;
}
