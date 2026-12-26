import type { ToolProps } from "../board/boardActions";
import { PhysicsPanel } from "../physics/ui/PhysicsPanel";
import { CIRCUITS, FIELDS } from "./subjects";

export const ElectricPanel = (props: ToolProps) => <PhysicsPanel {...props} id="electric" title="שדות והשראה בצעדים" subjects={FIELDS} />;
export const CircuitsPanel = (props: ToolProps) => <PhysicsPanel {...props} id="circuits" title="מעגלי חשמל בצעדים" subjects={CIRCUITS} />;
