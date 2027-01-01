import { PROFILES, type ProfileId, type ToolId } from "../profiles/profiles";
import { loadSetting } from "../settings";
import type { IconName } from "../ui/icons";

/** The tools that add something to the board. Shown in the tools menu and in the knowledge panel. */
export interface ToolInfo { title: string; description: string; icon: IconName; shortcut?: string }
export const TOOLS: Partial<Record<ToolId, ToolInfo>> = {
  steps: { title: "משוואות, גבולות ונגזרות בצעדים", description: "פתרון של תרגיל אחד שלב אחרי שלב: משוואה, אי־שוויון, מערכת, גבול, נגזרת, פישוט ביטוי או בידוד משתנה", icon: "list", shortcut: "Alt+Q" },
  study: { title: "חקירת פונקציה", description: "תשובה מהירה עם טבלה וגרף, או הדרך המלאה כמו במחברת: תחום, אסימפטוטות, קיצון, פיתול וסקיצה", icon: "function", shortcut: "Alt+I" },
  numberline: { title: "ציר מספרים", description: "תחומים של אי־שוויונות זה מעל זה, עם החיתוך או האיחוד: תחום הגדרה, מערכות וערך מוחלט", icon: "bars" },
  calculator: { title: "מחשבון מדעי", description: "חלון קטן מעל הלוח: שברים, שורשים, מעלות ורדיאנים. התשובה נכנסת ללוח בלחיצה", icon: "calculator", shortcut: "Alt+M" },
  instruments: { title: "סרגל, מחוגה ומד־זווית", description: "מכשירים שגוררים על הלוח ומשרטטים איתם: בניות, מדידת אורך ומדידת זווית", icon: "ruler", shortcut: "Alt+R" },
  compare: { title: "השוואה זה מול זה", description: "שני גרפים או שתי התפלגויות זה מול זה, עם מחוון אחד: פונקציה והנגזרת, מדגם קטן וגדול, מעט והרבה מלבנים", icon: "versus" },
  axes: { title: "מערכת צירים ריקה", description: "צירים לשרטוט ביד, עם טווח ושנתות. הגרף המדויק מוסתר ומופיע מעל השרטוט בלחיצה", icon: "axes" },
  parameter: { title: "חקירת פרמטר", description: "משוואה או אי־שוויון עם m: מתי יש פתרון, כמה, ומה סימן השורשים", icon: "list" },
  tangent: { title: "משיקים ושטחים", description: "משיק בנקודה, בשיפוע נתון ומנקודה חיצונית, ושטח בין גרפים, עם ציור", icon: "graph" },
  properties: { title: "תכונות של פונקציה", description: "תמונה, חד־חד־ערכיות ופונקציה הפוכה, הרכבה, זוגיות ומחזוריות, בצעדים ועם גרף", icon: "graph" },
  approach: { title: "גבול ורציפות בשני משתנים", description: "מסלולים, קוטביות וסנדוויץ', רציפות, נגזרות חלקיות לפי ההגדרה ודיפרנציאביליות", icon: "graph" },
  region: { title: "תחום במישור", description: "אי־שוויונות ב-x וב-y: שרטוט, פינות, מקסימום ומינימום של ax+by, וגבולות של אינטגרל על התחום", icon: "graph" },
  piecewise: { title: "פונקציה מפוצלת", description: "רציפות וגזירות בנקודת התפר, מציאת a ו-b, וחקירה מלאה עם סקיצה", icon: "graph" },
  fprime: { title: "גרף הנגזרת והקשר ל-f", description: "מהגרף של f′ לתכונות של f, שטחים וערכים, והזזה ומתיחה של גרף", icon: "graph" },
  revolve: { title: "גופי סיבוב", description: "נפח הגוף שנוצר בסיבוב סביב ציר x, של גרף אחד או בין שניים, עם ציור", icon: "cube" },
  chance: { title: "הסתברות בצעדים", description: "עץ ובייס, הוצאה מכד, טבלה שמשלימים והתפלגות בינומית: תשובה מהירה או כל הדרך", icon: "tree", shortcut: "Alt+H" },
  plane: { title: "מרובעים ומשולשים צמודים", description: "אלכסון, חוצה זווית, תיכון וגובה: סינוסים, קוסינוסים, שטח ונעלם בצעדים", icon: "shapes" },
  related: { title: "פונקציות קשורות", description: "הנגזרת, ‎1/f, ערך מוחלט ועוד, עם כללי המעבר", icon: "graph" },
  optimum: { title: "בעיות קיצון", description: "מלבן, קופסה, גליל ומרחק: ציור שגוררים, גרף ופתרון בנגזרת", icon: "function" },
  words: { title: "בעיות מילוליות", description: "תנועה, הספק, אחוזים, קנייה ומכירה, תערובות וגאומטריה: טבלה, שרטוט, משוואה ופתרון", icon: "table" },
  induction: { title: "אינדוקציה", description: "סכום, אי־שוויון, התחלקות וכלל נסיגה, שלב אחרי שלב", icon: "list" },
  analytic: { title: "גאומטריה אנליטית", description: "ישר, מעגל, פרבולה ואליפסה: חיתוך, משיק ומקום גאומטרי בצעדים", icon: "graph", shortcut: "Alt+A" },
  trig: { title: "משוואות וזהויות טריגונומטריות", description: "פתרון כללי ובתחום, והוכחת זהות, שלב אחרי שלב", icon: "circle" },
  progression: { title: "סדרות בצעדים", description: "חשבונית והנדסית לפי נתונים, סכום אינסופי וכלל נסיגה", icon: "list" },
  complex: { title: "מרוכבים בצעדים", description: "חישוב והצגה קוטבית, משוואות ושורשים, ומקום גאומטרי עם ציור", icon: "graph" },
  spatial: { title: "וקטורים ומרחב בצעדים", description: "מכפלות והיטל, ישרים ומישורים, u, v, w בתוך גוף, תיבה ופירמידה: זוויות, מרחקים ונפח, עם ציור", icon: "cube" },
  prob: { title: "ציור עץ, ון וטבלה", description: "ציור של עץ הסתברויות, דיאגרמת ון או טבלה, בלי שאלה", icon: "tree", shortcut: "Alt+P" },
  series: { title: "מעבדת סדרות וטורים", description: "מבחני התכנסות עם נימוק, סכומים חלקיים ונסיגה", icon: "list" },
  limits: { title: "קריאת גבולות מגרף", description: "גרף אקראי עם חורים, קפיצות ואסימפטוטות, ולידו טבלה מכוסה: גבולות חד־צדדיים, ערך, רציפות וגבול באינסוף", icon: "graph" },
  epsilon: { title: "גבול לפי ההגדרה", description: "הוכחה עם ε ו-δ, N או M, או הפרכה, ושרטוט שמראה איך הם קשורים", icon: "graph" },
  taylor: { title: "מעבדת טיילור", description: "פולינום, שארית לגרנז' והסדר הדרוש", icon: "graph" },
  integral: { title: "אינטגרלים", description: "פתרון בצעדים, אינטגרל לא אמיתי ושימושים", icon: "function" },
  riemann: { title: "סכומי רימן", description: "מלבנים, סכום עליון ותחתון", icon: "bars" },
  distribution: { title: "מחשבון התפלגויות", description: "11 התפלגויות: זיהוי, הסתברות, תוחלת וגרף", icon: "bars" },
  counting: { title: "מחשבון ספירה", description: "סדר וחזרות, איברים זהים, מעגל ותאים", icon: "list" },
  transform: { title: "טרנספורמציה", description: "הצפיפות של Y=g(X), של מקסימום ושל מינימום", icon: "function" },
  joint: { title: "מעבדה דו-ממדית", description: "שוליות, מותנות, מתאם וציור התחום", icon: "table" },
  clt: { title: "משפט הגבול המרכזי", description: "סכום וממוצע מול הנורמלית", icon: "bars" },
  markov: { title: "שרשראות מרקוב", description: "התפלגות סטציונרית, מיון מצבים, n צעדים והילוך מקרי", icon: "tree" },
  negate: { title: "שלילה של טענה", description: "∀ ו-∃ מתהפכים שורה אחרי שורה, והשלילה גם במילים. הגדרות מוכנות: גבול, רציפות, קושי ועוד", icon: "swap" },
  poisson: { title: "תהליך פואסון", description: "ספירה בקטע, זמן המתנה, שני קטעים, פיצול ומיזוג, והתניה במספר ההגעות, בצעדים", icon: "bars" },
  interval: { title: "אמידה ורווח סמך", description: "תוחלת, הפרש, פרופורציה, שונות, גודל מדגם ונראות מרבית", icon: "bars" },
  hypothesis: { title: "בדיקת השערות", description: "Z, ‏t וחי-בריבוע: אזור דחייה, p-value ומסקנה", icon: "bars" },
  data: { title: "ניתוח נתונים", description: "מדדים והיסטוגרמה, רגרסיה וניתוח שונות", icon: "table" },
  stats4: { title: "סטטיסטיקה לבגרות", description: "ממוצע וסטיית תקן, התפלגות נורמלית לפי הטבלה, קו רגרסיה ובדיקת השערות, בצעדים", icon: "bars" },
  mechanics: { title: "מכניקה בצעדים", description: "קינמטיקה, זריקה, כוחות, מעגל, אנרגיה, התנגשויות, תנודות ולוויינים: פתרון עם תרשים כוחות והדמיה", icon: "function" },
  electric: { title: "שדות והשראה בצעדים", description: "מטענים, שדה ופוטנציאל, חוק גאוס, חלקיקים בשדות, תילים, מוט על מסילות, פאראדיי ושנאים", icon: "function" },
  forces: { title: "כוחות על ציור", description: "לוחצים על גוף שציירת, או על צילום של שאלה, ומוסיפים mg, N, חיכוך או מתיחות. פירוק לרכיבים ומשוואות הכוחות", icon: "arrow" },
  wires: { title: "ציור מעגל חשמלי", description: "גוררים סוללה, נגדים וחוטים על רשת בלוח. הזרמים והמתחים נכתבים על הציור, ואפשר להמשיך לפתרון בצעדים", icon: "axes" },
  circuits: { title: "מעגלי חשמל בצעדים", description: "נגדים וקבלים, קירכהוף, RC ו-RL, מתחי צמתים, תוונן ונורטון, פאזורים, עכבות ו-RLC, עם שרטוט המעגל", icon: "function" },
  sims: { title: "הדמיות", description: "הדמיות לחדו״א, הסתברות, סטטיסטיקה, וקטורים ולינארית", icon: "play", shortcut: "Alt+L" },
  dynamic: { title: "גאומטריה דינמית", description: "סרטוט שגוררים את נקודותיו, מוכן או בבנייה חופשית", icon: "shapes" },
  family: { title: "משפחת פונקציות", description: "פונקציה עם פרמטר: הגרפים של כמה ערכים יחד, או גרף אחד שזז עם מחוון, עם הערכים המיוחדים", icon: "graph" },
  graphs: { title: "פונקציות וגרפים מוכנים", description: "כמה פונקציות יחד ב-Desmos, עם מחוונים", icon: "graph" },
  geometry: { title: "סרטוטי גאומטריה", description: "משולשים, מרובעים ומעגלים מוכנים", icon: "shapes" },
  proofs: { title: "הוכחות וחישובים בגאומטריה", description: "הוכחות מוכנות שורה אחר שורה עם סימון בציור, וחישוב לפי תלס, דמיון ומעגל", icon: "shapes" },
  proof: { title: "טבלת הוכחה", description: "טענה ונימוק, עם השלמה מהמשפטים", icon: "list" },
  triangle: { title: "פותר משולשים", description: "סינוסים וקוסינוסים בצעדים, גם כשיש שני משולשים", icon: "shapes" },
  units: { title: "בדיקת יחידות", description: "היחידה של כל אות בנוסחה של פיזיקה, והאם שני הצדדים נמדדים באותו דבר. מוצא טעויות כמו חזקה חסרה", icon: "ruler" },
  "unit-circle": { title: "מעגל היחידה", description: "זווית, ערכים ופתרון משוואות", icon: "circle" },
  solids: { title: "גופים במרחב", description: "תיבה, מנסרה, פירמידה ועוד", icon: "cube" },
  sequence: { title: "טבלת סדרה", description: "חשבונית, הנדסית, נוסחה או נסיגה", icon: "table" },
  growth: { title: "גדילה ודעיכה", description: "כמות, קצב, זמן ומחצית חיים, שתי כמויות שמשתוות, קצב שמשתנה באמצע, וקצב משתי מדידות", icon: "function" },
  rowreduce: { title: "דירוג מטריצות ומערכות", description: "פעולות שורה צעד-צעד, פתרון מערכת וחקירת פרמטר", icon: "matrix" },
  matrix: { title: "דטרמיננטה, הופכית וכפל", description: "החישוב המלא בצעדים, עד 5×5", icon: "matrix" },
  space: { title: "תלות, בסיס וחיתוך", description: "וקטורים, פולינומים ומטריצות: פרישה, שייכות, חיתוך וסכום", icon: "list" },
  linmap: { title: "העתקות לינאריות", description: "גרעין, תמונה, מטריצה מייצגת ומטריצת מעבר", icon: "function" },
  eigen: { title: "לכסון וז׳ורדן", description: "ערכים עצמיים, P ו-D, חזקות, נוסחת נסיגה וצורת ז׳ורדן", icon: "matrix" },
  eigenq: { title: "שאלות על ערכים עצמיים", description: "A² ו-A⁻¹, פרמטר, קיילי-המילטון, פולינום מינימלי, דמיון, בניית מטריצה, עקבה ודטרמיננטה ושיטת החזקות", icon: "matrix" },
  quadform: { title: "תבניות ריבועיות", description: "הסימן לפי סילבסטר, גם עם פרמטר, השלמה לריבועים וסיגנטורה, וצירים ראשיים של אליפסה והיפרבולה", icon: "matrix" },
  svd: { title: "ריבועים פחותים ו-SVD", description: "התאמת ישר או פרבולה לנקודות, היטל, פירוק SVD, פסאודו-הופכית וקירוב מדרגה נמוכה", icon: "matrix" },
  complement: { title: "הטלה ומשלים מאונך", description: "בסיס ל-U⊥, פירוק של וקטור ומרחק מתת-מרחב, בצעדים", icon: "list" },
  gramschmidt: { title: "תהליך גרם-שמידט", description: "בסיס אורתונורמלי, לווקטורים ולפולינומים", icon: "list" },
  surface: { title: "קיצון ולגרנז'", description: "נגזרות חלקיות, מישור משיק, נקודות קריטיות וכופלי לגרנז', בצעדים", icon: "cube" },
  chain: { title: "כלל השרשרת", description: "עץ של z=f(x,y) כש-x ו-y תלויים ב-t, או ב-u וב-v: מסלולים, מכפלות והנגזרת, גם לפונקציה כללית", icon: "function" },
  double: { title: "אינטגרל כפול", description: "ציור התחום, גבולות, החלפת סדר וקואורדינטות קוטביות", icon: "function" },
  triple: { title: "אינטגרל משולש", description: "גבולות, נפח, ממוצע, מרכז מסה ומומנט התמד, בקואורדינטות קרטזיות, גליליות וכדוריות", icon: "cube" },
  curves: { title: "עקומות פרמטריות וקוטביות", description: "משיק, אורך, שטח ונפח של עקומה ב-x(t), y(t) או ב-r(θ), עם נקודה שמציירת אותה", icon: "graph" },
  implicit: { title: "גזירה סתומה וקצבים קשורים", description: "y′ ו-y″ מתוך משוואה, משיק לעקומה, וסולם, מכל, צל ושאלות קצב עם ציור שזז", icon: "function" },
  fields: { title: "אינטגרלים קוויים ומשטחיים", description: "עבודה, שדה משמר ופוטנציאל, גרין, שטף, גאוס וסטוקס, בצעדים", icon: "function" },
  ode: { title: "מד״ר בצעדים", description: "משוואות דיפרנציאליות מסדר ראשון ושני, גם בטור חזקות: הפתרון בצעדים, הגרף ושדה הכיוונים", icon: "function" },
  powers: { title: "טורי חזקות וטורי פונקציות", description: "רדיוס ותחום התכנסות עם הקצוות, גזירה ואינטגרציה איבר־איבר, סכום של טור, פיתוח של פונקציה לטור, ומבחן ה-M להתכנסות במידה שווה", icon: "function" },
  fourier: { title: "טורי פורייה", description: "המקדמים והטור בצעדים, גם במחזור כלשהו, סכומים של טורים בהצבה ולפי פרסבל, והצורה המרוכבת", icon: "function" },
  separation: { title: "הפרדת משתנים: חום וגלים", description: "משוואת החום ומשוואת הגלים על קטע, עם קצוות קבועים או מבודדים: ערכים עצמיים, מקדמי פורייה והפתרון, בצעדים, עם הדמיה", icon: "function" },
  numeric: { title: "שיטות נומריות", description: "פתרון משוואה בחצייה, ניוטון-רפסון, מיתר ונקודת שבת, ואינטגרל במלבנים, טרפזים וסימפסון, עם טבלה וחסם לשגיאה", icon: "graph" },
  laplace: { title: "התמרת לפלס", description: "התמרה והתמרה הפוכה, פתרון מד״ר עם תנאי התחלה, קונבולוציה ומשוואה אינטגרלית, הכול בצעדים", icon: "function" },
  systems: { title: "מערכות מד״ר", description: "שתי משוואות ב-x(t) וב-y(t): ערכים עצמיים או חילוץ, נקודות שיווי משקל ולינאריזציה, ומישור הפאזות", icon: "function" },
  gauss: { title: "מישור גאוס", description: "ציור של מספרים מרוכבים, שורשים ומעגל", icon: "graph" },
  graph: { title: "גרף", description: "מערכת צירים אינטראקטיבית", icon: "graph", shortcut: "Alt+G" },
};

/** The same tools in the words of 4 units, without the parts that are hidden there. */
const FOUR: Partial<Record<ToolId, Partial<ToolInfo>>> = {
  steps: { title: "משוואות ונגזרות בצעדים", description: "פתרון של תרגיל אחד שלב אחרי שלב: משוואה, אי־שוויון, מערכת, נגזרת, פישוט ביטוי או בידוד משתנה" },
  study: { description: "תשובה מהירה עם טבלה וגרף, או הדרך המלאה כמו במחברת: תחום, אסימפטוטות, קיצון וסקיצה" },
  chance: { description: "עץ והסתברות מותנית, הוצאה מכד וטבלה שמשלימים: תשובה מהירה או כל הדרך" },
  plane: { description: "אלכסון, חוצה זווית, תיכון וגובה: משפט הסינוסים בצעדים" },
  triangle: { description: "משפט הסינוסים בצעדים, גם כשיש שני משולשים" },
  optimum: { description: "מלבן, קופסה, גדר ומרחק: ציור שגוררים, גרף ופתרון בנגזרת" },
  analytic: { description: "ישר, מעגל ופרבולה: חיתוך ומשיק בצעדים" },
  spatial: { title: "וקטורים בצעדים", description: "אורך, מכפלה סקלרית וזווית, חלוקת קטע, משולש, ו-u, v, w בתוך גוף" },
  fprime: { description: "מהגרף של f′ לעלייה, ירידה וקיצון של f, שטחים וערכים, והזזה ומתיחה של גרף" },
  sims: { description: "מחותך למשיק, סכומי רימן, בעיות קיצון, התפלגות נורמלית וזווית היקפית" },
};
/** A tool as this profile sees it, with the shortcut that it has now (the teacher can change it: see keys.ts). */
export const toolInfo = (id: ToolId, profile: ProfileId): ToolInfo => {
  const own = loadSetting("shortcuts")[id === "graph" ? id : `tool:${id}`];
  return { ...TOOLS[id]!, ...(profile === "u4" ? FOUR[id] : undefined), ...(own === undefined ? {} : { shortcut: own || undefined }) };
};

/** All the tools by subject. The graph has its own button. */
export const TOOL_GROUPS: { title: string; tools: ToolId[] }[] = [
  { title: "המחשה", tools: ["sims", "compare", "dynamic", "graphs", "family", "axes", "instruments", "calculator"] },
  { title: "פונקציות וסדרות", tools: ["steps", "numberline", "parameter", "region", "study", "piecewise", "properties", "fprime", "tangent", "revolve", "related", "optimum", "words", "progression", "sequence", "induction", "growth"] },
  { title: "חדו״א 1", tools: ["implicit", "curves", "series", "limits", "epsilon", "negate", "taylor", "integral", "riemann", "numeric"] },
  { title: "חדו״א 2", tools: ["approach", "surface", "chain", "double", "triple", "fields", "powers", "fourier"] },
  { title: "משוואות דיפרנציאליות", tools: ["ode", "laplace", "systems", "separation"] },
  { title: "הסתברות", tools: ["chance", "prob", "distribution", "counting", "transform", "joint", "clt", "markov", "poisson"] },
  { title: "סטטיסטיקה", tools: ["data", "interval", "hypothesis", "stats4"] },
  { title: "גאומטריה וטריגונומטריה", tools: ["geometry", "proofs", "proof", "analytic", "triangle", "plane", "trig", "unit-circle"] },
  { title: "פיזיקה", tools: ["mechanics", "forces", "electric", "circuits", "wires", "units"] },
  { title: "אלגברה לינארית", tools: ["rowreduce", "matrix", "space", "linmap", "eigen", "eigenq", "complement", "gramschmidt", "quadform", "svd"] },
  { title: "מרחב, וקטורים ומרוכבים", tools: ["spatial", "solids", "complex", "gauss"] },
];

/** The tools menu: first what this lesson's profile uses, in the order of its tabs, and then the rest by subject. A closed profile has only its own. */
export function toolGroups(profile: ProfileId): { title: string; tools: ToolId[]; main?: boolean }[] {
  const known = new Set(TOOL_GROUPS.flatMap((g) => g.tools));
  const mine = [...new Set(PROFILES[profile].tabs.flatMap((t) => t.tools))].filter((id) => known.has(id));
  const rest = PROFILES[profile].closed ? [] : TOOL_GROUPS.map((g) => ({ ...g, tools: g.tools.filter((id) => !mine.includes(id)) })).filter((g) => g.tools.length);
  return [...(mine.length ? [{ title: `לשיעור הזה: ${PROFILES[profile].short}`, tools: mine, main: true }] : []), ...rest];
}
