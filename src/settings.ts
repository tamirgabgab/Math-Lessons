/** Per-browser preferences (localStorage). Lesson data lives in storage/db.ts. */

export type ThemeChoice = "auto" | "dark" | "light";
/** What is drawn behind a page. */
export type PageBackground = "squares" | "lines" | "dots" | "plain";
/** How a final answer is framed. */
export type FrameStyle = "box" | "color" | "double";

/** How the line of a pen looks. */
export type PenLine = "solid" | "dashed" | "arrow";
export const PEN_LINES: readonly PenLine[] = ["solid", "dashed", "arrow"];

export interface Settings {
  /** The font of the text in paragraphs, cards and formula sheets: see fonts/fonts.ts. */
  textFont: "paper" | "david" | "modern";
  theme: ThemeChoice;
  /** Quick-solve and tool answers stay covered until clicked, because the student sees the screen. */
  hideAnswers: boolean;
  /** Shows the "teacher window" button (for sharing only the board window on Zoom). */
  teacherWindow: boolean;
  /** Pasted pictures are inverted in dark mode, so white exam scans don't glare. */
  invertImages: boolean;
  panelOpen: boolean;
  /** Shows the LaTeX code under the equation. */
  equationCode: boolean;
  /** The last tools that were opened, the newest first. */
  recentTools: string[];
  /** The tools with a star. */
  favouriteTools: string[];
  /** The teacher's own shortcuts on the writing page: see writer/symbols.ts. */
  symbolCodes: Record<string, string>;
  /** Shows the legend of the shortcuts beside the writing page. */
  pageLegend: boolean;
  /** What is on the writing page and not yet on the board. `key` is the element that is being changed, or "new". */
  pageDraft: { key?: string; source?: string };
  /** An equation or a paragraph that was closed before it was added: see board/closed.ts. */
  closedDraft: object;
  /** From a graph to the board: the values of the sliders, and not their letters. */
  graphValues: boolean;

  // ---------- writing and pens: what a new item starts with ----------
  equationSize: number;
  equationColor: string;
  paragraphSize: number;
  paragraphColor: string;
  /** Width of a line of text, in board units. */
  paragraphWidth: number;
  /** The four pens of the pen bar. */
  penColors: string[];
  /** Of the pens that have no width of their own. */
  penWidth: number;
  /** The width of each pen of the pen bar. 0: the general one. */
  penWidths: number[];
  /** The line of each pen of the pen bar. */
  penLines: PenLine[];
  markerColor: string;
  markerWidth: number;
  markerOpacity: number;
  /** The marker on words of a paragraph: what each colour means. */
  tintNames: string[];
  tintColors: string[];
  /** The pen of the student, who gets the mouse through Zoom. */
  studentColor: string;
  studentWidth: number;
  frameStyle: FrameStyle;
  /** The teacher's own stamps, a short text each. */
  stamps: string[];
  /** What is drawn on an item moves with it. */
  stickInk: boolean;
  /** Resting at the end of a line of the pen makes it a straight shape. */
  straighten: boolean;
  /** The end of a line that is drawn goes to a corner, a middle or a crossing that is near. */
  magnet: boolean;
  /** The length and the angle beside the mouse while something is drawn. */
  measures: boolean;
  /** Work on a part of an equation colours the part in both lines. */
  partColor: boolean;
  /** The angle of a sector is written in radians. */
  sectorRadians: boolean;
  /** Deleting an equation or a paragraph brings what is under it to its place. */
  closeGaps: boolean;
  /** Items are selected with a line that is drawn around them, and not with a rectangle. */
  selectLasso: boolean;
  /** The eraser takes only the part of a line that it passes over. */
  eraserPart: boolean;
  /** Excalidraw's own bar of shapes, above the board. */
  shapesBar: boolean;
  lastShape: string;

  // ---------- what is around the board ----------
  /** The buttons of the top bar, in the middle and at the end: see board/topBar.ts. */
  topBar: { main: string[]; side: string[] };
  /** The knowledge panel, and all the tools, in pixels. */
  knowledgeWidth: number;
  toolWidth: number;
  /** A tool opens in a window over the board, and not beside it. */
  toolFloats: boolean;
  toolWindow: { x: number; y: number; width: number; height: number };
  /** The field of an open editor, in pixels. */
  equationHeight: number;
  paragraphHeight: number;
  /** A paragraph is seen in its place on the board while it's written, and not in a preview. */
  liveParagraph: boolean;
  /** The next term of the line above, in grey while an equation is written. Tab writes it. */
  nextTerm: boolean;
  /** After an equation is dropped on another one, also the line where it's multiplied out. */
  joinSimplify: boolean;
  /** Digits after the point in the decimal value that is added beside an exact one. */
  decimals: number;
  /** The panel beside the board doesn't fold when the work on the board begins. */
  panelsStay: boolean;
  /** Seconds until the bars go away while presenting. 0: they stay. */
  presentHide: number;
  /** The size of the menus and the panels, and not of the board. */
  uiSize: number;
  /** The column of the pages shows only their numbers. */
  pagesFolded: boolean;
  /** The buttons of a selected equation that are always there: see board/itemBar.ts. The others are behind ⋯. */
  itemBar: string[];
  /** The tab that the home screen opens with. */
  homeTab: "students" | "lessons" | "templates";

  // ---------- the board ----------
  /** The background of the first page of a new lesson. */
  pageBackground: PageBackground;
  /** Side of a square, and the distance between dots. */
  gridSize: number;
  /** Distance between the lines of a ruled page. */
  ruledSize: number;
  /** Items hold on to the squares while they are dragged. */
  snapGrid: boolean;
  /** Items hold on to the edges of other items. */
  snapItems: boolean;
  /** Space between a new line and the one above it. */
  lineGap: number;
  /** Space beside an item, when a new one is put next to it. */
  itemGap: number;
  /** "Tidy the page": between equations, and between other items. */
  tidyLine: number;
  tidyPart: number;
  /** Length that the ruler calls 1. */
  rulerUnit: number;
  /** Length of a ruler that is taken out, and radius of the protractor, in pixels. */
  rulerLength: number;
  protractorSize: number;
  /** How many tools the list of the last ones keeps. */
  recentCount: number;

  // ---------- keyboard: action id → keys, only what the teacher changed. "" takes the keys away ----------
  shortcuts: Record<string, string>;

  // ---------- graphs, PDF, saving ----------
  /** Size of the text inside a new graph. */
  graphScale: number;
  graphColors: string[];
  /** Millimetres around a sheet. */
  pdfMargin: number;
  pdfHeader: boolean;
  pdfNumbers: boolean;
  pdfBackground: boolean;
  /** A line on the board where the PDF begins another sheet. */
  sheetLines: boolean;
  /** Seconds from the last change until the lesson is saved. */
  saveDelay: number;
  trashDays: number;
  /** How many files the automatic backup keeps. */
  backupKeep: number;
  /** Days without a backup until the home screen says so. 0: never. */
  backupReminder: number;
}

/** What everything was before it could be changed. A new default changes the app for everyone who didn't touch it. */
export const DEFAULTS: Settings = {
  textFont: "paper",
  theme: "auto",
  hideAnswers: true,
  teacherWindow: false,
  invertImages: true,
  panelOpen: true,
  equationCode: true,
  recentTools: [],
  favouriteTools: [],
  symbolCodes: {},
  pageLegend: true,
  pageDraft: {},
  closedDraft: {},
  graphValues: false,

  equationSize: 28,
  equationColor: "#1e1e1e",
  paragraphSize: 22,
  paragraphColor: "#1e1e1e",
  paragraphWidth: 640,
  penColors: ["#1e1e1e", "#1971c2", "#e03131", "#2f9e44"],
  penWidth: 2,
  penWidths: [0, 0, 0, 0],
  penLines: ["solid", "solid", "solid", "solid"],
  markerColor: "#fab005",
  markerWidth: 4,
  markerOpacity: 40,
  tintNames: ["נתון", "מבקשים", "חשוב"],
  tintColors: ["#a5d8ff", "#ffc9c9", "#ffec99"],
  studentColor: "#7048e8",
  studentWidth: 2,
  frameStyle: "box",
  stamps: [],
  stickInk: true,
  straighten: true,
  magnet: true,
  measures: true,
  partColor: false,
  sectorRadians: false,
  closeGaps: true,
  selectLasso: false,
  eraserPart: false,
  shapesBar: false,
  lastShape: "rectangle",

  topBar: { main: ["equation", "paragraph", "writer", "graph"], side: ["knowledge", "tool:calculator", "pdf"] },
  knowledgeWidth: 364,
  toolWidth: 400,
  toolFloats: false,
  toolWindow: { x: 16, y: 16, width: 400, height: 560 },
  equationHeight: 60,
  paragraphHeight: 90,
  liveParagraph: true,
  nextTerm: true,
  joinSimplify: false,
  decimals: 3,
  panelsStay: false,
  presentHide: 3,
  uiSize: 1,
  pagesFolded: false,
  itemBar: ["edit", "graph", "solve", "substitute", "operate", "back", "reduce", "next", "break", "split"],
  homeTab: "students",

  pageBackground: "squares",
  gridSize: 20,
  ruledSize: 40,
  snapGrid: true,
  snapItems: false,
  lineGap: 18,
  itemGap: 30,
  tidyLine: 20,
  tidyPart: 30,
  rulerUnit: 100,
  rulerLength: 300,
  protractorSize: 150,
  recentCount: 5,

  shortcuts: {},

  graphScale: 1,
  graphColors: ["#2d70b3", "#c74440", "#388c46", "#6042a6", "#fa7e19", "#000000"],
  pdfMargin: 12,
  pdfHeader: true,
  pdfNumbers: true,
  pdfBackground: false,
  sheetLines: true,
  saveDelay: 1,
  trashDays: 30,
  backupKeep: 14,
  backupReminder: 7,
};

/** The least and the greatest value of each number, and the step of its field. */
export const LIMITS: { [K in keyof Settings as Settings[K] extends number ? K : never]: { min: number; max: number; step: number } } = {
  equationSize: { min: 12, max: 90, step: 1 },
  paragraphSize: { min: 12, max: 60, step: 1 },
  paragraphWidth: { min: 240, max: 1600, step: 20 },
  penWidth: { min: 0.5, max: 12, step: 0.5 },
  markerWidth: { min: 1, max: 20, step: 1 },
  studentWidth: { min: 0.5, max: 12, step: 0.5 },
  // the pen bar knows the marker by its opacity
  markerOpacity: { min: 10, max: 90, step: 5 },
  knowledgeWidth: { min: 320, max: 900, step: 4 },
  toolWidth: { min: 320, max: 900, step: 4 },
  decimals: { min: 1, max: 6, step: 1 },
  equationHeight: { min: 60, max: 400, step: 2 },
  paragraphHeight: { min: 60, max: 500, step: 2 },
  gridSize: { min: 10, max: 60, step: 5 },
  ruledSize: { min: 20, max: 120, step: 5 },
  lineGap: { min: 0, max: 100, step: 2 },
  itemGap: { min: 5, max: 150, step: 5 },
  tidyLine: { min: 4, max: 90, step: 2 },
  tidyPart: { min: 4, max: 90, step: 2 },
  rulerUnit: { min: 20, max: 400, step: 10 },
  rulerLength: { min: 150, max: 1000, step: 50 },
  protractorSize: { min: 100, max: 300, step: 10 },
  recentCount: { min: 0, max: 15, step: 1 },
  graphScale: { min: 0.8, max: 2, step: 0.05 },
  presentHide: { min: 0, max: 60, step: 1 },
  uiSize: { min: 1, max: 1.3, step: 0.15 },
  pdfMargin: { min: 0, max: 30, step: 1 },
  saveDelay: { min: 0.5, max: 60, step: 0.5 },
  trashDays: { min: 1, max: 365, step: 1 },
  backupKeep: { min: 1, max: 200, step: 1 },
  backupReminder: { min: 0, max: 90, step: 1 },
};

const COLOR = /^#[0-9a-f]{6}$/i;
/** Is this value something that the app can work with? What isn't becomes the default, so a broken value never breaks a lesson. */
function fits<K extends keyof Settings>(key: K, value: unknown): value is Settings[K] {
  const wanted = DEFAULTS[key];
  if (value === null || typeof value !== typeof wanted || Array.isArray(value) !== Array.isArray(wanted)) return false;
  if (typeof value === "number") {
    const { min, max } = LIMITS[key as keyof typeof LIMITS];
    return Number.isFinite(value) && value >= min && value <= max;
  }
  if (typeof wanted === "string" && COLOR.test(wanted)) return COLOR.test(value as string);
  if (key === "penColors" || key === "graphColors" || key === "tintColors") return (value as unknown[]).length === (wanted as unknown[]).length && (value as unknown[]).every((x) => typeof x === "string" && COLOR.test(x));
  if (key === "penWidths") return (value as unknown[]).length === (wanted as unknown[]).length && (value as unknown[]).every((x) => x === 0 || (typeof x === "number" && x >= LIMITS.penWidth.min && x <= LIMITS.penWidth.max));
  if (key === "penLines") return (value as unknown[]).length === (wanted as unknown[]).length && (value as unknown[]).every((x) => PEN_LINES.includes(x as PenLine));
  if (key === "pageBackground") return ["squares", "lines", "dots", "plain"].includes(value as string);
  if (key === "frameStyle") return ["box", "color", "double"].includes(value as string);
  if (key === "homeTab") return ["students", "lessons", "templates"].includes(value as string);
  if (key === "tintNames") return (value as unknown[]).length === (wanted as unknown[]).length && (value as unknown[]).every((x) => typeof x === "string" && x.trim());
  if (key === "stamps" || key === "itemBar") return (value as unknown[]).every((x) => typeof x === "string");
  if (key === "toolWindow") return Object.keys(wanted).every((side) => Number.isFinite((value as Record<string, unknown>)[side]));
  if (key === "topBar") return ["main", "side"].every((zone) => { const list = (value as Record<string, unknown>)[zone]; return Array.isArray(list) && list.every((x) => typeof x === "string"); });
  return true;
}

const PREFIX = "math-lessons:";
type Listener = () => void;
const listeners = new Set<Listener>();

export function loadSetting<K extends keyof Settings>(key: K): Settings[K] {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return DEFAULTS[key];
    const value: unknown = JSON.parse(raw);
    return fits(key, value) ? value : DEFAULTS[key];
  } catch {
    return DEFAULTS[key];
  }
}

export function saveSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // storage unavailable — the choice lasts until the page is closed
  }
  listeners.forEach((fn) => fn());
}

export const isDefault = (key: keyof Settings) => JSON.stringify(loadSetting(key)) === JSON.stringify(DEFAULTS[key]);

/** Back to what the app comes with. */
export function resetSettings(keys: readonly (keyof Settings)[]) {
  try {
    keys.forEach((key) => localStorage.removeItem(PREFIX + key));
  } catch {
    // nothing was stored
  }
  listeners.forEach((fn) => fn());
}

/** Answers are covered on the screen the student sees, never in the teacher window. */
export const answersHidden = () => loadSetting("hideAnswers") && !window.location.hash.startsWith("#/teacher/");

export function onSettingsChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
