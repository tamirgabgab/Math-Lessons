import type { TopicId } from "../library/types";

export type ProfileId = "u5" | "al" | "calc1" | "prob";

export type ToolId =
  | "prob" | "investigate" | "related" | "geometry" | "proof" | "solids" | "unit-circle" | "triangle"
  | "gauss" | "sequence" | "binomial" | "table" | "growth" | "graph" | "vectors";

export interface TabDef {
  id: string;
  title: string;
  filter?: string;
  topics: TopicId[];
  tools: ToolId[];
}

export interface Profile {
  id: ProfileId;
  title: string;
  short: string;
  filters: { id: string; title: string; hint: string }[];
  tabs: TabDef[];
}

export const PROFILES: Record<ProfileId, Profile> = {
  u5: {
    id: "u5",
    title: "בגרות 5 יחידות",
    short: "5 יח״ל",
    filters: [
      { id: "first", title: "ראשון", hint: "שאלון 581, או 571 בתוכנית השנייה" },
      { id: "second", title: "שני", hint: "שאלון 582, או 572 בתוכנית השנייה" },
    ],
    tabs: [
      { id: "algebra", title: "אלגברה", filter: "first", topics: ["alg.basics", "alg.equations", "alg.inequalities"], tools: [] },
      { id: "words", title: "בעיות מילוליות", filter: "first", topics: ["word.motion", "word.work"], tools: [] },
      { id: "sequences", title: "סדרות ואינדוקציה", filter: "first", topics: ["seq.arithmetic", "seq.geometric", "seq.general", "seq.induction"], tools: ["sequence"] },
      { id: "probability", title: "הסתברות", filter: "first", topics: ["prob.basics", "prob.conditional", "prob.binomial", "prob.normal"], tools: ["prob", "table", "binomial"] },
      { id: "geometry", title: "גאומטריה", filter: "first", topics: ["geo.triangles", "geo.quads", "geo.similarity", "geo.circle"], tools: ["geometry", "proof"] },
      { id: "trig", title: "טריגונומטריה", filter: "first", topics: ["trig.identities", "trig.equations", "trig.plane"], tools: ["unit-circle", "triangle"] },
      { id: "calculus", title: "חדו״א", filter: "first", topics: ["calc.derivative", "calc.investigation", "calc.related", "calc.optimization", "calc.integral", "calc.volume"], tools: ["investigate", "related"] },
      { id: "powers", title: "חזקות, לוג וגדילה", filter: "second", topics: ["exp.powers", "exp.logs", "exp.growth"], tools: ["growth"] },
      { id: "explog", title: "חדו״א מעריכית ולוג", filter: "second", topics: ["explog.derivative", "explog.integral"], tools: ["investigate", "related"] },
      { id: "analytic", title: "אנליטית", filter: "second", topics: ["ana.line", "ana.circle", "ana.parabola", "ana.ellipse", "ana.locus"], tools: ["graph"] },
      { id: "space", title: "טריגו במרחב", filter: "second", topics: ["space.angles", "space.solids", "space.round"], tools: ["solids", "triangle"] },
      { id: "vectors", title: "וקטורים", filter: "second", topics: ["vec.basics", "vec.lines", "vec.planes"], tools: ["vectors", "solids"] },
      { id: "complex", title: "מרוכבים", filter: "second", topics: ["cx.algebra", "cx.polar", "cx.locus"], tools: ["gauss"] },
    ],
  },
  al: {
    id: "al",
    title: "אלגברה לינארית",
    short: "לינארית",
    filters: [],
    tabs: [
      { id: "systems", title: "מערכות ודירוג", topics: ["linalg.systems"], tools: [] },
      { id: "matrices", title: "מטריצות", topics: ["linalg.matrices", "linalg.det"], tools: [] },
      { id: "spaces", title: "מרחבים ובסיס", topics: ["linalg.spaces", "linalg.basis", "linalg.proofs"], tools: [] },
      { id: "maps", title: "העתקות", topics: ["linalg.maps"], tools: [] },
      { id: "eigen", title: "ערכים עצמיים", topics: ["linalg.eigen"], tools: [] },
      { id: "inner", title: "מכפלה פנימית", topics: ["linalg.inner"], tools: [] },
      { id: "jordan", title: "ז׳ורדן ותבניות", topics: ["linalg.jordan", "linalg.bilinear"], tools: [] },
      { id: "geometry3", title: "וקטורים במרחב", topics: ["vec.basics", "vec.lines", "vec.planes"], tools: ["vectors", "solids"] },
      { id: "complex", title: "מרוכבים ושדות", topics: ["linalg.complex", "linalg.fields", "cx.algebra", "cx.polar"], tools: ["gauss"] },
    ],
  },
  calc1: {
    id: "calc1",
    title: "חדו״א 1 / אינפי 1",
    short: "חדו״א 1",
    filters: [],
    tabs: [
      { id: "sequences", title: "סדרות וטורים", topics: ["inf.sup", "inf.sequences", "inf.series"], tools: ["sequence"] },
      { id: "limits", title: "גבולות", topics: ["inf.limits", "inf.continuity"], tools: ["graph"] },
      { id: "derivative", title: "נגזרות", topics: ["inf.derivative", "calc.derivative", "explog.derivative", "inf.taylor"], tools: ["investigate"] },
      { id: "investigation", title: "חקירה", topics: ["calc.investigation", "calc.related", "calc.optimization"], tools: ["investigate", "related"] },
      { id: "integral", title: "אינטגרלים", topics: ["inf.riemann", "inf.integration", "calc.integral", "explog.integral", "calc.volume"], tools: ["graph"] },
      { id: "base", title: "בסיס", topics: ["trig.identities", "exp.powers", "exp.logs", "alg.inequalities"], tools: ["unit-circle"] },
    ],
  },
  prob: {
    id: "prob",
    title: "הסתברות",
    short: "הסתברות",
    filters: [],
    tabs: [
      { id: "basics", title: "יסודות", topics: ["prob.basics", "prob.conditional"], tools: ["prob", "table"] },
      { id: "count", title: "קומבינטוריקה", topics: ["prob.binomial"], tools: ["binomial"] },
      { id: "variables", title: "משתנים מקריים", topics: ["prob.variables", "prob.normal"], tools: ["binomial"] },
    ],
  },
};

export const PROFILE_LIST = Object.values(PROFILES);
export const DEFAULT_PROFILE: ProfileId = "u5";
