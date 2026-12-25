import type { TopicId } from "./types";

export interface Topic {
  title: string;
  /** Shown next to the title when only one of the two exam programs has the topic. */
  tag?: string;
}

const ONLY_581 = "581/582";
const ONLY_571 = "571";
const EXTRA = "הרחבה";

/** Every topic in the app. Profiles are ordered selections of these, so content can be shared between them. */
export const TOPICS: Record<TopicId, Topic> = {
  "alg.basics": { title: "טכניקה אלגברית" },
  "alg.equations": { title: "משוואות" },
  "alg.inequalities": { title: "אי-שוויונות" },
  "word.motion": { title: "תנועה", tag: ONLY_581 },
  "word.work": { title: "הספק", tag: ONLY_581 },
  "seq.arithmetic": { title: "סדרה חשבונית" },
  "seq.geometric": { title: "סדרה הנדסית" },
  "seq.general": { title: "כלל נסיגה וסדרות כלליות" },
  "seq.induction": { title: "אינדוקציה", tag: ONLY_571 },
  "prob.basics": { title: "יסודות" },
  "prob.conditional": { title: "מותנית ובייס" },
  "prob.binomial": { title: "ברנולי וקומבינטוריקה" },
  "prob.normal": { title: "התפלגות נורמלית", tag: EXTRA },
  "geo.triangles": { title: "משולשים" },
  "geo.quads": { title: "מרובעים" },
  "geo.similarity": { title: "תאלס ודמיון" },
  "geo.circle": { title: "מעגל" },
  "trig.identities": { title: "זהויות" },
  "trig.equations": { title: "משוואות" },
  "trig.plane": { title: "במישור" },
  "calc.derivative": { title: "נגזרות" },
  "calc.investigation": { title: "חקירת פונקציה" },
  "calc.related": { title: "פונקציות קשורות" },
  "calc.optimization": { title: "בעיות קיצון" },
  "calc.integral": { title: "אינטגרלים" },
  "calc.volume": { title: "נפח גוף סיבוב", tag: ONLY_581 },
  "exp.powers": { title: "חזקות ומשוואות" },
  "exp.logs": { title: "לוגריתמים" },
  "exp.growth": { title: "גדילה ודעיכה" },
  "explog.derivative": { title: "נגזרות וחקירה" },
  "explog.integral": { title: "אינטגרלים" },
  "ana.line": { title: "נקודות וישרים" },
  "ana.circle": { title: "מעגל" },
  "ana.parabola": { title: "פרבולה" },
  "ana.ellipse": { title: "אליפסה" },
  "ana.locus": { title: "מקום גאומטרי" },
  "space.angles": { title: "זוויות במרחב" },
  "space.solids": { title: "גופים" },
  "space.round": { title: "גליל, חרוט וכדור", tag: EXTRA },
  "vec.basics": { title: "וקטורים ומכפלה סקלרית" },
  "vec.lines": { title: "ישר במרחב" },
  "vec.planes": { title: "מישור" },
  "cx.algebra": { title: "הצגה אלגברית" },
  "cx.polar": { title: "הצגה קוטבית" },
  "cx.locus": { title: "מישור גאוס" },
  // linear algebra (its tools are planned in PHASE AL)
  "linalg.complex": { title: "מרוכבים, הגדרות ומשפטים" },
  "linalg.fields": { title: "שדות" },
  "linalg.systems": { title: "מערכות ודירוג" },
  "linalg.matrices": { title: "מטריצות" },
  "linalg.det": { title: "דטרמיננטה" },
  "linalg.spaces": { title: "מרחבים וקטוריים" },
  "linalg.basis": { title: "בסיס וממד" },
  "linalg.maps": { title: "העתקות לינאריות" },
  "linalg.eigen": { title: "ערכים עצמיים ולכסון" },
  "linalg.inner": { title: "מכפלה פנימית" },
  "linalg.jordan": { title: "צורת ז׳ורדן", tag: "לינארית 2" },
  "linalg.bilinear": { title: "תבניות בילינאריות", tag: "לינארית 2" },
  "linalg.proofs": { title: "תבניות הוכחה" },
  // calculus 1
  "inf.sup": { title: "חסמים" },
  "inf.sequences": { title: "סדרות" },
  "inf.series": { title: "טורים" },
  "inf.limits": { title: "גבולות" },
  "inf.continuity": { title: "רציפות ומשפטים" },
  "inf.derivative": { title: "הגדרת הנגזרת ומשפטים" },
  "inf.taylor": { title: "טיילור" },
  "inf.riemann": { title: "אינטגרל רימן והמשפט היסודי" },
  "inf.integration": { title: "שיטות ואינטגרל לא אמיתי" },
  // university probability
  "prob.variables": { title: "משתנים מקריים" },
};

export const topicTitle = (id: TopicId) => TOPICS[id]?.title ?? id;
