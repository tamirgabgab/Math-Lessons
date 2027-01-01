import { convertToExcalidrawElements, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { chainTex, toggledPath, type ChainBranch } from "../multi/chainTree";
import { MathView } from "../math/MathView";
import { branchesTex, canPick, onPaths, toggled, wordTex, type Branch } from "../probability/branches";
import { canPickCell, cellsTex, placeOf, tableOf, toggledCell, within, type CellMark, type Table } from "../probability/cells";
import { bitsOf, readEvent, regionsOf, vennTex, eventTex, type Venn } from "../probability/events";
import { around, outlines, regionAt } from "../probability/regions";
import { COLORS } from "../probability/shapes";
import { matching, twoTex, type Outcome } from "../probability/two";
import { polyline } from "../draw/figures";
import { TOTAL_FILL } from "../probability/table";
import { toast } from "../ui/dialogs";
import { inside, middle } from "./ink";
import { lineOf } from "./inkActions";
import { focusBoard, keepFocus, leaveField, passWheel, useInHand } from "./overlay";
import type { Box, Point } from "./placement";
import { putUnder } from "./systemActions";
import { boxOf } from "./units";

const pathOf = (loops: readonly Point[][]) => loops.map((loop) => `M${loop.map((p) => `${p.x} ${p.y}`).join("L")}Z`).join("");
const PICKED = "#e03131";
const GIVEN = "#1971c2";
const TINTS: Record<string, string> = { [PICKED]: "#ffd8d8", [GIVEN]: "#d0ebff" };
export const branchOf = (el: ExcalidrawElement): Branch | null => el.customData?.branch ?? null;
export const chainOf = (el: ExcalidrawElement): ChainBranch | null => el.customData?.chain ?? null;
export const cellOf = (el: ExcalidrawElement): CellMark | null => el.customData?.cell ?? null;
export const outcomeOf = (el: ExcalidrawElement): Outcome | null => el.customData?.outcome ?? null;

/** Something on the drawing that can be clicked: the end of a branch, a cell, or a region of a Venn diagram. In places of the board. */
interface Place { id: string; label: string; line?: [Point, Point]; cell?: Box; loops?: Point[][] }
interface Kind<T> {
  title: string;
  write: string;
  hint: string;
  /** What it says with a condition. Without it there are no conditions. */
  hintGiven?: string;
  /** What is on the board now. */
  read: (figure: readonly ExcalidrawElement[], scene: readonly ExcalidrawElement[]) => { data: T; places: Place[] };
  can: (id: string, given: readonly string[] | null) => boolean;
  toggle: (data: T, picked: readonly string[], id: string) => string[];
  tex: (data: T, picked: readonly string[], given: readonly string[] | null, typed: string, typedGiven: string) => string;
  /** The places that take part in what was picked. */
  covers: (picked: readonly string[]) => (id: string) => boolean;
  /** The element in the colour of the calculation, or without the one of the last calculation. */
  paint: (el: ExcalidrawElement, colourOf: (id: string) => string | null, figure: readonly ExcalidrawElement[]) => ExcalidrawElement | ExcalidrawElement[];
  /** What can also be typed: the signs on the buttons, the places that a text means, and how it is written. */
  typing?: { example: string; /** In words, and not in signs. */ rtl?: boolean; guess: string; signs: readonly string[]; places: (data: T, typed: string) => string[]; tex: (data: T, typed: string) => string };
}

/** What the tree of probabilities and the one of the chain rule share: every line keeps its path. */
function treeOf<T extends { path: string }>(of: (el: ExcalidrawElement) => T | null, label: (branch: T, all: readonly T[]) => string): Pick<Kind<T[]>, "read" | "covers" | "paint"> {
  return {
    read: (figure) => {
      const found = figure.flatMap((el) => { const branch = of(el); const line = branch && lineOf(el); return line ? [{ branch, ends: [line[0], line[line.length - 1]] as [Point, Point] }] : []; });
      const data = found.map((f) => f.branch);
      return { data, places: found.map(({ branch, ends }) => ({ id: branch.path, label: label(branch, data), line: ends })) };
    },
    covers: (picked) => { const on = onPaths(picked); return (id) => on.has(id); },
    // the colour that the teacher gave a branch stays
    paint: (el, colourOf) => {
      const branch = of(el);
      const strokeColor = branch && (colourOf(branch.path) ?? ([PICKED, GIVEN].includes(el.strokeColor) ? COLORS.ink : null));
      return strokeColor && strokeColor !== el.strokeColor ? newElementWith(el, { strokeColor }) : el;
    },
  };
}
const TREE: Kind<Branch[]> = {
  ...treeOf(branchOf, (b) => `ענף ${b.label}`),
  title: "חישוב מהענפים",
  write: "כתוב מתחת לעץ",
  hint: "לוחצים על הקצה של ענף, והמסלול אליו נכפל. עוד ענפים מתחברים לסכום",
  hintGiven: "התנאי כחול. לוחצים על הענפים שבתוכו, של המאורע ששואלים עליו",
  can: canPick,
  toggle: toggled,
  tex: branchesTex,
};
const CHAIN: Kind<ChainBranch[]> = {
  ...treeOf(chainOf, ({ path, to }, all) => `המסלול דרך ${all.find((b) => b.path === path[0])?.to} אל ${to}`),
  title: "מסלולים בעץ",
  write: "כתוב מתחת לעץ",
  hint: "לוחצים על סוף של מסלול, והנגזרות לאורכו נכפלות. כל המסלולים לאותו משתנה יחד הם הנגזרת",
  can: (path) => path.includes("."),
  toggle: (_, picked, path) => toggledPath(picked, path),
  tex: chainTex,
};
/** A cell in the colour of what was picked, or without it. A colour that the teacher gave it stays. */
function filled(el: ExcalidrawElement, colour: keyof typeof TINTS | null, empty = "transparent"): ExcalidrawElement {
  const backgroundColor = colour ? TINTS[colour] : Object.values(TINTS).includes(el.backgroundColor) ? empty : el.backgroundColor;
  return backgroundColor === el.backgroundColor ? el : newElementWith(el, { backgroundColor });
}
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
    return filled(el, colour, cell.sum ? TOTAL_FILL : "transparent");
  },
};

const circlesOf = (figure: readonly ExcalidrawElement[]) => figure.filter((el) => el.type === "ellipse");
const boxed = ({ x, y, width, height }: ExcalidrawElement): Box => ({ x, y, width, height });
/** The outlines of the regions, with the frame around what is outside of the circles. */
function regionsIn(figure: readonly ExcalidrawElement[]) {
  const frame = figure.find((el) => el.type === "rectangle");
  const loops = outlines(circlesOf(figure).map(boxed));
  const outside = loops.get(0);
  if (frame && outside) loops.set(0, [around(boxed(frame), outside)]);
  else loops.delete(0);
  return loops;
}
/** One more place, or one less. */
const switched = (_: unknown, picked: readonly string[], id: string) => (picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]);
const VENN: Kind<Venn> = {
  title: "חישוב מהאזורים",
  write: "כתוב מתחת לדיאגרמה",
  hint: "לוחצים על אזורים, או כותבים ביטוי והאזור שלו נצבע",
  hintGiven: "התנאי כחול. לוחצים על האזורים שבתוכו, של המאורע ששואלים עליו",
  read: (figure, scene) => {
    const circles = circlesOf(figure);
    const config = figure.map((el) => el.customData?.config).find(Boolean) ?? {};
    const own = figure.filter((el) => el.type === "text");
    // the name of a set has the colour of its circle, and it can be changed on the board
    const names = circles.map((c, i) => own.find((t) => t.strokeColor === c.strokeColor)?.text.trim() || String(config["prob.labels"]?.[i] ?? "").trim() || "ABC"[i]);
    const regions = regionsIn(figure);
    const frame = figure.find((el) => el.type === "rectangle");
    const notNumbers = new Set<ExcalidrawElement>(own.filter((t) => circles.some((c) => c.strokeColor === t.strokeColor) || t.text.trim() === String(config["prob.universeLabel"] ?? "").trim()));
    // a number that was written by hand counts too
    const texts = scene.filter((el) => el.type === "text" && !notNumbers.has(el)).map((el) => ({ text: (el as { text: string }).text.trim(), at: middle(el) }));
    const values = Array.from({ length: 2 ** circles.length }, (_, mask) => texts.filter((t) => regionAt(circles.map(boxed), t.at) === mask && (mask || (frame && inside(t.at, frame)))).map((t) => t.text).join(" "));
    const label = (mask: number) => names.map((name, i) => `${(mask >> i) & 1 ? "" : "לא "}${name}`).join(", ");
    return { data: { names, values, framed: Boolean(frame) }, places: [...regions].sort(([a], [b]) => a - b).map(([mask, loops]) => ({ id: String(mask), label: `${label(mask)}: ${values[mask] || "ריק"}`, loops })) };
  },
  can: (id, given) => !given || given.includes(id),
  toggle: switched,
  tex: (venn, picked, given, typed, typedGiven) => {
    const asked = (ids: readonly string[], text: string) => ({ bits: bitsOf(ids.map(Number)), typed: text.trim() ? readEvent(text, venn.names) : null });
    return vennTex(venn, asked(picked, typed), given && asked(given, typedGiven));
  },
  covers: (picked) => (id) => picked.includes(id),
  paint: (el, colourOf, figure) => {
    if (el.customData?.region) return newElementWith(el, { isDeleted: true });
    // over the frame, and under everything else
    const frame = figure.find((x) => x.type === "rectangle");
    if (el !== (frame ?? circlesOf(figure)[0])) return el;
    const fills = [...regionsIn(figure)].flatMap(([mask, loops]) => {
      const colour = colourOf(String(mask));
      return colour ? loops.map((loop) => ({ ...polyline(loop.map((p) => [p.x, p.y]), { color: "transparent", width: 1 }), backgroundColor: TINTS[colour], fillStyle: "solid" as const, groupIds: el.groupIds, customData: { region: true } })) : [];
    });
    const made = convertToExcalidrawElements(fills as Parameters<typeof convertToExcalidrawElements>[0]);
    return frame ? [el, ...made] : [...made, el];
  },
  typing: {
    example: "(A∪B)'", guess: "הצג את האזור",
    signs: ["∪", "∩", "'", "\\", "(", ")"],
    places: (venn, typed) => { const bits = regionsOf(readEvent(typed, venn.names), venn.names.length); return venn.values.map((_, i) => i).filter((i) => (bits >> i) & 1 && (i || venn.framed)).map(String); },
    tex: (venn, typed) => eventTex(readEvent(typed, venn.names), venn.names),
  },
};

const idOf = ({ i, j }: Outcome) => `${i},${j}`;
const TWO: Kind<Outcome[]> = {
  title: "חישוב מהלוח",
  write: "כתוב מתחת ללוח",
  hint: "לוחצים על משבצות, או כותבים תנאי כמו הסכום 7 והן נצבעות",
  hintGiven: "התנאי כחול. לוחצים על המשבצות שבתוכו, או כותבים את המאורע ששואלים עליו",
  read: (figure) => {
    const found = figure.flatMap((el) => { const outcome = outcomeOf(el); return outcome ? [{ outcome, cell: boxed(el) }] : []; });
    return { data: found.map((f) => f.outcome), places: found.map(({ outcome, cell }) => ({ id: idOf(outcome), label: `${outcome.a} ו-${outcome.b}`, cell })) };
  },
  can: VENN.can,
  toggle: switched,
  tex: (all, picked, given, typed, typedGiven) => {
    for (const s of [typed, typedGiven]) if (s.trim()) matching(all, s); // throws when it can't be read
    return twoTex(all.length, picked.length, given && given.length, typed, typedGiven);
  },
  covers: VENN.covers,
  paint: (el, colourOf) => {
    const outcome = outcomeOf(el);
    return outcome ? filled(el, colourOf(idOf(outcome))) : el;
  },
  typing: {
    example: "הסכום 7", rtl: true, guess: "הצג את המשבצות", signs: ["הסכום ", "המקסימום ", "הראשון ", "לפחות ", " וגם ", " או "],
    places: (all, typed) => matching(all, typed).map(idOf),
    tex: (_, typed) => wordTex(typed.trim()),
  },
};

/** Clicks on a tree (of probabilities, or of the chain rule), on a table, on the board of two experiments or on a Venn diagram: what is clicked is added up, and "בתנאי" makes what was picked the condition. */
export function PickTool({ api, groupId, onClose }: { api: ExcalidrawImperativeAPI; groupId: string; onClose: () => void }) {
  const figure = () => api.getSceneElements().filter((el) => el.groupIds.includes(groupId));
  const [kind] = useState(() => (figure().some(branchOf) ? TREE : figure().some(chainOf) ? CHAIN : figure().some(cellOf) ? TABLE : figure().some(outcomeOf) ? TWO : VENN) as Kind<unknown>);
  const [picked, setPicked] = useState<string[]>([]);
  const [given, setGiven] = useState<string[] | null>(null);
  const [typed, setTyped] = useState({ now: "", given: "" });
  /** The student finds the region of what is typed, and it's coloured only when it's asked for. */
  const [guess, setGuess] = useState({ on: false, shown: false });
  const input = useRef<HTMLInputElement>(null);
  const [{ data, places }, setView] = useState<ReturnType<typeof kind.read>>({ data: null, places: [] });
  const latest = useRef(onClose);
  latest.current = onClose;
  useInHand(api, onClose);
  // the field, or the region, that had the keyboard is gone
  useEffect(() => () => { if (document.activeElement === document.body) focusBoard(); }, []);
  useEffect(() => {
    const read = () => {
      const s = api.getAppState();
      const k = s.zoom.value;
      const seen = (p: Point) => ({ x: (p.x + s.scrollX) * k, y: (p.y + s.scrollY) * k });
      const next = kind.read(figure(), api.getSceneElements());
      if (!next.places.length) return queueMicrotask(() => latest.current());
      const moved = { ...next, places: next.places.map((p) => ({ ...p, line: p.line?.map(seen) as Place["line"], cell: p.cell && { ...seen(p.cell), width: p.cell.width * k, height: p.cell.height * k }, loops: p.loops?.map((loop) => loop.map(seen)) })) };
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
  const waiting = guess.on && !guess.shown && typed.now.trim() !== "";
  try {
    if (waiting) latex = kind.typing!.tex(data, typed.now);
    else if (picked.length || typed.now.trim()) latex = kind.tex(data, picked, given, typed.now, typed.given);
  } catch (e) {
    error = (e as Error).message;
  }
  const type = (text: string) => {
    setTyped((t) => ({ ...t, now: text }));
    setGuess((g) => ({ ...g, shown: false }));
    try {
      const meant = text.trim() ? kind.typing!.places(data, text) : [];
      setPicked(given ? meant.filter((id) => given.includes(id)) : meant);
    } catch {
      // it isn't finished, and the line under the field says what is missing
      setPicked([]);
    }
  };
  const pick = (id: string) => {
    setTyped((t) => ({ ...t, now: "" }));
    setPicked(kind.toggle(data, picked, id));
  };
  const sign = (s: string) => {
    const field = input.current!;
    const [from, to] = [field.selectionStart ?? typed.now.length, field.selectionEnd ?? typed.now.length];
    // at once, so that the next letter goes after it
    flushSync(() => type(typed.now.slice(0, from) + s + typed.now.slice(to)));
    field.focus();
    field.setSelectionRange(from + s.length, from + s.length);
  };
  const show = () => setGuess({ on: true, shown: true });
  const write = () => {
    try {
      const own = figure();
      const scene = api.getSceneElementsIncludingDeleted().flatMap((el) => (own.includes(el as (typeof own)[number]) ? kind.paint(el, colourOf, own) : el));
      putUnder(api, scene, boxOf(figure()), [latex]);
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  return (
    <>
      <svg className="tree-paths" aria-hidden="true">
        {places.map(({ id, line, cell, loops }) => {
          const colour = waiting ? null : colourOf(id);
          return colour && (loops ? <path key={id} d={pathOf(loops)} fill={colour} /> : line ? <line key={id} x1={line[0].x} y1={line[0].y} x2={line[1].x} y2={line[1].y} stroke={colour} /> : cell && <rect key={id} {...cell} fill={colour} />);
        })}
      </svg>
      {places.some((p) => p.loops) && (
        <svg className="region-picks">
          {!waiting && places.map(({ id, label, loops }) => kind.can(id, given) && (
            <path key={id} d={pathOf(loops!)} role="button" tabIndex={0} data-pick={id} aria-label={label} aria-pressed={picked.includes(id)}
              onMouseDown={keepFocus} onClick={() => pick(id)} onWheel={passWheel} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(id); } }}><title>{label}</title></path>
          ))}
        </svg>
      )}
      {places.map(({ id, label, line, cell }) => {
        const at = cell ?? line?.[1];
        return at && kind.can(id, given) && (
          <button key={id} type="button" className={`${cell ? "cell-pick" : "label-dot"} ${!waiting && picked.includes(id) ? "on" : ""}`} style={{ left: at.x, top: at.y, width: cell?.width, height: cell?.height }}
            data-pick={id} aria-label={label} aria-pressed={!waiting && picked.includes(id)} title={label}
            onMouseDown={keepFocus} onClick={() => pick(id)} onWheel={passWheel} />
        );
      })}
      <div className="hand-bar" role="toolbar" aria-label={kind.title} onMouseDown={leaveField}>
        {kind.hintGiven && <button type="button" className={given ? "on" : ""} aria-pressed={Boolean(given)} disabled={waiting || (!given && !picked.length)} title="מה שסומן נעשה התנאי, ואז מסמנים בתוכו את מה ששואלים עליו"
          onClick={() => { setGiven(given ? null : picked); setPicked(given ?? []); setTyped(given ? { now: typed.given, given: "" } : { now: "", given: typed.now }); }}>בתנאי</button>}
        <button type="button" disabled={!picked.length && !typed.now} onClick={() => { setPicked([]); setTyped({ ...typed, now: "" }); }}>נקה</button>
        <button type="button" disabled={!latex || waiting} onClick={write}>{kind.write}</button>
        <span className="divider" />
        <button type="button" onClick={onClose}>סיום (Esc)</button>
        {kind.typing && (
          <div className="hand-row">
            <input ref={input} className="event-field" dir={kind.typing.rtl ? "rtl" : "ltr"} aria-label={kind.typing.rtl ? "תנאי" : "ביטוי"} placeholder={kind.typing.example} spellCheck={false} value={typed.now} onChange={(e) => type(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && latex) { e.preventDefault(); (waiting ? show : write)(); } }} />
            {kind.typing.signs.map((s) => <button key={s} type="button" onClick={() => sign(s)}>{s}</button>)}
            <button type="button" className={guess.on ? "on" : ""} aria-pressed={guess.on} title="מה שכתוב נצבע רק כשלוחצים על הצג" onClick={() => setGuess({ on: !guess.on, shown: false })}>ניחוש</button>
            {waiting && <button type="button" disabled={!latex} onClick={show}>{kind.typing.guess}</button>}
          </div>
        )}
        {latex ? <span className="tree-line" dir="ltr"><MathView latex={latex} fontSize={17} /></span> : <span className="hint">{error || (given ? kind.hintGiven : kind.hint)}</span>}
      </div>
    </>
  );
}
