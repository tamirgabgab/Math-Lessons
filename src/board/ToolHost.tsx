import type { ComponentType } from "react";
import type { ToolId } from "../profiles/profiles";
import { InvestigatePanel } from "../investigate/InvestigatePanel";
import { RelatedPanel } from "../investigate/RelatedPanel";
import type { ToolProps } from "./boardActions";

/** Tools that open beside the board. */
const PANELS: Partial<Record<ToolId, ComponentType<ToolProps>>> = {
  investigate: InvestigatePanel,
  related: RelatedPanel,
};

export const hasPanel = (id: ToolId) => id in PANELS;

export function ToolHost({ id, ...props }: ToolProps & { id: ToolId }) {
  const Panel = PANELS[id];
  return Panel ? <Panel {...props} /> : null;
}
