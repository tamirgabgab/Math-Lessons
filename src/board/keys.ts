import type { ToolId } from "../profiles/profiles";
import { loadSetting, saveSetting } from "../settings";
import type { IconName } from "../ui/icons";
import { TOOLS } from "./tools";

/**
 * Everything that the board can do with a key or from the search window, and the keys of each action.
 * The teacher can change the keys (setting `shortcuts`, only what was changed). Pure, apart from the setting.
 */

export type BoardAction =
  | "equation" | "equationWord" | "paragraph" | "writer" | "graph" | "graph3" | "graphBeside" | "import" | "openFile"
  | "addPage" | "duplicatePage" | "deletePage" | "nextPage" | "prevPage" | "overview" | "squares" | "lines" | "dots" | "plain"
  | "nextLine" | "prevLine" | "lineDown" | "lineUp" | "part" | "changes"
  | "tidy" | "clearPage" | "space" | "letter" | "frame" | "brace" | "stamps" | "words" | "link" | "pin" | "toPage" | "style" | "repeat" | "zoom"
  | "select" | "pen" | "marker" | "eraser" | "clearInk" | "student" | "laser" | "wheel" | DrawTool | Shape
  | "present" | "fullscreen" | "knowledge" | "theme"
  | "search" | "tools" | "help" | "settings" | "pdf" | "word" | "latex" | "copyText" | "copyPicture" | "exportPicture" | "template";
/** The layers over the board that draw, in the order of their menu. */
export const DRAW_TOOLS = ["fill", "trim", "dimension", "angle", "circle3", "sector", "temp"] as const;
export type DrawTool = (typeof DRAW_TOOLS)[number];
/** The shapes of the pen bar. The ids are the names that Excalidraw has for its tools. */
export const SHAPES = ["rectangle", "ellipse", "diamond", "arrow", "line", "text", "image", "hand"] as const;
export type Shape = (typeof SHAPES)[number];
export type ActionId = BoardAction | `tool:${ToolId}`;

export interface ActionInfo {
  title: string;
  /** More words for the search, and a line under the title there. */
  about?: string;
  icon: IconName;
  group: string;
  /** The keys that it comes with. */
  keys?: string;
  /** Not in the search window: it's the search itself, or another way to the same thing. */
  quiet?: boolean;
}

const [ADD, PAGES, EDIT, PENS, DRAW, VIEW, MORE] = ["הוספה ללוח", "עמודים", "סידור ועריכה", "עטים", "צורות", "תצוגה", "כללי"];

export const ACTIONS: Record<BoardAction, ActionInfo> = {
  equation: { title: "משוואה", about: "פותח את עורך המשוואות", icon: "function", group: ADD, keys: "M" },
  equationWord: { title: "משוואה (קיצור נוסף, כמו ב-Word)", icon: "function", group: ADD, keys: "Alt+=", quiet: true },
  paragraph: { title: "פסקה עם נוסחאות", about: "טקסט בעברית עם נוסחאות בתוכו", icon: "text", group: ADD, keys: "Alt+T" },
  writer: { title: "דף משוואות", about: "שורות של טקסט ומשוואות, כמו ב-Word", icon: "file", group: ADD, keys: "Alt+W" },
  graph: { title: "גרף", about: "מערכת צירים של Desmos", icon: "graph", group: ADD, keys: "Alt+G" },
  graph3: { title: "גרף תלת-ממדי", about: "משטחים במרחב", icon: "cube", group: ADD, keys: "Alt+3" },
  graphBeside: { title: "גרף לצד הלוח", about: "חצי מסך לוח, חצי מסך Desmos", icon: "columns", group: ADD },
  openFile: { title: "הוסף עמודים מקובץ Word או LaTeX", about: "קובץ docx, קובץ tex או ZIP של Overleaf: הטקסט, המשוואות והתמונות, אחרי העמוד הנוכחי", icon: "upload", group: ADD },
  import: { title: "ייבא שאלה מ-PDF", about: "סימון שאלה מתוך קובץ במחשב", icon: "upload", group: ADD },

  addPage: { title: "עמוד חדש", about: "הוסף עמוד אחרי העמוד הנוכחי", icon: "plus", group: PAGES },
  duplicatePage: { title: "שכפל עמוד", about: "עותק של העמוד הנוכחי", icon: "copy", group: PAGES },
  deletePage: { title: "מחק עמוד", about: "העמוד עובר לסל של השיעור", icon: "trash", group: PAGES },
  nextPage: { title: "עמוד הבא", icon: "down", group: PAGES, keys: "PageDown" },
  prevPage: { title: "עמוד קודם", icon: "up", group: PAGES, keys: "PageUp" },
  overview: { title: "כל העמודים", about: "תמונות גדולות: גרירה לשינוי הסדר, שם לעמוד, שכפול, מחיקה ורקע לכמה עמודים יחד", icon: "pages", group: PAGES, keys: "Alt+0" },
  squares: { title: "רקע משבצות", about: "הרקע של העמוד הזה, דף מתמטיקה", icon: "grid", group: PAGES },
  lines: { title: "רקע שורות", about: "הרקע של העמוד הזה, דף שורות", icon: "list", group: PAGES },
  dots: { title: "רקע נקודות", about: "הרקע של העמוד הזה", icon: "dots", group: PAGES },
  plain: { title: "רקע חלק", about: "הרקע של העמוד הזה, דף לבן בלי משבצות", icon: "file", group: PAGES },

  nextLine: { title: "עבור לשורה שמתחת", about: "מסמן את המשוואה או הפסקה הבאה, ו-Enter פותח אותה לעריכה", icon: "down", group: EDIT, keys: "Alt+↓" },
  prevLine: { title: "עבור לשורה שמעל", about: "מסמן את המשוואה או הפסקה הקודמת", icon: "up", group: EDIT, keys: "Alt+↑" },
  lineDown: { title: "הורד את השורה", about: "השורה המסומנת מתחלפת עם זו שמתחתיה", icon: "down", group: EDIT, keys: "Alt+Shift+↓" },
  lineUp: { title: "העלה את השורה", about: "השורה המסומנת מתחלפת עם זו שמעליה", icon: "up", group: EDIT, keys: "Alt+Shift+↑" },
  part: { title: "פעולה על חלק ממשוואה", about: "פישוט, פירוק לגורמים, מכנה משותף, השלמה לריבוע או זהות שמתאימה לחלק אחד, והשורה הבאה נכתבת מתחת", icon: "function", group: EDIT, keys: "Alt+1" },
  changes: { title: "מה השתנה בין שתי שורות", about: "מסמן את האיברים שהשתנו: בשתי המשוואות המסומנות, או במסומנת ובזו שמעליה", icon: "marker", group: EDIT, keys: "Alt+2" },
  tidy: { title: "סדר את העמוד", about: "רווחים שווים וסימני = זה מתחת לזה, או רק הפריטים המסומנים", icon: "tidy", group: EDIT, keys: "Alt+O" },
  clearPage: { title: "נקה את העמוד", about: "מוחק את כל מה שבעמוד הזה, אחרי שאלה. Ctrl+Z מחזיר", icon: "trash", group: EDIT },
  space: { title: "הוסף רווח באמצע העמוד", about: "גוררים קו, וכל מה שמתחתיו זז", icon: "space", group: EDIT, keys: "Alt+J" },
  letter: { title: "החלף אות", about: "למשל x ב-t, בפריטים המסומנים או בכל העמוד", icon: "swap", group: EDIT, keys: "Alt+X" },
  frame: { title: "מסגרת לתשובה", about: "מסגרת סביב המשוואה המסומנת, ושוב כדי להוריד", icon: "frame", group: EDIT, keys: "Alt+B" },
  brace: { title: "סוגר מסולסל עם הסבר", about: "סוגר אחד ליד כל הפריטים המסומנים, עם טקסט, למשל מערכת משוואות", icon: "brace", group: EDIT, keys: "Alt+N" },
  stamps: { title: "חותמות", about: "נכון, לא נכון, שימו לב, טעות סימן: ליד השורה המסומנת, או בלחיצה בכל מקום", icon: "stamp", group: EDIT, keys: "Alt+V" },
  words: { title: "מרקר על מילים", about: "נתון, מבקשים או חשוב: לוחצים על מילים של פסקה בלוח, או גוררים עליהן", icon: "marker", group: EDIT, keys: "Alt+8" },
  link: { title: "קישור לעמוד או לפריט", about: "לחיצה על הפריט המסומן קופצת לעמוד אחר, וכפתור מחזיר", icon: "link", group: EDIT, keys: "Alt+Y" },
  pin: { title: "נעץ את השאלה", about: "הפריט המסומן נשאר על המסך בחלון קטן כשגוללים את העמוד, ושוב כדי להסיר", icon: "pin", group: EDIT, keys: "Alt+4" },
  toPage: { title: "העבר לעמוד", about: "הפריטים המסומנים עוברים לעמוד חדש או לעמוד קיים, מתחת למה שכבר יש בו", icon: "pages", group: EDIT, keys: "Alt+5" },
  style: { title: "העתק עיצוב", about: "גודל, צבע ומסגרת מהפריט המסומן לפריטים אחרים, מברשת", icon: "brush", group: EDIT, keys: "Alt+U" },
  repeat: { title: "חזור על הפעולה האחרונה", about: "מה שעשית לפריט אחד נעשה גם במסומן: מסגרת, גודל, צבע, חותמת, הצבה או פעולה על שני האגפים", icon: "again", group: EDIT, keys: "F4" },
  zoom: { title: "התקרב לפריט המסומן", about: "הפריט ממלא את המסך, ושוב כדי לחזור", icon: "zoom", group: EDIT, keys: "Alt+Z" },

  select: { title: "בחירה והזזה", about: "מחזיקים את המקש, מזיזים, ועוזבים: העט חוזר", icon: "cursor", group: PENS, keys: "V" },
  pen: { title: "עט", icon: "pen", group: PENS, keys: "P" },
  marker: { title: "מרקר", about: "כשמחזיקים את המקש, רק עד שעוזבים", icon: "marker", group: PENS, keys: "U" },
  eraser: { title: "מחק", about: "גומי. מחזיקים את המקש, מוחקים, ועוזבים: העט חוזר", icon: "eraser", group: PENS, keys: "E" },
  clearInk: { title: "מחק את כתב היד", about: "כל מה שצויר ביד בעמוד, או רק על הפריטים המסומנים. משוואות, פסקאות, תמונות וגרפים נשארים", icon: "eraser", group: PENS, keys: "Alt+6" },
  student: { title: "עט לתלמיד", about: "התלמיד מקבל שליטה ב-Zoom, כותב בצבע משלו ומוחק רק את מה שכתב. שאר הלוח נעול", icon: "user", group: PENS, keys: "Alt+7" },
  laser: { title: "מצביע לייזר", about: "כשמחזיקים את המקש, רק עד שעוזבים", icon: "laser", group: PENS, keys: "K" },
  temp: { title: "סימון זמני", about: "מסמנים על הלוח תוך כדי הסבר, והכול נעלם עם Esc או עם כלי אחר. לא נשמר ולא נכנס ל-PDF", icon: "marker", group: PENS, keys: "W" },
  wheel: { title: "גלגל כלים ליד העכבר", about: "מחזיקים את המקש, מזיזים לכיוון הכלי ועוזבים. גם לחיצה ימנית כשעט ביד", icon: "shapes", group: PENS, keys: "Q" },
  fill: { title: "מילוי שטח", about: "לחיצה בתוך שטח שסגור בין קווים צובעת אותו או מקווקוות אותו", icon: "bucket", group: DRAW, keys: "B" },
  trim: { title: "קיצוץ והארכה של קו", about: "מוריד את מה שיוצא מעבר לחיתוך, או מותח קו עד הקו הבא. Shift מחליף ביניהם", icon: "scissors", group: DRAW, keys: "C" },
  dimension: { title: "קו מידה", about: "חץ עם שני ראשים ליד צלע או בין שתי נקודות, עם מספר או אות", icon: "dimension", group: DRAW, keys: "N" },
  angle: { title: "זווית בין שני קווים", about: "לחיצה בתוך הזווית מציירת קשת עם האות הבאה, α או β. 90 נעשה ריבוע. עובד גם כשרק ההמשכים נפגשים", icon: "angle", group: DRAW, keys: "Z" },
  circle3: { title: "מעגל דרך שלוש נקודות", about: "שלוש לחיצות, למשל על קודקודים, והמעגל עובר בהן בדיוק", icon: "circle", group: DRAW },
  sector: { title: "גזרה במעגל", about: "שתי לחיצות על מעגל: השטח שביניהן נצבע, עם הזווית והרדיוס. גם מקטע, ואורך הקשת והשטח נכתבים בלחיצה", icon: "sector", group: DRAW },

  rectangle: { title: "מלבן", about: "עם Shift: ריבוע", icon: "rect", group: DRAW, keys: "R" },
  ellipse: { title: "אליפסה", about: "עם Shift: עיגול", icon: "ellipse", group: DRAW, keys: "O" },
  diamond: { title: "מעוין", icon: "diamond", group: DRAW, keys: "D" },
  arrow: { title: "חץ", about: "גרירה לחץ ישר, לחיצות לחץ עם פינות", icon: "arrow", group: DRAW, keys: "A" },
  line: { title: "קו", about: "גרירה לקו ישר, לחיצות לקו שבור", icon: "line", group: DRAW, keys: "L" },
  text: { title: "טקסט חופשי", icon: "text", group: DRAW, keys: "T" },
  image: { title: "תמונה מהמחשב", icon: "image", group: DRAW },
  hand: { title: "הזזת הלוח", about: "גוררים את הלוח עצמו. גם Space וגרירה", icon: "hand", group: DRAW, keys: "H" },

  present: { title: "לוח נקי בלי סרגלים", about: "בתוך החלון, ושוב כדי להחזיר הכול", icon: "present", group: VIEW, keys: "Alt+C" },
  fullscreen: { title: "הצג במסך מלא", about: "מצב הצגה לשיתוף מסך", icon: "present", group: VIEW },
  knowledge: { title: "פאנל הידע", about: "פותח או סוגר את הנוסחאות והשיטות", icon: "book", group: VIEW },
  theme: { title: "החלף בין כהה לבהיר", about: "צבעי הלוח, מצב לילה", icon: "moon", group: VIEW },

  search: { title: "חיפוש בכל האתר", icon: "search", group: MORE, keys: "Ctrl+K", quiet: true },
  tools: { title: "תפריט הכלים, עם חיפוש", icon: "tools", group: MORE, keys: "Alt+K", quiet: true },
  help: { title: "קיצורי מקלדת", about: "רשימת הקיצורים", icon: "keyboard", group: MORE, keys: "?" },
  settings: { title: "הגדרות", about: "גדלים, צבעים, קיצורים, PDF וגיבוי", icon: "settings", group: MORE },
  pdf: { title: "הורד PDF", about: "כל העמודים, לשליחה לתלמיד או להדפסה", icon: "download", group: MORE },
  word: { title: "הורד כקובץ Word", about: "הטקסט והמשוואות של כל העמודים", icon: "file", group: MORE },
  latex: { title: "הורד כקובץ LaTeX", about: "קובץ ZIP שנפתח ב-Overleaf: הטקסט והמשוואות של כל העמודים כטקסט, והציורים והגרפים כתמונות. כתב יד לא נכנס", icon: "function", group: MORE },
  copyText: { title: "העתק ל-WhatsApp", about: "הפריטים המסומנים, או כל העמוד, כטקסט קריא: x² - 5x + 6 = 0", icon: "copy", group: MORE },
  copyPicture: { title: "העתק כתמונה", about: "הפריטים המסומנים, או כל העמוד, כולל ציורים וגרפים, כמו שהם נראים על הלוח", icon: "image", group: MORE },
  exportPicture: { title: "הורד כתמונה", about: "קובץ PNG או SVG של העמוד, או של הפריטים המסומנים", icon: "download", group: MORE },
  template: { title: "שמור כתבנית", about: "עותק של השיעור לשימוש חוזר", icon: "star", group: MORE },
};

const toolIds = (Object.keys(TOOLS) as ToolId[]).filter((id) => id !== "graph"); // the graph is an action of its own
export const ACTION_IDS: ActionId[] = [...(Object.keys(ACTIONS) as BoardAction[]), ...toolIds.map((id): ActionId => `tool:${id}`)];
export const TOOL_GROUP = "כלים";

const toolOf = (id: ActionId) => (id.startsWith("tool:") ? (id.slice(5) as ToolId) : null);
export function actionInfo(id: ActionId): ActionInfo {
  const tool = toolOf(id);
  if (!tool) return ACTIONS[id as BoardAction];
  const { title, description, icon, shortcut } = TOOLS[tool]!;
  return { title, about: description, icon, group: TOOL_GROUP, keys: shortcut };
}

type Custom = Record<string, string>;
export const defaultKeys = (id: ActionId): string => actionInfo(id).keys ?? "";
/** The keys of an action as they are now. "" when it has none, also when the teacher had already given them to something else before this action was added. */
export const keysOf = (id: ActionId, custom: Custom = loadSetting("shortcuts")): string => {
  if (typeof custom[id] === "string") return custom[id];
  const keys = defaultKeys(id);
  return keys && Object.values(custom).includes(keys) ? "" : keys;
};
/** "משוואה (M)", for the hint of a button. */
export const withKeys = (title: string, id: ActionId): string => {
  const keys = keysOf(id);
  return keys ? `${title} (${keys})` : title;
};

// ---------- reading a key ----------

type Pressed = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">;
const SIGNS: Record<string, string> = { Equal: "=", Minus: "-", Comma: ",", Period: ".", Slash: "/", Backslash: "\\", Semicolon: ";", Quote: "'", BracketLeft: "[", BracketRight: "]", Backquote: "`" };
/** Only with Ctrl or Alt: an arrow alone moves what is selected. */
const ARROWS: Record<string, string> = { ArrowUp: "↑", ArrowDown: "↓" };
const NAMED = /^(?:F\d{1,2}|PageUp|PageDown|Home|End|Insert)$/;

/**
 * "Alt+Shift+T", or null for a key that can't be a shortcut. By the place of the key and not by its letter,
 * so it's the same with a Hebrew keyboard.
 */
export function comboOf(e: Pressed): string | null {
  const ctrl = e.ctrlKey || e.metaKey;
  if (e.key === "?" && !ctrl && !e.altKey) return "?";
  const key = /^Key([A-Z])$/.exec(e.code)?.[1] ?? /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1] ?? SIGNS[e.code] ?? (ctrl || e.altKey ? ARROWS[e.code] : undefined) ?? (NAMED.test(e.code) ? e.code : e.key === "=" ? "=" : null);
  return key && `${ctrl ? "Ctrl+" : ""}${e.altKey ? "Alt+" : ""}${e.shiftKey ? "Shift+" : ""}${key}`;
}

/** These work with Shift too, as they always did. */
const LOOSE = new Set<ActionId>(["equation", "equationWord", "paragraph", "graph", "graph3", "marker"]);

/** What the pressed keys do. */
export function actionOf(e: Pressed, custom: Custom = loadSetting("shortcuts")): ActionId | null {
  const combo = comboOf(e);
  if (!combo) return null;
  const find = (keys: string) => ACTION_IDS.find((id) => keysOf(id, custom) === keys) ?? null;
  const exact = find(combo);
  if (exact || !combo.includes("Shift+")) return exact;
  const loose = find(combo.replace("Shift+", ""));
  return loose && LOOSE.has(loose) ? loose : null;
}

/** Keys of the canvas itself for the pens. When the teacher gives a pen other keys, the old ones have to stop working. */
const CANVAS: BoardAction[] = ["select", "pen", "eraser", "laser", "rectangle", "ellipse", "diamond", "arrow", "line", "text", "hand"];
export const isCanvasKey = (id: ActionId, custom: Custom = loadSetting("shortcuts")) => CANVAS.includes(id as BoardAction) && keysOf(id, custom) === defaultKeys(id);
export const isRetired = (e: Pressed, custom: Custom = loadSetting("shortcuts")) => {
  const combo = comboOf(e);
  return CANVAS.some((id) => defaultKeys(id) === combo && keysOf(id, custom) !== combo);
};

// ---------- changing ----------

/** Copying, undo and the tabs of the browser: taking these would hurt. */
const TAKEN = new Set(["C", "X", "V", "Z", "Y", "A", "T", "N", "W", "R", "Shift+Z", "Shift+T", "Shift+N", "Shift+W", "Shift+V"].map((x) => `Ctrl+${x}`));
const DRAWING: Record<string, string> = {
  F: "מסגרת", I: "דגימת צבע",
  "Ctrl+D": "שכפול", "Ctrl+G": "קיבוץ", "Ctrl+S": "שמירה", "Ctrl+B": "מודגש", "Ctrl+F": "חיפוש בלוח", "Alt+S": "הצמדה לפריטים", "Alt+D": "שורת הכתובת", "Alt+F": "תפריט הדפדפן", "Alt+E": "תפריט הדפדפן",
  ...Object.fromEntries("1234567890".split("").map((d) => [d, "כלי ציור"])),
};

export type KeyProblem =
  /** It can't be used at all. */
  | { kind: "taken" }
  /** Another action has it, and will lose it. */
  | { kind: "used"; by: ActionId }
  /** The board or the browser does something else with it, and will stop. */
  | { kind: "covers"; what: string };

export function problemWith(id: ActionId, keys: string, custom: Custom = loadSetting("shortcuts")): KeyProblem | null {
  if (TAKEN.has(keys)) return { kind: "taken" };
  const by = ACTION_IDS.find((other) => other !== id && keysOf(other, custom) === keys);
  if (by) return { kind: "used", by };
  return DRAWING[keys] ? { kind: "covers", what: DRAWING[keys] } : null;
}

/** The new list. An action that had these keys is left without any, and a value that is the default isn't kept. */
export function withKeysOf(id: ActionId, keys: string, custom: Custom): Custom {
  const next = { ...custom };
  const set = (x: ActionId, value: string) => {
    if (value === defaultKeys(x)) delete next[x];
    else next[x] = value;
  };
  if (keys) for (const other of ACTION_IDS) if (other !== id && keysOf(other, custom) === keys) set(other, "");
  set(id, keys);
  return next;
}
export const setKeys = (id: ActionId, keys: string) => saveSetting("shortcuts", withKeysOf(id, keys, loadSetting("shortcuts")));
