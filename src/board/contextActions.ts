import { casesOf } from "../cases/cases";
import { hasSigns } from "../study/signs";
import { canJoin } from "./caseActions";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { axesUnder } from "./axesEquation";
import { hasForces } from "../forces/forceActions";
import { GEOMETRY } from "../draw/geometry";
import { isFlat } from "../draw/inside";
import { fromDrawing, isWorth } from "../geo/fromDrawing";
import { buildDynamic } from "../geo/templates";
import { hasParameter } from "../graph/family";
import { graphExpressions } from "../graph/fromLatex";
import { graphFor } from "../graph/followActions";
import { engineOf, getFrozenGraph, getGraphData, thawGraph } from "../graph/graphs";
import { rowsIn } from "../linalg/rowOps";
import { holdsMatrix } from "../linalg/input";
import { getMathData, type EquationValue } from "../math/insertEquation";
import { colorable } from "../math/colorable";
import { breaksOf, rowsOf, withoutColors } from "../math/parts";
import { canOperate } from "../both/operate";
import { bringBack, unknownOf } from "../part/name";
import { hasParts } from "../part/work";
import { withDecimals } from "../calc/decimals";
import { functionIn } from "../graph/small";
import { quantityIn } from "../units/convert";
import { canSubstitute } from "../substitute/substitute";
import { readAll } from "../numberline/ranges";
import { selectedFigure } from "../probability/materialize";
import type { ToolId } from "../profiles/profiles";
import { ofLines } from "../sim/circles/circlesSim";
import { getSimData } from "../sim/simElement";
import { linesTex } from "../sim/reflect";
import { flushSims } from "../sim/store";
import { loadSetting } from "../settings";
import { solverFor } from "../steps/read";
import { canCheckUnits } from "../units/check";
import { downloadDocx } from "../word/clipboard";
import { textsOf } from "../word/fromBoard";
import type { BoardActions, FigureSource } from "./boardActions";
import { visibleAxes } from "./axesActions";
import { isEditable } from "./boardItems";
import { isBrace } from "./braceActions";
import { inkOn, releaseInk } from "./inkActions";
import type { ContextAction } from "./ContextBar";
import { givenAbove, solutionLines } from "./lineActions";
import { currentSource } from "./oldTools";
import { getPhotoData, setPhotoColors } from "./photoActions";
import { withKeys } from "./keys";
import { drawingOf, hasCorners, isDrawing, shapesOf } from "./labelActions";
import { gotoOf } from "./links";
import { canTurn } from "./turnActions";
import { isLong } from "./systemActions";
import { holdsIntegral } from "../substitute/integral";
import { holdsLimit } from "../steps/hopital";
import { hasQuantifier } from "../negate/claim";
import { canSplit } from "../substitute/fractions";
import { nextStage } from "./coverActions";
import { branchOf, cellOf, chainOf, outcomeOf } from "./PickTool";
import { stagesOf } from "../probability/reverse";
import { arrowsIn, isArrow } from "./vectorActions";
import { hasPanel } from "./ToolHost";

/** What the board does when an action is chosen. */
interface Handlers {
  edit: (el: ExcalidrawImageElement) => void;
  /** Another value in one part of the line itself. */
  fix: (el: ExcalidrawElement) => void;
  nextLine: (initial: Partial<EquationValue>) => void;
  /** A line with the numbers of the sliders of this graph. null: it stays with the numbers that it has. */
  follow: (el: ExcalidrawImageElement, graph: string | null) => void;
  save: (el: ExcalidrawElement) => void;
  copyText: () => void;
  copyPicture: () => void;
  graph: (latex: string) => void;
  tool: (id: ToolId) => void;
  simulation: BoardActions["simulation"];
  circles: (photo: ExcalidrawElement) => void;
  editFigure: (groupId: string, source: FigureSource) => void;
  /** Lines and angles inside a body. */
  inside: (groupId: string) => void;
  editGraph: (id: string) => void;
  /** Writes the functions of a graph on the board. */
  graphRows: (id: string) => void;
  /** Equations that come out of an item. */
  lines: (latex: string[]) => void;
  graphPoints: (id: string) => void;
  graphTangent: (id: string) => void;
  /** Areas that are put on a graph by a click. */
  graphArea: (id: string) => void;
  graphWhere: (id: string) => void;
  /** A calculation from the branches of a tree, or from the cells of a two-way table. */
  branches: (groupId: string) => void;
  /** The same tree beside it, with this stage at the start. */
  reverse: (groupId: string, first: number) => void;
  cases: (el: ExcalidrawImageElement) => void;
  unite: (el: ExcalidrawElement) => void;
  signs: (el: ExcalidrawImageElement, full: boolean) => void;
  editSim: (el: ExcalidrawElement) => void;
  colour: (el: ExcalidrawElement) => void;
  /** Connects parts of the equation to places of a drawing. */
  bond: (el: ExcalidrawElement) => void;
  /** A marker on words of the paragraphs. */
  words: () => void;
  /** Puts a number in a letter of the equation. */
  substitute: (el: ExcalidrawElement) => void;
  /** Puts every solution of an answer in the equation it came from. */
  check: (el: ExcalidrawImageElement) => void;
  /** The decimal value beside an exact one, or without it. */
  decimals: (el: ExcalidrawImageElement) => void;
  convert: (el: ExcalidrawElement) => void;
  /** A table of values of a function, and its points on the axes or on a graph. */
  values: (el: ExcalidrawElement) => void;
  tablePoints: (groupId: string, latex: string, to: "axes" | "graph") => void;
  /** The same operation on both sides. */
  operate: (el: ExcalidrawElement) => void;
  /** An operation on the rows of a matrix. */
  rows: (el: ExcalidrawElement) => void;
  /** A substitution in an integral. */
  change: (el: ExcalidrawElement) => void;
  /** Integration by parts. */
  parts: (el: ExcalidrawElement) => void;
  fractions: (el: ExcalidrawElement) => void;
  /** L'Hôpital's rule in the next line, or the reason why it doesn't fit. */
  hopital: (el: ExcalidrawImageElement) => void;
  /** The negation of a claim with quantifiers. */
  negate: (el: ExcalidrawImageElement) => void;
  /** A table of values that come closer to the point of a limit. */
  approach: (el: ExcalidrawImageElement) => void;
  equation: (el: ExcalidrawElement) => void;
  /** Two rows, or one again. */
  breakLine: (el: ExcalidrawImageElement) => void;
  /** The rows of a system become equations. */
  split: (el: ExcalidrawImageElement) => void;
  /** Takes away what is drawn on the item. */
  wipe: () => void;
  /** The components of an arrow. */
  components: (el: ExcalidrawElement) => void;
  /** The sum of arrows. */
  resultant: (arrows: ExcalidrawElement[]) => void;
  /** ΣF on each axis. */
  forces: (arrows: ExcalidrawElement[]) => void;
  /** Names and sizes on shapes. */
  labels: (ids: string[]) => void;
  turn: () => void;
  /** A line of the same length, parallel to this one. */
  parallel: (id: string) => void;
  /** Works on one part of the equation. */
  part: (el: ExcalidrawElement) => void;
  /** The next line, with the old letter in the place of a new one. */
  back: (el: ExcalidrawImageElement, next: string) => void;
  /** Gives the equation the next number, or takes it away. */
  number: (el: ExcalidrawImageElement) => void;
  /** A frame around a final answer, or without it. */
  frame: (el: ExcalidrawImageElement) => void;
  /** The text beside a brace, or its other side. */
  brace: (el: ExcalidrawImageElement) => void;
  flip: (el: ExcalidrawImageElement) => void;
  /** Takes the style of the item, to give it to others. */
  style: (el: ExcalidrawElement) => void;
  /** The item fills the screen, and the next click goes back. */
  zoom: (el: ExcalidrawElement) => void;
  /** A click on the item leads to another page, or to an item in it. */
  link: (el: ExcalidrawElement) => void;
  /** The item stays on the screen in a small window, or doesn't any more. */
  pin: () => void;
  pinned: boolean;
  /** The lesson is in physics, so a formula has units. */
  physics: boolean;
  /** The board is close to an item now. */
  close: boolean;
}

const canGraph = (latex: string) => {
  try {
    return graphExpressions(latex).length > 0;
  } catch {
    return false;
  }
};

const onLine = (latex: string) => {
  try {
    return readAll([latex]).rows.length > 0;
  } catch {
    return false;
  }
};

/** For several arrows that are selected together. */
export const arrowActions = (arrows: ExcalidrawElement[], on: Pick<Handlers, "resultant" | "forces">): ContextAction[] => [
  { id: "resultant", label: "שקול", icon: "plus", title: "סכום החצים. כשהגודל והזווית של כולם ידועים, גם הדרך נכתבת מתחת", onSelect: () => on.resultant(arrows) },
  { id: "forces", label: "משוואות כוחות", icon: "both", title: "ΣFx ו-ΣFy לפי השמות והזוויות שנכתבו ב'רכיבים'. בכל ציר בוחרים שיווי משקל או תאוצה", onSelect: () => on.forces(arrows) },
];

/** For shapes that were drawn, one or several that are selected together. */
export function dynamicActions(api: ExcalidrawImperativeAPI, items: readonly ExcalidrawElement[], simulation: Handlers["simulation"]): ContextAction[] {
  const shapes = shapesOf(api.getSceneElements(), items);
  return isWorth(shapes) ? [{ id: "dynamic", label: "פתח כדינמי", icon: "play", title: "מוסיף ליד הציור עותק שאפשר לגרור את הקודקודים שלו. האותיות, הגבהים, התיכונים וחוצי הזווית עוברים", onSelect: () => simulation("geo", { doc: JSON.stringify(fromDrawing(shapes)) }) }] : [];
}

/** For drawings of any kind, except a straight line. */
export function circleActions(api: ExcalidrawImperativeAPI, items: readonly ExcalidrawElement[], simulation: Handlers["simulation"]): ContextAction[] {
  const scene = api.getSceneElements();
  return items.some((el) => isDrawing(scene, el) && (!("points" in el) || el.points.length > 2)) ? [{ id: "circles", label: "פרק לעיגולים", icon: "circle", title: "מוסיף הדמיה שבה הציור הוא טור פורייה: סכום של עיגולים שמסתובבים", onSelect: () => simulation("circles", ofLines(drawingOf(scene, items))) }] : [];
}

/** Whether one item has buttons: an item of ours, a shape that gets names, or a drawing on empty axes. */
export const hasActions = (api: ExcalidrawImperativeAPI, el: ExcalidrawElement) => Boolean(el.customData || hasCorners(api.getSceneElements(), el) || axesUnder(api, el) || isDrawing(api.getSceneElements(), el));

/** A mirror and a quarter of a turn, for what was drawn by hand. */
export const turnAction = (items: readonly ExcalidrawElement[], onSelect: () => void): ContextAction[] =>
  canTurn(items) ? [{ id: "turn", label: "שיקוף וסיבוב", icon: "again", title: "שיקוף בקו שעל הלוח, למשל בציר y, או סיבוב של 90° סביב נקודה", onSelect }] : [];

/** Floating actions for the selected item. Every one of them can also be seen from close. */
export function contextActions(api: ExcalidrawImperativeAPI, el: ExcalidrawElement, on: Handlers): ContextAction[] {
  const zoom: ContextAction = { id: "zoom", label: on.close ? "חזור לתצוגה הקודמת" : "התקרב", icon: "zoom", small: isEditable(el), title: withKeys(on.close ? "חזור לתצוגה הקודמת" : "הפריט ממלא את המסך, ואפשר להמשיך לכתוב. לחיצה נוספת או Esc מחזירים", "zoom"), onSelect: () => on.zoom(el) };
  const style: ContextAction[] = isEditable(el) || isBrace(el) ? [{ id: "style", label: "העתק עיצוב", icon: "brush", small: isEditable(el), title: withKeys("העתק עיצוב: גודל, צבע ומסגרת לפריטים אחרים", "style"), onSelect: () => on.style(el) }] : [];
  const link: ContextAction = { id: "link", label: gotoOf(el) ? "ערוך קישור" : "קישור", icon: "link", small: isEditable(el), title: withKeys(gotoOf(el) ? "לאן הקישור מוביל, או הסרה שלו" : "קישור לעמוד אחר, או לפריט מסוים בו", "link"), onSelect: () => on.link(el) };
  const ink: ContextAction[] = inkOn(api, el) ? [{ id: "ink", label: "נתק את הכתב", icon: "unlink", small: isEditable(el), title: "מה שצויר על הפריט נשאר במקום, ולא זז איתו יותר", onSelect: () => releaseInk(api, el) }, { id: "wipe", label: "מחק את הכתב", icon: "eraser", small: isEditable(el), title: withKeys("מוחק את מה שצויר על הפריט, והפריט עצמו נשאר", "clearInk"), onSelect: on.wipe }] : [];
  const selected = api.getSceneElements().filter((x) => api.getAppState().selectedElementIds[x.id]);
  const shapes = isEditable(el) ? [] : selected.filter((x) => hasCorners(api.getSceneElements(), x)).map((x) => x.id);
  const labels: ContextAction[] = shapes.length ? [{ id: "labels", label: "שמות וקווי עזר", icon: "text", title: "אותיות, אורכים וזוויות, גובה, תיכון, חוצה זווית ואלכסון, וסימונים של שוויון והקבלה", onSelect: () => on.labels(shapes) }] : [];
  const [line] = shapes.length === 1 ? selected.filter((x) => x.id === shapes[0] && "points" in x && x.points.length === 2) : [];
  const parallel: ContextAction[] = line ? [{ id: "parallel", label: "קו מקביל", icon: "parallel", title: "קו באותו אורך שמקביל לקו המסומן. זז עם העכבר עד הלחיצה", onSelect: () => on.parallel(line.id) }] : [];
  // the item with its forces are one group
  const forces: ContextAction[] = hasForces(selected) ? [{ id: "forces", label: "ערוך כוחות", icon: "arrow", title: "כיוון, אורך, רכיבים ומשוואות הכוחות", onSelect: () => on.tool("forces") }] : [];
  // forces on a photo are one group with it, and only the photo is what is selected
  const arrows = isEditable(el) ? [] : selected.filter(isArrow);
  const components: ContextAction[] = arrowsIn(arrows) ? arrowActions(arrows, on) : arrows.length ? [{ id: "components", label: "רכיבים", icon: "ruler", title: "גודל וזווית לחץ, והרכיבים שלו על הצירים. עובד גם על צירים מוטים", onSelect: () => on.components(arrows[0]) }] : [];
  const drawn: ContextAction[] = axesUnder(api, el) ? [{ id: "axes-equation", label: "משוואה מהציור", icon: "function", title: "מזהה ישר, מעגל או פרבולה, מיישר את הציור לנקודות עגולות וכותב ליד הצירים את המשוואה, מכוסה", onSelect: () => on.equation(el) }] : [];
  return [...actionsOf(api, el, on), ...drawn, ...components, ...forces, ...labels, ...parallel, ...turnAction(selected, on.turn), ...(isEditable(el) ? [] : [...dynamicActions(api, selected, on.simulation), ...(getPhotoData(el) ? [] : circleActions(api, selected, on.simulation))]), ...style, link, ...ink, zoom];
}

function actionsOf(api: ExcalidrawImperativeAPI, el: ExcalidrawElement, on: Handlers): ContextAction[] {
  if (isEditable(el)) {
    const actions: ContextAction[] = [
      { id: "edit", label: "ערוך", icon: "edit", title: "עריכה (Enter או לחיצה כפולה)", onSelect: () => on.edit(el) },
    ];
    const parts = colorable(el) !== null;
    if (parts) actions.push({ id: "fix", label: "תקן חלק", icon: "edit", title: "מספר, אות או סימן אחר בתוך השורה עצמה, בלי שורה חדשה. גם Alt ולחיצה עליו", onSelect: () => on.fix(el) });
    const math = getMathData(el);
    if (math) {
      const { fontSize, color } = math;
      const latex = withoutColors(math.latex);
      if (canGraph(latex)) actions.push({ id: "graph", label: "הצג בגרף", icon: "graph", title: "מוסיף לגרף שעל המסך, או פותח גרף חדש", onSelect: () => on.graph(latex) });
      const slider = math.graph ? null : graphFor(api, latex);
      if (math.graph || slider) actions.push({ id: "follow", label: slider ? "חבר למחוון" : "נתק מהמחוון", icon: slider ? "link" : "unlink", title: slider ? "כותב מתחת את השורה עם המספרים של המחוונים בגרף, והם משתנים כשהמחוון זז" : "השורה נשארת עם המספרים שיש בה עכשיו", onSelect: () => on.follow(el, slider) });
      if (hasParameter(latex)) actions.push({ id: "family", label: "משפחת פונקציות", icon: "graph", title: "הגרפים של כמה ערכים של הפרמטר יחד, או גרף אחד שזז עם מחוון", onSelect: () => on.tool("family") });
      const solver = solverFor(latex);
      // a matrix has its own button
      if (solver && solver !== "rowreduce") actions.push({ id: "solve", label: "פתור בצעדים", icon: "list", title: "פותח את הכלי שפותר את התרגיל שלב אחרי שלב", onSelect: () => on.tool(solver) });
      if (on.physics && canCheckUnits(latex)) actions.push({ id: "units", label: "בדוק יחידות", icon: "ruler", title: "היחידה של כל אות, והאם שני הצדדים נמדדים באותו דבר", onSelect: () => on.tool("units") });
      if (canSubstitute(latex)) actions.push({ id: "substitute", label: "הצב", icon: "solve", title: "מציב מספר במקום אות, והחישוב נכתב בשורה מתחת", onSelect: () => on.substitute(el) });
      if (solutionLines(api, el)) actions.push({ id: "check", label: "בדוק פתרונות", icon: "check", title: "מציב כל פתרון במשוואה הראשונה שמעליו, וכותב אם הוא מתאים או נפסל", onSelect: () => on.check(el) });
      const decimals = withDecimals(latex, loadSetting("decimals"));
      if (decimals) actions.push({ id: "decimals", label: decimals.on ? "ערך עשרוני" : "הסר ערך עשרוני", icon: "approx", title: decimals.on ? "מוסיף ≈ עם הערך באותה שורה. כמה ספרות, בהגדרות" : "מוריד את הערך העשרוני מהשורה", onSelect: () => on.decimals(el) });
      if (functionIn(latex)) actions.push({ id: "values", label: "טבלת ערכים", icon: "table", title: "טבלה עם ערכי x שבוחרים, מלאה או ריקה. את הנקודות אפשר לסמן על צירים או בגרף", onSelect: () => on.values(el) });
      if (quantityIn(latex, on.physics)) actions.push({ id: "convert", label: "המר יחידות", icon: "swap", title: "למשל מ-km/h ל-m/s, עם השברים שמצטמצמים", onSelect: () => on.convert(el) });
      if (canOperate(latex)) actions.push({ id: "operate", label: "פעולה על האגפים", icon: "both", title: "כותבים ‎+3 או ‎:2, והשורה הבאה מחושבת ונכתבת מתחת", onSelect: () => on.operate(el) });
      if (!el.angle && hasParts(latex)) actions.push({ id: "part", label: "פעולה על חלק", icon: "function", title: withKeys("לוחצים על חלק אחד, למשל סוגריים או מונה, ורק הוא משתנה בשורה הבאה", "part"), onSelect: () => on.part(el) });
      const given = givenAbove(api, el.id);
      const back = given && bringBack(latex, given);
      if (back) actions.push({ id: "back", label: `החזר את ${unknownOf(given.as)}`, icon: "undo", title: "כותב בשורה מתחת את הביטוי שהאות החליפה, לפי השורה שלמעלה", onSelect: () => on.back(el, back) });
      if (/[<>]|\\(?:le|ge|ne)/.test(latex) && onLine(latex)) actions.push({ id: "line", label: "על ציר", icon: "bars", title: "מצייר את התחום על ציר מספרים", onSelect: () => on.tool("numberline") });
      if (rowsIn(latex)) actions.push({ id: "rows", label: "פעולת שורה", icon: "matrix", title: "כותבים R2-3R1, והמטריצה הבאה מחושבת ונכתבת לידה", onSelect: () => on.rows(el) });
      if (holdsIntegral(latex)) actions.push({ id: "change", label: "הצבה באינטגרל", icon: "swap", title: "כותבים u=x^2+1, ומתחת נכתבים du, האינטגרל החדש והגבולות החדשים", onSelect: () => on.change(el) }, { id: "parts", label: "בחלקים", icon: "columns", title: "בוחרים את u, ומתחת נכתבים u, v' והאינטגרל החדש", onSelect: () => on.parts(el) });
      if (canSplit(latex, math.split)) actions.push({ id: "fractions", label: "שברים חלקיים", icon: "list", title: "פירוק המכנה, הצורה עם A ו-B והקבועים, שורה בכל לחיצה או הכול יחד", onSelect: () => on.fractions(el) });
      if (holdsLimit(latex)) actions.push({ id: "hopital", label: "לופיטל", icon: "function", title: "בודק שזה 0/0 או ∞/∞, וכותב מתחת את מנת הנגזרות", onSelect: () => on.hopital(el) }, { id: "approach", label: "טבלה לגבול", icon: "table", title: "ערכי x שמתקרבים לנקודה משני הצדדים. כל ערך של הפונקציה מכוסה עד שלוחצים עליו", onSelect: () => on.approach(el) }, { id: "epsilon", label: "לפי ההגדרה", icon: "check", title: "הוכחה עם ε ו-δ או N, או הפרכה, ושרטוט שמראה איך הם קשורים", onSelect: () => on.tool("epsilon") });
      if (hasQuantifier(latex)) actions.push({ id: "negate", label: "שלול", icon: "swap", title: "כותב מתחת את השלילה: שורה לכל כמת שמתהפך, ואז הטענה שבסוף. המשפט במילים מכוסה עד שלוחצים", onSelect: () => on.negate(el) });
      if (holdsMatrix(latex)) actions.push({ id: "reduce", label: "פתח בדירוג", icon: "matrix", title: "דירוג, פתרון המערכת וחקירת פרמטר, צעד אחר צעד", onSelect: () => on.tool("rowreduce") });
      if (math.broken || (isLong(el) && breaksOf(latex).length)) actions.push({ id: "break", label: math.broken ? "חבר לשורה אחת" : "שבור שורה", icon: "nextLine", title: math.broken ? "המשוואה חוזרת לשורה אחת" : "המשוואה נכתבת בשתי שורות, וההמשך מיושר מתחת. היא נשארת משוואה אחת", onSelect: () => on.breakLine(el) });
      if (rowsOf(latex)) actions.push({ id: "split", label: "פרק לשורות", icon: "list", title: "כל שורה במערכת נעשית משוואה נפרדת", onSelect: () => on.split(el) });
      if (!el.angle && casesOf(latex)) actions.push({ id: "cases", label: "פצל למקרים", icon: "columns", title: "כל מקרה בטור משלו מתחת למשוואה, למשל ‎x - 2 = 0 ליד ‎x + 3 = 0", onSelect: () => on.cases(el) });
      if (canJoin(api, el)) actions.push({ id: "unite", label: "אחד את המקרים", icon: "both", title: "השורות האחרונות של כל הטורים נכתבות יחד: ‎x = 4 או ‎x = -2. תשובה שלא מתאימה לתנאי של המקרה שלה נופלת", onSelect: () => on.unite(el) });
      if (hasSigns(latex))
        actions.push(
          { id: "signs", label: "טבלת סימנים", icon: "table", title: "הנקודות, הסימנים והחיצים, כטבלה מתחת לשורה", onSelect: () => on.signs(el, true) },
          { id: "signsEmpty", label: "טבלה ריקה", icon: "table", title: "אותה טבלה רק עם הנקודות. את הסימנים ממלאים עם התלמיד", onSelect: () => on.signs(el, false) },
        );
      actions.push({
        id: "next",
        label: "שורה הבאה",
        icon: "nextLine",
        title: "פותח את אותו ביטוי כשורה חדשה מתחת",
        onSelect: () => on.nextLine({ latex, fontSize, color }),
      });
    }
    if (math)
      actions.push({ id: "number", label: math.number ? `הסר (${math.number})` : "מספר", icon: "hash", title: math.number ? "מוריד את המספר מהמשוואה" : "נותן למשוואה מספר, וכשכותבים אותו בפסקה, למשל (1), הוא קישור אליה", onSelect: () => on.number(el) });
    if (math) actions.push({ id: "frame", label: math.frame ? "הסר מסגרת" : "מסגרת", icon: "frame", title: math.frame ? "מוריד את המסגרת" : withKeys("מסגרת לתשובה הסופית. הסגנון נבחר בהגדרות", "frame"), onSelect: () => on.frame(el) });
    if (parts)
      actions.push({ id: "colour", label: "צבע חלקים", icon: "marker", title: "לחיצה על איבר צובעת אותו, ואפשר להוסיף חץ עם הסבר", onSelect: () => on.colour(el) }, { id: "bond", label: "קשר לציור", icon: "bond", title: "מחברים איבר לצלע, לקודקוד או לזווית. אחר כך לחיצה על אחד מהם מדגישה את שניהם באותו צבע", onSelect: () => on.bond(el) });
    if (!math && !el.angle) actions.push({ id: "words", label: "מרקר", icon: "marker", title: withKeys("נתון, מבקשים או חשוב: לוחצים על מילים, או גוררים עליהן", "words"), onSelect: on.words });
    actions.push({ id: "word", label: "Word", icon: "download", small: math !== null, title: "מוריד קובץ Word עם משוואות שאפשר לערוך. להעתקה רגילה: Ctrl+C כאן ו-Ctrl+V ב-Word", onSelect: () => downloadDocx(textsOf([el]), "משוואות") });
    actions.push({ id: "copyText", label: "העתק ל-WhatsApp", icon: "copy", small: math !== null, title: "מעתיק כטקסט שקוראים בכל מקום: x² - 5x + 6 = 0", onSelect: on.copyText });
    actions.push({ id: "copyPicture", label: "העתק כתמונה", icon: "image", small: math !== null, title: "מעתיק כמו שזה נראה על הלוח", onSelect: on.copyPicture });
    actions.push({ id: "save", label: "שמור לספרייה", icon: "star", small: math !== null, title: "שומר לשימוש בשיעורים אחרים", onSelect: () => on.save(el) });
    return actions;
  }
  if (isBrace(el))
    return [
      { id: "brace", label: "ערוך הסבר", icon: "edit", title: "עריכה (Enter או לחיצה כפולה)", onSelect: () => on.brace(el) },
      { id: "flip", label: "העבר לצד השני", icon: "swap", title: "הסוגר וההסבר עוברים לצד השני של המשוואות", onSelect: () => on.flip(el) },
    ];
  const figure = selectedFigure(api);
  const source = figure && currentSource(figure.data);
  if (figure && source?.tool === "values") {
    const latex = String(source.config.latex);
    const to = (id: "axes" | "graph", label: string, title: string): ContextAction => ({ id, label, icon: id, title, onSelect: () => on.tablePoints(figure.groupId, latex, id) });
    return [...(visibleAxes(api) ? [to("axes", "נקודות על הצירים", "מסמן את כל הנקודות של הטבלה על הצירים הריקים שעל המסך")] : []), to("graph", "נקודות בגרף", "מסמן את כל הנקודות של הטבלה בגרף שעל המסך, או בגרף חדש")];
  }
  if (figure && source && (source.tool === "prob" || source.tool === "wires" || hasPanel(source.tool))) {
    // the tool would show the answers of a tree that is still covered
    const covered = nextStage(figure.elements) !== undefined;
    const actions: ContextAction[] = covered ? [] : [{ id: "figure", label: "ערוך ציור", icon: "edit", title: "פותח את הכלי עם הנתונים של הציור הזה", onSelect: () => on.editFigure(figure.groupId, source) }];
    if (source.tool === "solids" && isFlat(String(source.config["solids.kind"]))) actions.push({ id: "inside", label: "קווים וזוויות בגוף", icon: "ruler", title: "אלכסונים, גבהים וזוויות עם פאה, בלחיצה על הקודקודים. עם מידות אפשר גם לגלות אורכים וזוויות", onSelect: () => on.inside(figure.groupId) });
    const stages = stagesOf(figure.elements.flatMap((el) => branchOf(el) ?? []));
    const open = stages.length > 0 && !covered;
    /** Red and then red again: only the number of the draw says which one. */
    const called = (labels: string[], s: number) => (stages.filter((x) => x.includes(labels[0])).length > 1 ? `שלב ${s + 1}` : labels[0]);
    if (open) actions.push(...stages.slice(1).map((labels, i): ContextAction => ({ id: `reverse${i}`, label: stages.length > 2 ? `הפוך: ${called(labels, i + 1)} קודם` : "הפוך את העץ", icon: "swap", title: `מצייר ליד העץ אותו עץ, אבל עם שלב ${i + 2} (${labels.join(" / ")}) בהתחלה. ההסתברויות מכוסות, ולחיצה חושפת שלב שלם`, onSelect: () => on.reverse(figure.groupId, i + 1) })));
    if (open) actions.push({ id: "branches", label: "חישוב מהענפים", icon: "plus", title: "לוחצים על ענפים בעץ, והמכפלה והסכום נכתבים מתחת. גם הסתברות מותנית", onSelect: () => on.branches(figure.groupId) });
    if (figure.elements.some(chainOf)) actions.push({ id: "branches", label: "מסלולים בעץ", icon: "plus", title: "לוחצים על סוף של מסלול בעץ, והמכפלה נכתבת מתחת. כל המסלולים לאותו משתנה הם הנגזרת", onSelect: () => on.branches(figure.groupId) });
    if (figure.elements.some(cellOf)) actions.push({ id: "branches", label: "חישוב מהתאים", icon: "plus", title: "לוחצים על תאים בטבלה, וההסתברות נכתבת מתחת. גם הסתברות מותנית", onSelect: () => on.branches(figure.groupId) });
    if (figure.elements.some(outcomeOf)) actions.push({ id: "branches", label: "חישוב מהלוח", icon: "plus", title: "לוחצים על משבצות או כותבים תנאי כמו הסכום 7, וההסתברות נכתבת מתחת. גם הסתברות מותנית", onSelect: () => on.branches(figure.groupId) });
    if (source.tool === "prob" && source.config["prob.tab"] === "venn") actions.push({ id: "branches", label: "חישוב מהאזורים", icon: "plus", title: "לוחצים על אזורים או כותבים ביטוי, והאזור נצבע וההסתברות נכתבת מתחת", onSelect: () => on.branches(figure.groupId) });
    const { config } = source;
    const template = source.tool === "geometry" ? GEOMETRY.find((g) => g.id === config["geometry.id"]) : undefined;
    if (template)
      actions.push({
        id: "dynamic",
        label: "פתח כדינמי",
        icon: "play",
        title: "מוסיף ליד הציור עותק שאפשר לגרור את הנקודות שלו",
        onSelect: () => on.simulation("geo", { doc: JSON.stringify(buildDynamic(template.id, String(config["geometry.letters"] ?? ""), template.letters)) }),
      });
    return actions;
  }
  const graph = getGraphData(el);
  if (graph && engineOf(graph) === "desmos")
    return [
      ...(graph.app === "graphing" ? [{ id: "functions", label: "ערוך פונקציות", icon: "edit" as const, title: "רשימת הפונקציות והמחוונים של הגרף, בעברית", onSelect: () => on.editGraph(el.id) }, { id: "points", label: "נקודות חשובות", icon: "pin" as const, title: "חיתוכים, קיצון ופיתול. הערכים מכוסים, ולחיצה מציגה נקודה בגרף", onSelect: () => on.graphPoints(el.id) }, { id: "tangent", label: "משיק ונורמל", icon: "function" as const, title: "לוחצים על נקודה בגרף והישר מופיע בה. את הנקודה אפשר לגרור", onSelect: () => on.graphTangent(el.id) }, { id: "area", label: "שטח", icon: "graph" as const, title: "לוחצים בין גרף לציר, או בין שני גרפים. האזור נצבע, והאינטגרל שלו נכתב בלוח", onSelect: () => on.graphArea(el.id) }, { id: "where", label: "אי־שוויון", icon: "graph" as const, title: "לוחצים על שני גרפים, או על גרף ועל ציר x. לחיצה מציגה איפה האחד מעל השני", onSelect: () => on.graphWhere(el.id) }] : []),
      { id: "to-board", label: "פונקציות ללוח", icon: "function", title: "כותב בלוח, כמשוואות, את הפונקציות שבגרף", onSelect: () => on.graphRows(el.id) },
    ];
  if (getFrozenGraph(el))
    return [{ id: "thaw", label: "חזור לגרף חי", icon: "graph", title: "מה שציירת נשאר בלוח, מתחת לגרף", onSelect: () => thawGraph(api, el) }];
  if (getSimData(el)?.sim === "numberline")
    return [{ id: "sim", label: "ערוך תחומים", icon: "edit", title: "פותח את הכלי עם התחומים האלה", onSelect: () => on.editSim(el) }];
  if (getSimData(el)?.sim === "reflect")
    return [{ id: "sim", label: "משיק ונורמל ללוח", icon: "function", title: "כותב בלוח את המשוואות של המשיק ושל הנורמל בנקודת הפגיעה", onSelect: () => {
      // what was dragged a moment ago isn't in the element yet
      flushSims();
      on.lines(linesTex(getSimData(api.getSceneElements().find((x) => x.id === el.id))!.state));
    } }];
  if (getSimData(el)?.state?.latex !== undefined)
    return [{ id: "sim", label: "החלף פונקציה", icon: "edit", title: "פונקציה אחרת או קטע אחר, באותה הדמיה", onSelect: () => on.editSim(el) }];
  const photo = getPhotoData(el);
  if (photo) {
    const toOriginal = photo.colors === "board";
    return [
      { id: "pin", label: on.pinned ? "הסר נעיצה" : "נעץ", icon: "pin", title: withKeys("השאלה נשארת על המסך בחלון קטן, גם כשגוללים את העמוד", "pin"), onSelect: on.pin },
      {
        id: "colors",
        icon: "image",
        label: toOriginal ? "הצג בצבעי המקור" : "התאם לרקע כהה",
        title: "ההבדל נראה רק בצבעים כהים",
        onSelect: () => void setPhotoColors(api, el as ExcalidrawElement as ExcalidrawImageElement, toOriginal ? "original" : "board"),
      },
      { id: "circles", label: "פרק לעיגולים", icon: "circle", title: "מוצא את הקו של התמונה, ומוסיף הדמיה שבה הוא סכום של עיגולים שמסתובבים", onSelect: () => on.circles(el) },
    ];
  }
  return [];
}
