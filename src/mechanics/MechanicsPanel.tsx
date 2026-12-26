import type { ToolProps } from "../board/boardActions";
import { PhysicsPanel } from "../physics/ui/PhysicsPanel";
import { MECHANICS } from "./subjects";

export const MechanicsPanel = (props: ToolProps) => <PhysicsPanel {...props} id="mechanics" title="מכניקה בצעדים" subjects={MECHANICS} />;
