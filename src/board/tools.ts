import { PROFILES, type ProfileId, type ToolId } from "../profiles/profiles";
import type { IconName } from "../ui/icons";

/** The tools that add something to the board. Shown in the tools menu and in the knowledge panel. */
export const TOOLS: Partial<Record<ToolId, { title: string; description: string; icon: IconName; shortcut?: string }>> = {
  investigate: { title: "חוקר הפונקציות", description: "תחום, אסימפטוטות, קיצון, פיתול, טבלה וגרף", icon: "function", shortcut: "Alt+I" },
  steps: { title: "פתרון בצעדים", description: "משוואה, אי־שוויון, מערכת, גבול ונגזרת, שלב אחרי שלב", icon: "list" },
  study: { title: "חקירת פונקציה בצעדים", description: "תחום, אסימפטוטות, קיצון, פיתול, סקיצה ומספר הפתרונות, כמו במחברת", icon: "function" },
  parameter: { title: "חקירת פרמטר", description: "משוואה או אי־שוויון עם m: מתי יש פתרון, כמה, ומה סימן השורשים", icon: "list" },
  tangent: { title: "משיקים ושטחים", description: "משיק בנקודה, בשיפוע נתון ומנקודה חיצונית, ושטח בין גרפים, עם ציור", icon: "graph" },
  fprime: { title: "גרף הנגזרת והקשר ל-f", description: "מהגרף של f′ לתכונות של f, שטחים וערכים, והזזה ומתיחה של גרף", icon: "graph" },
  revolve: { title: "גופי סיבוב", description: "נפח הגוף שנוצר בסיבוב סביב ציר x, של גרף אחד או בין שניים, עם ציור", icon: "cube" },
  chance: { title: "הסתברות בצעדים", description: "עץ ובייס, הוצאות חוזרות, טבלה והתפלגות בינומית, עם כל הדרך", icon: "tree" },
  plane: { title: "מרובעים ומשולשים צמודים", description: "אלכסון, חוצה זווית, תיכון וגובה: משפט הסינוסים והקוסינוסים בצעדים", icon: "shapes" },
  related: { title: "פונקציות קשורות", description: "הנגזרת, ‎1/f, ערך מוחלט ועוד, עם כללי המעבר", icon: "graph" },
  optimum: { title: "בעיות קיצון", description: "מלבן, קופסה, גליל ומרחק: ציור שגוררים, גרף ופתרון בנגזרת", icon: "function" },
  words: { title: "בעיות מילוליות", description: "תנועה, הספק, אחוזים, קנייה ומכירה, תערובות וגאומטריה: טבלה, שרטוט, משוואה ופתרון", icon: "table" },
  induction: { title: "אינדוקציה", description: "סכום, אי־שוויון, התחלקות וכלל נסיגה, שלב אחרי שלב", icon: "list" },
  analytic: { title: "גאומטריה אנליטית", description: "ישר, מעגל, פרבולה ואליפסה: חיתוך, משיק ומקום גאומטרי בצעדים", icon: "graph" },
  trig: { title: "משוואות וזהויות טריגונומטריות", description: "פתרון כללי ובתחום, והוכחת זהות, שלב אחרי שלב", icon: "circle" },
  progression: { title: "סדרות בצעדים", description: "חשבונית והנדסית לפי נתונים, סכום אינסופי וכלל נסיגה", icon: "list" },
  complex: { title: "מרוכבים בצעדים", description: "חישוב והצגה קוטבית, משוואות ושורשים, ומקום גאומטרי עם ציור", icon: "graph" },
  spatial: { title: "מרחב בצעדים", description: "וקטורים, ישרים ומישורים, תיבה ופירמידה: זוויות, מרחקים ונפח, עם ציור", icon: "cube" },
  prob: { title: "הסתברות", description: "עץ, דיאגרמת ון וטבלה דו-ממדית", icon: "tree", shortcut: "Alt+P" },
  table: { title: "טבלה משלימה", description: "משלימה טבלת הסתברות, גם עם נעלם", icon: "table" },
  binomial: { title: "התפלגות בינומית", description: "ההסתברות ל-k הצלחות, עמודות ותנאי", icon: "bars" },
  series: { title: "מעבדת סדרות וטורים", description: "מבחני התכנסות עם נימוק, סכומים חלקיים ונסיגה", icon: "list" },
  epsilon: { title: "המחשת אפסילון", description: "רצועת ε, ה-N או ה-δ ושלד ההוכחה", icon: "graph" },
  taylor: { title: "מעבדת טיילור", description: "פולינום, שארית לגרנז' והסדר הדרוש", icon: "graph" },
  integral: { title: "אינטגרלים", description: "פתרון בצעדים, אינטגרל לא אמיתי ושימושים", icon: "function" },
  riemann: { title: "סכומי רימן", description: "מלבנים, סכום עליון ותחתון", icon: "bars" },
  distribution: { title: "מחשבון התפלגויות", description: "11 התפלגויות: זיהוי, הסתברות, תוחלת וגרף", icon: "bars" },
  counting: { title: "מחשבון ספירה", description: "סדר וחזרות, איברים זהים, מעגל ותאים", icon: "list" },
  transform: { title: "טרנספורמציה", description: "הצפיפות של Y=g(X), של מקסימום ושל מינימום", icon: "function" },
  joint: { title: "מעבדה דו-ממדית", description: "שוליות, מותנות, מתאם וציור התחום", icon: "table" },
  clt: { title: "משפט הגבול המרכזי", description: "סכום וממוצע מול הנורמלית", icon: "bars" },
  markov: { title: "שרשראות מרקוב", description: "התפלגות סטציונרית, מיון מצבים, n צעדים והילוך מקרי", icon: "tree" },
  interval: { title: "אמידה ורווח סמך", description: "תוחלת, הפרש, פרופורציה, שונות, גודל מדגם ונראות מרבית", icon: "bars" },
  hypothesis: { title: "בדיקת השערות", description: "Z, ‏t וחי-בריבוע: אזור דחייה, p-value ומסקנה", icon: "bars" },
  data: { title: "ניתוח נתונים", description: "מדדים והיסטוגרמה, רגרסיה וניתוח שונות", icon: "table" },
  sims: { title: "הדמיות", description: "הדמיות לחדו״א, הסתברות, סטטיסטיקה, וקטורים ולינארית", icon: "play" },
  dynamic: { title: "גאומטריה דינמית", description: "סרטוט שגוררים את נקודותיו, מוכן או בבנייה חופשית", icon: "shapes" },
  graphs: { title: "פונקציות וגרפים מוכנים", description: "כמה פונקציות יחד ב-Desmos, עם מחוונים", icon: "graph" },
  geometry: { title: "סרטוטי גאומטריה", description: "משולשים, מרובעים ומעגלים מוכנים", icon: "shapes" },
  proofs: { title: "הוכחות וחישובים בגאומטריה", description: "הוכחות מוכנות שורה אחר שורה עם סימון בציור, וחישוב לפי תלס, דמיון ומעגל", icon: "shapes" },
  proof: { title: "טבלת הוכחה", description: "טענה ונימוק, עם השלמה מהמשפטים", icon: "list" },
  triangle: { title: "פותר משולשים", description: "סינוסים וקוסינוסים בצעדים, גם כשיש שני משולשים", icon: "shapes" },
  "unit-circle": { title: "מעגל היחידה", description: "זווית, ערכים ופתרון משוואות", icon: "circle" },
  solids: { title: "גופים במרחב", description: "תיבה, מנסרה, פירמידה ועוד", icon: "cube" },
  sequence: { title: "טבלת סדרה", description: "חשבונית, הנדסית, נוסחה או נסיגה", icon: "table" },
  growth: { title: "גדילה ודעיכה", description: "כמות, קצב, זמן ומחצית חיים, שתי כמויות שמשתוות, קצב שמשתנה באמצע, וקצב משתי מדידות", icon: "function" },
  vectors: { title: "וקטורים בצעדים", description: "מכפלות, מישורים, ישרים ומרחקים בקואורדינטות, ובתוך גוף לפי u, v, w", icon: "matrix" },
  rowreduce: { title: "דירוג מטריצות ומערכות", description: "פעולות שורה צעד-צעד, פתרון מערכת וחקירת פרמטר", icon: "matrix" },
  matrix: { title: "דטרמיננטה, הופכית וכפל", description: "החישוב המלא בצעדים, עד 5×5", icon: "matrix" },
  space: { title: "תלות, בסיס וחיתוך", description: "וקטורים, פולינומים ומטריצות: פרישה, שייכות, חיתוך וסכום", icon: "list" },
  linmap: { title: "העתקות לינאריות", description: "גרעין, תמונה, מטריצה מייצגת ומטריצת מעבר", icon: "function" },
  eigen: { title: "לכסון וז׳ורדן", description: "ערכים עצמיים, P ו-D, חזקות, נוסחת נסיגה וצורת ז׳ורדן", icon: "matrix" },
  gramschmidt: { title: "תהליך גרם-שמידט", description: "בסיס אורתונורמלי, לווקטורים ולפולינומים", icon: "list" },
  surface: { title: "קיצון ולגרנז'", description: "נגזרות חלקיות, מישור משיק, נקודות קריטיות וכופלי לגרנז', בצעדים", icon: "cube" },
  double: { title: "אינטגרל כפול", description: "ציור התחום, גבולות, החלפת סדר וקואורדינטות קוטביות", icon: "function" },
  fields: { title: "אינטגרלים קוויים ומשטחיים", description: "עבודה, שדה משמר ופוטנציאל, גרין, שטף, גאוס וסטוקס, בצעדים", icon: "function" },
  ode: { title: "מד״ר בצעדים", description: "משוואות דיפרנציאליות מסדר ראשון ושני: הפתרון בצעדים, הגרף ושדה הכיוונים", icon: "function" },
  laplace: { title: "התמרת לפלס", description: "התמרה והתמרה הפוכה, פתרון מד״ר עם תנאי התחלה, קונבולוציה ומשוואה אינטגרלית, הכול בצעדים", icon: "function" },
  systems: { title: "מערכות מד״ר", description: "שתי משוואות ב-x(t) וב-y(t): ערכים עצמיים או חילוץ, נקודות שיווי משקל ולינאריזציה, ומישור הפאזות", icon: "function" },
  gauss: { title: "מישור גאוס", description: "ציור של מספרים מרוכבים, שורשים ומעגל", icon: "graph" },
  graph: { title: "גרף", description: "מערכת צירים אינטראקטיבית", icon: "graph", shortcut: "Alt+G" },
};

/** All the tools by subject. The graph has its own button. */
export const TOOL_GROUPS: { title: string; tools: ToolId[] }[] = [
  { title: "המחשה", tools: ["sims", "dynamic", "graphs"] },
  { title: "פונקציות וסדרות", tools: ["steps", "parameter", "study", "fprime", "tangent", "revolve", "investigate", "related", "optimum", "words", "progression", "sequence", "induction", "growth"] },
  { title: "חדו״א 1", tools: ["series", "epsilon", "taylor", "integral", "riemann"] },
  { title: "חדו״א 2", tools: ["surface", "double", "fields"] },
  { title: "משוואות דיפרנציאליות", tools: ["ode", "laplace", "systems"] },
  { title: "הסתברות", tools: ["chance", "prob", "table", "binomial", "distribution", "counting", "transform", "joint", "clt", "markov"] },
  { title: "סטטיסטיקה", tools: ["data", "interval", "hypothesis"] },
  { title: "גאומטריה וטריגונומטריה", tools: ["geometry", "proofs", "proof", "analytic", "triangle", "plane", "trig", "unit-circle"] },
  { title: "אלגברה לינארית", tools: ["rowreduce", "matrix", "space", "linmap", "eigen", "gramschmidt"] },
  { title: "מרחב, וקטורים ומרוכבים", tools: ["spatial", "solids", "vectors", "complex", "gauss"] },
];

/** The tools menu: first what this lesson's profile uses, in the order of its tabs, and then the rest by subject. */
export function toolGroups(profile: ProfileId): { title: string; tools: ToolId[]; main?: boolean }[] {
  const known = new Set(TOOL_GROUPS.flatMap((g) => g.tools));
  const mine = [...new Set(PROFILES[profile].tabs.flatMap((t) => t.tools))].filter((id) => known.has(id));
  const rest = TOOL_GROUPS.map((g) => ({ ...g, tools: g.tools.filter((id) => !mine.includes(id)) })).filter((g) => g.tools.length);
  return [...(mine.length ? [{ title: `לשיעור הזה: ${PROFILES[profile].short}`, tools: mine, main: true }] : []), ...rest];
}
