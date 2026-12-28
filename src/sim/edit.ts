import type { ToolId } from "../profiles/profiles";
import type { SimId, SimState } from "./types";

/** Whose point is kept in the field "point" of the panel, and whose range is the axis and not the interval [a, b]. */
const POINT: Partial<Record<SimId, string>> = { limit: "a", taylor: "at", ivt: "y", ftc: "a", cobweb: "first" };
const ON_AXIS: SimId[] = ["limit", "taylor", "ftc", "cobweb"];

/** Simulations that are changed in a tool of their own. */
export const OWN_TOOL: Partial<Record<SimId, ToolId>> = { numberline: "numberline", compare: "compare" };
/** Where a simulation on the board is changed. A limit that was written as a whole claim has a tool of its own. */
export const toolOf = (sim: SimId, state: SimState): ToolId => OWN_TOOL[sim] ?? (sim === "limit" && state.claim ? "epsilon" : "sims");

/** The fields of the panel for a simulation that is already on the board. */
export function fieldsOf(sim: SimId, state: SimState): Record<string, unknown> {
  if (sim === "numberline") return { "numberline.edited": (JSON.parse(String(state.rows)) as { name: string }[]).map((row) => row.name), "numberline.editedMode": state.mode };
  if (sim === "compare") return { "compare.edited": state.pair };
  if (toolOf(sim, state) === "epsilon") return { "eps.claim": state.claim, "eps.eps": String(state.eps ?? 0.5), "eps.K": String(state.K ?? 10) };
  // their ends are kept as they were typed, because one of them may be ∞
  if (sim === "improper") return { "sims.id": sim, "sims.f": state.latex, "sims.from": state.from, "sims.to": state.to };
  if (sim === "density") return { "sims.id": sim, "sims.density": state.latex, "sims.from": state.lo, "sims.to": state.hi };
  const out: Record<string, unknown> = { "sims.id": sim, [sim === "sequence" ? "sims.term" : "sims.f"]: String(state.latex) };
  const put = (key: string, v: unknown) => { if (typeof v === "number" && Number.isFinite(v)) out[key] = String(Number(v.toPrecision(6))); };
  const axis = ON_AXIS.includes(sim) || state.a === undefined;
  put("sims.from", axis ? state.left : state.a);
  put("sims.to", axis ? state.right : state.b);
  if (POINT[sim]) put("sims.point", state[POINT[sim]!]);
  return out;
}
