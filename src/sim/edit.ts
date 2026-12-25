import type { SimId, SimState } from "./types";

/** Whose point is kept in the field "point" of the panel, and whose range is the axis and not the interval [a, b]. */
const POINT: Partial<Record<SimId, string>> = { limit: "a", taylor: "at", ivt: "y", ftc: "a", cobweb: "first" };
const ON_AXIS: SimId[] = ["limit", "taylor", "ftc", "cobweb"];

/** The fields of the panel for a simulation that is already on the board. */
export function fieldsOf(sim: SimId, state: SimState): Record<string, string> {
  const out: Record<string, string> = { "sims.id": sim, [sim === "sequence" ? "sims.term" : "sims.f"]: String(state.latex) };
  const put = (key: string, v: unknown) => { if (typeof v === "number" && Number.isFinite(v)) out[key] = String(Number(v.toPrecision(6))); };
  const axis = ON_AXIS.includes(sim) || state.a === undefined;
  put("sims.from", axis ? state.left : state.a);
  put("sims.to", axis ? state.right : state.b);
  if (POINT[sim]) put("sims.point", state[POINT[sim]!]);
  return out;
}
