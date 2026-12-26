import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Excalidraw,
  MainMenu,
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
import { DEFAULT_PROFILE, PROFILES, type ProfileId, type ToolId } from "../profiles/profiles";
import { SettingsDialog } from "../home/SettingsDialog";
import { KnowledgePanel } from "../library/KnowledgePanel";
import { SnippetDialog } from "../library/SnippetDialog";
import type { LibraryItem } from "../library/types";
import { loadSetting, saveSetting } from "../settings";
import { currentSource } from "./oldTools";
import { rememberTool, toggleFavourite, useToolMemory } from "./toolMemory";
import { toolGroups, toolInfo } from "./tools";
import { DeletedPages } from "./DeletedPages";
import { PagesPanel } from "./PagesPanel";
import { PartsColoring } from "./PartsColoring";
import { elementAtClientPoint, ensureVisible, selectedOf, singleSelected } from "./sceneUtils";
import { EquationEditor, type SubmitMode } from "../math/EquationEditor";
import { addLine, EQUATION_DEFAULTS, getMathData, plainLatex, upsertEquation, type EquationValue } from "../math/insertEquation";
import { getParaData, PARA_DEFAULTS, upsertParagraph, type ParagraphValue } from "../para/insertParagraph";
import { ParagraphEditor } from "../para/ParagraphEditor";
import { WriterPanel } from "../writer/WriterPanel";
import {
  insertGraph,
  installGgbBridge,
  getGraphData,
  onGraphFocus,
  onGraphFreeze,
  onGraphTool,
  addToGraph,
  visibleGraph,
  linkGraph,
  freezeGraph,
  dockGraph,
  useDocked,
  flushGraphs,
  type GgbApp,
  changeGraph,
  readGraph,
  type GraphData,
} from "../graph/graphs";
import { ProbabilityDialog } from "../probability/ProbabilityDialog";
import { insertDiagram } from "../probability/materialize";
import { graphExpressions, mergeExpressions } from "../graph/fromLatex";
import { listOf } from "../graph/list";
import { restoreKept } from "../draw/ui";
import { fieldsOf, OWN_TOOL } from "../sim/edit";
import { getSimData, insertSim, installSims, SimFocus, updateSim } from "../sim/simElement";
import { flushSims } from "../sim/store";
import type { Skeleton } from "../probability/shapes";
import { makeThumbnail } from "../export/snapshots";
import { downloadDocx } from "../word/clipboard";
import { textsOf } from "../word/fromBoard";
import { useWordClipboard } from "../word/useWordClipboard";
import { exportBoardPdf } from "../export/exportPdf";
import { toggleTheme, useTheme } from "../theme/theme";
import { askConfirm, askText, toast } from "../ui/dialogs";
import type { MenuItem, MenuSection } from "../ui/Menu";
import { CARRIED_KEYS, DEFAULT_APP_STATE, HIGHLIGHTER } from "./boardDefaults";
import { contentKey, customKind, isEditable, isKnownEmbed, isTypingTarget, renderEmbed, simTitle } from "./boardItems";
import { ContextBar } from "./ContextBar";
import { contextActions } from "./contextActions";
import { insertAxes } from "./axesActions";
import { AxesBars } from "./AxesBars";
import { BoardWelcome } from "./BoardWelcome";
import { Calculator } from "../calc/ui/Calculator";
import { PenBar } from "./PenBar";
import { PresentBar } from "./PresentBar";
import { questionItem } from "../exercises/find";
import { sheetItem } from "../library/sheets/types";
import type { Hit } from "../search/find";
import { take } from "../search/handoff";
import type { Outcome } from "../both/operate";
import { nextNumber, numberedIn } from "./numbers";
import { OperateBar } from "./OperateBar";
import { RefLinks } from "./RefLinks";
import { SubstituteBar } from "./SubstituteBar";
import { Instruments } from "../instruments/Instruments";
import { tidyPage } from "./tidyPage";
import { TopBar, type SaveState } from "./TopBar";
import { usePresenting } from "./usePresenting";
import { useBoardLock, type BoardLock } from "./useBoardLock";
import { useRightEdge } from "./useRightEdge";
import { useShortcuts } from "./useShortcuts";
import { useTeacherWindow } from "./useTeacherWindow";
import type { BoardActions, FigureSource } from "./boardActions";
import { hasPanel, ToolHost } from "./ToolHost";
import { upsertSvg } from "./svgElement";
import { DockedGraph } from "../graph/DockedGraph";
import { GraphFocus } from "../graph/GraphFocus";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { insertPicture, newPhotos, setPhotoColors } from "./photoActions";
import { PdfDialog } from "../pdf/PdfDialog";
import { openTeacherWindow, type BoardState, type ToBoard } from "../teacher/channel";

const SearchWindow = lazy(() => import("../search/SearchWindow"));

const SAVE_DELAY = 1000;
/** The size and the colour of an equation, for the line that is written under it. */
const styleOf = (api: ExcalidrawImperativeAPI, id: string) => {
  const math = getMathData(api.getSceneElements().find((el) => el.id === id));
  return math ? { fontSize: math.fontSize, color: math.color } : {};
};

/** What the editor under the board is working on. A new `key` starts a fresh editor. */
type EditorState = { key: number; existing?: ExcalidrawImageElement } & (
  | { kind: "math"; initial?: Partial<EquationValue> }
  | { kind: "para"; initial?: Partial<ParagraphValue> }
  | { kind: "page"; initial?: ParagraphValue }
);

/** A tool that is open beside the board. `replace` is the item it was opened from: a group of a figure, or a simulation. */
interface OpenTool {
  id: ToolId;
  key: number;
  selected?: string;
  replace?: string;
  /** The graph that the tool made and goes on changing. */
  linked?: string;
}

interface BoardProps {
  boardId: string;
  /** The page to open, from 1. */
  page?: number;
  onExit: (studentId?: string) => void;
  onRestored: () => void;
}

/** A lesson is open in one tab at a time, so that two tabs never save over each other. */
export function BoardScreen(props: BoardProps) {
  const lock = useBoardLock(props.boardId);
  if (lock.state === "waiting") return <div className="center-message">טוען…</div>;
  if (lock.state === "elsewhere") {
    return (
      <div className="center-message">
        <p>השיעור הזה פתוח בטאב או בחלון אחר.<br />כדי שהעבודה לא תידרס, הוא נפתח במקום אחד בכל פעם.</p>
        <div className="button-row">
          <button className="btn primary" onClick={lock.take}>העבר את השיעור לכאן</button>
          <button className="btn" onClick={() => props.onExit()}>חזור למסך הבית</button>
        </div>
      </div>
    );
  }
  return <Board {...props} lastSave={lock.lastSave} />;
}

function Board({ boardId, page: firstPage = 1, onExit, onRestored, lastSave }: BoardProps & Pick<BoardLock, "lastSave">) {
  const [meta, setMeta] = useState<BoardMeta | null>(null);
  const [student, setStudent] = useState<Student | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(() => loadSetting("panelOpen"));
  const [searching, setSearching] = useState(false);
  const [snippets, setSnippets] = useState<LibraryItem[]>([]);
  const [snippetDialog, setSnippetDialog] = useState<{ item: LibraryItem; isNew: boolean } | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [notFound, setNotFound] = useState(false);
  const contentRef = useRef<BoardContent | null>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [deletedOpen, setDeletedOpen] = useState(false);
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
  const { presenting, presentPanel, setPresentPanel, togglePresenting, shownTool } = usePresenting(tool);
  const [exporting, setExporting] = useState(false);

  const lastHashRef = useRef<number | null>(null);
  const dirtyRef = useRef(false);
  const writingRef = useRef<Promise<void>>(Promise.resolve());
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
      setPageIndex(Math.min(Math.max(firstPage, 1), board.content.pages.length) - 1);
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
  /** Copies the live scene of the current page into contentRef. Says whether the page was only scrolled, or not even that. */
  const captureCurrentPage = useCallback((): "same" | "view" | "changed" => {
    const api = apiRef.current;
    const content = contentRef.current;
    if (!api || !content) return "same";
    const page = content.pages[pageIndexRef.current];
    if (!page) return "same";
    flushSims();
    flushGraphs();
    const key = contentKey(api.getSceneElementsIncludingDeleted(), api.getFiles());
    const before = JSON.stringify(page.view);
    const s = api.getAppState();
    page.elements = api.getSceneElements();
    page.view = { scrollX: s.scrollX, scrollY: s.scrollY, zoom: s.zoom.value, width: canvasRef.current?.clientWidth };
    content.files = { ...content.files, ...api.getFiles() };
    for (const key of CARRIED_KEYS) (carriedRef.current as Record<string, unknown>)[key] = s[key];
    if (highlighterPrevRef.current) Object.assign(carriedRef.current, highlighterPrevRef.current);
    if (lastHashRef.current !== null && key !== lastHashRef.current) return "changed";
    return JSON.stringify(page.view) === before ? "same" : "view";
  }, []);

  /** Writes the lesson after the writes before it, so that waiting for the last one is waiting for all of them. */
  const write = useCallback((content: BoardContent, changed: boolean, drawn?: Page) => {
    if (changed) setSaveState("saving");
    writingRef.current = writingRef.current.then(async () => {
      try {
        if (drawn) drawn.thumbnail = await makeThumbnail(drawn.elements, content.files);
        await saveBoardContent(content, { changed });
        if (!changed) return;
        setPages([...content.pages]);
        if (!dirtyRef.current) setSaveState("saved");
      } catch (e) {
        console.error(e);
        dirtyRef.current ||= changed;
        setSaveState("error");
      }
    });
    return writingRef.current;
  }, []);

  /** Saves what isn't saved yet. The scene is read right away, before the canvas can change. */
  const saveNow = useCallback((): Promise<void> => {
    window.clearTimeout(saveTimerRef.current);
    const content = contentRef.current;
    if (!content) return writingRef.current;
    const captured = captureCurrentPage();
    const changed = dirtyRef.current || captured === "changed";
    if (!changed && captured === "same") return writingRef.current;
    dirtyRef.current = false;
    return write(content, changed, changed ? content.pages[pageIndexRef.current] : undefined);
  }, [captureCurrentPage, write]);

  const scheduleSave = useCallback(() => {
    dirtyRef.current = true;
    setSaveState("dirty");
    window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(saveNow, SAVE_DELAY);
  }, [saveNow]);

  // Closing the lesson in any way, also with the browser's Back button. This runs before the canvas is taken down,
  // because an empty canvas would be saved over the page.
  useLayoutEffect(
    () => () => {
      window.clearTimeout(saveTimerRef.current);
      lastSave(saveNow);
      contentRef.current = null;
    },
    [saveNow, lastSave],
  );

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
      const key = contentKey(elements, files);
      if (lastHashRef.current === null) {
        lastHashRef.current = key; // first render of a page — nothing changed yet
      } else if (key !== lastHashRef.current) {
        lastHashRef.current = key;
        scheduleSave();
      }

      const beside = dockedRef.current;
      if (beside && !elements.some((e) => e.id === beside && !e.isDeleted)) queueMicrotask(() => dockGraph(null));

      const selected = selectedOf(elements, appState.selectedElementIds);
      setSelectedKind(customKind(selected));
      setSelectedLatex(plainLatex(selected));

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
      await write(content, true);
    },
    [saveNow, write],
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
  /** The page goes to the trash of the lesson, unless it's empty. */
  const deletePage = async () => {
    if (pages.length <= 1) return;
    let deleted: Page | null = null;
    await mutatePages((pages, cur) => {
      const [page] = pages.splice(cur, 1);
      const content = contentRef.current!;
      if (page.elements.some((el) => !el.isDeleted)) {
        deleted = page;
        content.trash = [{ page, index: cur, deletedAt: Date.now() }, ...(content.trash ?? [])];
      }
      return Math.min(cur, pages.length - 1);
    });
    const id = (deleted as Page | null)?.id;
    if (id) toast("העמוד נמחק.", "info", { label: "בטל", run: () => void restorePage(id) });
  };
  const restorePage = async (id: string) => {
    const content = contentRef.current;
    const found = content?.trash?.find((t) => t.page.id === id);
    if (!content || !found) return;
    await mutatePages((pages) => {
      content.trash = content.trash!.filter((t) => t !== found);
      const index = Math.min(found.index, pages.length);
      pages.splice(index, 0, found.page);
      return index;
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
  /** The equation whose parts are being coloured. */
  const [colouring, setColouring] = useState<string | null>(null);
  const [calculator, setCalculator] = useState(false);
  const [instruments, setInstruments] = useState(false);
  /** The equation that a number is being put in. */
  const [substituting, setSubstituting] = useState<string | null>(null);
  /** The equation that an operation is being done on both of its sides. */
  const [operating, setOperating] = useState<string | null>(null);
  const typing = substituting ?? operating;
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
    if (para) setEditor({ key: Date.now(), kind: para.page ? "page" : "para", existing: el, initial: para });
  }, []);
  const openWriter = useCallback(() => setEditor((open) => (open?.kind === "page" ? open : { key: Date.now(), kind: "page" })), []);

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

  // ---------- numbered equations ----------
  /** All the numbered equations of the lesson, with the page as it is now. */
  const numbers = useCallback(() => {
    const pages = contentRef.current?.pages ?? [];
    const current = pageIndexRef.current;
    const live = apiRef.current?.getSceneElements();
    return numberedIn(pages.map((p, i) => (i === current && live ? { elements: live } : p)), current);
  }, []);
  const toggleNumber = (el: ExcalidrawImageElement) =>
    insertSafely((api) => {
      const math = getMathData(el);
      if (math) upsertEquation(api, { ...math, number: math.number ? undefined : nextNumber(numbers().keys()) }, el);
    });
  /** The operation beside the equation and the new line under it. The bar goes on to the new line. */
  const addOperation = (out: Outcome, el: ExcalidrawImageElement) =>
    insertSafely((api) => {
      setOperating(addLine(api, el, out));
    });
  const tidyUp = () => {
    if (!api) return;
    const { moved, stayed } = tidyPage(api);
    const left = stayed ? stayed === 1 ? " פריט אחד נשאר במקום, כי יש עליו ציור ביד." : ` ${stayed} פריטים נשארו במקום, כי יש עליהם ציור ביד.` : "";
    toast(moved ? `העמוד סודר.${left} Ctrl+Z מחזיר.` : `אין מה לסדר בעמוד.${left}`);
  };
  const jumpRef = useRef<string | null>(null);
  const showItem = (api: ExcalidrawImperativeAPI, id: string) => {
    const el = api.getSceneElements().find((x) => x.id === id);
    if (!el) return;
    api.updateScene({ appState: { selectedElementIds: { [id]: true }, selectedGroupIds: {} } });
    ensureVisible(api, [el]);
  };
  const jumpTo = async (n: number) => {
    const target = numbers().get(n);
    if (!target || !apiRef.current) return;
    const from = pageIndexRef.current;
    if (target.page === from) return showItem(apiRef.current, target.id);
    jumpRef.current = target.id;
    await switchToPage(target.page);
    toast(`משוואה (${n}) בעמוד ${target.page + 1}.`, "info", { label: "חזור", run: () => void switchToPage(from) });
  };
  useEffect(() => {
    const id = jumpRef.current;
    if (!api || !id) return;
    jumpRef.current = null;
    const wait = () => (apiRef.current !== api ? undefined : api.getAppState().isLoading ? void window.setTimeout(wait, 50) : showItem(api, id));
    window.setTimeout(wait, 60);
  }, [api]);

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

  toolRef.current = ({ link, source: saved }) => {
    if (!link || !saved) return;
    const source = currentSource(saved);
    if (!hasPanel(source.tool)) return;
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
    setTool({ id: OWN_TOOL[data.sim] ?? "sims", key: Date.now(), replace: el.id });
  };

  const editGraph = (id: string) => {
    const api = apiRef.current;
    if (!api) return;
    restoreKept({ "graphs.list": listOf(readGraph(api, id)) });
    setTool({ id: "graphs", key: Date.now(), replace: id });
  };

  useRightEdge(api, canvasRef, () => contentRef.current?.pages[pageIndexRef.current]?.view?.width);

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

  /** What was chosen in the search window. */
  const openHit = (hit: Hit) => {
    if (hit.kind === "tool") openTool(hit.id);
    else if (hit.kind === "sim") boardActions.simulation(hit.id);
    else if (hit.kind === "card") insertItem(hit.item);
    else if (hit.kind === "exercise") insertItem(questionItem(hit.exercise));
    else if (hit.kind === "sheet") insertItem(sheetItem(hit.sheet));
    else if (hit.kind === "lesson") {
      if (hit.board.id !== boardId) window.open(`${window.location.pathname}#/board/${hit.board.id}${hit.page ? `/${hit.page}` : ""}`, "_blank");
      else if (hit.page) void switchToPage(hit.page - 1);
    }
  };

  // something that was found on the home screen comes with the new lesson
  const openHitRef = useRef(openHit);
  openHitRef.current = openHit;
  useEffect(() => {
    const hit = api && take(boardId);
    if (!hit) return;
    // the canvas throws away what is added before it has loaded the page
    const wait = () => (apiRef.current && !apiRef.current.getAppState().isLoading ? openHitRef.current(hit) : void window.setTimeout(wait, 50));
    window.setTimeout(wait, 100);
  }, [api, boardId]);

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
    if (id === "calculator") return setCalculator((open) => !open);
    if (id === "instruments") return setInstruments((open) => !open);
    rememberTool(id);
    if (id === "prob") setProbDialog({});
    else if (id === "graph") addGraph("graphing");
    else if (hasPanel(id)) {
      const el = apiRef.current ? singleSelected(apiRef.current) : null;
      setTool({ id, key: Date.now(), selected: plainLatex(el) ?? undefined });
    }
  };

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
    axes: (config) => insertSafely((api) => insertAxes(api, config)),
  };
  /** For a tool that was opened from an item: it changes that item instead of adding another one. */
  const replace = tool?.replace;
  const toolActions: BoardActions = replace
    ? {
        ...boardActions,
        axes: (config) => insertSafely((api) => insertAxes(api, config, replace)),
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
  const boardState: BoardState = {
    title: meta?.title ?? "",
    profileId: meta?.profile ?? student?.profile ?? DEFAULT_PROFILE,
    studentId: student?.id ?? null,
    selected: selectedLatex,
    page: pageIndex + 1,
    pageCount: pages.length,
  };
  const onTeacher = (message: ToBoard) => {
    if (message.type === "hello") {
      setPanelOpen(false); // the teacher window has its own panel, so the student gets a bigger board
    } else if (message.type === "bye") setPanelOpen(loadSetting("panelOpen"));
    else if (message.type === "do") (boardActions[message.action] as (...args: unknown[]) => void)(...message.args);
    else if (message.type === "insert") insertItem(message.item);
    else if (message.type === "edit") editItem(message.item);
    else if (message.type === "tool") openTool(message.id);
    else if (student) void db.students.get(student.id).then((s) => s && setStudent(s));
  };
  useTeacherWindow(boardId, meta && pages.length > 0 ? boardState : null, onTeacher);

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

  useWordClipboard(api);
  useShortcuts(api, {
    search: () => setSearching(true),
    present: () => void togglePresenting(false),
    help: () => setShortcutsOpen(true),
    turnPage: presenting
      ? (delta) => {
          const next = pageIndexRef.current + delta;
          if (next >= 0 && next < (contentRef.current?.pages.length ?? 0)) void switchToPage(next);
        }
      : null,
    equation: () => openEquationEditor(),
    paragraph: () => openParagraphEditor(),
    writer: openWriter,
    tools: () => document.querySelector<HTMLElement>('button[data-menu="tools"]')?.click(),
    tool: (id) => openTool(id),
    graph: addGraph,
    marker: activateHighlighter,
    tidy: tidyUp,
    edit: openEditorFor,
  });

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

  /** The text and the equations of all the pages. */
  const exportWord = async () => {
    if (!meta || !contentRef.current) return;
    await saveNow();
    const texts = contentRef.current.pages.flatMap((page) => textsOf(page.elements));
    if (!texts.length) return toast("אין בשיעור טקסט או משוואות להעביר ל-Word", "error");
    downloadDocx(texts, meta.title);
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
  const { recent, favourites } = useToolMemory();
  const toolItem = (id: ToolId): MenuItem => {
    const t = toolInfo(id, profileId);
    return { id, icon: t.icon, label: t.title, description: t.description, shortcut: t.shortcut, onSelect: () => openTool(id), star: { on: favourites.includes(id), toggle: () => toggleFavourite(id) } };
  };
  const groups = toolGroups(profileId);
  const offered = (id: ToolId) => !PROFILES[profileId].closed || groups.some((g) => g.tools.includes(id));
  const toolSections: MenuSection[] = [
    { title: "מועדפים", chips: true, items: favourites.filter(offered).map(toolItem) },
    { title: "אחרונים", chips: true, items: recent.filter(offered).map(toolItem) },
    ...groups.map((g) => ({ title: g.title, main: g.main, items: g.tools.map(toolItem) })),
  ].filter((s) => s.items.length > 0);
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
        <TopBar
          meta={meta}
          student={student}
          profileId={profileId}
          saveState={saveState}
          exporting={exporting}
          knowledgeOpen={panelOpen && !tool}
          graphItems={graphItems}
          toolSections={toolSections}
          onExit={() => void exit()}
          onRename={(title) => void renameBoard(title)}
          onProfile={(id) => void setLessonProfile(id)}
          onEquation={() => openEquationEditor()}
          onParagraph={() => openParagraphEditor()}
          onWriter={openWriter}
          onKnowledge={toggleKnowledge}
          onTidy={tidyUp}
          onWord={() => void exportWord()}
          onPdf={() => void exportPdf()}
          onImport={() => setPdfOpen(true)}
          onTeacher={showTeacherWindow}
          onTemplate={() => void saveTemplate()}
          onSettings={() => setSettingsOpen(true)}
          onShortcuts={() => setShortcutsOpen(true)}
          onPresent={() => void togglePresenting(true)}
        />
      )}

      <div className={`board-body ${docked ? (shownTool ? "split with-tool" : "split") : ""}`}>
        {!presenting && (
          <PagesPanel
            pages={pages}
            current={pageIndex}
            onSelect={switchToPage}
            onAdd={addPage}
            onDuplicate={duplicatePage}
            onDelete={() => void deletePage()}
            deletedCount={contentRef.current?.trash?.length ?? 0}
            onDeleted={() => setDeletedOpen(true)}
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
            {!editor && <BoardWelcome onEquation={() => openEquationEditor()} onParagraph={() => openParagraphEditor()} onWriter={openWriter} onGraph={addGraph} onProbability={() => setProbDialog({})} />}
            <MainMenu>
              <MainMenu.DefaultItems.SaveAsImage />
              <MainMenu.DefaultItems.ClearCanvas />
              <MainMenu.DefaultItems.ChangeCanvasBackground />
              <MainMenu.Item onSelect={toggleTheme}>החלף בין כהה לבהיר</MainMenu.Item>
            </MainMenu>
          </Excalidraw>
          {api && colouring && !editor && <PartsColoring key={colouring} api={api} id={colouring} onClose={() => setColouring(null)} />}
          {api && substituting && !editor && !colouring && <SubstituteBar key={substituting} api={api} id={substituting} onAdd={(latex) => insertSafely((a) => upsertEquation(a, { ...EQUATION_DEFAULTS, ...styleOf(a, substituting), latex }))} onClose={() => setSubstituting(null)} />}
          {api && operating && !editor && !colouring && <OperateBar key={operating} api={api} id={operating} numbers={numbers()} onAdd={addOperation} onClear={(el) => insertSafely((a) => { upsertEquation(a, { ...getMathData(el)!, mark: undefined }, el); })} onClose={() => setOperating((now) => (now === operating ? null : now)) /* the bar may already be at the next line */} />}
          {api && <RefLinks api={api} known={numbers} onJump={(n) => void jumpTo(n)} />}
          {api && ((!colouring && !typing) || editor) && (
            <ContextBar
              api={api}
              actionsFor={(el) =>
                contextActions(api, el, {
                  edit: openEditorFor,
                  nextLine: openEquationEditor,
                  save: saveToLibrary,
                  graph: showInGraph,
                  tool: openTool,
                  simulation: boardActions.simulation,
                  editFigure,
                  editGraph,
                  editSim,
                  colour: (item) => setColouring(item.id),
                  substitute: (item) => setSubstituting(item.id),
                  operate: (item) => setOperating(item.id),
                  number: toggleNumber,
                })
              }
            />
          )}
          {calculator && <Calculator onInsert={(latex) => boardActions.equation(latex)} onClose={() => { setCalculator(false); document.querySelector<HTMLElement>(".excalidraw-container")?.focus(); }} />}
          {api && !colouring && <AxesBars api={api} onEdit={(id, config) => { restoreKept({ "axes.edited": config }); setTool({ id: "axes", key: Date.now(), replace: id }); }} />}
          {api && instruments && !colouring && <Instruments key={`instruments-${page.id}`} api={api} onClose={() => { setInstruments(false); document.querySelector<HTMLElement>(".excalidraw-container")?.focus(); }} />}
          <PenBar
            instruments={instruments}
            onInstruments={() => setInstruments((open) => !open)}
            api={api}
            onSelect={() => api?.setActiveTool({ type: "selection" })}
            onPen={activatePen}
            onMarker={activateHighlighter}
            onEraser={() => api?.setActiveTool({ type: "eraser" })}
            onLaser={() => api?.setActiveTool({ type: "laser" })}
          >
            {presenting && (
              <PresentBar
                pageIndex={pageIndex}
                pageCount={pages.length}
                toolOpen={shownTool !== null}
                knowledgeOpen={knowledgeShown}
                graphItems={graphItems}
                toolSections={toolSections}
                onEquation={() => openEquationEditor()}
                onKnowledge={toggleKnowledge}
                onPage={(index) => void switchToPage(index)}
                onStop={() => void togglePresenting(false)}
              />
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
        {editor?.kind === "page" && (
          <WriterPanel
            key={editor.key}
            initial={editor.initial}
            editingId={editor.existing?.id}
            onSubmit={(value) => onEditorSubmit((api, existing) => upsertParagraph(api, value, existing), "done")}
            onClose={closeEditor}
          />
        )}
        {tool && (
          <div style={{ display: shownTool && editor?.kind !== "page" ? "contents" : "none" }}>
            <ToolHost profile={profileId} linked={tool.linked} key={tool.key} id={tool.id} selected={tool.selected} editing={Boolean(tool.replace)} board={toolActions} onClose={closeTool} />
          </div>
        )}
        {(knowledgeShown || (presenting && panelOpen && !tool)) && (
          <div style={{ display: knowledgeShown && editor?.kind !== "page" ? "contents" : "none" }}>
          <KnowledgePanel
            profileId={profileId}
            student={student}
            snippets={snippets}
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
      {deletedOpen && (
        <DeletedPages
          pages={contentRef.current?.trash ?? []}
          onClose={() => setDeletedOpen(false)}
          onRestore={(id) => {
            setDeletedOpen(false);
            void restorePage(id);
          }}
        />
      )}
      {shortcutsOpen && <ShortcutsDialog onClose={() => setShortcutsOpen(false)} />}
      {searching && <Suspense fallback={null}><SearchWindow profile={profileId} studentId={meta?.studentId} boardId={boardId} onPick={openHit} onClose={() => setSearching(false)} /></Suspense>}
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
