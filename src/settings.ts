/** Per-browser preferences (localStorage). Lesson data lives in storage/db.ts. */

export type ThemeChoice = "auto" | "dark" | "light";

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
}

const DEFAULTS: Settings = {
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
};

const PREFIX = "math-lessons:";
type Listener = () => void;
const listeners = new Set<Listener>();

export function loadSetting<K extends keyof Settings>(key: K): Settings[K] {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return DEFAULTS[key];
    const value = JSON.parse(raw) as Settings[K];
    return typeof value === typeof DEFAULTS[key] ? value : DEFAULTS[key];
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

/** Answers are covered on the screen the student sees, never in the teacher window. */
export const answersHidden = () => loadSetting("hideAnswers") && !window.location.hash.startsWith("#/teacher/");

export function onSettingsChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
