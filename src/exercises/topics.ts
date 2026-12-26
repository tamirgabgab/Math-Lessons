import type { TopicId } from "../library/types";
import { PROFILES, type ProfileId } from "../profiles/profiles";

/** The topics that have exercises, without loading the exercises themselves. A test compares it with the content. */
const WITH = new Set<TopicId>([
  "alg.basics", "alg.equations", "alg.inequalities", "word.motion", "word.work",
  "seq.arithmetic", "seq.geometric", "seq.general", "seq.induction",
  "prob.basics", "prob.conditional", "prob.binomial", "prob.normal",
  "geo.triangles", "geo.quads", "geo.similarity", "geo.circle",
  "trig.identities", "trig.equations", "trig.plane",
  "calc.derivative", "calc.investigation", "calc.related", "calc.optimization", "calc.integral", "calc.volume",
  "exp.powers", "exp.logs", "exp.growth", "explog.derivative", "explog.integral",
  "ana.line", "ana.circle", "ana.parabola", "ana.ellipse", "ana.locus",
  "space.angles", "space.solids", "space.round",
  "vec.basics", "vec.lines", "vec.planes",
  "cx.algebra", "cx.polar", "cx.locus",
  "s4.data", "s4.normal", "s4.regression", "s4.testing",
]);
export const hasExercises = (topic: TopicId) => WITH.has(topic);

/** The topics of a profile that have exercises, by its tabs. */
export const exerciseTabs = (profile: ProfileId) =>
  PROFILES[profile].tabs.map((t) => ({ id: t.id, title: t.title, topics: t.topics.filter(hasExercises) })).filter((t) => t.topics.length > 0);
