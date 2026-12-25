/**
 * Cards of the short calculus 1 library (on the site from October 2026) that were replaced by the full one.
 * A student may have the old id pinned, so it leads to the card that took its place. Never remove a line.
 */
const REPLACED: Record<string, string> = {
  "inf.sup/def": "inf.sup/sup",
  "inf.sequences/cauchy": "inf.cauchy/cauchy",
  "inf.sequences/known": "inf.sequences/growth",
  "inf.sequences/ex-epsilon": "inf.sequences/epsilon-proof",
  "inf.series/def": "inf.series/convergence",
  "inf.series/tests": "inf.tests/choose",
  "inf.series/alternating": "inf.tests/leibniz",
  "inf.series/ex-series": "inf.tests/ratio",
  "inf.limits/epsdelta": "inf.limits/epsilon-delta",
  "inf.continuity/def": "inf.continuity/continuous",
  "inf.continuity/uniform": "inf.uniform/uniform",
  "inf.derivative/def": "inf.derivative/differentiable",
  "inf.derivative/mvt": "inf.mvt/lagrange",
  "inf.derivative/lhopital": "inf.lhopital/lhopital",
  "inf.taylor/taylor": "inf.taylor/lagrange-remainder",
  "inf.taylor/maclaurin": "inf.taylor/exp",
  "inf.riemann/riemann": "inf.riemann/darboux",
  "inf.integration/techniques": "inf.integration/choose",
  "inf.integration/improper": "inf.improper/definition",
};

/** The same pins with today's ids, each one once. */
export const currentIds = (ids: readonly string[]): string[] => [...new Set(ids.map((id) => REPLACED[id] ?? id))];

export const REPLACED_IDS = REPLACED;
