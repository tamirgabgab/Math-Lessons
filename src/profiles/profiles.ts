import type { TopicId } from "../library/types";
import { U4_CARDS } from "./u4";

export type ProfileId = "u5" | "u4" | "al" | "calc1" | "calc2" | "ode" | "prob" | "mech" | "elec";

export type ToolId =
  | "prob" | "related" | "geometry" | "proof" | "solids" | "unit-circle" | "triangle"
  | "gauss" | "complex" | "sequence" | "growth" | "graph"
  | "steps" | "series" | "limits" | "epsilon" | "negate" | "taylor" | "riemann" | "integral"
  | "distribution" | "counting" | "transform" | "joint" | "clt" | "markov" | "poisson"
  | "interval" | "hypothesis" | "data" | "stats4"
  | "sims" | "dynamic" | "graphs" | "family"
  | "induction" | "words" | "optimum" | "analytic"
  | "trig" | "progression" | "spatial"
  | "rowreduce" | "matrix" | "space" | "linmap" | "eigen" | "eigenq" | "gramschmidt" | "complement" | "quadform" | "svd"
  | "surface" | "chain" | "double" | "triple" | "fields"
  | "curves" | "implicit"
  | "ode" | "laplace" | "systems" | "fourier" | "separation" | "powers" | "numeric"
  | "study" | "parameter" | "tangent" | "chance" | "plane"
  | "proofs" | "fprime" | "revolve" | "piecewise" | "properties" | "region" | "approach"
  | "mechanics" | "electric" | "circuits" | "forces" | "wires" | "units"
  | "numberline" | "axes" | "calculator" | "compare" | "instruments"
  /** Not a panel: the table of values that is made from an equation. */
  | "values";

export interface TabDef {
  id: string;
  title: string;
  /** The filters that show this tab. "הכול" always shows it. */
  filters?: string[];
  topics: TopicId[];
  tools: ToolId[];
}

export interface Profile {
  id: ProfileId;
  title: string;
  short: string;
  filters: { id: string; title: string; hint: string }[];
  /** The filter the panel opens with. Missing means "הכול". */
  defaultFilter?: string;
  tabs: TabDef[];
  /** The cards of a topic that this profile shows, in this order. A topic without a list is shown whole. */
  cards?: Record<TopicId, readonly string[]>;
  /** Only this profile's own content and tools are offered: the search and the tools menu stay inside it. */
  closed?: boolean;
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
      { id: "algebra", title: "אלגברה", filters: ["first"], topics: ["alg.basics", "alg.equations", "alg.inequalities"], tools: ["steps", "numberline", "parameter", "region"] },
      { id: "words", title: "בעיות מילוליות", filters: ["first"], topics: ["word.motion", "word.work"], tools: ["words"] },
      { id: "sequences", title: "סדרות ואינדוקציה", filters: ["first"], topics: ["seq.arithmetic", "seq.geometric", "seq.general", "seq.induction"], tools: ["progression", "sequence", "compare", "induction"] },
      { id: "probability", title: "הסתברות", filters: ["first"], topics: ["prob.basics", "prob.conditional", "prob.binomial", "prob.normal"], tools: ["chance", "sims", "compare", "prob"] },
      { id: "geometry", title: "גאומטריה", filters: ["first"], topics: ["geo.triangles", "geo.quads", "geo.similarity", "geo.circle"], tools: ["proofs", "dynamic", "geometry", "instruments", "proof"] },
      { id: "trig", title: "טריגונומטריה", filters: ["first"], topics: ["trig.identities", "trig.equations", "trig.plane"], tools: ["trig", "plane", "sims", "compare", "unit-circle", "triangle"] },
      { id: "calculus", title: "חדו״א", filters: ["first"], topics: ["calc.derivative", "calc.investigation", "calc.related", "calc.optimization", "calc.integral", "calc.volume"], tools: ["study", "piecewise", "properties", "fprime", "tangent", "revolve", "steps", "sims", "compare", "optimum", "related", "graphs", "axes", "family", "limits"] },
      { id: "powers", title: "חזקות, לוג וגדילה", filters: ["second"], topics: ["exp.powers", "exp.logs", "exp.growth"], tools: ["steps", "growth"] },
      { id: "explog", title: "חדו״א מעריכית ולוג", filters: ["second"], topics: ["explog.derivative", "explog.integral"], tools: ["study", "fprime", "tangent", "revolve", "related", "family"] },
      { id: "analytic", title: "אנליטית", filters: ["second"], topics: ["ana.line", "ana.circle", "ana.parabola", "ana.ellipse", "ana.locus"], tools: ["analytic", "graphs", "axes", "graph"] },
      { id: "space", title: "טריגו במרחב", filters: ["second"], topics: ["space.angles", "space.solids", "space.round"], tools: ["spatial", "solids", "triangle"] },
      { id: "vectors", title: "וקטורים", filters: ["second"], topics: ["vec.basics", "vec.lines", "vec.planes"], tools: ["spatial", "sims", "solids"] },
      { id: "complex", title: "מרוכבים", filters: ["second"], topics: ["cx.algebra", "cx.polar", "cx.locus"], tools: ["complex", "gauss"] },
    ],
  },
  u4: {
    id: "u4",
    title: "בגרות 4 יחידות",
    short: "4 יח״ל",
    filters: [
      { id: "471", title: "471", hint: "שאלון 471: סטטיסטיקה והסתברות, גאומטריה, חדו״א" },
      { id: "472", title: "472", hint: "שאלון 472: בדיקת השערות, גדילה ודעיכה, סדרות, וקטורים, חדו״א מעריכית ולוג" },
    ],
    closed: true,
    cards: U4_CARDS,
    tabs: [
      { id: "algebra", title: "אלגברה", filters: ["471", "472"], topics: ["alg.basics", "alg.equations", "alg.inequalities"], tools: ["steps", "numberline"] },
      { id: "statistics", title: "סטטיסטיקה", filters: ["471"], topics: ["s4.data", "s4.normal", "s4.regression"], tools: ["stats4", "graphs"] },
      { id: "probability", title: "הסתברות", filters: ["471"], topics: ["prob.basics", "prob.conditional"], tools: ["chance", "prob"] },
      { id: "geometry", title: "גאומטריה", filters: ["471"], topics: ["geo.triangles", "geo.quads", "geo.similarity", "geo.circle"], tools: ["proofs", "dynamic", "geometry", "instruments", "proof"] },
      { id: "trig", title: "טריגונומטריה", filters: ["471"], topics: ["trig.plane", "trig.identities"], tools: ["plane", "triangle"] },
      { id: "analytic", title: "אנליטית", filters: ["471"], topics: ["ana.line", "ana.circle"], tools: ["analytic", "graphs", "axes", "graph"] },
      { id: "calculus", title: "חדו״א", filters: ["471"], topics: ["calc.derivative", "calc.investigation", "calc.related", "calc.optimization", "calc.integral"], tools: ["study", "fprime", "tangent", "optimum", "related", "sims", "compare", "steps", "axes", "family"] },
      { id: "testing", title: "בדיקת השערות", filters: ["472"], topics: ["s4.testing"], tools: ["stats4"] },
      { id: "growth", title: "גדילה ודעיכה", filters: ["472"], topics: ["exp.growth"], tools: ["growth"] },
      { id: "sequences", title: "סדרות", filters: ["472"], topics: ["seq.arithmetic", "seq.geometric", "seq.general"], tools: ["progression", "sequence"] },
      { id: "vectors", title: "וקטורים במרחב", filters: ["472"], topics: ["vec.basics", "space.solids"], tools: ["spatial", "solids"] },
      { id: "powers", title: "חזקות ולוגריתמים", filters: ["472"], topics: ["exp.powers", "exp.logs"], tools: ["steps"] },
      { id: "explog", title: "חדו״א מעריכית ולוג", filters: ["472"], topics: ["explog.derivative", "explog.integral"], tools: ["study", "tangent", "related", "family"] },
    ],
  },
  al: {
    id: "al",
    title: "אלגברה לינארית",
    short: "לינארית",
    filters: [],
    tabs: [
      { id: "systems", title: "מערכות ודירוג", topics: ["linalg.systems"], tools: ["rowreduce"] },
      { id: "matrices", title: "מטריצות", topics: ["linalg.matrices", "linalg.det"], tools: ["matrix", "rowreduce", "sims", "compare"] },
      { id: "spaces", title: "מרחבים ובסיס", topics: ["linalg.spaces", "linalg.basis", "linalg.proofs"], tools: ["space", "rowreduce"] },
      { id: "maps", title: "העתקות", topics: ["linalg.maps"], tools: ["linmap", "space", "sims"] },
      { id: "eigen", title: "ערכים עצמיים", topics: ["linalg.eigen"], tools: ["eigen", "eigenq", "markov", "sims"] },
      { id: "inner", title: "מכפלה פנימית", topics: ["linalg.inner"], tools: ["complement", "gramschmidt", "svd", "eigen", "sims"] },
      { id: "jordan", title: "ז׳ורדן ותבניות", topics: ["linalg.jordan", "linalg.bilinear"], tools: ["quadform", "eigen", "eigenq", "svd", "analytic", "sims"] },
      { id: "geometry3", title: "וקטורים במרחב", topics: ["vec.basics", "vec.lines", "vec.planes"], tools: ["spatial", "sims", "solids"] },
      { id: "complex", title: "מרוכבים ושדות", topics: ["linalg.complex", "linalg.fields", "cx.algebra", "cx.polar"], tools: ["complex", "gauss"] },
    ],
  },
  calc1: {
    id: "calc1",
    title: "חדו״א 1 / אינפי 1",
    short: "חדו״א 1",
    filters: [
      { id: "calc", title: "חדו״א", hint: "קורס חישובי, למשל להנדסה: בלי תבניות הוכחה" },
      { id: "infi", title: "אינפי", hint: "קורס עם הוכחות: בלי חומר הבסיס מהתיכון" },
    ],
    defaultFilter: "calc",
    tabs: [
      { id: "reals", title: "ממשיים ופונקציות", filters: ["calc", "infi"], topics: ["inf.functions", "inf.sup"], tools: ["properties", "sims", "graphs", "graph", "family"] },
      { id: "sequences", title: "סדרות", filters: ["calc", "infi"], topics: ["inf.sequences", "inf.cauchy"], tools: ["sims", "series", "epsilon", "negate"] },
      { id: "series", title: "טורים", filters: ["calc", "infi"], topics: ["inf.series", "inf.tests"], tools: ["sims", "compare", "series", "powers"] },
      { id: "limits", title: "גבולות ורציפות", filters: ["calc", "infi"], topics: ["inf.limits", "inf.continuity", "inf.uniform"], tools: ["steps", "piecewise", "sims", "compare", "limits", "epsilon", "negate", "study"] },
      { id: "derivative", title: "נגזרות וערך ממוצע", filters: ["calc", "infi"], topics: ["inf.derivative", "inf.mvt", "inf.lhopital", "calc.derivative", "explog.derivative"], tools: ["steps", "piecewise", "implicit", "curves", "sims", "compare", "study", "numeric", "related"] },
      { id: "investigation", title: "טיילור וחקירה", filters: ["calc", "infi"], topics: ["inf.taylor", "calc.investigation", "calc.related", "calc.optimization"], tools: ["study", "sims", "compare", "taylor", "related", "optimum", "axes", "family"] },
      { id: "integral", title: "אינטגרלים", filters: ["calc", "infi"], topics: ["inf.integration", "inf.riemann", "inf.applications", "inf.improper", "calc.integral", "explog.integral", "calc.volume"], tools: ["sims", "compare", "integral", "riemann", "curves", "numeric"] },
      { id: "proofs", title: "תבניות הוכחה", filters: ["infi"], topics: ["inf.proofs", "seq.induction"], tools: ["negate", "induction", "proof"] },
      { id: "base", title: "בסיס", filters: ["calc"], topics: ["trig.identities", "exp.powers", "exp.logs", "alg.inequalities"], tools: ["steps", "numberline", "trig", "analytic", "sims", "unit-circle"] },
    ],
  },
  calc2: {
    id: "calc2",
    title: "חדו״א 2",
    short: "חדו״א 2",
    filters: [],
    tabs: [
      { id: "functions", title: "שני משתנים", topics: ["mv.functions", "mv.partial"], tools: ["approach", "surface", "chain", "implicit", "analytic", "sims", "compare", "graph"] },
      { id: "gradient", title: "גרדיאנט", topics: ["mv.gradient"], tools: ["surface", "sims"] },
      { id: "extrema", title: "קיצון ולגרנז'", topics: ["mv.extrema", "mv.lagrange"], tools: ["surface", "sims"] },
      { id: "double", title: "אינטגרל כפול", topics: ["mi.double", "mi.polar"], tools: ["double", "region", "curves", "sims", "integral"] },
      { id: "triple", title: "משולש והחלפת משתנים", topics: ["mi.triple", "mi.jacobian"], tools: ["triple", "double", "sims", "solids", "matrix"] },
      { id: "line-integrals", title: "אינטגרל קווי וגרין", topics: ["vf.line", "vf.conservative", "vf.green"], tools: ["fields", "curves", "sims", "double"] },
      { id: "surface-integrals", title: "משטחים, גאוס וסטוקס", topics: ["vf.surface", "vf.gauss", "vf.stokes"], tools: ["fields", "triple", "sims", "double", "solids"] },
      { id: "functions-series", title: "טורי פונקציות", topics: ["fs.uniform", "fs.power", "fs.fourier"], tools: ["powers", "series", "fourier", "taylor", "sims", "compare"] },
      { id: "base", title: "בסיס", topics: ["inf.integration", "inf.improper", "inf.tests", "inf.taylor", "vec.basics", "vec.lines", "vec.planes"], tools: ["steps", "integral", "spatial"] },
    ],
  },
  ode: {
    id: "ode",
    title: "מד״ר",
    short: "מד״ר",
    filters: [],
    tabs: [
      { id: "basics", title: "מושגים ושדה כיוונים", topics: ["de.basics", "de.existence"], tools: ["sims", "ode"] },
      { id: "first", title: "סדר ראשון", topics: ["de.separable", "de.linear", "de.homogeneous", "de.exact"], tools: ["ode", "sims", "integral"] },
      { id: "models", title: "יישומים", topics: ["de.models"], tools: ["ode", "sims", "compare", "growth"] },
      { id: "second", title: "סדר שני", topics: ["de.second", "de.constant"], tools: ["ode", "matrix"] },
      { id: "particular", title: "פתרון פרטי", topics: ["de.guess", "de.variation"], tools: ["ode", "integral"] },
      { id: "euler", title: "אוילר ותנודות", topics: ["de.euler", "de.oscillations"], tools: ["ode", "sims", "compare"] },
      { id: "laplace", title: "התמרת לפלס", topics: ["de.laplace", "de.laplace-inverse", "de.laplace-ode", "de.convolution"], tools: ["laplace", "ode"] },
      { id: "fourier", title: "טורי פורייה, חום וגלים", topics: ["fs.fourier"], tools: ["fourier", "separation", "sims"] },
      { id: "systems", title: "מערכות", topics: ["de.systems", "de.systems-forced", "de.phase", "de.nonlinear"], tools: ["systems", "sims", "eigen"] },
      { id: "base", title: "בסיס", topics: ["inf.integration", "exp.logs", "mv.partial", "cx.polar"], tools: ["steps", "integral"] },
    ],
  },
  prob: {
    id: "prob",
    title: "הסתברות וסטטיסטיקה",
    short: "הסתברות וסטטיסטיקה",
    filters: [
      { id: "prob", title: "הסתברות", hint: "מרחב הסתברות, התפלגויות ומשפטי גבול" },
      { id: "stat", title: "סטטיסטיקה", hint: "מדגם, אמידה, בדיקת השערות ורגרסיה" },
    ],
    defaultFilter: "prob",
    tabs: [
      { id: "basics", title: "מרחב וקומבינטוריקה", filters: ["prob"], topics: ["prob.space", "prob.counting", "prob.basics"], tools: ["counting", "prob"] },
      { id: "conditional", title: "מותנית ובייס", filters: ["prob"], topics: ["prob.conditional", "prob.independence"], tools: ["sims", "chance", "prob"] },
      { id: "discrete", title: "משתנים בדידים", filters: ["prob"], topics: ["prob.discrete", "prob.discrete-dist", "prob.binomial"], tools: ["sims", "compare", "distribution", "chance"] },
      { id: "continuous", title: "משתנים רציפים", filters: ["prob"], topics: ["prob.continuous", "prob.continuous-dist", "prob.normal", "prob.transform"], tools: ["sims", "distribution", "transform", "poisson"] },
      { id: "variables", title: "תוחלת ומומנטים", filters: ["prob"], topics: ["prob.moments", "prob.mgf", "prob.variables"], tools: ["sims", "distribution"] },
      { id: "joint", title: "דו-ממדיים", filters: ["prob"], topics: ["prob.joint", "prob.condexp", "prob.sums"], tools: ["sims", "joint"] },
      { id: "limits", title: "משפטי גבול", filters: ["prob"], topics: ["prob.limits"], tools: ["sims", "compare", "clt", "distribution"] },
      { id: "markov", title: "שרשראות מרקוב", filters: ["prob"], topics: ["prob.markov", "prob.markov-states", "prob.markov-limit", "prob.random-walk"], tools: ["markov", "sims"] },
      { id: "sampling", title: "מדגם וסטטיסטיקה תיאורית", filters: ["stat"], topics: ["stat.descriptive", "stat.sampling"], tools: ["data", "clt"] },
      { id: "estimation", title: "אמידה ורווח סמך", filters: ["stat"], topics: ["stat.estimation", "stat.intervals"], tools: ["interval", "sims", "compare"] },
      { id: "testing", title: "בדיקת השערות", filters: ["stat"], topics: ["stat.testing", "stat.tests"], tools: ["hypothesis", "sims"] },
      { id: "regression", title: "רגרסיה וניתוח שונות", filters: ["stat"], topics: ["stat.regression", "stat.anova"], tools: ["data"] },
    ],
  },
  mech: {
    id: "mech",
    title: "פיזיקה: מכניקה",
    short: "מכניקה",
    filters: [
      { id: "bagrut", title: "בגרות", hint: "שאלון המכניקה של הבגרות" },
      { id: "uni", title: "פיזיקה 1", hint: "הקורס הראשון באוניברסיטה: גם גוף קשיח, גרר ומערכות מאיצות" },
    ],
    tabs: [
      { id: "kinematics", title: "קינמטיקה", filters: ["bagrut", "uni"], topics: ["me.vectors", "me.kinematics", "me.graphs"], tools: ["mechanics", "sims", "compare", "graphs", "axes", "units"] },
      { id: "throw", title: "זריקה", filters: ["bagrut", "uni"], topics: ["me.projectile"], tools: ["mechanics", "sims", "compare", "units"] },
      { id: "forces", title: "כוחות", filters: ["bagrut", "uni"], topics: ["me.newton", "me.friction"], tools: ["mechanics", "forces", "units"] },
      { id: "circular", title: "תנועה מעגלית", filters: ["bagrut", "uni"], topics: ["me.circular"], tools: ["mechanics", "forces", "units"] },
      { id: "energy", title: "אנרגיה", filters: ["bagrut", "uni"], topics: ["me.energy"], tools: ["mechanics", "sims", "units"] },
      { id: "momentum", title: "תנע", filters: ["bagrut", "uni"], topics: ["me.momentum"], tools: ["mechanics", "sims", "units"] },
      { id: "oscillation", title: "תנודות", filters: ["bagrut", "uni"], topics: ["me.oscillation"], tools: ["mechanics", "sims", "compare", "graphs", "units"] },
      { id: "gravity", title: "כבידה", filters: ["bagrut", "uni"], topics: ["me.gravitation"], tools: ["mechanics", "units"] },
      { id: "gas", title: "גז אידאלי", filters: ["bagrut"], topics: ["me.gas"], tools: ["units"] },
      { id: "rigid", title: "גוף קשיח ומערכות", filters: ["uni"], topics: ["me.system", "me.rotation"], tools: ["mechanics", "ode", "units"] },
    ],
  },
  elec: {
    id: "elec",
    title: "חשמל ומגנטיות",
    short: "חשמל",
    filters: [
      { id: "bagrut", title: "בגרות", hint: "שאלון החשמל והמגנטיות של הבגרות" },
      { id: "uni", title: "פיזיקה 2 ומעגלים", hint: "הקורס באוניברסיטה ומעגלי חשמל להנדסה: תוונן, פאזורים, הספק ותופעות מעבר" },
    ],
    tabs: [
      { id: "static", title: "אלקטרוסטטיקה", filters: ["bagrut", "uni"], topics: ["em.charge", "em.field", "em.potential"], tools: ["electric", "sims", "units"] },
      { id: "capacitor", title: "קבלים", filters: ["bagrut", "uni"], topics: ["em.capacitor", "em.rc"], tools: ["circuits", "wires", "sims", "compare", "graphs", "units"] },
      { id: "dc", title: "זרם ישר", filters: ["bagrut", "uni"], topics: ["em.current", "em.circuits"], tools: ["circuits", "wires", "sims", "units"] },
      { id: "magnetic", title: "מגנטיות", filters: ["bagrut", "uni"], topics: ["em.magnetic", "em.particles"], tools: ["electric", "sims", "units"] },
      { id: "induction", title: "השראה", filters: ["bagrut", "uni"], topics: ["em.induction", "em.ac"], tools: ["electric", "graphs", "units"] },
      { id: "methods", title: "שיטות במעגלים", filters: ["uni"], topics: ["em.methods"], tools: ["circuits", "wires", "rowreduce", "units"] },
      { id: "ac", title: "חילופין ופאזורים", filters: ["uni"], topics: ["em.phasors", "em.acpower"], tools: ["circuits", "wires", "sims", "complex", "gauss", "units"] },
      { id: "transient", title: "תופעות מעבר", filters: ["uni"], topics: ["em.transient"], tools: ["circuits", "sims", "ode", "laplace", "units"] },
      { id: "maxwell", title: "מקסוול", filters: ["uni"], topics: ["em.maxwell"], tools: ["fields", "units"] },
    ],
  },
};

export const PROFILE_LIST = Object.values(PROFILES);
export const DEFAULT_PROFILE: ProfileId = "u5";
