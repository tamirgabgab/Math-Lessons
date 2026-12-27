import { newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { useEffect, useRef, useState } from "react";
import { MathView } from "../math/MathView";
import { branchesTex, canPick, onPaths, toggled, type Branch } from "../probability/branches";
import { canPickCell, cellsTex, placeOf, tableOf, toggledCell, within, type CellMark, type Table } from "../probability/cells";
import { COLORS } from "../probability/shapes";
import { TOTAL_FILL } from "../probability/table";
import { toast } from "../ui/dialogs";
import { inside, middle } from "./ink";
import { lineOf } from "./inkActions";
import { keepFocus, passWheel, useInHand } from "./overlay";
import type { Box, Point } from "./placement";
import { putUnder } from "./systemActions";
import { boxOf } from "./units";

const PICKED = "#e03131";
const GIVEN = "#1971c2";
const TINTS: Record<string, string> = { [PICKED]: "#ffd8d8", [GIVEN]: "#d0ebff" };
export const branchOf = (el: ExcalidrawElement): Branch | null => el.customData?.branch ?? null;
export const cellOf = (el: ExcalidrawElement): CellMark | null => el.customData?.cell ?? null;

/** Something on the drawing that can be clicked: the end of a branch, or a cell. In places of the board. */
interface Place { id: string; label: string; line?: [Point, Point]; cell?: Box }
interface Kind<T> {
  title: string;
  write: string;
  hint: string;
  hintGiven: string;
  /** What is on the board now. */
  read: (figure: readonly ExcalidrawElement[], scene: readonly ExcalidrawElement[]) => { data: T; places: Place[] };
  can: (id: string, given: readonly string[] | null) => boolean;
  toggle: (data: T, picked: readonly string[], id: string) => string[];
  tex: (data: T, picked: readonly string[], given: readonly string[] | null) => string;
  /** The places that take part in what was picked. */
  covers: (picked: readonly string[]) => (id: string) => boolean;
  /** The element in the colour of the calculation, or without the one of the last calculation. */
  paint: (el: ExcalidrawElement, colourOf: (id: string) => string | null) => ExcalidrawElement;
}

const TREE: Kind<Branch[]> = {
  title: "חישוב מהענפים",
  write: "כתוב מתחת לעץ",
  hint: "לוחצים על הקצה של ענף, והמסלול אליו נכפל. עוד ענפים מתחברים לסכום",
  hintGiven: "התנאי כחול. לוחצים על הענפים שבתוכו, של המאורע ששואלים עליו",
  read: (figure) => {
    const found = figure.flatMap((el) => { const branch = branchOf(el); const line = branch && lineOf(el); return line ? [{ branch, ends: [line[0], line[line.length - 1]] as [Point, Point] }] : []; });
    return { data: found.map((f) => f.branch), places: found.map(({ branch, ends }) => ({ id: branch.path, label: `ענף ${branch.label}`, line: ends })) };
  },
  can: canPick,
  toggle: toggled,
  tex: branchesTex,
  covers: (picked) => { const on = onPaths(picked); return (id) => on.has(id); },
  paint: (el, colourOf) => {
    const branch = branchOf(el);
    const strokeColor = branch && (colourOf(branch.path) ?? ([PICKED, GIVEN].includes(el.strokeColor) ? COLORS.ink : null));
    return strokeColor && strokeColor !== el.strokeColor ? newElementWith(el, { strokeColor }) : el;
  },
};
const TABLE: Kind<Table> = {
  title: "חישוב מהתאים",
  write: "כתוב מתחת לטבלה",
  hint: "לוחצים על תא, או על סכום של שורה או עמודה. עוד תאים מתחברים לסכום",
  hintGiven: "התנאי כחול. לוחצים על התאים שבתוכו, של המאורע ששואלים עליו",
  read: (figure, scene) => {
    const texts = scene.filter((el) => el.type === "text");
    const sums = figure.some((el) => cellOf(el)?.sum);
    const cells = figure.flatMap((el) => { const cell = cellOf(el); return cell ? [{ cell, box: { x: el.x, y: el.y, width: el.width, height: el.height } }] : []; })
      // a number that was written by hand in an empty cell counts too
      .map(({ cell, box }) => ({ cell, box, text: texts.filter((t) => inside(middle(t), box)).map((t) => t.text).join(" ") }));
    const places = cells.flatMap(({ cell, box, text }) => {
      const id = placeOf(cell, sums);
      const name = (test: (m: CellMark) => boolean) => cells.find((c) => test(c.cell))?.text;
      return id === null ? [] : [{ id, label: `${[id.startsWith(",") ? "" : name((m) => m.row === cell.row && !m.col), id.endsWith(",") ? "" : name((m) => !m.row && m.col === cell.col)].filter(Boolean).join(" ו-")}: ${text}`, cell: box }];
    });
    return { data: tableOf(cells.map(({ cell, text }) => ({ ...cell, text }))), places };
  },
  can: canPickCell,
  toggle: (_, picked, id) => toggledCell(picked, id),
  tex: cellsTex,
  covers: (picked) => (id) => picked.some((p) => within(id, p)),
  paint: (el, colourOf) => {
    const cell = cellOf(el);
    if (!cell) return el;
    const colour = cell.row && cell.col ? colourOf(placeOf(cell, true) ?? "all") : null;
    const backgroundColor = colour ? TINTS[colour] : Object.values(TINTS).includes(el.backgroundColor) ? (cell.sum ? TOTAL_FILL : "transparent") : el.backgroundColor;
    return backgroundColor === el.backgroundColor ? el : newElementWith(el, { backgroundColor });
  },
};

/** Clicks on a tree or on a table: what is clicked is added up, and "בתנאי" makes what was picked the condition. */
export function PickTool({ api, groupId, onClose }: { api: ExcalidrawImperativeAPI; groupId: string; onClose: () => void }) {
  const figure = () => api.getSceneElements().filter((el) => el.groupIds.includes(groupId));
  const [kind] = useState(() => (figure().some(branchOf) ? TREE : TABLE) as Kind<unknown>);
  const [picked, setPicked] = useState<string[]>([]);
  const [given, setGiven] = useState<string[] | null>(null);
  const [{ data, places }, setView] = useState<ReturnType<typeof kind.read>>({ data: null, places: [] });
  const latest = useRef(onClose);
  latest.current = onClose;
  useInHand(api, onClose);
  useEffect(() => {
    const read = () => {
      const s = api.getAppState();
      const k = s.zoom.value;
      const seen = (p: Point) => ({ x: (p.x + s.scrollX) * k, y: (p.y + s.scrollY) * k });
      const next = kind.read(figure(), api.getSceneElements());
      if (!next.places.length) return queueMicrotask(() => latest.current());
      const moved = { ...next, places: next.places.map((p) => ({ ...p, line: p.line?.map(seen) as Place["line"], cell: p.cell && { ...seen(p.cell), width: p.cell.width * k, height: p.cell.height * k } })) };
      setView((old) => (JSON.stringify(old) === JSON.stringify(moved) ? old : moved));
    };
    read();
    const off = [api.onChange(read), api.onScrollChange(() => queueMicrotask(read))];
    return () => off.forEach((f) => f());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, groupId]);

  const [red, blue] = [kind.covers(picked), kind.covers(given ?? [])];
  const colourOf = (id: string) => (red(id) ? PICKED : blue(id) ? GIVEN : null);
  let latex = "";
  let error = "";
  try {
    if (picked.length) latex = kind.tex(data, picked, given);
  } catch (e) {
    error = (e as Error).message;
  }
  const write = () => {
    try {
      const scene = api.getSceneElementsIncludingDeleted().map((el) => (!el.isDeleted && el.groupIds.includes(groupId) ? kind.paint(el, colourOf) : el));
      putUnder(api, scene, boxOf(figure()), [latex]);
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  return (
    <>
      <svg className="tree-paths" aria-hidden="true">
        {places.map(({ id, line, cell }) => {
          const colour = colourOf(id);
          return colour && (line ? <line key={id} x1={line[0].x} y1={line[0].y} x2={line[1].x} y2={line[1].y} stroke={colour} /> : cell && <rect key={id} {...cell} fill={colour} />);
        })}
      </svg>
      {places.map(({ id, label, line, cell }) => {
        const at = cell ?? line![1];
        return kind.can(id, given) && (
          <button key={id} type="button" className={`${cell ? "cell-pick" : "label-dot"} ${picked.includes(id) ? "on" : ""}`} style={{ left: at.x, top: at.y, width: cell?.width, height: cell?.height }}
            data-pick={id} aria-label={label} aria-pressed={picked.includes(id)} title={label}
            onMouseDown={keepFocus} onClick={() => setPicked(kind.toggle(data, picked, id))} onWheel={passWheel} />
        );
      })}
      <div className="hand-bar" role="toolbar" aria-label={kind.title} onMouseDown={(e) => e.target instanceof HTMLButtonElement && keepFocus(e)}>
        <button type="button" className={given ? "on" : ""} aria-pressed={Boolean(given)} disabled={!given && !picked.length} title="מה שסומן נעשה התנאי, ואז מסמנים בתוכו את מה ששואלים עליו"
          onClick={() => { setGiven(given ? null : picked); setPicked(given ?? []); }}>בתנאי</button>
        <button type="button" disabled={!picked.length} onClick={() => setPicked([])}>נקה</button>
        <button type="button" disabled={!latex} onClick={write}>{kind.write}</button>
        <span className="divider" />
        <button type="button" onClick={onClose}>סיום (Esc)</button>
        {latex ? <span className="tree-line" dir="ltr"><MathView latex={latex} fontSize={17} /></span> : <span className="hint">{error || (given ? kind.hintGiven : kind.hint)}</span>}
      </div>
    </>
  );
}
