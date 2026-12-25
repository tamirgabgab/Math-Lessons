import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CaptureUpdateAction,
  Excalidraw,
  FONT_FAMILY,
  MainMenu,
  WelcomeScreen,
  hashElementsVersion,
} from "@excalidraw/excalidraw";
import type {
  AppState,
  BinaryFiles,
  ExcalidrawImperativeAPI,
  ExcalidrawInitialDataState,
} from "@excalidraw/excalidraw/types";
import type {
  ExcalidrawElement,
  ExcalidrawImageElement,
} from "@excalidraw/excalidraw/element/types";
import "@excalidraw/excalidraw/index.css";
import "./excalidrawSetup";

import {
  db,
  deleteSnippet,
  getBoard,
  newPage,
  saveAsTemplate,
  saveBoardContent,
  updateBoardMeta,
  type BoardContent,
  type BoardMeta,
  listSnippets,
  saveSnippet,
  updateStudent,
  type Page,
  type Student,
} from "../storage/db";
import { DEFAULT_PROFILE, PROFILE_LIST, PROFILES, type ProfileId, type ToolId } from "../profiles/profiles";
import { SettingsDialog } from "../home/SettingsDialog";
import { KnowledgePanel } from "../library/KnowledgePanel";
import { SnippetDialog } from "../library/SnippetDialog";
import type { LibraryItem } from "../library/types";
import { loadSetting, saveSetting } from "../settings";
import { toolGroups, TOOLS } from "./tools";
import { PagesPanel } from "./PagesPanel";
import { elementAtClientPoint, singleSelected } from "./sceneUtils";
import { holdsMatrix } from "../linalg/input";
import { EquationEditor, type SubmitMode } from "../math/EquationEditor";
import { EQUATION_DEFAULTS, getMathData, isMathElement, upsertEquation, type EquationValue } from "../math/insertEquation";
import { getParaData, isParaElement, PARA_DEFAULTS, upsertParagraph, type ParagraphValue } from "../para/insertParagraph";
import { ParagraphEditor } from "../para/ParagraphEditor";
import {
  insertGraph,
  installGgbBridge,
  renderEmbeddable,
  validateEmbeddable,
  getGraphData,
  onGraphFocus,
  onGraphFreeze,
  onGraphTool,
  addToGraph,
  visibleGraph,
  linkGraph,
  freezeGraph,
  thawGraph,
  getFrozenGraph,
  dockGraph,
  useDocked,
  flushGraphs,
  type GgbApp,
  changeGraph,
  engineOf,
  readGraph,
  type GraphData,
} from "../graph/graphs";
import { ProbabilityDialog } from "../probability/ProbabilityDialog";
import { insertDiagram, selectedFigure } from "../probability/materialize";
import { graphExpressions, mergeExpressions } from "../graph/fromLatex";
import { listOf } from "../graph/list";
import { GEOMETRY } from "../draw/geometry";
import { buildDynamic } from "../geo/templates";
import { restoreKept } from "../draw/ui";
import { SIMS } from "../sim";
import { fieldsOf } from "../sim/edit";
import { getSimData, insertSim, installSims, isSimLink, renderSim, SimFocus, updateSim } from "../sim/simElement";
import { flushSims } from "../sim/store";
import type { Skeleton } from "../probability/shapes";
import { makeThumbnail } from "../export/snapshots";
import { exportBoardPdf } from "../export/exportPdf";
import { toggleTheme, useTheme } from "../theme/theme";
import { ThemeSwitch } from "../theme/ThemeSwitch";
import { askConfirm, askText, toast } from "../ui/dialogs";
import { Icon, SigmaIcon } from "../ui/icons";
import { Menu, type MenuItem, type MenuSection } from "../ui/Menu";
import { ContextBar, type ContextAction } from "./ContextBar";
import { PenBar } from "./PenBar";
import type { BoardActions, FigureSource } from "./boardActions";
import { hasPanel, ToolHost } from "./ToolHost";
import { upsertSvg } from "./svgElement";
import { DockedGraph } from "../graph/DockedGraph";
import { GraphFocus } from "../graph/GraphFocus";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { getPhotoData, insertPicture, newPhotos, setPhotoColors } from "./photoActions";
import { PdfDialog } from "../pdf/PdfDialog";
import { boardChannel, openTeacherWindow, type BoardState, type ToBoard, type ToTeacher } from "../teacher/channel";

type SaveState = "saved" | "dirty" | "saving" | "error";

/** Clean, "math notebook" defaults instead of Excalidraw's hand-drawn look. */
const DEFAULT_APP_STATE: Partial<AppState> = {
  viewBackgroundColor: "#ffffff",
  currentItemRoughness: 0,
  currentItemFontFamily: FONT_FAMILY.Nunito,
  currentItemStrokeWidth: 2,
  currentItemArrowType: "sharp",
  currentItemRoundness: "sharp",
  currentItemTextAlign: "right",
  gridModeEnabled: true,
  gridSize: 20,
  gridStep: 5,
};

/** Tool settings carried over when switching pages. */
const CARRIED_KEYS = [
  "currentItemStrokeColor",
  "currentItemBackgroundColor",
  "currentItemStrokeWidth",
  "currentItemStrokeStyle",
  "currentItemFillStyle",
  "currentItemFontSize",
  "currentItemFontFamily",
  "currentItemTextAlign",
  "currentItemOpacity",
  "currentItemRoughness",
  "currentItemArrowType",
  "currentItemRoundness",
  "gridModeEnabled",
  "objectsSnapModeEnabled",
] as const satisfies readonly (keyof AppState)[];

const HIGHLIGHTER = { currentItemStrokeColor: "#fab005", currentItemStrokeWidth: 4, currentItemOpacity: 40 };

const SAVE_DELAY = 1000;

/** Which of our own item types is this? They get the floating actions instead of Excalidraw's properties. */
function customKind(el: ExcalidrawElement | null | undefined): "math" | "para" | "graph" | "sim" | "photo" | "picture" | null {
  if (isMathElement(el)) return "math";
  if (isParaElement(el)) return "para";
  if (getGraphData(el)) return "graph";
  if (getSimData(el)) return "sim";
  if ((el?.customData as { kind?: string } | undefined)?.kind === "picture") return "picture";
  return getPhotoData(el) ? "photo" : null;
}

/** What the editor under the board is working on. A new `key` starts a fresh editor. */
type EditorState = { key: number; existing?: ExcalidrawImageElement } & (
  | { kind: "math"; initial?: Partial<EquationValue> }
  | { kind: "para"; initial?: Partial<ParagraphValue> }
);

/** Graphs and simulations are both live items inside the board. */
const isKnownEmbed = (link: string) => isSimLink(link) || validateEmbeddable(link);
const renderEmbed: typeof renderEmbeddable = (el, appState) => renderSim(el, appState) ?? renderEmbeddable(el, appState);

const simTitle = (api: ExcalidrawImperativeAPI | null, id: string) => {
  const data = getSimData(api?.getSceneElements().find((el) => el.id === id));
  return data ? SIMS[data.sim].title : "הדמיה";
};

const canGraph = (latex: string) => {
  try {
    return graphExpressions(latex).length > 0;
  } catch {
    return false;
  }
};

/** A tool that is open beside the board. `replace` is the item it was opened from: a group of a figure, or a simulation. */
interface OpenTool {
  id: ToolId;
  key: number;
  selected?: string;
  replace?: string;
  /** The graph that the tool made and goes on changing. */
  linked?: string;
}

const isEditable = (el: ExcalidrawElement | null | undefined): el is ExcalidrawImageElement => isMathElement(el) || isParaElement(el);

const dialogOpen = () => document.querySelector(".modal, .dropdown, .graph-focus") !== null;

const isTypingTarget = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "MATH-FIELD"].includes(t.tagName));

export function BoardScreen({ boardId, onExit, onRestored }: { boardId: string; onExit: (studentId?: string) => void; onRestored: () => void }) {
  const [meta, setMeta] = useState<BoardMeta | null>(null);
  const [student, setStudent] = useState<Student | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(() => loadSetting("panelOpen"));
  const [focusSearch, setFocusSearch] = useState(0);
  const [snippets, setSnippets] = useState<LibraryItem[]>([]);
  const [snippetDialog, setSnippetDialog] = useState<{ item: LibraryItem; isNew: boolean } | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [notFound, setNotFound] = useState(false);
  const contentRef = useRef<BoardContent | null>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const pageIndexRef = useRef(0);
  pageIndexRef.current = pageIndex;

  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  apiRef.current = api;

  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [probDialog, setProbDialog] = useState<{ replace?: string } | null>(null);
  const [tool, setTool] = useState<OpenTool | null>(null);
  const [focusGraph, setFocusGraph] = useState<{ id: string; app: GgbApp } | null>(null);
  const [focusSim, setFocusSim] = useState<string | null>(null);
  const [selectedKind, setSelectedKind] = useState<ReturnType<typeof customKind>>(null);
  const [selectedLatex, setSelectedLatex] = useState<string | null>(null);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const theme = useTheme();
  const [presenting, setPresenting] = useState(false);
  /** The knowledge panel while presenting. It starts closed, whatever it was before. */
  const [presentPanel, setPresentPanel] = useState(false);
  /** Key of the tool that was open when presenting began. It stays loaded, so it comes back exactly as it was. */
  const [hiddenTool, setHiddenTool] = useState<number | null>(null);
  const shownTool = tool && tool.key !== hiddenTool ? tool : null;
  const [exporting, setExporting] = useState(false);

  const lastHashRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | undefined>(undefined);
  const carriedRef = useRef<Partial<AppState>>({});
  const highlighterPrevRef = useRef<Partial<AppState> | null>(null);
  const dockedRef = useRef<string | null>(null);
  const convertingRef = useRef(new Set<string>());

  // ---------- load ----------
  useEffect(() => {
    let cancelled = false;
    getBoard(boardId).then((board) => {
      if (cancelled) return;
      if (!board) return setNotFound(true);
      if (board.content.pages.length === 0) board.content.pages.push(newPage());
      contentRef.current = board.content;
      setMeta(board.meta);
      if (board.meta.studentId) db.students.get(board.meta.studentId).then((s) => !cancelled && setStudent(s ?? null));
      setPages([...board.content.pages]);
    });
    return () => {
      cancelled = true;
    };
  }, [boardId]);

  useEffect(() => installGgbBridge(() => apiRef.current), []);
  useEffect(() => onGraphFocus((id, app) => setFocusGraph({ id, app })), []);
  const freezeRef = useRef<(id: string) => void>(() => {});
  useEffect(() => onGraphFreeze((id) => freezeRef.current(id)), []);
  const toolRef = useRef<(graph: GraphData) => void>(() => {});
  useEffect(() => onGraphTool((graph) => toolRef.current(graph)), []);
  // a graph beside the board belongs to one page
  const docked = useDocked();
  const pageId = pages[pageIndex]?.id;
  useEffect(() => () => dockGraph(null), [pageId]);
  dockedRef.current = docked;
  // two halves and the knowledge panel don't fit together; it can still be opened by hand
  useEffect(() => {
    if (!docked) return;
    setPanelOpen(false);
    setPresentPanel(false);
    return () => setPanelOpen(loadSetting("panelOpen"));
  }, [docked]);
  const dockedGraph = docked ? getGraphData(api?.getSceneElements().find((el) => el.id === docked)) : null;
  useEffect(() => installSims(() => apiRef.current, setFocusSim), []);

  // ---------- saving ----------
  /** Copies the live scene of the current page into contentRef. */
  const captureCurrentPage = useCallback(() => {
    const api = apiRef.current;
    const content = contentRef.current;
    if (!api || !content) return;
    const page = content.pages[pageIndexRef.current];
    if (!page) return;
    flushSims();
    flushGraphs();
    const s = api.getAppState();
    page.elements = api.getSceneElements();
    page.view = { scrollX: s.scrollX, scrollY: s.scrollY, zoom: s.zoom.value, width: canvasRef.current?.clientWidth };
    content.files = { ...content.files, ...api.getFiles() };
    for (const key of CARRIED_KEYS) (carriedRef.current as Record<string, unknown>)[key] = s[key];
    if (highlighterPrevRef.current) Object.assign(carriedRef.current, highlighterPrevRef.current);
  }, []);

  const saveNow = useCallback(async () => {
    window.clearTimeout(saveTimerRef.current);
    const content = contentRef.current;
    if (!content) return;
    captureCurrentPage();
    setSaveState("saving");
    try {
      const page = content.pages[pageIndexRef.current];
      if (page) page.thumbnail = await makeThumbnail(page.elements, content.files);
      await saveBoardContent(content);
      setPages([...content.pages]);
      setSaveState("saved");
    } catch (e) {
      console.error(e);
      setSaveState("error");
    }
  }, [captureCurrentPage]);

  const scheduleSave = useCallback(() => {
    setSaveState("dirty");
    window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(saveNow, SAVE_DELAY);
  }, [saveNow]);

  // save when the tab is hidden/closed
  useEffect(() => {
    const flush = () => {
      if (document.visibilityState === "hidden") void saveNow();
    };
    const beforeUnload = () => void saveNow();
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("beforeunload", beforeUnload);
    };
  }, [saveNow]);

  const onChange = useCallback(
    (elements: readonly ExcalidrawElement[], appState: AppState, files: BinaryFiles) => {
      const hash = hashElementsVersion(elements);
      const fileCount = Object.keys(files).length;
      const key = hash + fileCount * 7919;
      if (lastHashRef.current === null) {
        lastHashRef.current = key; // first render of a page — nothing changed yet
      } else if (key !== lastHashRef.current) {
        lastHashRef.current = key;
        scheduleSave();
      }

      const beside = dockedRef.current;
      if (beside && !elements.some((e) => e.id === beside && !e.isDeleted)) queueMicrotask(() => dockGraph(null));

      const ids = Object.keys(appState.selectedElementIds);
      const selected = ids.length === 1 ? elements.find((e) => e.id === ids[0]) : null;
      setSelectedKind(customKind(selected));
      setSelectedLatex(getMathData(selected)?.latex ?? null);

      // a pasted picture follows the board's colours unless the teacher asked otherwise
      for (const el of newPhotos(elements, files)) {
        if (convertingRef.current.has(el.id)) continue;
        convertingRef.current.add(el.id);
        const colors = loadSetting("invertImages") ? "board" : "original";
        queueMicrotask(() => {
          const api = apiRef.current;
          if (api) setPhotoColors(api, el, colors).catch((e) => console.error(e));
        });
      }

      // leaving the highlighter restores the previous pen settings
      if (highlighterPrevRef.current && appState.activeTool.type !== "freedraw") {
        const prev = highlighterPrevRef.current;
        highlighterPrevRef.current = null;
        queueMicrotask(() => apiRef.current?.updateScene({ appState: prev as AppState }));
      }
    },
    [scheduleSave],
  );

  // ---------- pages ----------
  const switchToPage = useCallback(
    async (index: number) => {
      if (index === pageIndexRef.current) return;
      await saveNow();
      lastHashRef.current = null;
      setEditor((ed) => (ed?.existing ? null : ed)); // the edited element is on the page we leave
      setTool((t) => (t?.replace ? null : t));
      setApi(null);
      setPageIndex(index);
    },
    [saveNow],
  );

  const mutatePages = useCallback(
    async (fn: (pages: Page[], current: number) => number) => {
      const content = contentRef.current;
      if (!content) return;
      await saveNow();
      const prevId = content.pages[pageIndexRef.current]?.id;
      const next = fn(content.pages, pageIndexRef.current);
      if (content.pages[next]?.id !== prevId) {
        // the canvas remounts with another page; drop the old API so nothing reads the stale scene
        lastHashRef.current = null;
        setTool((t) => (t?.replace ? null : t));
        setApi(null);
      }
      setPages([...content.pages]);
      setPageIndex(next);
      await saveBoardContent(content);
    },
    [saveNow],
  );

  const addPage = () =>
    mutatePages((pages, cur) => {
      pages.splice(cur + 1, 0, newPage());
      return cur + 1;
    });
  const duplicatePage = () =>
    mutatePages((pages, cur) => {
      const src = pages[cur];
      pages.splice(cur + 1, 0, { ...newPage(), elements: src.elements, view: src.view, thumbnail: src.thumbnail });
      return cur + 1;
    });
  const deletePage = async () => {
    if (pages.length <= 1) return;
    const empty = !apiRef.current?.getSceneElements().length;
    const ok =
      empty ||
      (await askConfirm({
        title: `מחיקת עמוד ${pageIndex + 1}`,
        message: "כל מה שכתוב בעמוד יימחק, ואי אפשר לשחזר אותו.",
        action: "מחק את העמוד",
        danger: true,
      }));
    if (!ok) return;
    void mutatePages((pages, cur) => {
      pages.splice(cur, 1);
      return Math.min(cur, pages.length - 1);
    });
  };
  const movePage = (delta: -1 | 1) =>
    mutatePages((pages, cur) => {
      const to = cur + delta;
      if (to < 0 || to >= pages.length) return cur;
      [pages[cur], pages[to]] = [pages[to], pages[cur]];
      return to;
    });

  // ---------- tools ----------
  const openEquationEditor = useCallback((initial?: Partial<EquationValue>) => {
    setEditor({ key: Date.now(), kind: "math", initial });
  }, []);
  const openParagraphEditor = useCallback((initial?: Partial<ParagraphValue>) => {
    setEditor({ key: Date.now(), kind: "para", initial });
  }, []);
  const openEditorFor = useCallback((el: ExcalidrawImageElement) => {
    const math = getMathData(el);
    if (math) setEditor({ key: Date.now(), kind: "math", existing: el, initial: math });
    const para = getParaData(el);
    if (para) setEditor({ key: Date.now(), kind: "para", existing: el, initial: para });
  }, []);

  const closeEditor = () => {
    setEditor(null);
    document.querySelector<HTMLElement>(".excalidraw-container")?.focus(); // keyboard shortcuts go back to the board
  };

  const onEditorSubmit = (insert: (api: ExcalidrawImperativeAPI, existing?: ExcalidrawImageElement) => void, mode: SubmitMode) => {
    const api = apiRef.current;
    if (!api) return;
    // "next line" never changes the equation it started from
    insert(api, mode === "done" ? editor?.existing : undefined);
    if (mode === "done") closeEditor();
    else if (editor?.existing) setEditor({ ...editor, existing: undefined });
  };

  const activateHighlighter = () => {
    if (!api) return;
    if (!highlighterPrevRef.current) {
      const s = api.getAppState();
      highlighterPrevRef.current = {
        currentItemStrokeColor: s.currentItemStrokeColor,
        currentItemStrokeWidth: s.currentItemStrokeWidth,
        currentItemOpacity: s.currentItemOpacity,
      };
    }
    api.updateScene({ appState: HIGHLIGHTER as Partial<AppState> as AppState });
    api.setActiveTool({ type: "freedraw" });
  };

  const activatePen = (color: string) => {
    if (!api) return;
    const previous = highlighterPrevRef.current ?? {};
    highlighterPrevRef.current = null;
    api.updateScene({ appState: { currentItemOpacity: 100, ...previous, currentItemStrokeColor: color } as AppState });
    api.setActiveTool({ type: "freedraw" });
  };

  const onProbabilityInsert = (skeletons: Skeleton[], source: FigureSource) => {
    if (api) insertDiagram(api, skeletons, source, probDialog?.replace);
    setProbDialog(null);
  };

  /** Draws an equation in the graph that is on the screen, or in a new one. */
  const showInGraph = (latex: string) =>
    insertSafely((api) => {
      const expressions = graphExpressions(latex);
      const graph = visibleGraph(api);
      if (!graph) insertGraph(api, "graphing", { expressions: mergeExpressions([], expressions) });
      else toast(addToGraph(api, graph, expressions) ? "נוסף לגרף שעל המסך." : "הביטוי כבר נמצא בגרף שעל המסך.");
    });

  /** Turns a graph into a picture with the pen ready, because ink always ends up under a live graph. */
  const drawOnGraph = async (id: string) => {
    const api = apiRef.current;
    if (!api) return;
    try {
      await freezeGraph(api, id);
      activatePen(api.getAppState().currentItemStrokeColor);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  freezeRef.current = (id) => void drawOnGraph(id);

  toolRef.current = ({ link, source }) => {
    if (!link || !source || !hasPanel(source.tool)) return;
    restoreKept(source.config);
    setTool({ id: source.tool, key: Date.now(), linked: link });
  };

  /** Half board, half graph: the graph that is on the screen, or a new one. */
  const graphBeside = () => {
    if (!api) return;
    const graph = visibleGraph(api);
    if (graph) dockGraph(graph);
    else insertGraph(api, "graphing", undefined, undefined, true);
  };

  /** Opens a figure in the tool that made it, with the values it was made with. */
  const editFigure = (replace: string, { tool: id, config }: FigureSource) => {
    restoreKept(config);
    if (id === "prob") setProbDialog({ replace });
    else setTool({ id, key: Date.now(), replace });
  };
  const editSim = (el: ExcalidrawElement) => {
    flushSims();
    const data = getSimData(apiRef.current?.getSceneElements().find((e) => e.id === el.id));
    if (!data?.state) return;
    restoreKept(fieldsOf(data.sim, data.state));
    setTool({ id: "sims", key: Date.now(), replace: el.id });
  };

  const editGraph = (id: string) => {
    const api = apiRef.current;
    if (!api) return;
    restoreKept({ "graphs.list": listOf(readGraph(api, id)) });
    setTool({ id: "graphs", key: Date.now(), replace: id });
  };

  /** Floating actions for the selected item. */
  const contextActions = (el: ExcalidrawElement): ContextAction[] => {
    if (!api) return [];
    if (isEditable(el)) {
      const actions: ContextAction[] = [
        { id: "edit", label: "ערוך", icon: "edit", title: "עריכה (Enter או לחיצה כפולה)", onSelect: () => openEditorFor(el) },
      ];
      const math = getMathData(el);
      if (math) {
        const { latex, fontSize, color } = math;
        if (canGraph(latex)) actions.push({ id: "graph", label: "הצג בגרף", icon: "graph", title: "מוסיף לגרף שעל המסך, או פותח גרף חדש", onSelect: () => showInGraph(latex) });
        if (holdsMatrix(latex)) actions.push({ id: "reduce", label: "פתח בדירוג", icon: "matrix", title: "דירוג, פתרון המערכת וחקירת פרמטר, צעד אחר צעד", onSelect: () => openTool("rowreduce") });
        actions.push({
          id: "next",
          label: "שורה הבאה",
          icon: "nextLine",
          title: "פותח את אותו ביטוי כשורה חדשה מתחת",
          onSelect: () => openEquationEditor({ latex, fontSize, color }),
        });
      }
      actions.push({ id: "save", label: "שמור לספרייה", icon: "star", title: "שומר לשימוש בשיעורים אחרים", onSelect: () => saveToLibrary(el) });
      return actions;
    }
    const figure = selectedFigure(api);
    if (figure && (figure.data.tool === "prob" || hasPanel(figure.data.tool))) {
      const actions: ContextAction[] = [{ id: "figure", label: "ערוך ציור", icon: "edit", title: "פותח את הכלי עם הנתונים של הציור הזה", onSelect: () => editFigure(figure.groupId, figure.data) }];
      const config = figure.data.config;
      const template = figure.data.tool === "geometry" ? GEOMETRY.find((g) => g.id === config["geometry.id"]) : undefined;
      if (template)
        actions.push({
          id: "dynamic",
          label: "פתח כדינמי",
          icon: "play",
          title: "מוסיף ליד הציור עותק שאפשר לגרור את הנקודות שלו",
          onSelect: () => boardActions.simulation("geo", { doc: JSON.stringify(buildDynamic(template.id, String(config["geometry.letters"] ?? ""), template.letters)) }),
        });
      return actions;
    }
    const graph = getGraphData(el);
    if (graph && engineOf(graph) === "desmos" && graph.app === "graphing")
      return [{ id: "functions", label: "ערוך פונקציות", icon: "edit", title: "רשימת הפונקציות והמחוונים של הגרף, בעברית", onSelect: () => editGraph(el.id) }];
    if (getFrozenGraph(el))
      return [{ id: "thaw", label: "חזור לגרף חי", icon: "graph", title: "מה שציירת נשאר בלוח, מתחת לגרף", onSelect: () => thawGraph(api, el) }];
    if (getSimData(el)?.state?.latex !== undefined)
      return [{ id: "sim", label: "החלף פונקציה", icon: "edit", title: "פונקציה אחרת או קטע אחר, באותה הדמיה", onSelect: () => editSim(el) }];
    const photo = getPhotoData(el);
    if (photo) {
      const toOriginal = photo.colors === "board";
      return [
        {
          id: "colors",
          icon: "image",
          label: toOriginal ? "הצג בצבעי המקור" : "התאם לרקע כהה",
          title: "ההבדל נראה רק בצבעים כהים",
          onSelect: () => void setPhotoColors(api, el as ExcalidrawElement as ExcalidrawImageElement, toOriginal ? "original" : "board"),
        },
      ];
    }
    return [];
  };

  // Excalidraw keeps the left edge in place when the canvas changes width. Hebrew work starts on the right,
  // so when the side panel opens the content has to stay fixed to the right edge.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!api || !canvas) return;
    let width = contentRef.current?.pages[pageIndexRef.current]?.view?.width ?? canvas.clientWidth;
    const observer = new ResizeObserver(() => {
      const delta = canvas.clientWidth - width;
      if (!delta || !canvas.clientWidth) return;
      width = canvas.clientWidth;
      const s = api.getAppState();
      api.updateScene({ appState: { scrollX: s.scrollX + delta / s.zoom.value }, captureUpdate: CaptureUpdateAction.NEVER });
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [api]);

  // ---------- knowledge panel ----------
  const refreshSnippets = useCallback(async () => setSnippets(await listSnippets()), []);
  useEffect(() => void refreshSnippets(), [refreshSnippets]);

  const panelShown = presenting ? presentPanel : panelOpen;
  const showPanel = (open: boolean) => {
    if (presenting) return setPresentPanel(open);
    setPanelOpen(open);
    saveSetting("panelOpen", open);
  };

  const insertItem = (item: LibraryItem) => {
    if (!api) return;
    try {
      if (item.kind === "formula") upsertEquation(api, { latex: item.body, ...EQUATION_DEFAULTS });
      else upsertParagraph(api, { source: item.body, ...PARA_DEFAULTS });
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const editItem = (item: LibraryItem) =>
    item.kind === "formula" ? openEquationEditor({ latex: item.body }) : openParagraphEditor({ source: item.body });

  const togglePin = async (id: string) => {
    if (!student) return;
    const pinned = student.pinned.includes(id) ? student.pinned.filter((p) => p !== id) : [...student.pinned, id];
    setStudent({ ...student, pinned });
    await updateStudent(student.id, { pinned });
  };

  const saveToLibrary = (el: ExcalidrawElement) => {
    const math = getMathData(el);
    const body = math?.latex ?? getParaData(el)?.source;
    if (!body) return;
    setSnippetDialog({
      isNew: true,
      item: { id: crypto.randomUUID(), topic: PROFILES[profileId].tabs[0].topics[0], kind: math ? "formula" : "method", title: "", body, keywords: [], builtin: false },
    });
  };

  const removeSnippet = async (item: LibraryItem) => {
    const ok = await askConfirm({ title: `מחיקת "${item.title}" מהספרייה`, message: "מה שכבר נוסף ללוחות יישאר.", action: "מחק מהספרייה", danger: true });
    if (!ok) return;
    await deleteSnippet(item.id);
    await refreshSnippets();
  };

  const openTool = (id: ToolId) => {
    if (id === "prob") setProbDialog({});
    else if (id === "graph") addGraph("graphing");
    else if (hasPanel(id)) {
      const el = apiRef.current ? singleSelected(apiRef.current) : null;
      setTool({ id, key: Date.now(), selected: getMathData(el)?.latex });
    }
  };
  const openToolRef = useRef(openTool);
  openToolRef.current = openTool;

  const closeTool = () => {
    setTool(null);
    document.querySelector<HTMLElement>(".excalidraw-container")?.focus();
  };

  /** Runs an insertion and shows its error, if any, instead of failing silently. */
  const insertSafely = (run: (api: ExcalidrawImperativeAPI) => void) => {
    const api = apiRef.current;
    if (!api) return;
    try {
      run(api);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  const boardActions: BoardActions = {
    paragraph: (source) => insertSafely((api) => upsertParagraph(api, { source, ...PARA_DEFAULTS })),
    equation: (latex, fontSize = EQUATION_DEFAULTS.fontSize) => insertSafely((api) => upsertEquation(api, { latex, ...EQUATION_DEFAULTS, fontSize })),
    diagram: (skeletons, source) => insertSafely((api) => insertDiagram(api, skeletons, source)),
    graph: (seed, app = "graphing", link) => insertSafely((api) => void (link ? linkGraph(api, seed, app, link) : insertGraph(api, app, seed))),
    picture: (picture) => insertSafely((api) => upsertSvg(api, picture, { kind: "picture", baseWidth: picture.width }, undefined, "right")),
    simulation: (sim, state) => insertSafely((api) => insertSim(api, sim, state)),
  };
  /** For a tool that was opened from an item: it changes that item instead of adding another one. */
  const replace = tool?.replace;
  const toolActions: BoardActions = replace
    ? {
        ...boardActions,
        diagram: (skeletons, source) => insertSafely((api) => insertDiagram(api, skeletons, source, replace)),
        graph: (seed, app = "graphing", link) =>
          insertSafely((api) => {
            // other tools offer a new graph next to the item they were opened from
            if (tool?.id === "graphs" && getGraphData(api.getSceneElements().find((el) => el.id === replace))) changeGraph(replace, seed);
            else boardActions.graph(seed, app, link);
          }),
        simulation: (sim, state) =>
          insertSafely((api) => {
            const target = getSimData(api.getSceneElements().find((el) => el.id === replace));
            // the item may have been deleted in the meantime, and the Riemann tool also offers a simulation
            if (target?.sim === sim && state) updateSim(replace, { ...target.state, ...state });
            else insertSim(api, sim, state);
          }),
      }
    : boardActions;

  // ---------- teacher window ----------
  const channelRef = useRef<BroadcastChannel | null>(null);
  const boardState: BoardState = {
    title: meta?.title ?? "",
    profileId: meta?.profile ?? student?.profile ?? DEFAULT_PROFILE,
    studentId: student?.id ?? null,
    selected: selectedLatex,
    page: pageIndex + 1,
    pageCount: pages.length,
  };
  const ready = meta !== null && pages.length > 0;
  const sendState = () => ready && channelRef.current?.postMessage({ type: "state", state: boardState } satisfies ToTeacher);
  const onTeacher = (message: ToBoard) => {
    if (message.type === "hello") {
      sendState();
      setPanelOpen(false); // the teacher window has its own panel, so the student gets a bigger board
    } else if (message.type === "bye") setPanelOpen(loadSetting("panelOpen"));
    else if (message.type === "do") (boardActions[message.action] as (...args: unknown[]) => void)(...message.args);
    else if (message.type === "insert") insertItem(message.item);
    else if (message.type === "edit") editItem(message.item);
    else if (message.type === "tool") openTool(message.id);
    else if (student) void db.students.get(student.id).then((s) => s && setStudent(s));
  };
  const onTeacherRef = useRef(onTeacher);
  onTeacherRef.current = onTeacher;
  useEffect(() => {
    const channel = boardChannel(boardId);
    channelRef.current = channel;
    channel.onmessage = (e: MessageEvent<ToBoard>) => onTeacherRef.current(e.data);
    const closed = () => channel.postMessage({ type: "closed" } satisfies ToTeacher);
    window.addEventListener("pagehide", closed);
    return () => {
      window.removeEventListener("pagehide", closed);
      closed();
      channel.close();
    };
  }, [boardId]);
  useEffect(() => void sendState(), [ready, ...Object.values(boardState)]);

  const showTeacherWindow = () => {
    if (!openTeacherWindow(boardId)) toast("הדפדפן חסם את החלון. אפשר לאשר חלונות קופצים לאתר הזה ולנסות שוב.", "error");
  };

  const addGraph = (app: GgbApp = "graphing") => {
    if (api) insertGraph(api, app);
  };

  // double-click an equation → edit it (instead of Excalidraw's image crop)
  const onDoubleClickCapture = (e: React.MouseEvent) => {
    if (!api || isTypingTarget(e.target)) return;
    const el = elementAtClientPoint(api, e.clientX, e.clientY, isEditable);
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    openEditorFor(el);
  };

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dialogOpen()) return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.code === "KeyK") {
        // Excalidraw uses Ctrl+K for links; here it searches the library
        e.preventDefault();
        e.stopPropagation();
        if (shownTool) setTool(null);
        (presenting ? setPresentPanel : setPanelOpen)(true);
        setFocusSearch(Date.now());
        return;
      }
      if (e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === "KeyC") {
        // also while a field of a tool has the focus
        e.preventDefault();
        e.stopPropagation();
        void togglePresenting(false);
        return;
      }
      if (isTypingTarget(e.target) || e.ctrlKey || e.metaKey) return;
      const api = apiRef.current;
      if (!api) return;
      if (api.getAppState().editingTextElement) return;
      const k = e.key.toLowerCase();
      const handled = () => {
        e.preventDefault();
        e.stopPropagation(); // Excalidraw has its own meaning for some of these keys
      };
      if (e.key === "?") {
        handled();
        setShortcutsOpen(true);
        return;
      }
      if (presenting && (e.key === "PageDown" || e.key === "PageUp")) {
        handled();
        const next = pageIndexRef.current + (e.key === "PageDown" ? 1 : -1);
        if (next >= 0 && next < (contentRef.current?.pages.length ?? 0)) void switchToPage(next);
        return;
      }
      if (e.target instanceof Element && e.target.closest(".sim-body")) return; // moving a point with the arrows
      if (e.altKey && (e.key === "=" || e.code === "Equal")) {
        // same shortcut as Word's "insert equation"
        handled();
        openEquationEditor();
      } else if (e.altKey && (k === "t" || e.code === "KeyT")) {
        handled();
        openParagraphEditor();
      } else if (e.altKey && (k === "p" || e.code === "KeyP")) {
        handled();
        setProbDialog({});
      } else if (e.altKey && (k === "i" || e.code === "KeyI")) {
        handled();
        openToolRef.current("investigate");
      } else if (e.altKey && (e.key === "3" || e.code === "Digit3")) {
        handled();
        insertGraph(api, "3d");
      } else if (e.altKey && (k === "g" || e.code === "KeyG")) {
        handled();
        insertGraph(api, "graphing");
      } else if (!e.altKey && (k === "m" || e.code === "KeyM")) {
        handled();
        openEquationEditor();
      } else if (!e.altKey && (k === "u" || e.code === "KeyU")) {
        handled();
        activateHighlighter();
      } else if (e.key === "Enter") {
        // Excalidraw would start cropping the image
        const el = singleSelected(api);
        if (!isEditable(el)) return;
        handled();
        openEditorFor(el);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, presenting, shownTool, tool, switchToPage, openEquationEditor, openParagraphEditor, openEditorFor]);

  // ---------- presentation mode ----------
  const stopPresenting = () => {
    setPresenting(false);
    setHiddenTool(null);
  };
  /** The button opens a full screen, Alt+C stays in the window (the way a window is shared in Zoom). */
  const togglePresenting = async (fullscreen: boolean) => {
    if (!presenting) {
      setPresenting(true);
      setPresentPanel(false);
      setHiddenTool(tool?.key ?? null);
      if (fullscreen) try {
        await document.documentElement.requestFullscreen();
      } catch {
        // fullscreen not allowed — presentation mode still hides the UI
      }
    } else {
      stopPresenting();
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    }
  };
  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement) stopPresenting();
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  // ---------- meta ----------
  const renameBoard = async (title: string) => {
    if (!meta) return;
    const clean = title.trim() || meta.title;
    setMeta({ ...meta, title: clean });
    await updateBoardMeta(meta.id, { title: clean });
  };

  const profileId: ProfileId = meta?.profile ?? student?.profile ?? DEFAULT_PROFILE;
  const setLessonProfile = async (id: ProfileId) => {
    if (!meta) return;
    setMeta({ ...meta, profile: id });
    await updateBoardMeta(meta.id, { profile: id });
  };

  /** The restored lesson may be this one: load it again, and don't save the old scene over it. */
  const afterRestore = () => {
    window.clearTimeout(saveTimerRef.current);
    contentRef.current = null;
    onRestored();
  };

  const exit = async () => {
    await saveNow();
    onExit(meta?.studentId);
  };

  const exportPdf = async () => {
    if (!meta || !contentRef.current) return;
    setExporting(true);
    try {
      await saveNow();
      await exportBoardPdf(meta, contentRef.current);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setExporting(false);
    }
  };

  const saveTemplate = async () => {
    if (!meta) return;
    const name = await askText({ title: "שמירה כתבנית", label: "שם התבנית", initial: meta.title, action: "שמור תבנית" });
    if (name === null) return;
    await saveNow();
    await saveAsTemplate(meta.id, name);
    toast(`התבנית "${name.trim() || meta.title}" נשמרה. היא מחכה במסך הבית, בלשונית "תבניות".`);
  };

  const graphItems: MenuItem[] = [
    { id: "2d", icon: "graph", label: "גרף דו-ממדי", shortcut: "Alt+G", onSelect: () => addGraph("graphing") },
    { id: "3d", icon: "cube", label: "גרף תלת-ממדי", shortcut: "Alt+3", onSelect: () => addGraph("3d") },
    { id: "ready", icon: "function", label: "פונקציות וגרפים מוכנים", description: "כמה פונקציות יחד, עם מחוונים", onSelect: () => openTool("graphs") },
    { id: "beside", icon: "columns", label: "גרף לצד הלוח", description: "חצי מסך לוח, חצי מסך Desmos", onSelect: graphBeside },
  ];
  const toolSections: MenuSection[] = toolGroups(profileId).map((g) => ({
    title: g.title,
    main: g.main,
    items: g.tools.map((id) => {
      const t = TOOLS[id]!;
      return { id, icon: t.icon, label: t.title, description: t.description, shortcut: t.shortcut, onSelect: () => openTool(id) };
    }),
  }));
  const toggleKnowledge = () => {
    if (shownTool) setTool(null);
    showPanel(shownTool ? true : !panelShown);
  };

  const knowledgeShown = !shownTool && panelShown;

  // ---------- render ----------
  const page = pages[pageIndex];
  const initialData = useMemo<ExcalidrawInitialDataState | null>(() => {
    const content = contentRef.current;
    if (!content || !page) return null;
    const stored = content.pages[pageIndex];
    return {
      elements: stored.elements,
      files: content.files,
      appState: {
        ...DEFAULT_APP_STATE,
        ...carriedRef.current,
        ...(stored.view
          ? { scrollX: stored.view.scrollX, scrollY: stored.view.scrollY, zoom: { value: stored.view.zoom as AppState["zoom"]["value"] } }
          : {}),
      },
      scrollToContent: !stored.view && stored.elements.length > 0,
    };
    // re-created only when switching pages (page.id changes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page?.id]);

  if (notFound) {
    return (
      <div className="center-message">
        <p>השיעור לא נמצא.</p>
        <button className="btn primary" onClick={() => onExit()}>חזור למסך הבית</button>
      </div>
    );
  }
  if (!meta || !page || !initialData) return <div className="center-message">טוען…</div>;

  return (
    <div className={`board-screen ${presenting ? "presenting" : ""}`}>
      {!presenting && (
        <header className="topbar">
          <div className="topbar-group">
            <button className="icon-btn" onClick={exit} title={student ? `חזרה אל ${student.name}` : "חזרה למסך הבית"} aria-label="חזרה"><Icon name="back" /></button>
            <input
              className="title-input"
              defaultValue={meta.title}
              key={meta.title}
              onBlur={(e) => renameBoard(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              aria-label="שם השיעור"
            />
            <Menu
              title="פרופיל השיעור"
              className="chip chip-menu"
              button={[student?.name, PROFILES[profileId].short].filter(Boolean).join(" · ")}
              sections={[
                {
                  title: "פרופיל לשיעור הזה בלבד",
                  items: PROFILE_LIST.map((p) => ({ id: p.id, label: p.title, icon: p.id === profileId ? "check" : "book", onSelect: () => void setLessonProfile(p.id) })),
                },
              ]}
            />
            {meta.isTemplate && <span className="template-badge">תבנית</span>}
            <SaveIndicator state={saveState} />
          </div>

          <div className="topbar-group tools">
            <button className="tool-btn" onClick={() => openEquationEditor()} title="משוואה (M)">
              <SigmaIcon /> <span className="tool-label">משוואה</span>
            </button>
            <button className="tool-btn" onClick={() => openParagraphEditor()} title="פסקה עם נוסחאות (Alt+T)">
              <Icon name="text" /> <span className="tool-label">פסקה</span>
            </button>
            <Menu
              title="גרף (Alt+G)"
              button={<><Icon name="graph" /> <span className="tool-label">גרף</span></>}
              sections={[{ items: graphItems }]}
            />
            <Menu
              title="כלים"
              button={<><Icon name="tools" /> <span className="tool-label">כלים</span></>}
              wide
              search="חיפוש כלי"
              sections={toolSections}
            />
          </div>

          <div className="topbar-group end">
            <button className={`tool-btn ${panelOpen && !tool ? "on" : ""}`} aria-pressed={panelOpen && !tool} onClick={toggleKnowledge} title="נוסחאות, משפטים ושיטות (Ctrl+K)">
              <Icon name="book" /> <span className="tool-label">ידע</span>
            </button>
            <ThemeSwitch />
            <button className="icon-btn" onClick={() => void exportPdf()} disabled={exporting} title={exporting ? "מכין את ה-PDF…" : "הורד PDF לתלמיד, כל העמודים על רקע לבן"} aria-label="הורד PDF"><Icon name="download" /></button>
            <Menu
              title="עוד פעולות"
              className="icon-btn"
              button={<Icon name="more" />}
              sections={[
                {
                  items: [
                    { id: "import", icon: "upload", label: "ייבא שאלה מ-PDF", description: "סימון שאלה מתוך קובץ במחשב", onSelect: () => setPdfOpen(true) },
                    ...(loadSetting("teacherWindow") ? [{ id: "teacher", icon: "window" as const, label: "פתח חלון מורה", description: "פאנל, תשובות והערות. ב-Zoom משתפים רק את חלון הלוח", onSelect: showTeacherWindow }] : []),
                    ...(meta.isTemplate ? [] : [{ id: "tpl", icon: "star" as const, label: "שמור כתבנית", description: "עותק לשימוש חוזר", onSelect: saveTemplate }]),
                  ],
                },
                { items: [{ id: "settings", icon: "settings", label: "הגדרות", onSelect: () => setSettingsOpen(true) }, { id: "keys", icon: "keyboard", label: "קיצורי מקלדת", shortcut: "?", onSelect: () => setShortcutsOpen(true) }] },
              ]}
            />
            <button className="btn primary" onClick={() => void togglePresenting(true)} title="מסך מלא בלי סרגלים, לשיתוף מסך. Alt+C: לוח נקי בתוך החלון">
              <Icon name="present" /> <span className="tool-label">הצג</span>
            </button>
          </div>
        </header>
      )}

      <div className={`board-body ${docked ? (shownTool ? "split with-tool" : "split") : ""}`}>
        {!presenting && (
          <PagesPanel
            pages={pages}
            current={pageIndex}
            onSelect={switchToPage}
            onAdd={addPage}
            onDuplicate={duplicatePage}
            onDelete={deletePage}
            onMove={movePage}
          />
        )}
        <div className="canvas-column">
        <div className="canvas-wrap" ref={canvasRef} data-selected={selectedKind ?? (shownTool ? "tool" : undefined)} onDoubleClickCapture={onDoubleClickCapture}>
          <Excalidraw
            key={page.id}
            excalidrawAPI={setApi}
            initialData={initialData}
            onChange={onChange}
            langCode="he-IL"
            theme={theme}
            autoFocus
            zenModeEnabled={presenting}
            validateEmbeddable={isKnownEmbed}
            renderEmbeddable={renderEmbed}
            UIOptions={{
              canvasActions: { loadScene: false, saveToActiveFile: false, export: false },
            }}
          >
            <WelcomeScreen>
              <WelcomeScreen.Center>
                <WelcomeScreen.Center.Heading>מה נוסיף לעמוד?</WelcomeScreen.Center.Heading>
                <WelcomeScreen.Center.Menu>
                  <WelcomeScreen.Center.MenuItem onSelect={() => openEquationEditor()} shortcut="M" icon={<SigmaIcon />}>
                    משוואה
                  </WelcomeScreen.Center.MenuItem>
                  <WelcomeScreen.Center.MenuItem onSelect={() => openParagraphEditor()} shortcut="Alt+T" icon={<Icon name="text" />}>
                    פסקה עם נוסחאות
                  </WelcomeScreen.Center.MenuItem>
                  <WelcomeScreen.Center.MenuItem onSelect={() => addGraph("graphing")} shortcut="Alt+G" icon={<Icon name="graph" />}>
                    גרף ומערכת צירים
                  </WelcomeScreen.Center.MenuItem>
                  <WelcomeScreen.Center.MenuItem onSelect={() => addGraph("3d")} shortcut="Alt+3" icon={<Icon name="cube" />}>
                    גרף תלת-ממדי
                  </WelcomeScreen.Center.MenuItem>
                  <WelcomeScreen.Center.MenuItem onSelect={() => setProbDialog({})} shortcut="Alt+P" icon={<Icon name="tree" />}>
                    עץ הסתברויות, דיאגרמת ון וטבלה
                  </WelcomeScreen.Center.MenuItem>
                </WelcomeScreen.Center.Menu>
              </WelcomeScreen.Center>
            </WelcomeScreen>
            <MainMenu>
              <MainMenu.DefaultItems.SaveAsImage />
              <MainMenu.DefaultItems.ClearCanvas />
              <MainMenu.DefaultItems.ChangeCanvasBackground />
              <MainMenu.Item onSelect={toggleTheme}>החלף בין כהה לבהיר</MainMenu.Item>
            </MainMenu>
          </Excalidraw>
          {api && <ContextBar api={api} actionsFor={contextActions} />}
          <PenBar
            api={api}
            onSelect={() => api?.setActiveTool({ type: "selection" })}
            onPen={activatePen}
            onMarker={activateHighlighter}
            onEraser={() => api?.setActiveTool({ type: "eraser" })}
            onLaser={() => api?.setActiveTool({ type: "laser" })}
          >
            {presenting && (
              <>
                <span className="divider" />
                <button className="icon-btn" onClick={() => openEquationEditor()} title="משוואה (M)" aria-label="משוואה"><SigmaIcon /></button>
                <Menu title="גרף (Alt+G)" className="icon-btn" button={<Icon name="graph" />} sections={[{ items: graphItems }]} />
                <Menu title="כלים" className={`icon-btn ${shownTool ? "on" : ""}`} button={<Icon name="tools" />} wide search="חיפוש כלי" sections={toolSections} />
                <button className={`icon-btn ${panelShown && !shownTool ? "on" : ""}`} aria-pressed={panelShown && !shownTool} onClick={toggleKnowledge} title="נוסחאות, משפטים ושיטות (Ctrl+K)" aria-label="ידע"><Icon name="book" /></button>
                <span className="divider" />
                <button className="icon-btn" onClick={() => switchToPage(pageIndex - 1)} disabled={pageIndex === 0} title="עמוד קודם (PageUp)" aria-label="עמוד קודם"><Icon name="back" /></button>
                <span className="page-indicator">{pageIndex + 1} מתוך {pages.length}</span>
                <button className="icon-btn" onClick={() => switchToPage(pageIndex + 1)} disabled={pageIndex === pages.length - 1} title="עמוד הבא (PageDown)" aria-label="עמוד הבא"><Icon name="forward" /></button>
                <span className="divider" />
                <button className="btn small" onClick={() => void togglePresenting(false)} title="חזרה לכל הסרגלים (Alt+C)">סיים הצגה</button>
              </>
            )}
          </PenBar>
        </div>
        {editor?.kind === "math" && (
          <EquationEditor
            key={editor.key}
            initial={editor.initial}
            editing={Boolean(editor.existing)}
            onSubmit={(value, mode) => onEditorSubmit((api, existing) => upsertEquation(api, value, existing), mode)}
            onCancel={closeEditor}
          />
        )}
        {editor?.kind === "para" && (
          <ParagraphEditor
            key={editor.key}
            initial={editor.initial}
            editing={Boolean(editor.existing)}
            onSubmit={(value, mode) => onEditorSubmit((api, existing) => upsertParagraph(api, value, existing), mode)}
            onCancel={closeEditor}
          />
        )}
        </div>
        {docked && dockedGraph && <DockedGraph id={docked} data={dockedGraph} onFreeze={() => void drawOnGraph(docked)} />}
        {tool && (
          <div style={{ display: shownTool ? "contents" : "none" }}>
            <ToolHost linked={tool.linked} key={tool.key} id={tool.id} selected={tool.selected} editing={Boolean(tool.replace)} board={toolActions} onClose={closeTool} />
          </div>
        )}
        {(knowledgeShown || (presenting && panelOpen && !tool)) && (
          <div style={{ display: knowledgeShown ? "contents" : "none" }}>
          <KnowledgePanel
            profileId={profileId}
            student={student}
            snippets={snippets}
            focusSearch={focusSearch}
            onClose={() => showPanel(false)}
            onPin={(id) => void togglePin(id)}
            onInsert={insertItem}
            onEdit={editItem}
            onSimulate={boardActions.simulation}
            onTool={openTool}
            onEditSnippet={(item) => setSnippetDialog({ item, isNew: false })}
            onDeleteSnippet={(item) => void removeSnippet(item)}
          />
          </div>
        )}
      </div>

      {snippetDialog && (
        <SnippetDialog
          {...snippetDialog}
          profileId={profileId}
          onCancel={() => setSnippetDialog(null)}
          onSave={async (item) => {
            await saveSnippet(item);
            await refreshSnippets();
            setSnippetDialog(null);
            toast(`"${item.title}" נשמר בספרייה.`);
          }}
        />
      )}

      {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} onRestored={afterRestore} />}
      {shortcutsOpen && <ShortcutsDialog onClose={() => setShortcutsOpen(false)} />}
      {focusSim && <SimFocus id={focusSim} title={simTitle(api, focusSim)} onClose={() => setFocusSim(null)} />}
      {focusGraph && <GraphFocus {...focusGraph} onClose={() => setFocusGraph(null)} />}
      {pdfOpen && (
        <PdfDialog
          onClose={() => setPdfOpen(false)}
          onInsert={(picture) => {
            insertSafely((api) => insertPicture(api, picture));
            setPdfOpen(false);
          }}
        />
      )}
      {probDialog && <ProbabilityDialog editing={Boolean(probDialog.replace)} onInsert={onProbabilityInsert} onCancel={() => setProbDialog(null)} />}

    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  const text = { saved: "נשמר", dirty: "שומר…", saving: "שומר…", error: "השמירה נכשלה" }[state];
  return <span className={`save-indicator ${state}`}>{text}</span>;
}
