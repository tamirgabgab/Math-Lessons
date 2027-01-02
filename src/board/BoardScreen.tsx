import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  CaptureUpdateAction,
  Excalidraw,
  newElementWith,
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
  newId,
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
import type { GroupId } from "../home/settings/rows";
import { KnowledgePanel } from "../library/KnowledgePanel";
import { SnippetDialog } from "../library/SnippetDialog";
import type { LibraryItem } from "../library/types";
import { loadSetting, saveSetting, type PageBackground } from "../settings";
import { currentSource } from "./oldTools";
import { rememberTool, toggleFavourite, useToolMemory } from "./toolMemory";
import { toolGroups, toolInfo } from "./tools";
import { DeletedPages } from "./DeletedPages";
import { copySelected, focusBoard, keepFocus, PASSED, pressKey, pressUndo, scenePoint } from "./overlay";
import { Flash, GotoMarks } from "./GotoMarks";
import { LinkDialog } from "./LinkDialog";
import { gotoOf, withGoto, type Goto } from "./links";
import { duplicated, moved, pageTitle, removed, restored, shifted, stay, withBackground, withName, type Ids, type Taken } from "./pages";
import { PagesOverview, type PagesActions } from "./PagesOverview";
import { boxOf, unitsOf } from "./units";
import { PagesPanel } from "./PagesPanel";
import { PartsColoring } from "./PartsColoring";
import { elementAtClientPoint, ensureVisible, isNote, itemsAt, selectedOf, selectItem, singleSelected } from "./sceneUtils";
import { HereMark, HereMenu, openCanvasMenu, type Here } from "./HereMenu";
import { pasteAt } from "./pasteAt";
import type { Point } from "./placement";
import { compareLines, deleteLines, equationAbove, goToLine, keepChanges, moveLine, painted, solutionLines } from "./lineActions";
import { ChangesView, type Compared } from "../part/ChangesView";
import { PartBar, type PartLine } from "../part/PartBar";
import { hasParts } from "../part/work";
import type { Range } from "../math/parts";
import { partColor } from "./useParts";
import { setSpot } from "./spot";
import { useDropTarget } from "./useDropTarget";
import { EquationEditor, type SubmitMode } from "../math/EquationEditor";
import { addLine, equationDefaults, getMathData, insertEquations, isMathElement, plainLatex, upsertEquation, type EquationValue } from "../math/insertEquation";
import { getParaData, paraDefaults, upsertParagraph, type ParagraphValue } from "../para/insertParagraph";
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
  pickOn,
  readGraph,
  seenIn,
  sameWindow,
  isPlaneGraph,
  keepLive,
  type GraphData,
} from "../graph/graphs";
import { FollowLines } from "../graph/FollowLines";
import { followGraph, settleAll, unfollow } from "../graph/followActions";
import { ProbabilityDialog } from "../probability/ProbabilityDialog";
import { insertDiagram, selectedFigure } from "../probability/materialize";
import { graphExpressions, mergeExpressions } from "../graph/fromLatex";
import { listOf } from "../graph/list";
import { boardRows, type BoardRow } from "../graph/toBoard";
import { restoreKept } from "../draw/ui";
import { CircuitTool } from "../circuit/CircuitTool";
import { InsideTool } from "../draw/InsideTool";
import { selectCircuit, showCircuit } from "../circuit/circuitActions";
import { ForceTool } from "../forces/ForceTool";
import { fieldsOf, toolOf } from "../sim/edit";
import { ltr } from "../sim/svg";
import { getSimData, insertSim, installSims, keepSims, SimFocus, updateSim } from "../sim/simElement";
import { flushSims } from "../sim/store";
import type { Skeleton } from "../probability/shapes";
import { makeThumbnail } from "../export/snapshots";
import { copyPicture } from "../export/copyPicture";
import { copyText, downloadDocx } from "../word/clipboard";
import { leftOut, textsOf } from "../word/fromBoard";
import { plainText } from "../word/plain";
import { useWordClipboard } from "../word/useWordClipboard";
import { exportBoardPdf } from "../export/exportPdf";
import { downloadLatex } from "../export/exportLatex";
import { toggleTheme, useTheme } from "../theme/theme";
import { askConfirm, askText, toast } from "../ui/dialogs";
import { CanFloat } from "../ui/ToolPanel";
import { resizeEmbed } from "./embedActions";
import { onEmbedSize } from "./EmbedSizes";
import { Icon, type IconName } from "../ui/icons";
import type { MenuItem, MenuSection } from "../ui/Menu";
import { useSettingsVersion } from "../useSettings";
import { canvasLook, isCanvasGrid, PAPERS, WHITE } from "./background";
import { CARRIED_KEYS, defaultAppState, marker } from "./boardDefaults";
import { restyle, wouldChange, type ApplyKey } from "./changeItems";
import { contentKey, customKind, isEditable, isKnownEmbed, isTypingTarget, renderEmbed, simTitle } from "./boardItems";
import { addBrace, bracedItems, changeBrace, getBraceData, isBrace, useBraces } from "./braceActions";
import type { Closed } from "./closed";
import { forgetClosed, keepClosed, readClosed } from "./closedDraft";
import { clearInk, useInk, useInkEraser } from "./inkActions";
import { LabelTool } from "./LabelTool";
import { ApproachBar } from "./ApproachBar";
import { ChangeBar, PartsBar } from "./ChangeBar";
import { FractionsBar } from "./FractionsBar";
import { negateUnder } from "./negateActions";
import { insertLimitTable } from "./limitActions";
import { firstXs } from "../values/limitTable";
import { ForcesBar } from "./ForcesBar";
import { RowsBar } from "./RowsBar";
import { PickTool } from "./PickTool";
import { addRows } from "./matrixActions";
import { signsOf } from "../study/signs";
import { splitCases, uniteCases } from "./caseActions";
import { Lasso } from "./Lasso";
import { JoinDrag } from "./JoinDrag";
import { reverseTree } from "./treeActions";
import { addUnder, breakLine, joinLines, putUnder, selectedEquations, splitSystem } from "./systemActions";
import { BraceBar } from "./BraceBar";
import { BrushTool } from "./BrushTool";
import { WordsTool } from "./WordsTool";
import { ContextBar, type ContextAction } from "./ContextBar";
import { greyOf } from "../sim/circles/grey";
import { ofPhoto } from "../sim/circles/circlesSim";
import { unwrapRaster } from "./photo";
import { arrowActions, turnAction, circleActions, dynamicActions, contextActions } from "./contextActions";
import { insertAxes } from "./axesActions";
import { AxesBars } from "./AxesBars";
import { equationOf } from "./axesEquation";
import { Covers } from "./Covers";
import { BoardWelcome } from "./BoardWelcome";
import { Calculator } from "../calc/ui/Calculator";
import { PageBackdrop } from "./PageBackdrop";
import { PenBar } from "./PenBar";
import { PresentBar } from "./PresentBar";
import { questionItem } from "../exercises/find";
import { sheetItem } from "../library/sheets/types";
import type { Hit } from "../search/find";
import { take } from "../search/handoff";
import { DRAW_TOOLS, type DrawTool, ACTIONS, keysOf, SHAPES, withKeys, type ActionId, type BoardAction, type Shape } from "./keys";
import { GraphRowsDialog } from "./GraphRowsDialog";
import { LetterDialog } from "./LetterDialog";
import type { Look } from "./look";
import { applyLook, lookOf } from "./lookActions";
import { nextNumber, numberedIn } from "./numbers";
import { OperateBar, operateOn } from "./OperateBar";
import { RefLinks } from "./RefLinks";
import { withDecimals } from "../calc/decimals";
import { totalOf, valuesIn } from "../calc/total";
import { changeIntegral } from "../substitute/integral";
import { partsOf } from "../substitute/byParts";
import { splitFrom, type Way } from "../substitute/fractions";
import { hopitalOf } from "../steps/hopital";
import { substitution } from "../substitute/substitute";
import { SubstituteBar } from "./SubstituteBar";
import { addResultant, arrowsIn, vectorOf } from "./vectorActions";
import { VectorBar } from "./VectorBar";
import { ConvertBar, convertTo } from "./ConvertBar";
import { ValuesBar } from "./ValuesBar";
import { insertValues, pointsToAxes, pointsToGraph } from "./valuesActions";
import { Instruments } from "../instruments/Instruments";
import { MoveDialog } from "./MoveDialog";
import { itemsToMove, useMoves } from "./moveItems";
import { isPinOf, PinnedItem, pinOf } from "./PinnedItem";
import { SheetLines } from "./SheetLines";
import { Straighten } from "./Straighten";
import { SpaceTool } from "./SpaceTool";
import { isStamp, stampSelected, stampTargets } from "./stampActions";
import { allStamps, type Stamp } from "./stamps";
import { StampTool } from "./StampTool";
import { StudentBar } from "./StudentBar";
import { useCloseUp } from "./useCloseUp";
import type { Align } from "./align";
import { alignSelected, selectedItems, tidyPage } from "./tidyPage";
import { onlyWriting, selectWriting } from "./writingActions";
import { TopBar, type SaveState } from "./TopBar";
import { usePresenting } from "./usePresenting";
import { useBoardLock, type BoardLock } from "./useBoardLock";
import { onEquations, useRepeat } from "./useRepeat";
import { dotSize, penLine, pens, takeLine, widthOf, type Pen } from "./pens";
import { usePenLine } from "./usePenLine";
import { BondLights, BondTool } from "./BondTool";
import { FillTool } from "./FillTool";
import { MagnetLayer } from "./MagnetLayer";
import { Measures } from "./Measures";
import { CollectLayer } from "./CollectLayer";
import { AngleTool } from "./AngleTool";
import { CircleTool } from "./CircleTool";
import { DimensionTool } from "./DimensionTool";
import { FixTool, type At } from "./FixTool";
import { colorable } from "../math/colorable";
import { ParallelTool } from "./ParallelTool";
import { SectorTool } from "./SectorTool";
import { TrimTool } from "./TrimTool";
import { QuickWrite } from "./QuickWrite";
import { TurnTool } from "./TurnTool";
import { TempPen } from "./TempPen";
import { ToolWheel, type WheelTool } from "./ToolWheel";
import { PointsPanel } from "../graph/PointsPanel";
import { AreaPanel } from "../graph/AreaPanel";
import { WherePanel } from "../graph/WherePanel";
import type { GraphSeed } from "../graph/seed";
import { TangentPanel } from "../graph/TangentPanel";
import { BUILTIN } from "../library/content";
import { formulasOf } from "../library/search";
import { useRightEdge } from "./useRightEdge";
import { useFold } from "./useFold";
import { useIdle } from "./useIdle";
import { HELD_TOOLS, useShortcuts, type HeldTool } from "./useShortcuts";
import { studentLook, useStudent } from "./useStudent";
import { useTeacherWindow } from "./useTeacherWindow";
import type { BoardActions, FigureSource } from "./boardActions";
import { hasPanel, ToolHost } from "./ToolHost";
import { isCovered, upsertSvg } from "./svgElement";
import { DockedGraph } from "../graph/DockedGraph";
import { GraphFocus } from "../graph/GraphFocus";
import { SmallGraph } from "../graph/SmallGraph";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { insertPicture, newPhotos, setPhotoColors } from "./photoActions";
import { PdfDialog } from "../pdf/PdfDialog";
import { choosePages } from "../open/choose";
import { openTeacherWindow, type BoardState, type ToBoard } from "../teacher/channel";

const SearchWindow = lazy(() => import("../search/SearchWindow"));

/** What the editor under the board is working on. A new `key` starts a fresh editor. */
/** A place in the lesson that a link was followed from. */
interface Stop { page: string; view: Pick<AppState, "scrollX" | "scrollY" | "zoom"> }

type EditorState = { key: number; existing?: ExcalidrawImageElement; /** It was typed before, and isn't on the board. */ unsaved?: boolean } & (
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
  /** What is done with the graph `replace`, when it isn't its functions: the important points, tangents or areas. */
  on?: "points" | "tangent" | "area" | "where";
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
  /** Which group is open, or only that the settings are. */
  const [settingsOpen, setSettingsOpen] = useState<GroupId | boolean>(false);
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
  const [overview, setOverview] = useState(false);
  /** The item that a link is being chosen for. */
  const [linking, setLinking] = useState<{ id: string; now: Goto | null } | null>(null);
  /** A page is being chosen for the selected items. */
  const [sending, setSending] = useState(false);
  /** The places that links were followed from. */
  const [trail, setTrail] = useState<Stop[]>([]);
  const [flash, setFlash] = useState<{ id: string; key: number } | null>(null);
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
  const [selectedKind, setSelectedKind] = useState<ReturnType<typeof customKind> | "many">(null);
  const [selectedLatex, setSelectedLatex] = useState<string | null>(null);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const theme = useTheme();
  const { presenting, presentPanel, setPresentPanel, togglePresenting, shownTool } = usePresenting(tool);
  const [exporting, setExporting] = useState(false);
  const settings = useSettingsVersion();
  const { close, zoomTo, back, forget, viewToSave } = useCloseUp(api);
  /** Does Excalidraw show its own squares now? A change that we didn't make is Ctrl+'. */
  const gridRef = useRef<boolean | null>(null);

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
      if (board.content.pages.length === 0) board.content.pages.push(newPage(loadSetting("pageBackground")));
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
  useEffect(() => onEmbedSize((id, size) => { if (apiRef.current) resizeEmbed(apiRef.current, id, size); }), []);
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
    settleAll(api);
    const key = contentKey(api.getSceneElementsIncludingDeleted(), api.getFiles());
    const before = JSON.stringify(page.view);
    const s = api.getAppState();
    page.elements = api.getSceneElements();
    const view = viewToSave(s);
    page.view = { scrollX: view.scrollX, scrollY: view.scrollY, zoom: view.zoom.value, width: canvasRef.current?.clientWidth };
    content.files = { ...content.files, ...api.getFiles() };
    for (const key of CARRIED_KEYS) (carriedRef.current as Record<string, unknown>)[key] = s[key];
    if (highlighterPrevRef.current) Object.assign(carriedRef.current, highlighterPrevRef.current);
    if (lastHashRef.current !== null && key !== lastHashRef.current) return "changed";
    return JSON.stringify(page.view) === before ? "same" : "view";
  }, [viewToSave]);

  /** Writes the lesson after the writes before it, so that waiting for the last one is waiting for all of them. */
  const write = useCallback((content: BoardContent, changed: boolean, drawn: readonly Page[] = []) => {
    if (changed) setSaveState("saving");
    writingRef.current = writingRef.current.then(async () => {
      try {
        for (const page of drawn) page.thumbnail = await makeThumbnail(page.elements, content.files);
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
    return write(content, changed, changed ? [content.pages[pageIndexRef.current]] : []);
  }, [captureCurrentPage, write]);

  const scheduleSave = useCallback(() => {
    dirtyRef.current = true;
    setSaveState("dirty");
    window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(saveNow, loadSetting("saveDelay") * 1000);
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
        queueMicrotask(() => {
          if (!apiRef.current) return;
          keepLive(apiRef.current);
          keepSims(apiRef.current);
        });
      }

      if (!appState.isLoading && gridRef.current === null) {
        const mine = isCanvasGrid(contentRef.current?.pages[pageIndexRef.current]?.background);
        if (appState.gridModeEnabled === mine) gridRef.current = mine;
      } else if (!appState.isLoading && appState.gridModeEnabled !== gridRef.current) {
        gridRef.current = appState.gridModeEnabled;
        queueMicrotask(() => toggleGridRef.current());
      }

      const beside = dockedRef.current;
      if (beside && !elements.some((e) => e.id === beside && !e.isDeleted)) queueMicrotask(() => dockGraph(null));

      const selected = selectedOf(elements, appState.selectedElementIds);
      const several = selected ? [] : elements.filter((el) => !el.isDeleted && appState.selectedElementIds[el.id]);
      setSelectedKind(customKind(selected) ?? (several.length > 1 && several.every((el) => isNote(el) || customKind(el)) ? "many" : null));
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
      gridRef.current = null;
      forget();
      setBar(null);
      setEditor((ed) => (ed?.existing ? null : ed)); // the edited element is on the page we leave
      setTool((t) => (t?.replace ? null : t));
      setApi(null);
      setTrail([]); // the way back is only for a jump
      setPageIndex(index);
    },
    [saveNow, forget],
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
        gridRef.current = null;
        forget();
        setBar(null);
        setTool((t) => (t?.replace ? null : t));
        setApi(null);
      }
      setPages([...content.pages]);
      setPageIndex(next);
      await write(content, true);
    },
    [saveNow, write, forget],
  );

  const addPage = () =>
    mutatePages((pages, cur) => {
      pages.splice(cur + 1, 0, newPage(pages[cur]?.background, pages[cur]?.color));
      return cur + 1;
    });
  /** Another list of pages. The page on the screen stays, or the one with the id `show` comes instead. */
  const setAllPages = (next: (pages: readonly Page[]) => { pages: Page[]; show?: string }) =>
    mutatePages((pages, cur) => {
      const before = [...pages];
      const after = next(before);
      pages.splice(0, pages.length, ...after.pages);
      const shown = after.show ? pages.findIndex((p) => p.id === after.show) : -1;
      return shown < 0 ? stay(before, pages, cur) : shown;
    });
  /** The pages of a file of Word or LaTeX, after the page on the screen. */
  const addFromFile = async () => {
    const built = await choosePages("הוסף עמודים");
    if (!built || !contentRef.current) return;
    await setAllPages((pages) => {
      const content = contentRef.current!;
      content.files = { ...content.files, ...built.files };
      const at = pages.findIndex((p) => currentId().has(p.id)) + 1;
      return { pages: [...pages.slice(0, at), ...built.pages, ...pages.slice(at)], show: built.pages[0].id };
    });
    toast(built.pages.length === 1 ? `נוסף עמוד מהקובץ "${built.title}".` : `נוספו ${built.pages.length} עמודים מהקובץ "${built.title}".`);
  };
  const duplicatePages = async (ids: Ids, show = false): Promise<string[]> => {
    let copies: string[] = [];
    await setAllPages((pages) => {
      const out = duplicated(pages, ids, newId);
      copies = out.copies;
      return { pages: out.pages, show: show ? copies[0] : undefined };
    });
    return copies;
  };
  const currentId = (): Ids => new Set([contentRef.current?.pages[pageIndexRef.current]?.id ?? ""]);
  const duplicatePage = () => duplicatePages(currentId(), true);
  /** The pages go to the trash of the lesson, except the empty ones. One page is always left. */
  const deletePages = async (ids: Ids) => {
    let deleted: Taken[] = [];
    const here = ids.has(contentRef.current?.pages[pageIndexRef.current]?.id ?? "");
    await setAllPages((pages) => {
      const out = removed(pages, ids);
      if (!out.pages.length) return { pages: [...pages] };
      const content = contentRef.current!;
      deleted = out.taken.filter(({ page }) => page.elements.some((el) => !el.isDeleted));
      if (deleted.length) content.trash = [...deleted.map((t) => ({ ...t, deletedAt: Date.now() })), ...(content.trash ?? [])];
      return { pages: out.pages };
    });
    if (deleted.length) toast(deleted.length === 1 ? "העמוד נמחק." : `${deleted.length} עמודים נמחקו.`, "info", { label: "בטל", run: () => void restorePages(deleted.map((t) => t.page.id), here) });
  };
  const deletePage = () => deletePages(currentId());
  /** `show`: the first of them comes on the screen. */
  const restorePages = async (ids: string[], show = true) => {
    const content = contentRef.current;
    const found = content?.trash?.filter((t) => ids.includes(t.page.id)) ?? [];
    if (!content || !found.length) return;
    await setAllPages((pages) => {
      content.trash = content.trash!.filter((t) => !found.includes(t));
      return { pages: restored(pages, found), show: show ? found.reduce((a, b) => (b.index < a.index ? b : a)).page.id : undefined };
    });
  };
  const movePage = (delta: -1 | 1) => setAllPages((pages) => ({ pages: shifted(pages, currentId(), delta) }));
  const setBackgrounds = async (ids: Ids, background: PageBackground) => {
    await setAllPages((pages) => ({ pages: pages.map((p) => (ids.has(p.id) ? withBackground(p, background) : p)) }));
    const page = contentRef.current?.pages[pageIndexRef.current];
    if (page && ids.has(page.id)) showBackground(page);
  };
  const pagesActions: PagesActions = {
    open: (index) => {
      setOverview(false);
      void switchToPage(index);
    },
    move: (ids, to) => void setAllPages((pages) => ({ pages: moved(pages, ids, to) })),
    shift: (ids, by) => void setAllPages((pages) => ({ pages: shifted(pages, ids, by) })),
    duplicate: (ids) => duplicatePages(ids),
    remove: (ids) => void deletePages(ids),
    background: (ids, background) => void setBackgrounds(ids, background),
    rename: (id, name) => void setAllPages((pages) => ({ pages: pages.map((p) => (p.id === id ? withName(p, name) : p)) })),
  };

  /** What is behind the page: it stays with the page. */
  const setBackground = (background: PageBackground) => {
    const page = contentRef.current?.pages[pageIndexRef.current];
    if (!page || !apiRef.current) return;
    if (background === "squares") delete page.background;
    else page.background = background;
    showBackground(page);
    setPages([...contentRef.current!.pages]);
    scheduleSave();
  };
  const setPaper = (color: string) => {
    const page = contentRef.current?.pages[pageIndexRef.current];
    if (!page) return;
    if (color === WHITE) delete page.color;
    else page.color = color;
    showBackground(page);
    setPages([...contentRef.current!.pages]);
    scheduleSave();
  };
  const otherPaper = () => {
    const input = Object.assign(document.createElement("input"), { type: "color", value: contentRef.current?.pages[pageIndexRef.current]?.color ?? WHITE });
    input.onchange = () => setPaper(input.value);
    input.click();
  };
  const showBackground = (page: Page) => {
    const look = canvasLook(page);
    gridRef.current = look.gridModeEnabled;
    apiRef.current?.updateScene({ appState: look as AppState, captureUpdate: CaptureUpdateAction.NEVER });
  };
  const toggleGridRef = useRef(() => {});
  toggleGridRef.current = () => setBackground((contentRef.current?.pages[pageIndexRef.current]?.background ?? "squares") === "squares" ? "plain" : "squares");
  // a setting that was changed while the lesson is open is seen right away
  const [penWidths, snapItems] = [pens().map((p) => p.width).join(), loadSetting("snapItems")];
  const lookKey = JSON.stringify([loadSetting("gridSize"), loadSetting("snapGrid")]);
  const seenRef = useRef({ lookKey, penWidths, snapItems });
  useEffect(() => {
    const seen = seenRef.current;
    seenRef.current = { lookKey, penWidths, snapItems };
    const page = contentRef.current?.pages[pageIndexRef.current];
    if (!api || !page) return;
    if (seen.lookKey !== lookKey) showBackground(page);
    if (seen.penWidths !== penWidths || seen.snapItems !== snapItems) {
      const prev = highlighterPrevRef.current;
      const { currentItemStrokeColor: color, currentItemStrokeWidth: now } = { ...api.getAppState(), ...prev };
      const width = { currentItemStrokeWidth: widthOf(color, now) } as Partial<AppState>;
      if (prev) Object.assign(prev, width);
      api.updateScene({ appState: { ...(prev ? {} : width), objectsSnapModeEnabled: snapItems } as AppState, captureUpdate: CaptureUpdateAction.NEVER });
    }
  }, [api, settings]);

  /** The sizes and the colours of the settings on what is already written, in all the pages. */
  const applySettings = async (keys: ReadonlySet<ApplyKey>) => {
    const content = contentRef.current;
    if (!content) return;
    await saveNow();
    const before = [...content.pages];
    const put = async (next: readonly Page[]) => {
      const live = apiRef.current;
      if (contentRef.current !== content || !live) return;
      content.pages.splice(0, content.pages.length, ...next);
      const page = content.pages[pageIndexRef.current];
      live.addFiles(Object.values(content.files));
      showBackground(page);
      live.updateScene({ elements: page.elements, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
      live.addFiles([]); // draws the new pictures now
      setPages([...content.pages]);
      await write(content, true, content.pages);
    };
    try {
      const files = { ...content.files };
      const next = before.map((page) => restyle(page, keys, files));
      content.files = files;
      await put(next);
      const ids = before.map((p) => p.id).join();
      toast("ההגדרות הוחלו על כל העמודים של השיעור.", "info", { label: "בטל", run: () => void (async () => {
        await saveNow();
        if (content.pages.map((p) => p.id).join() === ids) await put(before);
        else toast("העמודים השתנו מאז, ולכן אי אפשר לבטל.", "error");
      })() });
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  // ---------- tools ----------
  /** A number: the line waits at this height of the screen. */
  const [spacing, setSpacing] = useState<boolean | number>(false);
  /** The menu of an empty place. */
  const [hereMenu, setHereMenu] = useState<Here | null>(null);
  /** The place that the next item goes to, and what was opened for it. */
  const [here, setHere] = useState<{ at: Point; by: "editor" | "tool" } | null>(null);
  /** When the student got the mouse, or null. */
  const [turn, setTurn] = useState<number | null>(null);
  const guest = useStudent(api, turn, () => endTurn(true));
  /** The pen of the teacher, until the student is done. */
  const penRef = useRef<Partial<AppState>>({});
  const [lettersOpen, setLettersOpen] = useState(false);
  /** The equation whose parts are being coloured. */
  const [colouring, setColouring] = useState<string | null>(null);
  const [calculator, setCalculator] = useState(false);
  const [instruments, setInstruments] = useState(false);
  /** The equation that a number is being put in. */
  const [substituting, setSubstituting] = useState<string | null>(null);
  const [converting, setConverting] = useState<string | null>(null);
  /** The arrow that gets its components. */
  const [resolving, setResolving] = useState<string | null>(null);
  /** The function that a table of values is being made for. */
  const [tabling, setTabling] = useState<string | null>(null);
  /** The equation that an operation is being done on both of its sides. */
  const [operating, setOperating] = useState<string | null>(null);
  /** The matrix that an operation is being done on its rows, the integral that gets a substitution or integration by parts, or the arrows that get their equations. */
  const [bar, setBar] = useState<{ kind: "rows" | "change" | "parts" | "fractions" | "forces" | "approach"; ids: string[] } | null>(null);
  const closeBar = () => setBar((now) => (now === bar ? null : now)); // it may already be at the next matrix
  /** The equation that one part of it is being worked on. */
  const [parting, setParting] = useState<string | null>(null);
  /** Another value in a part of an equation. */
  const [fixing, setFixing] = useState<{ id: string; at?: At } | null>(null);
  const [partNotes, setPartNotes] = useState<string[]>();
  /** Two lines, with marks on what changed between them. */
  const [compared, setCompared] = useState<Compared | null>(null);
  /** The items that get a brace, or the brace whose text is being changed. */
  const [bracing, setBracing] = useState<{ ids: string[]; id?: string } | null>(null);
  /** The stamp that every click on the board puts. */
  const [stamping, setStamping] = useState<Stamp | null>(null);
  /** The style that every click on an item gives it. */
  const [brush, setBrush] = useState<Look | null>(null);
  /** A marker for words of paragraphs is in the hand. */
  const [marking, setMarking] = useState(false);
  const typing = substituting ?? converting ?? resolving ?? tabling ?? operating ?? bar?.ids.join() ?? parting ?? fixing?.id ?? compared?.selected ?? bracing?.ids.join() ?? null;
  const [labelling, setLabelling] = useState<string[] | null>(null);
  /** Filling, cutting, dimension lines, angles, a circle through three points, a sector, a parallel line, marks that aren't kept, drawings that are reflected or turned, or an equation that is connected to a drawing. */
  const [layer, setLayer] = useState<{ tool: DrawTool } | { tool: "parallel"; id: string } | { tool: "turn"; ids: string[] } | { tool: "bond"; id: string } | null>(null);
  /** The forces, the circuit with this group or the lines inside a body are being drawn on the board. */
  const [physics, setPhysics] = useState<"forces" | { circuit: string; fresh: boolean } | { body: string } | null>(null);
  /** The tree that a probability is being read from. */
  const [branching, setBranching] = useState<string | null>(null);
  /** Where the wheel of tools is open, on the screen. */
  const [wheel, setWheel] = useState<(Point & { held: string | null }) | null>(null);
  /** An empty place that was clicked twice, in the scene. */
  const [writing, setWriting] = useState<Point | null>(null);
  /** What the editor of the equation takes from the board. */
  const insertRef = useRef<((latex: string) => void) | null>(null);
  const inHand = stamping !== null || brush !== null || marking || layer !== null || labelling !== null || branching !== null || physics !== null;
  const { remember, watch, repeat } = useRepeat(api);
  useBraces(api);
  useInk(api, turn);
  useInkEraser(api, canvasRef, turn !== null);
  usePenLine(api, canvasRef, turn === null);
  const openEquationEditor = useCallback((initial?: Partial<EquationValue>) => {
    setEditor({ key: Date.now(), kind: "math", initial });
  }, []);
  const openParagraphEditor = useCallback((initial?: Partial<ParagraphValue>) => {
    setEditor({ key: Date.now(), kind: "para", initial });
  }, []);
  const openEditorFor = useCallback((el: ExcalidrawImageElement) => {
    if (isCovered(el)) return; // it would show the answer
    if (isBrace(el)) return setBracing({ ids: [el.id], id: el.id });
    const math = getMathData(el);
    if (math) setEditor({ key: Date.now(), kind: "math", existing: el, initial: math });
    const para = getParaData(el);
    if (para) setEditor({ key: Date.now(), kind: para.page ? "page" : "para", existing: el, initial: para });
  }, []);
  const openWriter = useCallback(() => setEditor((open) => (open?.kind === "page" ? open : { key: Date.now(), kind: "page" })), []);

  const closeEditor = () => {
    setEditor(null);
    focusBoard(); // keyboard shortcuts go back to the board
  };

  /** An editor went away with something that isn't on the board. */
  const onLost = (typed: Closed) => {
    if (turn !== null) return; // of the student: what the teacher had typed is still kept
    keepClosed(typed, { board: boardId, existing: editor?.existing?.id });
    if (goneRef.current) return; // the whole lesson was closed: the next editor offers it
    toast(typed.kind === "math" ? "המשוואה נסגרה בלי להיכנס ללוח." : "הפסקה נסגרה בלי להיכנס ללוח.", "info", { label: "החזר", run: () => bringBackRef.current() });
  };
  /** What is typed in the editor now is kept in its turn. */
  const bringBack = () => {
    if (turn !== null) return toast("אפשר להחזיר כשהתלמיד מסיים.");
    const draft = readClosed();
    if (!draft) return;
    forgetClosed();
    const existing = draft.board === boardId ? apiRef.current?.getSceneElements().find((el) => el.id === draft.existing) : undefined;
    setEditor({ key: Date.now(), unsaved: true, ...(isEditable(existing) ? { existing } : {}), ...(draft.kind === "math" ? { kind: "math", initial: draft.value } : { kind: "para", initial: draft.value }) });
  };
  const goneRef = useRef(false);
  useLayoutEffect(() => {
    goneRef.current = false;
    return () => void (goneRef.current = true);
  }, []);
  const bringBackRef = useRef(bringBack);
  bringBackRef.current = bringBack;

  const leaveHere = () => {
    if (apiRef.current) setSpot(apiRef.current, null);
    setHere(null);
  };
  // the place is only for what was opened there
  useEffect(() => {
    if (!here) return;
    if (here.by === "editor" ? !editor : editor || (!tool && !probDialog)) leaveHere();
  }, [here, editor, tool, probDialog]);
  useEffect(() => setHere(null), [api]);
  useDropTarget(api, canvasRef, leaveHere);

  /** An equation that is typed now belongs to the student. */
  const mark = turn === null ? {} : { student: turn };
  const onEditorSubmit = (insert: (api: ExcalidrawImperativeAPI, existing?: ExcalidrawImageElement) => void, mode: SubmitMode) => {
    const api = apiRef.current;
    if (!api) return;
    // "next line" never changes the equation it started from
    const existing = mode === "done" ? editor?.existing : undefined;
    watch(api, existing, () => insert(api, existing));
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
  /** "עמוד 3" in a paragraph leads to a page that exists, and isn't this one. */
  const isPage = useCallback((n: number) => n >= 1 && n <= pages.length && n - 1 !== pageIndexRef.current, [pages.length]);
  const setNumber = (api: ExcalidrawImperativeAPI, el: ExcalidrawImageElement, on: boolean) =>
    void upsertEquation(api, { ...getMathData(el)!, number: on ? nextNumber(numbers().keys()) : undefined }, el);
  const toggleNumber = (el: ExcalidrawImageElement) =>
    insertSafely((api) => {
      const on = !getMathData(el)?.number;
      setNumber(api, el, on);
      remember(onEquations((a, x) => { if (Boolean(getMathData(x)?.number) !== on) setNumber(a, x, on); }));
    });
  /** Does it now, and F4 does it again on other equations. */
  const doOn = <T,>(el: ExcalidrawImageElement, run: (api: ExcalidrawImperativeAPI, x: ExcalidrawImageElement) => T, then?: (made: T) => void) =>
    insertSafely((api) => {
      const made = run(api, el);
      then?.(made);
      remember(onEquations(run));
    });
  /** The operation beside the equation and the new line under it. The bar goes on to the new line, and with a matrix to the next one. */
  const addOperation = (el: ExcalidrawImageElement, typed: string) => doOn(el, (a, x) => addLine(a, x, operateOn(plainLatex(x)!, typed, x, numbers())), setOperating);
  const addRowOperation = (el: ExcalidrawImageElement, typed: string) => doOn(el, (a, x) => addRows(a, x, typed), (id) => setBar({ kind: "rows", ids: [id] }));
  const addSubstitution = (el: ExcalidrawImageElement, typed: string) => doOn(el, (a, x) => addLine(a, x, { mark: "", next: substitution(plainLatex(x)!, typed) }));
  const addChange = (el: ExcalidrawImageElement, typed: string) => doOn(el, (a, x) => addUnder(a, x, changeIntegral(plainLatex(x)!, typed).lines));
  const addParts = (el: ExcalidrawImageElement, typed: string) => doOn(el, (a, x) => addUnder(a, x, partsOf(plainLatex(x)!, typed).lines));
  /** The next line of partial fractions, or all that is left of them. The bar goes on from the new line until the last one. */
  const addFractions = (el: ExcalidrawImageElement, way: Way, all: boolean) =>
    doOn(el, (a, x) => {
      const at = splitFrom(plainLatex(x)!, getMathData(x)!.split, way);
      if (!at) throw new Error("זו השורה האחרונה של הפירוק.");
      const { mark, next } = at;
      const lines = all ? next : next.slice(0, 1);
      const more = lines.length < next.length;
      const id = addUnder(a, x, lines.map(({ latex }) => ({ latex, ...(more ? { split: mark } : {}) })));
      return more ? id : null;
    }, (id) => setBar(id === null ? null : { kind: "fractions", ids: [id] }));
  const addConversion = (el: ExcalidrawImageElement, typed: string) => doOn(el, (a, x) => addLine(a, x, { next: convertTo(plainLatex(x)!, typed) }));
  const addApproach = (el: ExcalidrawImageElement, typed: string) => insertSafely((api) => { insertLimitTable(api, plainLatex(el)!, typed); setBar(null); });
  const addValues = (el: ExcalidrawImageElement, typed: string, empty: boolean) =>
    insertSafely((api) => {
      insertValues(api, plainLatex(el)!, typed, empty);
      setTabling(null);
    });
  const toggleDecimals = (el: ExcalidrawImageElement) =>
    insertSafely((api) => {
      const on = withDecimals(getMathData(el)!.latex, loadSetting("decimals"))?.on;
      const run = onEquations((a, x) => {
        const math = getMathData(x)!;
        const next = withDecimals(math.latex, loadSetting("decimals"));
        if (next?.on !== on) throw new Error(on ? "אין כאן ערך מדויק שאפשר לכתוב כמספר עשרוני." : "אין כאן ערך עשרוני להסיר.");
        upsertEquation(a, { ...math, latex: next!.latex }, x);
      });
      run(api, [el]);
      remember(run);
    });
  /** A line for each solution under the answer. `equation`: the one that was selected with it, and not the first above it. */
  const checkSolutions = (el: ExcalidrawImageElement, equation?: ExcalidrawImageElement) =>
    insertSafely((api) => {
      const check = (against?: ExcalidrawImageElement) => onEquations((a, x) => {
        const lines = solutionLines(a, x, against);
        if (!lines) throw new Error("לא מצאתי מעל השורה הזאת משוואה שאפשר להציב בה.");
        let at = x;
        for (const next of lines) {
          const id = addLine(a, at, { next });
          at = a.getSceneElements().find((y) => y.id === id) as ExcalidrawImageElement;
        }
      });
      check(equation)(api, [el]);
      remember(check());
    });
  /** The next line, with one part changed. The bar goes on to it. */
  const addPart = (el: ExcalidrawImageElement, range: Range, next: PartLine) =>
    insertSafely((api) => {
      const color = loadSetting("partColor") && partColor();
      setParting(addLine(api, el, color ? { next: painted(next.latex, next.ranges, color), above: painted(getMathData(el)!.latex, [range], color) } : { next: next.latex }));
      setPartNotes(next.notes);
    });
  const partSelected = () => {
    const el = selectedNow();
    const latex = plainLatex(el);
    if (!el || !latex) return toast("מסמנים קודם משוואה, ואז בוחרים בה חלק.");
    if (el.angle || !hasParts(latex)) return toast("במשוואה הזאת אין חלק שאפשר לפשט או לפרק.");
    startPart(el);
  };
  const startFix = (el: ExcalidrawElement, at?: At) => {
    closeEditor();
    emptyHands();
    setFixing({ id: el.id, at });
  };
  const startPart = (el: ExcalidrawElement) => {
    closeEditor();
    emptyHands();
    setPartNotes(undefined);
    setParting(el.id);
  };
  const compare = () => {
    if (!api) return;
    const out = compareLines(api);
    if (typeof out === "string") return toast(out);
    closeEditor();
    emptyHands();
    setCompared(out);
  };
  const moveSelected = (by: 1 | -1) => {
    const why = api && moveLine(api, by);
    if (why) toast(why);
  };
  const tidyUp = () => {
    if (!api) return;
    const { moved, stayed } = tidyPage(api);
    const left = stayed ? stayed === 1 ? " פריט אחד נשאר במקום, כי יש עליו ציור ביד." : ` ${stayed} פריטים נשארו במקום, כי יש עליהם ציור ביד.` : "";
    toast(moved ? `העמוד סודר.${left} Ctrl+Z מחזיר.` : `אין מה לסדר בעמוד.${left}`);
  };
  const wipe = () => {
    if (!api) return;
    const { gone, some } = clearInk(api);
    if (!gone) return toast(some ? "אין כתב יד על מה שמסומן. בלי סימון נמחק כתב היד של כל העמוד." : "אין כתב יד בעמוד הזה.");
    toast(`${some ? "כתב היד נמחק רק ממה שמסומן." : "כתב היד בעמוד נמחק."} Ctrl+Z מחזיר.`);
  };
  /** Everything on the page, also what is locked. The page itself stays. */
  const clearPage = async () => {
    if (!api?.getSceneElements().length) return toast("העמוד הזה כבר ריק.");
    const number = pageIndexRef.current + 1;
    if (!(await askConfirm({ title: `ניקוי עמוד ${number}`, message: "כל מה שבעמוד הזה יימחק, גם מה שנעול. Ctrl+Z מחזיר אותו.", action: "נקה את העמוד", danger: true }))) return;
    closeEditor();
    emptyHands();
    api.updateScene({ elements: api.getSceneElementsIncludingDeleted().map((el) => (el.isDeleted ? el : newElementWith(el, { isDeleted: true }))), appState: { selectedElementIds: {}, selectedGroupIds: {} }, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
    focusBoard();
  };
  const toggleFrame = (el: ExcalidrawElement | null) => {
    const math = getMathData(el);
    if (!math) return toast("מסמנים קודם את המשוואה של התשובה, ואז מוסיפים מסגרת.");
    insertSafely((api) => watch(api, el!, () => void upsertEquation(api, { ...math, frame: math.frame ? undefined : loadSetting("frameStyle") }, el as ExcalidrawImageElement)));
  };
  /** One layer over the board at a time. */
  const emptyHands = () => {
    setStamping(null);
    setBrush(null);
    setMarking(false);
    setLayer(null);
    setLabelling(null);
    setPhysics(null);
    setSpacing(false);
    setBracing(null);
    setColouring(null);
    setSubstituting(null);
    setConverting(null);
    setResolving(null);
    setTabling(null);
    setOperating(null);
    setBar(null);
    setBranching(null);
    setParting(null);
    setFixing(null);
    setCompared(null);
  };
  /** The student gets the mouse: only a pen, an eraser of its own writing, and the pages. */
  const startTurn = () => {
    if (!api) return;
    emptyHands();
    if (editor) closeEditor();
    setInstruments(false);
    setCalculator(false);
    setHere(null);
    const s = api.getAppState();
    penRef.current = { ...(Object.fromEntries(Object.keys(studentLook()).map((key) => [key, s[key as keyof AppState]])) as Partial<AppState>), ...highlighterPrevRef.current };
    highlighterPrevRef.current = null;
    api.updateScene({ appState: { ...studentLook(), selectedElementIds: {}, selectedGroupIds: {} } as AppState, captureUpdate: CaptureUpdateAction.NEVER });
    guest.choose("freedraw");
    setTurn(Date.now());
    focusBoard();
  };
  const endTurn = (keep: boolean) => {
    const api = apiRef.current;
    if (turn === null || !api) return;
    if (editor) closeEditor();
    setTurn(null);
    if (!keep) cleanTurn(turn);
    api.updateScene({ appState: penRef.current as AppState, captureUpdate: CaptureUpdateAction.NEVER });
    api.setActiveTool({ type: "selection", locked: false });
    focusBoard();
  };
  /** Takes what was written in this turn off all the pages. On this page it's a normal step of undo. */
  const cleanTurn = (turn: number) => {
    const content = contentRef.current!;
    const lost = new Map<string, ExcalidrawElement[]>();
    const change = async (fn: (elements: readonly ExcalidrawElement[], page: Page) => readonly ExcalidrawElement[]) => {
      const live = apiRef.current;
      if (contentRef.current !== content || !live) return;
      const others: Page[] = [];
      for (const [i, page] of content.pages.entries()) {
        const before = i === pageIndexRef.current ? live.getSceneElementsIncludingDeleted() : page.elements;
        const after = fn(before, page);
        if (after === before) continue;
        if (i === pageIndexRef.current) live.updateScene({ elements: after, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
        else others.push(Object.assign(page, { elements: after }));
      }
      if (others.length) await write(content, true, others);
    };
    void change((elements, page) => {
      const his = elements.filter((el) => !el.isDeleted && el.customData?.student === turn);
      if (!his.length) return elements;
      lost.set(page.id, his);
      return elements.map((el) => (his.includes(el) ? newElementWith(el, { isDeleted: true }) : el));
    });
    if (!lost.size) return;
    toast(`הכתב של התלמיד נמחק${lost.size > 1 ? ` מ-${lost.size} עמודים` : ""}.`, "info", { label: "החזר", run: () => {
      void change((elements, page) => {
        const back = lost.get(page.id);
        if (!back) return elements;
        const ids = new Set(back.map((el) => el.id));
        const here = new Set(elements.map((el) => el.id));
        return [...elements.map((el) => (ids.has(el.id) && el.isDeleted ? newElementWith(el, { isDeleted: false }) : el)), ...back.filter((el) => !here.has(el.id))];
      });
      focusBoard();
    } });
  };
  /** A brace beside the selected items. One that is selected with them grows over all of them. */
  const braceSelected = () => {
    if (!api) return;
    const { items, brace } = bracedItems(api);
    if (!items.length) return brace ? openEditorFor(brace) : toast("מסמנים קודם את המשוואות, בגרירה סביבן או בלחיצות עם Shift, ואז מוסיפים סוגר.");
    if (brace) return insertSafely((a) => changeBrace(a, brace.id, {}, items));
    emptyHands();
    closeEditor();
    setBracing({ ids: items.map((el) => el.id) });
  };
  const finishBrace = (source: string) => {
    if (!bracing) return;
    insertSafely((a) => {
      if (bracing.id) changeBrace(a, bracing.id, { source });
      else addBrace(a, a.getSceneElements().filter((el) => bracing.ids.includes(el.id)), source);
      setBracing(null);
    });
  };
  const chooseStamp = (stamp: Stamp) => {
    if (!api) return;
    if (!stampTargets(api).length) return holdStamp(stamp);
    insertSafely((a) => rememberStamp(stamp, stampSelected(a, stamp)));
  };
  const rememberStamp = (stamp: Stamp, on: boolean) => remember((a) => { stampSelected(a, stamp, on); return 1; });
  const holdStamp = (stamp: Stamp) => {
    emptyHands();
    closeEditor();
    setStamping(stamp);
  };
  const stampItems = allStamps(loadSetting("stamps"));
  const stampSections: MenuSection[] = [
    { title: "ליד השורה המסומנת, או בלחיצה על הלוח", items: stampItems.map((stamp) => ({ id: stamp.id, label: stamp.label, icon: stamp.mark ?? "stamp", onSelect: () => chooseStamp(stamp) })) },
    { items: [{ id: "free", icon: "cursor", label: "הנח בלחיצות על הלוח", description: "גם כשמסומן פריט. Esc מסיים", onSelect: () => holdStamp(stampItems[0]) }] },
  ];
  const copyStyle = (el: ExcalidrawElement | null) => {
    if (brush) return setBrush(null);
    const look = lookOf(el);
    if (!look) return toast(el ? "לפריט הזה אין עיצוב שאפשר להעתיק. אפשר ממשוואה, מפסקה, מטקסט ומציור." : "מסמנים קודם את הפריט שהעיצוב שלו טוב, ואז מעתיקים.");
    emptyHands();
    closeEditor();
    setBrush(look);
  };
  const markWords = () => {
    const on = marking;
    emptyHands();
    closeEditor();
    setMarking(!on);
  };
  const aligning = (): ContextAction[] => {
    const items = api ? selectedItems(api) : [];
    if (!api || items.length < 2 || onlyWriting(api)) return [];
    const button = (how: Align, label: string, icon: IconName, title = label): ContextAction => ({
      id: how, label, icon, title, small: true,
      onSelect: () => { if (!alignSelected(api, how)) toast("הפריטים כבר מסודרים כך."); },
    });
    return [
      button("right", "יישר לימין", "alignRight"),
      button("center", "יישר למרכז", "alignCenter"),
      button("left", "יישר לשמאל", "alignLeft"),
      ...(items.filter((i) => typeof i.sign === "number").length > 1 ? [button("sign", "יישר לפי סימן =", "solve", "סימני = זה מתחת לזה, לפי השורה העליונה. הרווחים לא משתנים")] : []),
      button("gaps", "רווחים שווים", "gaps", "אותו רווח בין כל הפריטים, בין הראשון לאחרון"),
      button("row", "על שורה אחת", "alignRow", "כל הפריטים באותו גובה, זה ליד זה"),
    ];
  };
  /** An answer and the equation that it's checked in. */
  const answerAnd = (items: ExcalidrawElement[]): ContextAction[] => {
    const pair = items.filter(isMathElement);
    if (!api || pair.length !== 2 || items.some((el) => !isNote(el) && !isMathElement(el))) return [];
    const [answer, equation] = [pair, [pair[1], pair[0]]].find(([a, b]) => solutionLines(api, a, b)) ?? [];
    return answer ? [{ id: "check", label: "בדוק פתרונות", icon: "check", title: "מציב כל פתרון במשוואה השנייה שמסומנת", onSelect: () => checkSolutions(answer, equation) }] : [];
  };
  /** The sum and the product of the values of the selected lines. */
  const totals = (lines: ExcalidrawElement[] | null): ContextAction[] => {
    const values = lines && valuesIn(lines.map((el) => plainLatex(el)!));
    if (!values) return [];
    const write = (how: "sum" | "product") => insertSafely((a) => putUnder(a, a.getSceneElementsIncludingDeleted(), boxOf(everySelected()), [totalOf(values, how)]));
    return [
      { id: "sum", label: "סכום", icon: "plus", title: "מחבר את הערכים המסומנים, וכותב מתחתיהם את התוצאה", onSelect: () => write("sum") },
      ...(values.degrees ? [] : [{ id: "product", label: "מכפלה", icon: "cross" as const, title: "מכפיל את הערכים המסומנים, וכותב מתחתיהם את התוצאה", onSelect: () => write("product") }]),
    ];
  };
  /** Graphs that are selected together and can show the same part of the plane. */
  const graphsIn = (items: ExcalidrawElement[]): ContextAction[] => {
    const graphs = items.filter(isPlaneGraph);
    if (graphs.length < 2) return [];
    const onSelect = () => insertSafely(() => {
      const { xmin, xmax, ymin, ymax } = sameWindow(graphs.map((el) => el.id));
      const [a, b, c, d] = [xmin, xmax, ymin, ymax].map((v) => ltr(String(Number(v.toPrecision(3)))));
      toast(`בגרפים רואים עכשיו x מ-${a} עד ${b}, ו-y מ-${c} עד ${d}.`);
    });
    return [{ id: "window", label: "אותו חלון", icon: "axes", title: "כל הגרפים המסומנים מציגים אותו טווח של x ושל y, שמכיל את מה שרואים בכולם. אחר כך כל גרף זז לבד", onSelect }];
  };
  const addSum = (arrows: ExcalidrawElement[]) =>
    insertSafely((a) => {
      if (!addResultant(a, arrows)) toast("השקול צויר לפי אורך החצים. כדי לקבל מספרים, כותבים גודל לכל חץ בכפתור 'רכיבים'.");
    });
  const startForces = (arrows: ExcalidrawElement[]) => { emptyHands(); closeEditor(); setBar({ kind: "forces", ids: arrows.filter((el) => !vectorOf(el)?.sum).map((el) => el.id) }); };
  const addForces = (lines: string[]) =>
    insertSafely((a) => {
      const { selectedElementIds: on } = a.getAppState();
      // on a photo the lines go under all of it
      putUnder(a, a.getSceneElementsIncludingDeleted(), boxOf(a.getSceneElements().filter((el) => on[el.id])), lines);
      setBar(null);
    });
  const everySelected = () => api!.getSceneElements().filter((el) => api!.getAppState().selectedElementIds[el.id]);
  // the whole group is selected a moment after the item, so what is selected is read at the click
  const startTurning = () => { emptyHands(); closeEditor(); setLayer({ tool: "turn", ids: everySelected().map((el) => el.id) }); };
  const actionsForMany = (items: ExcalidrawElement[]): ContextAction[] =>
    arrowsIn(items)
      ? arrowActions(arrowsIn(items)!, { resultant: addSum, forces: startForces })
      : !items.some(isEditable)
      ? [...turnAction(everySelected(), startTurning), ...(api ? [...dynamicActions(api, items, boardActions.simulation), ...circleActions(api, items, boardActions.simulation)] : []), ...graphsIn(items), ...(items.some(customKind) ? aligning() : [])]
      : [
          items.some(isBrace)
            ? { id: "brace", label: "מתח את הסוגר על כולם", icon: "brace", title: "הסוגר המסומן נפתח על כל הפריטים המסומנים", onSelect: braceSelected }
            : { id: "brace", label: "סוגר עם הסבר", icon: "brace", title: withKeys("סוגר אחד גדול ליד כל הפריטים המסומנים, עם טקסט", "brace"), onSelect: braceSelected },
          ...(items.filter((el) => !isNote(el)).length === 2 && items.every((el) => isNote(el) || (getMathData(el) && !el.angle)) ? [{ id: "changes", label: "מה השתנה", icon: "marker" as const, title: withKeys("מסמן בשתי המשוואות את האיברים שהשתנו", "changes"), onSelect: compare }] : []),
          ...(selectedEquations(items) ? [{ id: "join", label: "חבר למערכת", icon: "brace" as const, title: "המשוואות המסומנות נעשות מערכת אחת עם סוגר מסולסל", onSelect: () => insertSafely((a) => joinLines(a, selectedEquations(items)!)) }] : []),
          ...totals(selectedEquations(items)),
          ...answerAnd(items),
          ...graphsIn(items),
          { id: "tidy", label: "סדר", icon: "tidy", title: withKeys("רווחים שווים וסימני = זה מתחת לזה, רק בפריטים המסומנים", "tidy"), onSelect: tidyUp },
          ...aligning(),
          { id: "copyText", label: "העתק ל-WhatsApp", icon: "copy", title: "הטקסט והמשוואות המסומנים, כטקסט קריא", onSelect: () => copyAsText() },
          { id: "copyPicture", label: "העתק כתמונה", icon: "image", title: "הפריטים המסומנים כתמונה אחת, כמו שהם נראים על הלוח", onSelect: () => void copyAsPicture() },
        ];
  const toggleCloseUp = (el: ExcalidrawElement | null) => {
    if (close) back();
    else if (el) zoomTo(el);
    else toast("מסמנים קודם פריט, ואז מתקרבים אליו.");
  };
  const jumpRef = useRef<{ id: string; select: boolean } | null>(null);
  /** An equation is selected, ready to be used. A link only shows where to look. */
  const showItem = (api: ExcalidrawImperativeAPI, { id, select }: { id: string; select: boolean }) => {
    const el = api.getSceneElements().find((x) => x.id === id);
    if (!el) return toast("הפריט שהקישור הוביל אליו כבר לא נמצא בעמוד.");
    const unit = [...unitsOf(api.getSceneElements()).values()].find((els) => els.includes(el)) ?? [el];
    api.updateScene({ appState: { selectedElementIds: select ? { [id]: true } : {}, selectedGroupIds: {} } });
    ensureVisible(api, unit);
    setFlash({ id, key: Date.now() });
  };
  /** Goes to a place in the lesson, and leaves a button that brings back to this one. */
  const jump = async (index: number, item?: { id: string; select: boolean }) => {
    const [api, content] = [apiRef.current, contentRef.current];
    if (!api || !content) return;
    const { scrollX, scrollY, zoom } = api.getAppState();
    const from: Stop = { page: content.pages[pageIndexRef.current].id, view: { scrollX, scrollY, zoom } };
    const before = trail;
    if (index === pageIndexRef.current) {
      if (item) showItem(api, item);
    } else {
      jumpRef.current = item ?? null;
      await switchToPage(index);
    }
    setTrail([...before, from]);
  };
  const jumpBack = async () => {
    const last = trail[trail.length - 1];
    const index = pages.findIndex((p) => p.id === last?.page);
    if (index === pageIndexRef.current) apiRef.current?.updateScene({ appState: last.view as AppState, captureUpdate: CaptureUpdateAction.NEVER });
    else if (index >= 0) await switchToPage(index);
    setTrail(trail.slice(0, -1));
  };
  const pageNow = () => contentRef.current?.pages[pageIndexRef.current];
  /** The items with something selected in them. */
  const selectedUnits = () => {
    const live = apiRef.current;
    const chosen = live?.getAppState().selectedElementIds ?? {};
    return [...unitsOf(live?.getSceneElements() ?? []).values()].filter((els) => els.some((el) => chosen[el.id]));
  };
  const speaker = (els: readonly ExcalidrawElement[]) => els.find((el) => el.customData?.kind) ?? els[0];
  /** The chosen item, also a figure or a shape. A link is on one item. */
  const linkSelected = () => {
    const units = selectedUnits();
    if (units.length !== 1) return toast(units.length ? "קישור מוסיפים לפריט אחד. אפשר לקבץ כמה פריטים עם Ctrl+G." : "מסמנים קודם את הפריט שיהיה קישור.");
    startLink(units[0].find(gotoOf) ?? speaker(units[0]));
  };
  const setPin = (id?: string) => {
    const page = pageNow();
    if (!page) return;
    if (id) page.pin = id;
    else delete page.pin;
    setPages([...contentRef.current!.pages]);
    scheduleSave();
  };
  const isPinned = () => {
    const pin = pageNow()?.pin;
    return selectedUnits().some((els) => els.some((el) => isPinOf(el, pin)));
  };
  /** The selected item stays on the screen in a small window. Again, or with nothing selected: the window goes away. */
  const toggleItemPin = () => {
    const units = selectedUnits();
    if (isPinned() || (!units.length && pageNow()?.pin)) return setPin();
    if (units.length !== 1) return toast(units.length ? "נועצים פריט אחד. אפשר לקבץ כמה פריטים עם Ctrl+G." : "מסמנים קודם את השאלה, ואז נועצים אותה.");
    setPin(pinOf(speaker(units[0])));
  };
  const { send, back: bringBackItems } = useMoves(api, {
    pages: () => contentRef.current?.pages ?? [],
    trashed: (id) => !!contentRef.current?.trash?.some((t) => t.page.id === id),
    current: pageNow,
    // at once and with the page on the screen, so that an item is never saved in no page
    change: (next, drawn) => {
      const content = contentRef.current!;
      const here = content.pages[pageIndexRef.current].id;
      content.pages = next;
      pageIndexRef.current = next.findIndex((p) => p.id === here);
      setPageIndex(pageIndexRef.current);
      setPages([...next]);
      dirtyRef.current = true;
      void saveNow().then(() => write(content, true, content.pages.filter((p) => p.id === drawn)));
    },
  });
  const sendSelected = () => {
    if (!api || !itemsToMove(api).count) return toast("מסמנים קודם מה להעביר. פריט נעול צריך לשחרר קודם.");
    captureCurrentPage(); // the graphs are written into their items, and the pictures of the pages are of now
    setPages([...contentRef.current!.pages]);
    focusBoard(); // the window gives the keyboard back to it
    setSending(true);
  };
  const sendTo = (chosen: Page | null) => {
    setSending(false);
    const from = pageNow();
    if (!api || !from) return;
    const { items, count } = itemsToMove(api);
    if (!count) return;
    const move = send(items, from, chosen ?? { ...newPage(from.background, from.color), ...(from.view ? { view: { ...from.view, scrollY: 0 } } : {}) }, !chosen); // it opens at its top
    const place = () => contentRef.current?.pages.findIndex((p) => p.id === move.to.id) ?? -1;
    toast(
      `${count === 1 ? "הפריט עבר" : `${count} פריטים עברו`} לעמוד ${place() + 1}.`,
      "info",
      { label: "עבור לשם", run: () => place() >= 0 && void jump(place(), { id: speaker(move.items).id, select: false }) },
      { label: "בטל", run: () => { bringBackItems(move); focusBoard(); } },
    );
  };
  const startLink = (el: ExcalidrawElement) => {
    captureCurrentPage(); // the pictures of the pages show what is on the board now
    setPages([...contentRef.current!.pages]);
    setLinking({ id: el.id, now: gotoOf(el) });
  };
  const setLink = (id: string, to: Goto | null) => {
    setLinking(null);
    insertSafely((a) => a.updateScene({
      elements: a.getSceneElementsIncludingDeleted().map((el) => (el.id === id ? newElementWith(el, { customData: withGoto(el.customData, to) }) : el)),
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    }));
  };
  const jumpTo = async (n: number) => {
    const target = numbers().get(n);
    if (!target || !apiRef.current) return;
    const item = { id: target.id, select: true };
    if (target.page === pageIndexRef.current) return showItem(apiRef.current, item);
    await jump(target.page, item);
    toast(`משוואה (${n}) בעמוד ${target.page + 1}.`);
  };
  useEffect(() => {
    const item = jumpRef.current;
    if (!api || !item) return;
    jumpRef.current = null;
    const wait = () => (apiRef.current !== api ? undefined : api.getAppState().isLoading ? void window.setTimeout(wait, 50) : showItem(api, item));
    window.setTimeout(wait, 60);
  }, [api]);

  const describeLink = (to: Goto) => {
    const index = pages.findIndex((p) => p.id === to.page);
    return index < 0 ? null : { label: `עמוד ${index + 1}`, title: `קפיצה ל${pageTitle(pages[index], index)}` };
  };
  const follow = (to: Goto) => {
    const index = pages.findIndex((p) => p.id === to.page);
    if (index >= 0) void jump(index, to.item ? { id: to.item, select: false } : undefined);
  };
  const lastStop = trail.length ? pages.findIndex((p) => p.id === trail[trail.length - 1].page) : -1;
  const backLabel = lastStop < 0 || lastStop === pageIndex ? "חזור" : `חזור לעמוד ${lastStop + 1}`;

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
    api.updateScene({ appState: marker() as Partial<AppState> as AppState });
    api.setActiveTool({ type: "freedraw" });
  };

  const activatePen = ({ color, width, line }: Pen) => {
    if (!api) return;
    takeLine(line);
    const previous = highlighterPrevRef.current ?? {};
    highlighterPrevRef.current = null;
    api.updateScene({ appState: { currentItemOpacity: 100, ...previous, currentItemStrokeColor: color, currentItemStrokeWidth: width } as AppState });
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
      const { currentItemStrokeColor: color, currentItemStrokeWidth: width } = { ...api.getAppState(), ...highlighterPrevRef.current };
      activatePen({ color, width, line: penLine(color, width) });
      focusBoard(); // the button that was clicked is gone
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

  const takePhysics = (next: typeof physics) => { emptyHands(); closeEditor(); setPhysics(next); };
  /** Opens a figure in the tool that made it, with the values it was made with. */
  const editFigure = (replace: string, { tool: id, config }: FigureSource) => {
    restoreKept(config);
    if (id === "prob") setProbDialog({ replace });
    else if (id === "wires") takePhysics({ circuit: replace, fresh: false });
    else setTool({ id, key: Date.now(), replace });
  };
  const editSim = (el: ExcalidrawElement) => {
    flushSims();
    const data = getSimData(apiRef.current?.getSceneElements().find((e) => e.id === el.id));
    if (!data?.state) return;
    restoreKept(fieldsOf(data.sim, data.state));
    setTool({ id: toolOf(data.sim, data.state), key: Date.now(), replace: el.id });
  };

  const editGraph = (id: string) => {
    const api = apiRef.current;
    if (!api) return;
    restoreKept({ "graphs.list": listOf(readGraph(api, id)) });
    setTool({ id: "graphs", key: Date.now(), replace: id });
  };

  const [graphRows, setGraphRows] = useState<BoardRow[] | null>(null);
  const bringRows = (id: string) =>
    insertSafely((api) => {
      const rows = boardRows(readGraph(api, id));
      if (!rows.length) toast("אין בגרף הזה פונקציות או משוואות שאפשר לכתוב בלוח.");
      else if (rows.length === 1 && !rows[0].values) insertEquations(api, [rows[0].letters]);
      else setGraphRows(rows);
    });

  useRightEdge(api, canvasRef, () => contentRef.current?.pages[pageIndexRef.current]?.view?.width);

  // ---------- knowledge panel ----------
  const refreshSnippets = useCallback(async () => setSnippets(await listSnippets()), []);
  useEffect(() => void refreshSnippets(), [refreshSnippets]);

  const panelShown = presenting ? presentPanel : panelOpen;
  const besideBoard = shownTool ? (loadSetting("toolFloats") ? null : `tool ${shownTool.key}`) : panelShown ? "knowledge" : null;
  const { folded, unfold } = useFold(api, canvasRef, besideBoard, editor && editor.kind !== "page" ? editor.key : undefined);
  const hidden = useIdle(presenting);
  const showPanel = (open: boolean) => {
    unfold();
    if (presenting) return setPresentPanel(open);
    setPanelOpen(open);
    saveSetting("panelOpen", open);
  };

  const insertItem = (item: LibraryItem) => {
    if (!api) return;
    try {
      if (item.kind === "formula") upsertEquation(api, { latex: item.body, ...equationDefaults() });
      else upsertParagraph(api, { source: item.body, ...paraDefaults() });
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  /** What was chosen in the search window. */
  const openHit = (hit: Hit) => {
    if (hit.kind === "action") runAction(hit.id as ActionId);
    else if (hit.kind === "tool") openTool(hit.id);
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
    else if (id === "forces") takePhysics("forces");
    else if (id === "wires") takePhysics({ circuit: crypto.randomUUID(), fresh: true });
    else if (hasPanel(id)) {
      const el = apiRef.current ? singleSelected(apiRef.current) : null;
      setTool({ id, key: Date.now(), selected: plainLatex(el) ?? undefined });
    }
  };

  const closeTool = () => {
    setTool(null);
    focusBoard();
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
    paragraph: (source) => insertSafely((api) => upsertParagraph(api, { source, ...paraDefaults() })),
    equation: (latex, fontSize = loadSetting("equationSize")) => insertSafely((api) => upsertEquation(api, { latex, ...equationDefaults(), fontSize })),
    diagram: (skeletons, source) => insertSafely((api) => insertDiagram(api, skeletons, source)),
    graph: (seed, app = "graphing", link) => insertSafely((api) => void (link ? linkGraph(api, seed, app, link) : insertGraph(api, app, seed))),
    picture: (picture) => insertSafely((api) => upsertSvg(api, picture, { kind: "picture", baseWidth: picture.width }, undefined, "right")),
    simulation: (sim, state) => insertSafely((api) => insertSim(api, sim, state)),
    axes: (config) => insertSafely((api) => insertAxes(api, config)),
  };
  /** For a tool that was opened from an item: it changes that item instead of adding another one. */
  const replace = tool?.replace;
  /** For the panels that work on the graph itself. */
  const onGraph = api && replace && {
    read: () => ({ items: readGraph(api, replace), view: seenIn(replace) }),
    change: (seed: GraphSeed) => changeGraph(replace, seed),
    pick: (done: Parameters<typeof pickOn>[1]) => pickOn(replace, done),
    onClose: closeTool,
  };
  const toBoard = (latex: string[]) => insertSafely((a) => insertEquations(a, latex));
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
    const el = elementAtClientPoint(api, e.clientX, e.clientY, (x): x is ExcalidrawImageElement => isEditable(x) || isBrace(x) || isStamp(x));
    if (!el && !selectWriting(api, e, false)) {
      if (turn !== null || !(e.target instanceof HTMLCanvasElement) || api.getAppState().activeTool.type !== "selection") return;
      const at = scenePoint(api, e);
      if (itemsAt(api, at)?.some((x) => !x.locked)) return;
      setWriting(at);
    }
    e.preventDefault();
    e.stopPropagation();
    if (el && !isStamp(el)) openEditorFor(el);
  };
  // one more click on a word that is written by hand takes the whole row, unless the word was dragged
  const pressRef = useRef({ x: 0, y: 0 });
  const onPointerDownCapture = (e: React.PointerEvent) => void (pressRef.current = { x: e.clientX, y: e.clientY });
  const onClickCapture = (e: React.MouseEvent) => {
    if (!api || Math.hypot(e.clientX - pressRef.current.x, e.clientY - pressRef.current.y) >= 4) return;
    if (e.detail === 3) selectWriting(api, e, true);
    if (!e.altKey || turn !== null || inHand || !(e.target instanceof HTMLCanvasElement) || api.getAppState().activeTool.type !== "selection") return;
    const el = elementAtClientPoint(api, e.clientX, e.clientY, (x): x is ExcalidrawElement => !x.locked && colorable(x) !== null);
    if (el) startFix(el, { clientX: e.clientX, clientY: e.clientY });
  };

  /** Where the mouse is and which key is held, for the wheel. */
  const mouse = useRef({ x: window.innerWidth / 2, y: window.innerHeight / 2, down: false, held: null as string | null });
  useEffect(() => {
    const read = (e: PointerEvent) => Object.assign(mouse.current, { x: e.clientX, y: e.clientY, down: e.buttons > 0 });
    const key = (e: KeyboardEvent) => void (mouse.current.held = e.type === "keydown" ? e.code : null);
    const events = ["pointermove", "pointerdown", "pointerup"] as const;
    const keys = ["keydown", "keyup"] as const;
    for (const name of events) window.addEventListener(name, read, true);
    for (const name of keys) window.addEventListener(name, key, true);
    return () => {
      events.forEach((name) => window.removeEventListener(name, read, true));
      keys.forEach((name) => window.removeEventListener(name, key, true));
    };
  }, []);

  /** What was written on an empty place goes there. */
  const addWritten = (typed: Closed) => {
    if (!api || !writing) return;
    setSpot(api, writing);
    try {
      if (typed.kind === "math") upsertEquation(api, typed.value);
      else upsertParagraph(api, typed.value);
    } finally {
      setSpot(api, null);
    }
  };
  const moreWriting = (kind: Closed["kind"], typed: Closed | null) =>
    openHere(writing!, "editor", () => setEditor({ key: Date.now(), unsaved: typed !== null, ...(kind === "math" ? { kind, initial: typed?.value as EquationValue } : { kind, initial: typed?.value as ParagraphValue }) }));

  // the right button on an empty place opens our menu, and what is chosen there goes to that place
  const onContextMenuCapture = (e: React.MouseEvent) => {
    if (!api || PASSED.has(e.nativeEvent) || !(e.target instanceof HTMLCanvasElement)) return;
    const s = api.getAppState();
    // a finger or a pen that rests while drawing
    if (["touch", "pen"].includes((e.nativeEvent as PointerEvent).pointerType) && e.button !== 2 && s.activeTool.type !== "selection") return;
    const scene = scenePoint(api, e);
    if (s.editingTextElement) return;
    if (s.activeTool.type === "freedraw") {
      e.preventDefault();
      e.stopPropagation();
      return setWheel({ x: e.clientX, y: e.clientY, held: null });
    }
    const item = itemsAt(api, scene) ?? undefined;
    if (item?.some((el) => el.locked)) return; // the canvas has the row that lets it go
    e.preventDefault();
    e.stopPropagation();
    // the menu asks what is selected
    flushSync(() => {
      if (s.contextMenu) api.updateScene({ appState: { contextMenu: null }, captureUpdate: CaptureUpdateAction.NEVER });
      if (item && !item.some((el) => s.selectedElementIds[el.id])) selectItem(api, item);
    });
    setHereMenu({ client: { x: e.clientX, y: e.clientY }, scene, item });
  };
  const openHere = (at: Point, by: "editor" | "tool", open: () => void) => {
    if (!api) return;
    setSpot(api, at, () => setHere(null));
    setHere({ at, by });
    open();
  };
  const paste = async (at: Point) => {
    try {
      if (!(await pasteAt(at))) toast("אין מה להדביק: לוח ההעתקה ריק.");
    } catch (e) {
      console.error(e);
      toast("הדפדפן לא נתן לקרוא את לוח ההעתקה. אפשר לאשר לאתר גישה, או להדביק עם Ctrl+V.", "error");
    }
  };

  useWordClipboard(api);
  // ---------- actions, from the keyboard and from the search ----------
  const selectedNow = () => {
    const live = apiRef.current;
    return live ? (singleSelected(live) ?? selectedFigure(live)?.elements.find((el) => el.customData) ?? null) : null;
  };
  const openOverview = () => {
    captureCurrentPage();
    setPages([...contentRef.current!.pages]);
    setOverview(true);
  };
  const turnPage = (delta: number) => {
    const next = pageIndexRef.current + delta;
    if (next >= 0 && next < (contentRef.current?.pages.length ?? 0)) void switchToPage(next);
  };
  const hold = (type: "selection" | "freedraw" | "eraser" | "laser" | Shape) => () => apiRef.current?.setActiveTool({ type });
  /** Takes a layer over the board into the hand, or puts it down. */
  const toggleLayer = (tool: DrawTool) => () => { const on = layer?.tool === tool; closeEditor(); emptyHands(); setLayer(on ? null : { tool }); };
  /** For a tool that is on only while its key is held. What it returns takes back the tool that is in the hand now. "on": it's the same tool. */
  const borrow = (id: HeldTool) => {
    const s = apiRef.current?.getAppState();
    const pen = highlighterPrevRef.current;
    if (!s || s.activeTool.type === "image" || s.activeTool.type === "custom") return null;
    const { type, locked } = s.activeTool;
    if (type === HELD_TOOLS[id] && (type !== "freedraw" || pen)) return "on";
    return () => {
      const live = apiRef.current;
      if (live?.getAppState().activeTool.type !== HELD_TOOLS[id]) return; // another tool was chosen meanwhile
      if (pen) return activateHighlighter();
      const mine = highlighterPrevRef.current;
      highlighterPrevRef.current = null;
      if (mine) live.updateScene({ appState: mine as AppState });
      live.setActiveTool({ type, locked });
    };
  };
  const actions: Record<BoardAction, () => void> = {
    equation: () => openEquationEditor(),
    equationWord: () => openEquationEditor(),
    paragraph: () => openParagraphEditor(),
    writer: openWriter,
    graph: () => addGraph(),
    graph3: () => addGraph("3d"),
    graphBeside,
    import: () => setPdfOpen(true),
    openFile: () => void addFromFile(),
    addPage: () => void addPage(),
    duplicatePage: () => void duplicatePage(),
    deletePage: () => (pages.length > 1 ? void deletePage() : toast("זה העמוד היחיד בשיעור, ולכן אי אפשר למחוק אותו.")),
    nextPage: () => turnPage(1),
    prevPage: () => turnPage(-1),
    overview: openOverview,
    squares: () => setBackground("squares"),
    lines: () => setBackground("lines"),
    dots: () => setBackground("dots"),
    plain: () => setBackground("plain"),
    nextLine: () => api && goToLine(api, 1),
    prevLine: () => api && goToLine(api, -1),
    lineDown: () => moveSelected(1),
    lineUp: () => moveSelected(-1),
    part: partSelected,
    changes: compare,
    tidy: tidyUp,
    space: () => { closeEditor(); const on = spacing !== false; emptyHands(); setSpacing(!on); },
    letter: () => setLettersOpen(true),
    frame: () => toggleFrame(selectedNow()),
    brace: braceSelected,
    stamps: () => document.querySelector<HTMLElement>('button[data-menu="stamps"]')?.click(),
    words: markWords,
    link: linkSelected,
    pin: toggleItemPin,
    toPage: sendSelected,
    repeat: () => insertSafely(repeat),
    style: () => copyStyle(api ? singleSelected(api) : null),
    zoom: () => toggleCloseUp(selectedNow()),
    select: hold("selection"),
    pen: hold("freedraw"),
    marker: activateHighlighter,
    eraser: hold("eraser"),
    clearInk: wipe,
    clearPage: () => void clearPage(),
    student: () => (turn === null ? startTurn() : endTurn(true)),
    laser: hold("laser"),
    ...(Object.fromEntries(DRAW_TOOLS.map((tool) => [tool, toggleLayer(tool)])) as Record<DrawTool, () => void>),
    wheel: () => setWheel((open) => open ?? (mouse.current.down ? null : { ...mouse.current })),
    ...(Object.fromEntries(SHAPES.map((s) => [s, hold(s)])) as Record<Shape, () => void>),
    present: () => void togglePresenting(false),
    fullscreen: () => void togglePresenting(true),
    knowledge: () => toggleKnowledge(),
    theme: toggleTheme,
    search: () => setSearching(true),
    tools: () => document.querySelector<HTMLElement>('button[data-menu="tools"]')?.click(),
    help: () => setShortcutsOpen(true),
    settings: () => setSettingsOpen(true),
    pdf: () => void exportPdf(),
    word: () => void exportWord(),
    latex: () => void exportLatex(),
    copyText: () => copyAsText(),
    copyPicture: () => void copyAsPicture(),
    exportPicture: () => {
      if (!api) return;
      // behind lines and dots the canvas has no colour, and the picture needs the one of the page
      const colour = contentRef.current!.pages[pageIndexRef.current].color ?? WHITE;
      api.updateScene({ appState: { openDialog: { name: "imageExport" }, viewBackgroundColor: colour }, captureUpdate: CaptureUpdateAction.NEVER });
      const off = api.onChange((_, s) => {
        if (s.openDialog) return;
        off();
        queueMicrotask(() => showBackground(contentRef.current!.pages[pageIndexRef.current]));
      });
    },
    template: () => void saveTemplate(),
  };
  const wheelTools = (): WheelTool[] => [
    ...pens().map((pen, i): WheelTool => ({ id: `pen${i}`, title: `עט ${i + 1}`, content: <span className={`pen-dot ${pen.line}`} style={{ background: pen.color, width: dotSize(pen.width), height: dotSize(pen.width) }} />, run: () => activatePen(pen) })),
    ...(["eraser", "line", "arrow"] as const).map((id): WheelTool => ({ id, title: ACTIONS[id].title, content: <Icon name={ACTIONS[id].icon} />, run: actions[id] })),
    { id: "undo", title: "בטל", content: <Icon name="undo" />, run: () => pressUndo() },
  ];
  const runAction = (id: ActionId) => (id.startsWith("tool:") ? openTool(id.slice(5) as ToolId) : actions[id as BoardAction]());
  useShortcuts(api, {
    run: runAction,
    presenting,
    edit: openEditorFor,
    remove: () => api !== null && deleteLines(api),
    borrow,
    student: guest.onKey,
    escape: close && !editor && !colouring && !typing && !spacing && !inHand ? back : null,
  });

  // ---------- meta ----------
  const renameBoard = async (title: string) => {
    if (!meta) return;
    const clean = title.trim() || meta.title;
    setMeta({ ...meta, title: clean });
    await updateBoardMeta(meta.id, { title: clean });
  };

  const profileId: ProfileId = meta?.profile ?? student?.profile ?? DEFAULT_PROFILE;
  const formulas = useMemo(() => formulasOf(BUILTIN, profileId), [profileId]);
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

  const exportWith = async (run: (meta: BoardMeta, content: BoardContent) => Promise<void>) => {
    if (!meta || !contentRef.current) return;
    setExporting(true);
    try {
      await saveNow();
      await run(meta, contentRef.current);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setExporting(false);
    }
  };
  const exportPdf = () => exportWith(exportBoardPdf);
  const exportLatex = () => exportWith(async (meta, content) => {
    const left = await downloadLatex(meta, content);
    toast(`הקובץ ירד. ב-Overleaf בוחרים New Project ואז Upload Project${left ? `. כתב היד נשאר בחוץ: ${left === 1 ? "ציור אחד" : `${left} קווים וציורים`}` : ""}`);
  });

  /** The text and the equations of all the pages. */
  const exportWord = async () => {
    if (!meta || !contentRef.current) return;
    await saveNow();
    const texts = contentRef.current.pages.flatMap((page) => textsOf(page.elements));
    if (!texts.length) return toast("אין בשיעור טקסט או משוואות להעביר ל-Word", "error");
    downloadDocx(texts, meta.title);
  };

  /** What is selected, or the page. */
  const copyAsText = (page = false) => {
    if (!api) return;
    const scene = api.getSceneElements();
    const { selectedElementIds } = api.getAppState();
    const chosen = page ? [] : scene.filter((el) => selectedElementIds[el.id]);
    const from = chosen.length ? chosen : scene;
    const [text, left] = [plainText(textsOf(from)), leftOut(from)];
    if (!text) return toast(chosen.length ? "אין בפריטים המסומנים טקסט או משוואות להעתיק" : "אין בעמוד טקסט או משוואות להעתיק", "error");
    if (!copyText(text)) return toast("ההעתקה לא הצליחה. כדאי ללחוץ על הלוח ולנסות שוב", "error");
    toast(`${chosen.length ? "הועתק" : "כל העמוד הועתק"}, ועם Ctrl+V מדביקים ב-WhatsApp${left ? `. ${left === 1 ? "ציור אחד לא נכנס" : `${left} ציורים לא נכנסו`}` : ""}`);
  };

  /** The same, with the drawings and the graphs, in the colours of the board. */
  const copyAsPicture = async (page = false) => {
    if (!api) return;
    flushGraphs();
    settleAll(api);
    flushSims();
    const scene = api.getSceneElements();
    const { selectedElementIds: chosen } = api.getAppState();
    const own = page ? [] : scene.filter((el) => chosen[el.id] || ("containerId" in el && el.containerId && chosen[el.containerId]));
    try {
      await copyPicture(own.length ? own : scene, api.getFiles(), theme === "dark", contentRef.current?.pages[pageIndexRef.current]?.color ?? WHITE);
      toast(`${own.length ? "הועתק" : "כל העמוד הועתק"} כתמונה, ועם Ctrl+V מדביקים בכל מקום`);
    } catch (e) {
      toast((e as Error).message, "error");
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
    { id: "2d", icon: "graph", label: "גרף דו-ממדי", shortcut: keysOf("graph"), onSelect: () => addGraph("graphing") },
    { id: "3d", icon: "cube", label: "גרף תלת-ממדי", shortcut: keysOf("graph3"), onSelect: () => addGraph("3d") },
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
    ...groups.map((g) => ({ title: g.title, items: g.tools.map(toolItem) })),
  ].filter((s) => s.items.length > 0);
  const actionsFor = (el: ExcalidrawElement) =>
    contextActions(api!, el, {
      edit: openEditorFor,
      nextLine: openEquationEditor,
      save: saveToLibrary,
      copyText: () => copyAsText(),
      copyPicture: () => void copyAsPicture(),
      graph: showInGraph,
      tool: openTool,
      simulation: boardActions.simulation,
      editFigure,
      // a panel that edits this body holds it as it was, and would write that back
      inside: (body) => { if (tool?.replace === body) setTool(null); takePhysics({ body }); },
      editGraph,
      graphRows: bringRows,
      lines: toBoard,
      graphPoints: (id) => setTool({ id: "graphs", key: Date.now(), replace: id, on: "points" }),
      graphTangent: (id) => setTool({ id: "graphs", key: Date.now(), replace: id, on: "tangent" }),
      graphArea: (id) => setTool({ id: "graphs", key: Date.now(), replace: id, on: "area" }),
      graphWhere: (id) => setTool({ id: "graphs", key: Date.now(), replace: id, on: "where" }),
      branches: (groupId) => { emptyHands(); closeEditor(); setBranching(groupId); },
      reverse: (groupId, first) => insertSafely((a) => reverseTree(a, groupId, first)),
      editSim,
      circles: (item) => {
        const file = item.type === "image" && item.fileId ? apiRef.current?.getFiles()[item.fileId] : null;
        if (file) void greyOf(unwrapRaster(file.dataURL)?.dataURL ?? file.dataURL).then((grey) => boardActions.simulation("circles", ofPhoto(grey)), (e: Error) => toast(e.message, "error"));
      },
      colour: (item) => setColouring(item.id),
      words: markWords,
      substitute: (item) => setSubstituting(item.id),
      check: checkSolutions,
      decimals: toggleDecimals,
      convert: (item) => setConverting(item.id),
      values: (item) => setTabling(item.id),
      tablePoints: (groupId, latex, to) =>
        insertSafely((a) => {
          const said = (to === "axes" ? pointsToAxes : pointsToGraph)(a, groupId, latex);
          if (said) toast(said);
        }),
      part: startPart,
      fix: startFix,
      follow: (el, graph) => insertSafely((a) => { if (graph) followGraph(a, el, graph); else unfollow(a, el); }),
      cases: (item) => insertSafely((a) => splitCases(a, item)),
      unite: (item) => insertSafely((a) => { const left = uniteCases(a, item); if (left) toast(left); }),
      signs: (item, full) => insertSafely((a) => addUnder(a, item, [signsOf(plainLatex(item)!, full)])),
      breakLine: (item) => insertSafely((a) => breakLine(a, item)),
      split: (item) => insertSafely((a) => splitSystem(a, item)),
      wipe,
      resultant: addSum,
      forces: startForces,
      components: (item) => { emptyHands(); closeEditor(); setResolving(item.id); },
      labels: (ids) => { emptyHands(); closeEditor(); setLabelling(ids); },
      turn: startTurning,
      parallel: (id) => { emptyHands(); closeEditor(); setLayer({ tool: "parallel", id }); },
      bond: (x) => { emptyHands(); closeEditor(); setLayer({ tool: "bond", id: x.id }); },
      back: (item, next) => insertSafely((a) => { addLine(a, item, { next }); }),
      operate: (item) => setOperating(item.id),
      rows: (item) => setBar({ kind: "rows", ids: [item.id] }),
      change: (item) => setBar({ kind: "change", ids: [item.id] }),
      parts: (item) => setBar({ kind: "parts", ids: [item.id] }),
      fractions: (item) => setBar({ kind: "fractions", ids: [item.id] }),
      approach: (item) => insertSafely(() => { firstXs(plainLatex(item)!); setBar({ kind: "approach", ids: [item.id] }); }),
      hopital: (item) => doOn(item, (a, x) => addUnder(a, x, [hopitalOf(plainLatex(x)!)])),
      negate: (item) => doOn(item, negateUnder),
      equation: (item) => insertSafely((a) => equationOf(a, item)),
      number: toggleNumber,
      frame: toggleFrame,
      brace: openEditorFor,
      flip: (item) => insertSafely((a) => changeBrace(a, item.id, { side: getBraceData(item)?.side === "right" ? "left" : "right" })),
      style: copyStyle,
      zoom: toggleCloseUp,
      link: startLink,
      pin: toggleItemPin,
      pinned: isPinned(),
      physics: profileId === "mech" || profileId === "elec",
      close,
    });
  /** The short list of what is done to an item. The rest is in its bar. */
  const itemSections = ({ client }: Here): MenuSection[] => {
    const el = selectedNow();
    const edit = el && actionsFor(el).find((a) => a.icon === "edit");
    // an open menu keeps the keys for itself, and it closes only after the click
    const press = (...key: Parameters<typeof pressKey>) => void window.setTimeout(() => { focusBoard(); pressKey(...key); });
    return [
      {
        items: [
          ...(edit ? [{ id: "edit", label: edit.label, icon: "edit" as const, shortcut: isEditable(el) || isBrace(el) ? "Enter" : undefined, onSelect: edit.onSelect }] : []),
          { id: "copy", label: "העתק", icon: "copy", shortcut: "Ctrl+C", onSelect: () => void (copySelected() || toast("הדפדפן לא נתן להעתיק. אפשר עם Ctrl+C.", "error")) },
          { id: "copyPicture", label: "העתק כתמונה", icon: "image", shortcut: keysOf("copyPicture"), onSelect: () => void copyAsPicture() },
          { id: "duplicate", label: "שכפל", icon: "plus", shortcut: "Ctrl+D", onSelect: () => press("d", "KeyD", true) },
          { id: "pin", label: isPinned() ? "הסר נעיצה" : "נעץ", icon: "pin", shortcut: keysOf("pin"), onSelect: toggleItemPin },
          { id: "toPage", label: "העבר לעמוד", icon: "pages", shortcut: keysOf("toPage"), onSelect: sendSelected },
          { id: "delete", label: "מחק", icon: "trash", shortcut: "Delete", onSelect: () => press("Delete", "Delete") },
        ],
      },
      { items: [{ id: "canvas", label: "עוד פעולות", icon: "more", onSelect: () => openCanvasMenu(client) }] },
    ];
  };
  const hereSections = ({ client, scene }: Here): MenuSection[] => {
    const item = (id: BoardAction, label: string, onSelect: () => void): MenuItem => ({ id, label, icon: ACTIONS[id].icon, shortcut: keysOf(id), onSelect });
    return [
      {
        title: "הוספה במקום הזה",
        items: [
          item("equation", "משוואה", () => openHere(scene, "editor", () => openEquationEditor())),
          item("paragraph", "פסקה", () => openHere(scene, "editor", () => openParagraphEditor())),
          item("writer", "דף משוואות", () => openHere(scene, "editor", openWriter)),
          item("graph", "גרף", () => { if (api) { setSpot(api, scene); addGraph(); } }),
        ],
      },
      { title: "כלים אחרונים", items: recent.filter(offered).map((id) => ({ ...toolItem(id), description: undefined, star: undefined, onSelect: () => openHere(scene, "tool", () => openTool(id)) })) },
      {
        items: [
          { id: "paste", label: "הדבק כאן", icon: "copy", shortcut: "Ctrl+V", onSelect: () => void paste(client) },
          item("copyText", "העתק את העמוד ל-WhatsApp", () => copyAsText(true)),
          item("copyPicture", "העתק את העמוד כתמונה", () => void copyAsPicture(true)),
          item("space", "רווח מכאן ולמטה", () => { closeEditor(); emptyHands(); setSpacing(client.y); }),
          item("clearInk", "מחק את כתב היד בעמוד", wipe),
        ],
      },
      { items: [{ id: "canvas", label: "עוד פעולות של הלוח", icon: "more", onSelect: () => openCanvasMenu(client) }] },
    ].filter((s) => s.items.length > 0) as MenuSection[];
  };
  const toggleKnowledge = () => {
    if (shownTool) setTool(null);
    showPanel(shownTool || folded ? true : !panelShown);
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
        ...defaultAppState(stored),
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
    <div className={`board-screen ${presenting ? "presenting" : ""} ${turn === null ? "" : "student-writes"} ${hidden.bars ? "no-bars" : ""} ${hidden.frame ? "no-frame" : ""}`}>
      {!presenting && (
        <div className="still" inert={turn !== null}><TopBar
          meta={meta}
          student={student}
          profileId={profileId}
          saveState={saveState}
          exporting={exporting}
          knowledgeOpen={panelOpen && !tool && !folded}
          graphItems={graphItems}
          toolSections={toolSections}
          onExit={() => void exit()}
          onRename={(title) => void renameBoard(title)}
          onProfile={(id) => void setLessonProfile(id)}
          run={runAction}
          offered={(id) => id === "calculator" || offered(id)}
          onTeacher={showTeacherWindow}
          colours={[
            ...PAPERS.map((p) => ({ id: p.color, label: p.title, on: (page.color ?? WHITE) === p.color, onSelect: () => setPaper(p.color) })),
            { id: "other", label: "צבע אחר…", on: page.color !== undefined && !PAPERS.some((p) => p.color === page.color), onSelect: otherPaper },
          ]}
          onArrange={() => setSettingsOpen("bar")}
        /></div>
      )}

      <div className={`board-body ${docked ? (shownTool && !folded && !loadSetting("toolFloats") ? "split with-tool" : "split") : ""}`}>
        {!presenting && (
          <div className="still" inert={turn !== null}><PagesPanel
            pages={pages}
            current={pageIndex}
            onSelect={switchToPage}
            onAdd={addPage}
            onDuplicate={() => void duplicatePage()}
            onDelete={() => void deletePage()}
            deletedCount={contentRef.current?.trash?.length ?? 0}
            onDeleted={() => setDeletedOpen(true)}
            onOverview={openOverview}
            onMove={(delta) => void movePage(delta)}
            onBackground={setBackground}
          /></div>
        )}
        <div className="canvas-column">
        <div className="canvas-wrap" ref={canvasRef} data-selected={selectedKind ?? (labelling || branching ? "labels" : shownTool && !folded ? "tool" : undefined)} data-shapes={loadSetting("shapesBar") ? "" : undefined} onPointerDownCapture={onPointerDownCapture} onClickCapture={onClickCapture} onDoubleClickCapture={onDoubleClickCapture} onContextMenuCapture={onContextMenuCapture}>
          {api && page.background !== "plain" && !isCanvasGrid(page.background) && <PageBackdrop key={`behind-${page.id}`} api={api} background={page.background} color={page.color} sizes={{ grid: loadSetting("gridSize"), ruled: loadSetting("ruledSize") }} />}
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
            {!editor && turn === null && <BoardWelcome onEquation={() => openEquationEditor()} onParagraph={() => openParagraphEditor()} onWriter={openWriter} onGraph={addGraph} onProbability={() => setProbDialog({})} />}
          </Excalidraw>
          {api && colouring && !editor && <PartsColoring key={colouring} api={api} id={colouring} onClose={() => setColouring(null)} />}
          {api && substituting && !editor && !colouring && <SubstituteBar key={substituting} api={api} id={substituting} onAdd={addSubstitution} onClose={() => setSubstituting(null)} />}
          {api && converting && !editor && !colouring && <ConvertBar key={converting} api={api} id={converting} onAdd={addConversion} onClose={() => setConverting(null)} />}
          {api && resolving && !editor && !colouring && <VectorBar key={resolving} api={api} id={resolving} onClose={() => setResolving(null)} />}
          {api && bar && !editor && !colouring && (
            bar.kind === "rows" ? <RowsBar key={bar.ids[0]} api={api} id={bar.ids[0]} onAdd={addRowOperation} onClose={closeBar} />
            : bar.kind === "change" ? <ChangeBar key={bar.ids[0]} api={api} id={bar.ids[0]} onAdd={addChange} onClose={closeBar} />
            : bar.kind === "approach" ? <ApproachBar key={bar.ids[0]} api={api} id={bar.ids[0]} onAdd={addApproach} onClose={closeBar} />
            : bar.kind === "fractions" ? <FractionsBar key={bar.ids[0]} api={api} id={bar.ids[0]} onAdd={addFractions} onClose={closeBar} />
            : bar.kind === "parts" ? <PartsBar key={bar.ids[0]} api={api} id={bar.ids[0]} onAdd={addParts} onClose={closeBar} />
            : <ForcesBar key={bar.ids.join()} api={api} ids={bar.ids} onAdd={addForces} onClose={closeBar} />
          )}
          {api && tabling && !editor && !colouring && <ValuesBar key={tabling} api={api} id={tabling} onAdd={addValues} onClose={() => setTabling(null)} />}
          {api && operating && !editor && !colouring && <OperateBar key={operating} api={api} id={operating} numbers={numbers()} onAdd={addOperation} onClear={(el) => insertSafely((a) => { upsertEquation(a, { ...getMathData(el)!, mark: undefined }, el); })} onClose={() => setOperating((now) => (now === operating ? null : now)) /* the bar may already be at the next line */} />}
          {api && parting && !editor && !colouring && <PartBar key={parting} api={api} id={parting} notes={partNotes} four={profileId === "u4"} onAdd={addPart} onClose={() => setParting((now) => (now === parting ? null : now))} />}
          {api && fixing && !editor && <FixTool key={`fix-${fixing.id}-${fixing.at?.clientX}-${fixing.at?.clientY}`} api={api} {...fixing} onClose={() => setFixing(null)} />}
          {api && compared && !editor && <ChangesView key={compared.lines.map((x) => x.id).join()} api={api} {...compared} onKeep={() => insertSafely((a) => { keepChanges(a, compared, partColor()); setCompared(null); })} onClose={() => setCompared(null)} />}
          {api && <Straighten api={api} />}
          {api && <FollowLines key={`follow-${page.id}`} api={api} paper={page.color ?? WHITE} />}
          {api && turn === null && <Measures key={`sizes-${page.id}`} api={api} />}
          {api && turn === null && <MagnetLayer api={api} />}
          {api && turn === null && editor?.kind === "math" && <CollectLayer key={`collect-${page.id}`} api={api} editing={editor.existing?.id} onPick={(latex) => insertRef.current?.(latex)} />}
          {api && turn === null && layer?.tool !== "bond" && <BondLights key={`lights-${page.id}`} api={api} />}
          {api && !presenting && loadSetting("sheetLines") && <SheetLines key={`sheets-${page.id}`} api={api} first={pages.slice(0, pageIndex).every((p) => p.elements.every((el) => el.isDeleted))} />}
          {api && page.pin && <PinnedItem key={page.pin} api={api} id={page.pin} theme={theme} onClose={() => setPin()} />}
          {api && flash && <Flash key={flash.key} api={api} id={flash.id} onDone={() => setFlash(null)} />}
          {api && bracing && !editor && <BraceBar key={bracing.id ?? "new"} api={api} ids={bracing.ids} initial={bracing.id ? (getBraceData(api.getSceneElements().find((el) => el.id === bracing.id))?.source ?? "") : undefined} onDone={finishBrace} onClose={() => setBracing(null)} />}
          {/* what the teacher clicks on. The student gets none of it */}
          {api && turn === null && (
            <>
              <SmallGraph api={api} />
              {!inHand && !colouring && <JoinDrag api={api} />}
              {!inHand && !colouring && <Lasso api={api} />}
              <Covers api={api} />
              <RefLinks api={api} known={numbers} isPage={isPage} onJump={(n) => void jumpTo(n)} onPage={(n) => isPage(n) && void jump(n - 1)} />
              {!inHand && !colouring && !typing && <GotoMarks api={api} describe={describeLink} onGo={follow} />}
              {trail.length > 0 && !close && <button className="btn small close-up" onMouseDown={keepFocus} onClick={() => void jumpBack()}><Icon name="back" size={16} /> {backLabel}</button>}
              {!inHand && ((!colouring && !typing) || editor) && (
                <ContextBar
                  api={api}
                  actionsForMany={actionsForMany}
                  onArrange={() => setSettingsOpen("bar")}
                  closed={presenting}
                  actionsFor={actionsFor}
                />
              )}
              {!colouring && <AxesBars api={api} onEdit={(id, config) => { restoreKept({ "axes.edited": config }); setTool({ id: "axes", key: Date.now(), replace: id }); }} />}
            </>
          )}
          {calculator && <Calculator onInsert={(latex) => boardActions.equation(latex)} onClose={() => { setCalculator(false); focusBoard(); }} />}
          {api && instruments && !colouring && <Instruments key={`instruments-${page.id}`} api={api} onClose={() => { setInstruments(false); focusBoard(); }} />}
          {close && <button className="btn small close-up" onClick={back} title="חזרה בדיוק למקום שממנו התקרבת"><Icon name="zoom" size={16} /> חזור לתצוגה הקודמת (Esc)</button>}
          {api && here && <HereMark api={api} at={here.at} />}
          {api && spacing !== false && <SpaceTool key={`space-${page.id}`} api={api} at={spacing === true ? undefined : spacing} onClose={() => setSpacing(false)} />}
          {api && stamping && !editor && <StampTool onUse={() => rememberStamp(stamping, true)} key={`stamp-${page.id}`} api={api} stamp={stamping} onStamp={setStamping} onClose={() => setStamping(null)} />}
          {api && brush && !editor && <BrushTool key={`brush-${page.id}`} api={api} look={brush} onUse={() => remember((a, items) => applyLook(a, items, brush))} onClose={() => setBrush(null)} />}
          {api && layer?.tool === "fill" && !editor && <FillTool key={`fill-${page.id}`} api={api} onOpen={() => toast("השטח הזה לא סגור: יש בין הקווים רווח גדול מדי, או שהלחיצה מחוץ לציור.")} onClose={() => setLayer(null)} />}
          {api && layer?.tool === "temp" && !editor && <TempPen key={`temp-${page.id}`} api={api} onClose={() => setLayer(null)} />}
          {api && writing && !editor && <QuickWrite key={`${page.id} ${writing.x} ${writing.y}`} api={api} at={writing} onAdd={addWritten} onMore={moreWriting} onLost={onLost} onClose={() => setWriting(null)} />}
          {api && marking && !editor && <WordsTool key={`words-${page.id}`} api={api} onClose={() => setMarking(false)} />}
          {api && labelling && !editor && <LabelTool key={`labels-${page.id}`} api={api} ids={labelling} onClose={() => setLabelling(null)} />}
          {api && layer?.tool === "trim" && !editor && <TrimTool key={`trim-${page.id}`} api={api} onClose={() => setLayer(null)} />}
          {api && layer?.tool === "dimension" && !editor && <DimensionTool key={`dimension-${page.id}`} api={api} onClose={() => setLayer(null)} />}
          {api && layer?.tool === "angle" && !editor && <AngleTool key={`angle-${page.id}`} api={api} onClose={() => setLayer(null)} />}
          {api && layer?.tool === "circle3" && !editor && <CircleTool key={`circle3-${page.id}`} api={api} onClose={() => setLayer(null)} />}
          {api && layer?.tool === "sector" && !editor && <SectorTool key={`sector-${page.id}`} api={api} onClose={() => setLayer(null)} />}
          {api && layer?.tool === "parallel" && !editor && <ParallelTool key={`parallel-${page.id}-${layer.id}`} api={api} id={layer.id} onClose={() => setLayer(null)} />}
          {api && layer?.tool === "turn" && !editor && <TurnTool key={`turn-${page.id}`} api={api} ids={layer.ids} onClose={() => setLayer(null)} />}
          {api && layer?.tool === "bond" && !editor && <BondTool key={`bond-${page.id}-${layer.id}`} api={api} id={layer.id} onClose={() => setLayer(null)} />}
          {api && branching && !editor && <PickTool key={`${page.id} ${branching}`} api={api} groupId={branching} onClose={() => setBranching(null)} />}
          {api && physics === "forces" && !editor && <ForceTool key={`forces-${page.id}`} api={api} onEquations={(list) => { setPhysics(null); insertSafely((a) => insertEquations(a, list)); }} onClose={() => setPhysics(null)} />}
          {api && physics && typeof physics === "object" && "body" in physics && !editor && <InsideTool key={`${physics.body}-${page.id}`} api={api} groupId={physics.body} onClose={(done) => { setPhysics(null); if (done) { selectCircuit(api, physics.body); focusBoard(); } }} />}
          {api && physics && typeof physics === "object" && "circuit" in physics && !editor && (
            <CircuitTool
              key={`${physics.circuit}-${page.id}`}
              api={api}
              groupId={physics.circuit}
              fresh={physics.fresh}
              board={boardActions}
              onClose={(done) => { setPhysics(null); if (done) { selectCircuit(api, physics.circuit); focusBoard(); } }}
              onSteps={({ subject, task, values }) => { setPhysics(null); restoreKept({ "circuits.subject": subject, "circuits.task": task, "circuits.values": values }); openTool("circuits"); setTimeout(() => showCircuit(api, physics.circuit), 100); }}
            />
          )}
          {turn !== null ? (
            <StudentBar
              {...guest}
              onTool={guest.choose}
              onUndo={guest.undo}
              onEquation={() => openEquationEditor({ color: loadSetting("studentColor") })}
              pageIndex={pageIndex}
              pageCount={pages.length}
              onPage={(index) => void switchToPage(index)}
              onKeep={() => endTurn(true)}
              onClean={() => endTurn(false)}
            />
          ) : <PenBar
            onStudent={startTurn}
            stamps={stampSections}
            instruments={instruments}
            onInstruments={() => setInstruments((open) => !open)}
            api={api}
            onSelect={() => api?.setActiveTool({ type: "selection" })}
            onPen={activatePen}
            onMarker={activateHighlighter}
            onEraser={() => api?.setActiveTool({ type: "eraser" })}
            onClear={wipe}
            onLaser={() => api?.setActiveTool({ type: "laser" })}
            temp={layer?.tool === "temp"}
            onDraw={(id) => actions[id]()}
            onShape={(shape) => hold(shape)()}
          >
            {presenting && (
              <PresentBar
                pageIndex={pageIndex}
                pageCount={pages.length}
                toolOpen={shownTool !== null && !folded}
                knowledgeOpen={knowledgeShown && !folded}
                graphItems={graphItems}
                toolSections={toolSections}
                onEquation={() => openEquationEditor()}
                onKnowledge={toggleKnowledge}
                onPage={(index) => void switchToPage(index)}
                onStop={() => void togglePresenting(false)}
              />
            )}
          </PenBar>}
        </div>
        {editor?.kind === "math" && (
          <EquationEditor
            key={editor.key}
            initial={editor.initial}
            editing={Boolean(editor.existing)}
            unsaved={editor.unsaved}
            student={turn !== null}
            above={() => (turn === null && api ? equationAbove(api, editor.existing?.id) : null)}
            onLost={onLost}
            onBringBack={bringBack}
            insertRef={insertRef}
            onSubmit={(value, mode) => onEditorSubmit((api, existing) => upsertEquation(api, { ...value, ...mark }, existing), mode)}
            onCancel={closeEditor}
          />
        )}
        {editor?.kind === "para" && (
          <ParagraphEditor
            key={editor.key}
            initial={editor.initial}
            api={api}
            board={canvasRef.current}
            existing={editor.existing}
            unsaved={editor.unsaved}
            onLost={onLost}
            onBringBack={bringBack}
            onSubmit={(value, mode, corner) => onEditorSubmit((api, existing) => upsertParagraph(api, value, existing, corner), mode)}
            onCancel={closeEditor}
            formulas={formulas}
          />
        )}
        </div>
        {docked && dockedGraph && <DockedGraph id={docked} data={dockedGraph} onFreeze={() => void drawOnGraph(docked)} />}
        {editor?.kind === "page" && (
          <WriterPanel
            key={editor.key}
            initial={editor.initial}
            editingId={editor.existing?.id}
            formulas={formulas}
            onSubmit={(value) => onEditorSubmit((api, existing) => upsertParagraph(api, value, existing), "done")}
            onClose={closeEditor}
          />
        )}
        {tool && (
          <CanFloat.Provider value>
          <div className="still" inert={turn !== null} style={{ display: shownTool && !folded && editor?.kind !== "page" ? "contents" : "none" }}>
            {tool.on && onGraph ? (
              tool.on === "tangent" ? <TangentPanel key={tool.key} {...onGraph} onLine={(latex) => toBoard([latex])} />
              : tool.on === "area" ? <AreaPanel key={tool.key} {...onGraph} volumes={profileId !== "u4"} onLines={toBoard} onDiagram={(skeletons, source) => insertSafely((a) => insertDiagram(a, skeletons, source))} />
              : tool.on === "where" ? <WherePanel key={tool.key} {...onGraph} onLines={toBoard} />
              : <PointsPanel key={tool.key} {...onGraph} inflections={profileId !== "u4"} />
            ) : <ToolHost profile={profileId} linked={tool.linked} key={tool.key} id={tool.id} selected={tool.selected} editing={Boolean(tool.replace)} board={toolActions} onClose={closeTool} />}
          </div>
          </CanFloat.Provider>
        )}
        {(knowledgeShown || (presenting && panelOpen && !tool)) && (
          <div className="still" inert={turn !== null} style={{ display: knowledgeShown && !folded && editor?.kind !== "page" ? "contents" : "none" }}>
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
        {hidden.bars && <div className="bars-edge" />}
        {folded && editor?.kind !== "page" && turn === null && (
          <button className="panel-strip" onClick={unfold} title="פתח שוב, בדיוק כמו שהיה">
            <Icon name={shownTool ? toolInfo(shownTool.id, profileId).icon : "book"} />
            <span>{shownTool ? toolInfo(shownTool.id, profileId).title : "פאנל הידע"}</span>
          </button>
        )}
      </div>

      {wheel && <ToolWheel at={wheel} held={wheel.held} tools={wheelTools()} onClose={() => setWheel(null)} />}
      {hereMenu && <HereMenu here={hereMenu} sections={(hereMenu.item ? itemSections : hereSections)(hereMenu)} onClose={() => setHereMenu(null)} />}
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

      {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} onRestored={afterRestore} start={settingsOpen === true ? undefined : settingsOpen} counts={() => { captureCurrentPage(); return wouldChange(contentRef.current?.pages ?? []); }} onApply={(keys) => void applySettings(keys)} />}
      {lettersOpen && api && <LetterDialog api={api} onClose={() => setLettersOpen(false)} />}
      {graphRows && <GraphRowsDialog rows={graphRows} onInsert={(list) => insertSafely((a) => insertEquations(a, list))} onClose={() => setGraphRows(null)} />}
      {deletedOpen && (
        <DeletedPages
          pages={contentRef.current?.trash ?? []}
          onClose={() => setDeletedOpen(false)}
          onRestore={(id) => {
            setDeletedOpen(false);
            void restorePages([id]);
          }}
        />
      )}
      {overview && <PagesOverview pages={pages} current={pageIndex} files={contentRef.current?.files ?? {}} on={pagesActions} onClose={() => setOverview(false)} />}
      {sending && <MoveDialog pages={pages} current={pageIndex} files={contentRef.current?.files ?? {}} onChoose={sendTo} onClose={() => setSending(false)} />}
      {linking && <LinkDialog pages={pages} current={pageIndex} files={contentRef.current?.files ?? {}} now={linking.now} onChoose={(to) => setLink(linking.id, to)} onClose={() => setLinking(null)} />}
      {shortcutsOpen && <ShortcutsDialog onClose={() => setShortcutsOpen(false)} onChange={() => { setShortcutsOpen(false); setSettingsOpen("keys"); }} />}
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
