import type { TabDef } from "../profiles/profiles";
import type { TopicId } from "./types";

/** What has to be known before each topic: only the nearest topics, and not what they need themselves. */
export const NEEDS: Record<TopicId, readonly TopicId[]> = {
  // Bagrut
  "alg.basics": [],
  "alg.equations": ["alg.basics"],
  "alg.inequalities": ["alg.equations"],
  "word.motion": ["alg.equations"],
  "word.work": ["alg.equations"],
  "seq.arithmetic": ["alg.equations"],
  "seq.geometric": ["seq.arithmetic", "exp.powers"],
  "seq.general": ["seq.arithmetic", "seq.geometric"],
  "seq.induction": ["seq.arithmetic"],
  "prob.basics": ["prob.space", "prob.counting"],
  "prob.conditional": ["prob.basics"],
  "prob.binomial": ["prob.conditional", "prob.discrete-dist"],
  "prob.normal": ["prob.binomial", "prob.continuous-dist"],
  "geo.triangles": [],
  "geo.quads": ["geo.triangles"],
  "geo.similarity": ["geo.quads"],
  "geo.circle": ["geo.triangles"],
  "trig.identities": ["trig.plane"],
  "trig.equations": ["trig.identities", "alg.equations"],
  "trig.plane": ["geo.triangles"],
  "ana.line": ["alg.equations"],
  "ana.circle": ["ana.line", "geo.circle"],
  "ana.parabola": ["ana.circle"],
  "ana.ellipse": ["ana.circle"],
  "ana.locus": ["ana.parabola", "ana.ellipse"],
  "calc.derivative": ["ana.line", "trig.identities", "inf.derivative"],
  "calc.investigation": ["calc.derivative", "alg.inequalities", "inf.mvt"],
  "calc.related": ["calc.investigation"],
  "calc.optimization": ["calc.investigation", "geo.similarity"],
  "calc.integral": ["calc.investigation"],
  "calc.volume": ["calc.integral"],
  "exp.powers": ["alg.equations"],
  "exp.logs": ["exp.powers"],
  "exp.growth": ["exp.logs", "seq.geometric"],
  "explog.derivative": ["exp.logs", "calc.investigation"],
  "explog.integral": ["explog.derivative", "calc.integral"],
  "space.angles": ["trig.plane"],
  "space.solids": ["space.angles", "vec.basics"],
  "space.round": ["space.solids"],
  "vec.basics": ["ana.line"],
  "vec.lines": ["vec.basics"],
  "vec.planes": ["vec.lines"],
  "cx.algebra": ["alg.equations"],
  "cx.polar": ["cx.algebra", "trig.identities"],
  "cx.locus": ["cx.polar", "ana.circle"],
  "s4.data": [],
  "s4.normal": ["s4.data"],
  "s4.regression": ["s4.data", "ana.line"],
  "s4.testing": ["s4.normal"],
  // linear algebra
  "linalg.fields": [],
  "linalg.complex": ["linalg.fields", "cx.polar"],
  "linalg.systems": [],
  "linalg.matrices": ["linalg.systems"],
  "linalg.det": ["linalg.matrices"],
  "linalg.spaces": ["linalg.systems", "linalg.fields"],
  "linalg.basis": ["linalg.spaces"],
  "linalg.proofs": ["linalg.basis"],
  "linalg.maps": ["linalg.basis", "linalg.matrices"],
  "linalg.eigen": ["linalg.maps", "linalg.det"],
  "linalg.inner": ["linalg.basis", "vec.basics"],
  "linalg.jordan": ["linalg.eigen"],
  "linalg.bilinear": ["linalg.inner", "linalg.eigen"],
  // calculus 1
  "inf.functions": ["exp.logs", "trig.identities", "alg.inequalities"],
  "inf.sup": ["alg.inequalities"],
  "inf.sequences": ["inf.functions", "inf.sup"],
  "inf.cauchy": ["inf.sequences"],
  "inf.series": ["inf.sequences"],
  "inf.tests": ["inf.series"],
  "inf.limits": ["inf.sequences"],
  "inf.continuity": ["inf.limits"],
  "inf.uniform": ["inf.continuity"],
  "inf.derivative": ["inf.continuity"],
  "inf.mvt": ["inf.derivative"],
  "inf.lhopital": ["inf.mvt"],
  "inf.taylor": ["inf.lhopital"],
  "inf.integration": ["inf.derivative", "explog.derivative"],
  "inf.riemann": ["inf.integration", "inf.mvt"],
  "inf.applications": ["inf.riemann"],
  "inf.improper": ["inf.riemann", "inf.lhopital"],
  "inf.proofs": ["inf.sequences"],
  // calculus 2
  "mv.functions": ["vec.planes"],
  "mv.partial": ["mv.functions"],
  "mv.gradient": ["mv.partial"],
  "mv.extrema": ["mv.gradient", "inf.taylor"],
  "mv.lagrange": ["mv.extrema"],
  "mi.double": ["mv.functions", "inf.integration"],
  "mi.polar": ["mi.double"],
  "mi.triple": ["mi.polar"],
  "mi.jacobian": ["mi.polar", "mv.partial"],
  "vf.line": ["mv.partial", "inf.integration", "vec.lines"],
  "vf.conservative": ["vf.line", "mv.gradient"],
  "vf.green": ["vf.line", "mi.double"],
  "vf.surface": ["mi.double", "mv.gradient"],
  "vf.gauss": ["vf.surface", "mi.triple"],
  "vf.stokes": ["vf.surface", "vf.green"],
  "fs.uniform": ["inf.tests"],
  "fs.power": ["fs.uniform", "inf.taylor"],
  "fs.fourier": ["fs.uniform", "inf.integration"],
  // differential equations
  "de.basics": ["inf.integration"],
  "de.existence": ["de.basics", "mv.partial"],
  "de.separable": ["de.basics", "exp.logs"],
  "de.linear": ["de.separable"],
  "de.homogeneous": ["de.separable"],
  "de.exact": ["de.basics", "mv.partial"],
  "de.models": ["de.separable", "de.linear"],
  "de.second": ["de.linear"],
  "de.constant": ["de.second", "cx.polar"],
  "de.guess": ["de.constant"],
  "de.variation": ["de.constant"],
  "de.euler": ["de.constant"],
  "de.oscillations": ["de.guess"],
  "de.laplace": ["inf.integration", "de.basics"],
  "de.laplace-inverse": ["de.laplace"],
  "de.laplace-ode": ["de.laplace-inverse", "de.constant"],
  "de.convolution": ["de.laplace-inverse"],
  "de.systems": ["de.constant", "linalg.eigen"],
  "de.systems-forced": ["de.systems", "de.variation"],
  "de.phase": ["de.systems"],
  "de.nonlinear": ["de.phase"],
  // probability and statistics
  "prob.space": [],
  "prob.counting": [],
  "prob.independence": ["prob.conditional"],
  "prob.discrete": ["prob.independence"],
  "prob.discrete-dist": ["prob.discrete", "prob.counting"],
  "prob.continuous": ["prob.discrete"],
  "prob.continuous-dist": ["prob.continuous"],
  "prob.transform": ["prob.continuous-dist"],
  "prob.moments": ["prob.discrete-dist", "prob.continuous"],
  "prob.mgf": ["prob.moments"],
  "prob.variables": ["prob.moments"],
  "prob.joint": ["prob.moments"],
  "prob.condexp": ["prob.joint"],
  "prob.sums": ["prob.joint"],
  "prob.limits": ["prob.sums", "prob.normal"],
  "prob.markov": ["prob.independence", "linalg.matrices"],
  "prob.markov-states": ["prob.markov"],
  "prob.markov-limit": ["prob.markov-states"],
  "prob.random-walk": ["prob.markov", "prob.binomial"],
  "stat.descriptive": [],
  "stat.sampling": ["stat.descriptive", "prob.limits"],
  "stat.estimation": ["stat.sampling"],
  "stat.intervals": ["stat.estimation"],
  "stat.testing": ["stat.sampling"],
  "stat.tests": ["stat.testing", "stat.intervals"],
  "stat.regression": ["stat.descriptive", "stat.tests"],
  "stat.anova": ["stat.tests"],
  // physics
  "me.vectors": [],
  "me.kinematics": ["me.vectors"],
  "me.graphs": ["me.kinematics"],
  "me.projectile": ["me.kinematics"],
  "me.newton": ["me.kinematics"],
  "me.friction": ["me.newton"],
  "me.circular": ["me.newton"],
  "me.energy": ["me.friction"],
  "me.momentum": ["me.energy"],
  "me.oscillation": ["me.energy", "me.circular"],
  "me.gravitation": ["me.circular", "me.energy"],
  "me.gas": [],
  "me.system": ["me.momentum"],
  "me.rotation": ["me.system", "me.circular"],
  "em.charge": [],
  "em.field": ["em.charge"],
  "em.potential": ["em.field"],
  "em.capacitor": ["em.potential"],
  "em.current": ["em.potential"],
  "em.circuits": ["em.current"],
  "em.rc": ["em.capacitor", "em.circuits"],
  "em.magnetic": ["em.current"],
  "em.particles": ["em.magnetic", "em.potential"],
  "em.induction": ["em.magnetic"],
  "em.ac": ["em.induction"],
  "em.methods": ["em.circuits"],
  "em.phasors": ["em.ac", "em.methods", "em.capacitor"],
  "em.acpower": ["em.phasors"],
  "em.transient": ["em.rc", "em.induction"],
  "em.maxwell": ["em.induction", "em.capacitor"],
};

export interface MapNode {
  topic: TopicId;
  tab: string;
  /** 0 is where the learning begins. */
  column: number;
  /** The middle of the box, in rows. */
  row: number;
  needs: TopicId[];
}
export interface TopicMap { nodes: MapNode[]; columns: number; rows: number }

/** The topics of these tabs, each one after everything that it needs. */
export function topicMap(tabs: readonly TabDef[]): TopicMap {
  const tabOf = new Map<TopicId, string>();
  for (const t of tabs) for (const id of t.topics) if (!tabOf.has(id)) tabOf.set(id, t.id);

  // a topic that isn't taught here is replaced by what it needs
  const here = (id: TopicId): TopicId[] => [...new Set((NEEDS[id] ?? []).flatMap((n) => (tabOf.has(n) ? [n] : here(n))))];
  const direct = new Map([...tabOf.keys()].map((id) => [id, here(id)]));
  const all = (id: TopicId): Set<TopicId> => new Set((direct.get(id) ?? []).flatMap((n) => [n, ...all(n)]));
  const needs = new Map([...direct].map(([id, list]) => [id, list.filter((n) => !list.some((other) => other !== n && all(other).has(n)))]));

  const depth = new Map<TopicId, number>();
  const depthOf = (id: TopicId): number => {
    if (!depth.has(id)) depth.set(id, Math.max(-1, ...needs.get(id)!.map(depthOf)) + 1);
    return depth.get(id)!;
  };
  const columns: TopicId[][] = [];
  for (const id of tabOf.keys()) (columns[depthOf(id)] ??= []).push(id);

  const next = new Map<TopicId, TopicId[]>([...tabOf.keys()].map((id) => [id, []]));
  for (const [id, list] of needs) for (const n of list) next.get(n)!.push(id);
  const rows = Math.max(...columns.map((c) => c.length));
  const row = new Map<TopicId, number>();
  for (const c of columns) c.forEach((id, i) => row.set(id, i + (rows - c.length) / 2));

  /** Every topic moves towards its neighbours, without covering another one. */
  const settle = (neighbours: (id: TopicId) => TopicId[], order: boolean) => (column: TopicId[]) => {
    const want = new Map(column.map((id) => {
      const near = neighbours(id);
      return [id, near.length ? near.reduce((sum, n) => sum + row.get(n)!, 0) / near.length : row.get(id)!];
    }));
    if (order) column.sort((a, b) => want.get(a)! - want.get(b)!);
    let least = 0;
    column.forEach((id, i) => {
      const at = Math.min(rows - column.length + i, Math.max(least, want.get(id)!));
      row.set(id, at);
      least = at + 1;
    });
  };
  for (let round = 0; round < 12; round++) {
    columns.forEach(settle((id) => needs.get(id)!, round < 10));
    [...columns].reverse().forEach(settle((id) => next.get(id)!, round < 10));
  }

  return {
    nodes: [...tabOf].map(([topic, tab]) => ({ topic, tab, column: depth.get(topic)!, row: row.get(topic)!, needs: needs.get(topic)! })),
    columns: columns.length,
    rows,
  };
}

/** Everything that has to be known before a topic. */
export function before(map: TopicMap, topic: TopicId): Set<TopicId> {
  const node = map.nodes.find((n) => n.topic === topic);
  return new Set((node?.needs ?? []).flatMap((n) => [n, ...before(map, n)]));
}
/** The topics that come right after it. */
export const after = (map: TopicMap, topic: TopicId): Set<TopicId> => new Set(map.nodes.filter((n) => n.needs.includes(topic)).map((n) => n.topic));
