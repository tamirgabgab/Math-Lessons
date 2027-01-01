import type { LIMITS, Settings } from "../../settings";
import type { IconName } from "../../ui/icons";
import { OWN_COUNT, OWN_LENGTH } from "../../board/stamps";

/** What the settings tab shows, group by group. Pure: the drawing is in SettingsView. */

type KeysOf<T> = { [K in keyof Settings]: Settings[K] extends T ? K : never }[keyof Settings];
type NumberKey = keyof typeof LIMITS;
type ChoiceKey = "frameStyle" | "pageBackground" | "graphScale" | "uiSize";

interface Base { title: string; hint?: string }
export type SettingRow = Base & (
  | { kind: "number"; key: NumberKey; unit?: string; /** What the least value means. */ least?: string }
  | { kind: "choice"; key: ChoiceKey; options: { value: string | number; label: string }[] }
  | { kind: "switch"; key: KeysOf<boolean> }
  | { kind: "color"; key: "equationColor" | "paragraphColor" | "markerColor" | "studentColor" }
  | { kind: "texts"; key: "stamps"; each: string; most: number; length: number }
  | { kind: "colors"; key: "penColors" | "graphColors" | "tintColors"; each: string }
  | { kind: "widths"; key: "penWidths" }
  | { kind: "lines"; key: "penLines" }
  | { kind: "names"; key: "tintNames" }
);
export interface SettingSection { title: string; rows: SettingRow[] }
export type GroupId = "view" | "bar" | "writing" | "board" | "keys" | "output" | "data";
export interface SettingGroup {
  id: GroupId;
  title: string;
  icon: IconName;
  about: string;
  sections: SettingSection[];
  /** Settings of the group that have a drawing of their own. */
  also?: (keyof Settings)[];
}

export const GROUPS: SettingGroup[] = [
  {
    id: "view", title: "תצוגה", icon: "eye", about: "איך האתר נראה, ומה התלמיד רואה.", also: ["theme", "textFont"],
    sections: [{ title: "גודל", rows: [
      { kind: "choice", key: "uiSize", title: "גודל הממשק", hint: "הסרגלים, התפריטים והפאנלים. מה שכתוב על הלוח לא משתנה", options: [{ value: 1, label: "רגיל" }, { value: 1.15, label: "גדול" }, { value: 1.3, label: "גדול מאוד" }] },
    ] },
    { title: "מה רואים בשיעור", rows: [
      { kind: "switch", key: "hideAnswers", title: "הסתר תשובות עד לחיצה", hint: "התלמיד רואה את המסך, ולכן תשובה נחשפת רק כשלוחצים עליה" },
      { kind: "switch", key: "invertImages", title: "התאם צילומי מסך לרקע כהה", hint: "צילום לבן שמודבק ללוח הופך לכהה. ב-PDF הוא נשאר לבן" },
      { kind: "switch", key: "panelOpen", title: "פתח שיעור עם פאנל הידע", hint: "כשכבוי, פאנל הנוסחאות נפתח רק בלחיצה" },
      { kind: "number", key: "presentHide", title: "בהצגה, הסרגלים נעלמים אחרי", unit: "שנ׳", least: "אף פעם", hint: "הם חוזרים כשהעכבר מתקרב לתחתית המסך, או עם קיצור מקלדת" },
      { kind: "switch", key: "teacherWindow", title: "חלון מורה נפרד", hint: "מוסיף לתפריט של הלוח חלון עם פאנל הידע, התשובות וההערות. ב-Zoom משתפים רק את חלון הלוח" },
    ] },
    { title: "פאנלים", rows: [
      { kind: "number", key: "knowledgeWidth", title: "פאנל הידע", hint: "אפשר גם לגרור את השוליים של הפאנל בשיעור" },
      { kind: "number", key: "toolWidth", title: "פאנל הכלים", hint: "רוחב אחד לכל הכלים" },
      { kind: "switch", key: "panelsStay", title: "השאר את הפאנלים פתוחים", hint: "כשכבוי, פאנל הידע והכלי שליד הלוח מתקפלים לפס דק כשמתחילים לכתוב על הלוח, ולחיצה על הפס פותחת אותם. אפשר גם בנעץ שבראש הפאנל" },
      { kind: "switch", key: "toolFloats", title: "פתח כלים בחלון צף", hint: "מעל הלוח ולא לצידו. אפשר לעבור גם בכפתור שבראש הכלי" },
      { kind: "switch", key: "pagesFolded", title: "קפל את טור העמודים", hint: "נשארים רק המספרים, ומעבר עכבר פותח את הטור מעל הלוח. בשיעור עם עמוד אחד הוא תמיד מקופל" },
    ] }],
  },
  { id: "bar", title: "סרגלים", icon: "columns", about: "הכפתורים שמעל הלוח, והכפתורים של משוואה מסומנת.", sections: [], also: ["topBar", "itemBar"] },
  {
    id: "writing", title: "כתיבה ועטים", icon: "pen", about: "ממה מתחילים משוואה, פסקה וקו חדשים. מה שכבר על הלוח לא משתנה.",
    sections: [
      { title: "משוואות", rows: [
        { kind: "number", key: "equationSize", title: "גודל משוואה" },
        { kind: "color", key: "equationColor", title: "צבע משוואה" },
        { kind: "choice", key: "frameStyle", title: "מסגרת לתשובה הסופית", hint: "הסגנון של הכפתור \"מסגרת\" שליד משוואה מסומנת", options: [{ value: "box", label: "מלבן דק" }, { value: "color", label: "ירוקה עם רקע" }, { value: "double", label: "קו כפול מתחת" }] },
        { kind: "switch", key: "equationCode", title: "הצג את קוד ה-LaTeX בעורך", hint: "השורה שמתחת למשוואה בזמן כתיבה" },
        { kind: "switch", key: "nextTerm", title: "הצע את האיבר הבא מהשורה הקודמת", hint: "מופיע באפור אחרי הסמן, ו-Tab כותב אותו. גם בדף המשוואות" },
        { kind: "switch", key: "joinSimplify", title: "גרירת משוואה על משוואה כותבת גם שורה מפושטת", hint: "למשל אחרי x² + (2x + 1)² = 10 גם 5x² + 4x - 9 = 0. כשכבוי נכתבת רק ההצבה" },
        { kind: "number", key: "decimals", title: "ספרות אחרי הנקודה", hint: "בכפתור \"ערך עשרוני\" שליד משוואה מסומנת" },
        { kind: "number", key: "equationHeight", title: "גובה שדה המשוואה", hint: "אפשר גם לגרור את הקצה העליון של העורך" },
      ] },
      { title: "פסקאות", rows: [
        { kind: "number", key: "paragraphSize", title: "גודל הטקסט" },
        { kind: "color", key: "paragraphColor", title: "צבע הטקסט" },
        { kind: "number", key: "paragraphWidth", title: "רוחב פסקה", hint: "איפה שורה נשברת" },
        { kind: "switch", key: "liveParagraph", title: "הצג את הפסקה על הלוח בזמן הכתיבה", hint: "התלמיד רואה כל אות. כשכבוי, יש ליד הטקסט תצוגה מקדימה, והפסקה עולה ללוח רק בסוף" },
        { kind: "names", key: "tintNames", title: "מרקר על מילים: השמות", hint: "מה אומר כל צבע. השמות מופיעים בכפתורים של העורך ושל הלוח" },
        { kind: "colors", key: "tintColors", title: "מרקר על מילים: הצבעים", hint: "מה שכבר סומן מקבל את הצבע החדש כשעורכים את הפסקה", each: "צבע" },
        { kind: "number", key: "paragraphHeight", title: "גובה שדה הפסקה", hint: "אפשר גם לגרור את הקצה העליון של העורך" },
        { kind: "switch", key: "pageLegend", title: "הצג מקרא בדף המשוואות", hint: "רשימת הקיצורים שליד דף המשוואות" },
      ] },
      { title: "חותמות", rows: [
        { kind: "texts", key: "stamps", title: "חותמות שלי", hint: "טקסט קצר, למשל \"כל הכבוד\" או \"חסר תחום הגדרה\". אפשר גם נוסחה בין סימני $", each: "חותמת", most: OWN_COUNT, length: OWN_LENGTH },
      ] },
      { title: "עטים ומרקר", rows: [
        { kind: "colors", key: "penColors", title: "צבעי העטים", each: "עט" },
        { kind: "number", key: "penWidth", title: "עובי הקו", hint: "של כל עט שלא קבעת לו עובי משלו" },
        { kind: "widths", key: "penWidths", title: "עובי לכל עט", hint: "גם בלחיצה ימנית על העט בלוח" },
        { kind: "lines", key: "penLines", title: "סוג הקו של כל עט", hint: "רק מה שכותבים בעט. קווים וצורות נשארים רציפים" },
        { kind: "color", key: "markerColor", title: "צבע המרקר" },
        { kind: "number", key: "markerWidth", title: "עובי המרקר" },
        { kind: "number", key: "markerOpacity", title: "אטימות המרקר", unit: "%", hint: "ככל שהיא נמוכה יותר, רואים טוב יותר את מה שמתחת" },
        { kind: "color", key: "studentColor", title: "צבע העט של התלמיד", hint: "כשהתלמיד מקבל שליטה ב-Zoom וכותב על הלוח" },
        { kind: "number", key: "studentWidth", title: "עובי העט של התלמיד" },
        { kind: "switch", key: "selectLasso", title: "בחירה בקו ביד", hint: "מקיפים את הפריטים בקו במקום במלבן. אפשר לבחור גם ליד כפתור הבחירה בלוח" },
        { kind: "switch", key: "eraserPart", title: "המחק מוחק רק מה שעוברים עליו", hint: "במקום קו שלם. אפשר לבחור גם ליד המחק בלוח" },
        { kind: "switch", key: "stickInk", title: "הצמד כתב יד לפריט שמתחתיו", hint: "ציור על משוואה או על גרף זז, משתנה בגודל ונמחק יחד איתם. לפריט המסומן יש כפתור שמנתק" },
        { kind: "switch", key: "straighten", title: "יישר ציור כשעוצרים בסופו", hint: "קו, חץ, עיגול, מצולע או פרבולה: מחזיקים את העכבר חצי שנייה לפני שמרימים. Ctrl+Z מחזיר את הציור" },
        { kind: "switch", key: "magnet", title: "קווים וצורות נצמדים למה שכבר מצויר", hint: "לקצה, לאמצע, לחיתוך, למרכז של עיגול, לזווית ישרה ולקו מקביל, עם סימן שאומר למה. Ctrl מבטל לרגע" },
        { kind: "switch", key: "measures", title: "מידות ליד העכבר בזמן ציור", hint: "אורך וזווית של קו או חץ, הצלעות של מלבן והרדיוס של עיגול. 1 הוא משבצת גדולה, כמו בסרגל. הקלדת מספר קובעת את המידה, ו-Tab עובר לשנייה" },
        { kind: "switch", key: "shapesBar", title: "הצג סרגל צורות מעל הלוח", hint: "הסרגל הגדול של מלבן, חץ, קו וטקסט. כשכבוי, הצורות בכפתור אחד בסרגל העטים" },
      ] },
    ],
  },
  {
    id: "board", title: "לוח ומכשירים", icon: "grid", about: "הרקע של העמודים, הרווחים בין הפריטים ומכשירי השרטוט.",
    sections: [
      { title: "רקע והצמדה", rows: [
        { kind: "choice", key: "pageBackground", title: "רקע לשיעור חדש", hint: "אפשר לשנות כל עמוד לחוד, בתחתית רשימת העמודים", options: [{ value: "squares", label: "משבצות" }, { value: "lines", label: "שורות" }, { value: "dots", label: "נקודות" }, { value: "plain", label: "חלק" }] },
        { kind: "number", key: "gridSize", title: "גודל משבצת", hint: "גם המרחק בין הנקודות" },
        { kind: "number", key: "ruledSize", title: "מרחק בין שורות" },
        { kind: "switch", key: "snapGrid", title: "הצמד פריטים למשבצות", hint: "בגרירה ובציור, בעמוד עם משבצות" },
        { kind: "switch", key: "snapItems", title: "הצמד פריטים זה לזה", hint: "קווי עזר כשפריט מתיישר עם פריט אחר" },
      ] },
      { title: "רווחים", rows: [
        { kind: "number", key: "lineGap", title: "רווח לפני שורה חדשה", hint: "כשמוסיפים משוואה או פסקה מתחת לפריט המסומן" },
        { kind: "number", key: "itemGap", title: "רווח ליד פריט חדש", hint: "כשהפריט מקבל מקום פנוי בלוח" },
        { kind: "switch", key: "closeGaps", title: "מחיקת שורה סוגרת את הרווח", hint: "כשמוחקים משוואה או פסקה, מה שמתחתיה באותו טור עולה למקומה" },
        { kind: "number", key: "tidyLine", title: "בסידור העמוד: בין משוואות" },
        { kind: "number", key: "tidyPart", title: "בסידור העמוד: בין שאר הפריטים" },
      ] },
      { title: "מכשירי שרטוט וכלים", rows: [
        { kind: "number", key: "rulerUnit", title: "אורך של יחידה אחת", hint: "מה הסרגל והמחוגה קוראים 1. ברירת המחדל היא משבצת גדולה" },
        { kind: "number", key: "rulerLength", title: "אורך הסרגל", hint: "בפיקסלים על המסך, ברגע שמוציאים אותו" },
        { kind: "number", key: "protractorSize", title: "גודל מד־הזווית" },
        { kind: "number", key: "recentCount", title: "כמה כלים אחרונים בתפריט", least: "בלי" },
      ] },
    ],
  },
  { id: "keys", title: "קיצורי מקלדת", icon: "keyboard", about: "לחיצה על קיצור מחליפה אותו.", sections: [], also: ["shortcuts"] },
  {
    id: "output", title: "גרפים ו-PDF", icon: "graph", about: "גרפים חדשים, וקובץ ה-PDF של השיעור.",
    sections: [
      { title: "גרפים", rows: [
        { kind: "choice", key: "graphScale", title: "גודל הכתב בגרף חדש", options: [{ value: 0.8, label: "קטן" }, { value: 1, label: "רגיל" }, { value: 1.25, label: "גדול" }, { value: 1.5, label: "גדול יותר" }, { value: 2, label: "ענק" }] },
        { kind: "colors", key: "graphColors", title: "צבעי הפונקציות", hint: "לפי הסדר שבו הן נוספות", each: "פונקציה" },
      ] },
      { title: "PDF", rows: [
        { kind: "number", key: "pdfMargin", title: "שוליים", unit: "מ״מ" },
        { kind: "switch", key: "pdfHeader", title: "כותרת בדף הראשון", hint: "שם השיעור, התלמיד והתאריך" },
        { kind: "switch", key: "pdfNumbers", title: "מספרי עמודים" },
        { kind: "switch", key: "pdfBackground", title: "הדפס את הרקע", hint: "המשבצות, השורות או הנקודות של כל עמוד" },
        { kind: "switch", key: "sheetLines", title: "קו בלוח במקום שבו הדף נגמר", hint: "קו מקווקו דק, רק בעמוד שמתחלק ב-PDF לכמה דפים. לא נראה בזמן הצגה" },
      ] },
    ],
  },
  {
    id: "data", title: "שמירה וגיבוי", icon: "download", about: "השיעורים נשמרים בדפדפן הזה. גיבוי שומר אותם גם בקובץ.",
    sections: [{ title: "שמירה וסל מיחזור", rows: [
      { kind: "number", key: "saveDelay", title: "שמירה אוטומטית אחרי שינוי", unit: "שנ׳" },
      { kind: "number", key: "trashDays", title: "כמה זמן נשמר מה שנמחק", unit: "ימים", hint: "אחרי הזמן הזה הוא נמחק לתמיד" },
      { kind: "number", key: "backupKeep", title: "כמה קבצים נשמרים בגיבוי האוטומטי", hint: "קובץ אחד לכל יום. הישנים נמחקים מהתיקייה" },
      { kind: "number", key: "backupReminder", title: "תזכורת כשאין גיבוי", unit: "ימים", least: "אף פעם" },
    ] }],
  },
];

export const keysOfGroup = (g: SettingGroup): (keyof Settings)[] => [...(g.also ?? []), ...g.sections.flatMap((s) => s.rows.map((r) => r.key))];

/** Kept by the app itself, and not a choice in the settings. */
export const HIDDEN: (keyof Settings)[] = ["recentTools", "favouriteTools", "symbolCodes", "pageDraft", "closedDraft", "lastShape", "graphValues", "homeTab", "partColor", "sectorRadians", "toolWindow"];
