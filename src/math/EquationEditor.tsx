import { useEffect, useRef, useState, type RefObject } from "react";
import { MathfieldElement } from "mathlive";
import { assetUrl } from "../assetUrl";
import { cellChanges, changeCells, tabInCells, type CellChange } from "./cells";
import { Ghost } from "./ghost";
import { latexToSvg } from "./latexToSvg";
import { pastedLatex } from "../word/readText";
import { withoutColors } from "./parts";
import type { EquationValue } from "./insertEquation";
import { EXTRA_SHORTCUTS, PALETTE } from "./palette";
import { useSlashMenu } from "../para/SlashMenu";
import { matrixLatex } from "../para/slashCommands";
import { QuickSolvePanel } from "../solve/QuickSolvePanel";
import { getCas } from "../solve/cas";
import { loadSetting, saveSetting } from "../settings";
import { BringBack, useUnsaved, type Closed } from "../board/closed";
import { EditorDock, SizeAndColor } from "../ui/EditorDock";
import { Icon } from "../ui/icons";

MathfieldElement.fontsDirectory = assetUrl("mathlive/fonts");
MathfieldElement.soundsDirectory = null;

export type SubmitMode =
  /** Add or update, and close the editor. */
  | "done"
  /** Add as the next line and keep writing. */
  | "next";

const SIZES = [1, 2, 3, 4, 5, 6];

const CELL_BUTTONS: { change: CellChange; label: string; title: string }[] = [
  { change: "row", label: "+ שורה", title: "שורה חדשה מתחת לשורה של הסמן. Tab בתא האחרון עושה אותו דבר" },
  { change: "-row", label: "− שורה", title: "מוחק את השורה של הסמן" },
  { change: "column", label: "+ עמודה", title: "עמודה חדשה אחרי העמודה של הסמן" },
  { change: "-column", label: "− עמודה", title: "מוחק את העמודה של הסמן" },
];

// remembered while the app is open
const memory = { keyboard: false, tab: PALETTE[0].id };

/** LaTeX that MathJax can render (MathLive placeholders/macros removed). */
export function cleanLatex(mf: MathfieldElement): string {
  return mf
    .getValue("latex-expanded")
    .replace(/\\placeholder(\[[^\]]*\])?\{[^}]*\}/g, "{}")
    .trim();
}

export function EquationEditor({
  initial,
  editing,
  unsaved,
  student,
  above,
  onSubmit,
  onCancel,
  onLost,
  onBringBack,
  insertRef,
}: {
  initial?: Partial<EquationValue>;
  /** An existing equation is being changed (otherwise a new one is written). */
  editing: boolean;
  /** `initial` was typed before, and isn't on the board. */
  unsaved?: boolean;
  /** The student writes it: without the solver, and without what the teacher had typed. */
  student: boolean;
  /** The equation above this one on the board. */
  above: () => string | null;
  onSubmit: (value: EquationValue, mode: SubmitMode) => void;
  onCancel: () => void;
  /** The editor was closed with something that isn't on the board. */
  onLost: (typed: Closed) => void;
  onBringBack: () => void;
  /** For the board: puts LaTeX at the caret. */
  insertRef: RefObject<((latex: string) => void) | null>;
}) {
  const mfRef = useRef<MathfieldElement>(null);
  const codeRef = useRef<HTMLTextAreaElement>(null);
  const [fontSize, setFontSize] = useState(initial?.fontSize ?? loadSetting("equationSize"));
  const [color, setColor] = useState(initial?.color ?? loadSetting("equationColor"));
  const [keyboardOpen, setKeyboardOpen] = useState(memory.keyboard);
  const [codeOpen, setCodeOpen] = useState(() => loadSetting("equationCode"));
  const [tab, setTab] = useState(memory.tab);
  const [size, setSize] = useState({ rows: 3, cols: 4 });
  const [error, setError] = useState<string | null>(null);
  // the LaTeX code box mirrors the visual editor; whichever was edited last wins
  const [latexText, setLatexText] = useState(initial?.latex ?? "");
  const sourceRef = useRef<"visual" | "latex">("latex");
  /** What can be done to the matrix or the system that the caret is in. */
  const [cells, setCells] = useState<ReturnType<typeof cellChanges>>(null);

  const syncFromVisual = () => {
    const mf = mfRef.current;
    if (!mf) return;
    sourceRef.current = "visual";
    setLatexText(cleanLatex(mf));
  };

  const setCode = (value: string) => {
    setLatexText(value);
    setError(null);
    sourceRef.current = "latex";
    mfRef.current?.setValue(value, { silenceNotifications: true });
  };

  const slash = useSlashMenu({ ref: codeRef, value: latexText, onChange: setCode, context: "latex" });

  const currentLatex = () => {
    const mf = mfRef.current;
    if (!mf) return "";
    return sourceRef.current === "latex" ? latexText.trim() : cleanLatex(mf);
  };

  /** What is already on the board, in any of its spellings: the visual field writes it in its own way. */
  const known = useRef(new Set(unsaved ? [] : [(initial?.latex ?? "").trim()]));
  useUnsaved(() => {
    const latex = mfRef.current ? currentLatex() : latexText.trim();
    return latex && !known.current.has(latex) ? { kind: "math", value: { latex, fontSize, color } } : null;
  }, onLost);

  const submit = (mode: SubmitMode) => {
    const latex = currentLatex();
    if (!latex) return setError("אין עדיין משוואה להוסיף");
    try {
      latexToSvg(latex, { fontSize, color }); // validate before adding
    } catch (e) {
      return setError(`אי אפשר להציג את המשוואה: ${(e as Error).message}`);
    }
    known.current.add(latex); // before, because the editor may go away while the board takes the equation
    try {
      onSubmit({ latex, fontSize, color }, mode);
    } catch (e) {
      known.current.delete(latex);
      throw e;
    }
    if (mode === "next") {
      // keep the expression, with the caret at its end, ready for the next step
      mfRef.current?.focus();
      mfRef.current?.executeCommand("moveToMathfieldEnd");
    }
  };
  const submitRef = useRef(submit);
  submitRef.current = submit;
  const aboveRef = useRef(above);
  aboveRef.current = above;

  useEffect(() => {
    const mf = mfRef.current;
    if (!mf) return;
    mf.mathModeSpace = "\\:";
    mf.smartFence = true;
    mf.inlineShortcuts = { ...mf.inlineShortcuts, ...EXTRA_SHORTCUTS };
    mf.value = initial?.latex ?? "";
    if (!unsaved) known.current.add(cleanLatex(mf));
    const ghost = new Ghost(mf.parentElement!);
    const suggest = () => {
      ghost.update(mf, () => aboveRef.current());
      setCells((was) => {
        const now = cellChanges(mf);
        return JSON.stringify(now) === JSON.stringify(was) ? was : now;
      });
    };
    const forget = () => ghost.hide();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Tab" && !e.ctrlKey && !e.altKey && ((!e.shiftKey && ghost.accept()) || tabInCells(mf, e.shiftKey ? -1 : 1))) {
        e.preventDefault();
        e.stopPropagation();
        onInput();
        return;
      }
      if (e.key === "Enter" && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        submitRef.current(e.shiftKey ? "next" : "done");
      } else if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      }
    };
    const onInput = () => {
      setError(null);
      syncFromVisual();
      suggest();
    };
    mf.addEventListener("keydown", onKeyDown, { capture: true });
    mf.addEventListener("input", onInput);
    mf.addEventListener("selection-change", suggest);
    mf.addEventListener("focus", suggest);
    mf.addEventListener("blur", forget);
    const t = setTimeout(() => {
      mf.focus();
      mf.executeCommand("moveToMathfieldEnd");
    }, 30);
    // warm up the solver in the background so "quick solve" answers right away
    const warm = student ? undefined : setTimeout(() => getCas().catch(() => {}), 1500);
    return () => {
      clearTimeout(t);
      clearTimeout(warm);
      mf.removeEventListener("keydown", onKeyDown, { capture: true });
      mf.removeEventListener("input", onInput);
      mf.removeEventListener("selection-change", suggest);
      mf.removeEventListener("focus", suggest);
      mf.removeEventListener("blur", forget);
      ghost.destroy();
      window.mathVirtualKeyboard?.hide();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    memory.keyboard = keyboardOpen;
    if (keyboardOpen) window.mathVirtualKeyboard?.show();
    else window.mathVirtualKeyboard?.hide();
  }, [keyboardOpen]);

  const insert = (latex: string) => {
    const mf = mfRef.current;
    if (!mf) return;
    mf.insert(latex, { selectionMode: "placeholder", format: "latex" });
    syncFromVisual();
    mf.focus();
  };
  /** At the caret, in the field or in the code. */
  const insertHere = (latex: string) => (document.activeElement === codeRef.current ? void document.execCommand("insertText", false, latex) : insert(latex));
  insertRef.current = insertHere;

  const onCells = (change: CellChange) => {
    const mf = mfRef.current!;
    changeCells(mf, change);
    setCells(cellChanges(mf));
    setError(null);
    syncFromVisual();
    mf.focus();
  };

  const noBlur = (e: React.MouseEvent) => e.preventDefault();

  return (
    <EditorDock
      className="eq-dock"
      height="equationHeight"
      title={editing ? "עריכת משוואה" : "משוואה חדשה"}
      onClose={onCancel}
      tools={
        <>
          <div className="seg" role="tablist" aria-label="סמלים">
            {PALETTE.map((g) => (
              <button
                key={g.id}
                role="tab"
                aria-selected={g.id === tab}
                className={g.id === tab ? "on" : ""}
                onMouseDown={noBlur}
                onClick={() => setTab((memory.tab = g.id))}
              >
                {g.title}
              </button>
            ))}
          </div>
          {!student && <BringBack kind="math" onClick={onBringBack} />}
          <span className="spacer" />
          {cells && (
            <span className="cell-tools" role="group" aria-label="שורות ועמודות">
              {CELL_BUTTONS.map(({ change, label, title }) => (
                <button key={change} className="chip-btn" title={title} disabled={!cells[change]} onMouseDown={noBlur} onClick={() => onCells(change)}>{label}</button>
              ))}
            </span>
          )}
          <SizeAndColor fontSize={fontSize} color={color} onSize={setFontSize} onColor={setColor} />
          <button className={`chip-btn ${codeOpen ? "on" : ""}`} aria-pressed={codeOpen} onClick={() => {
              setCodeOpen(!codeOpen);
              saveSetting("equationCode", !codeOpen);
            }}>קוד LaTeX</button>
          <button className={`icon-btn ${keyboardOpen ? "on" : ""}`} aria-pressed={keyboardOpen} title="מקלדת מתמטית" aria-label="מקלדת מתמטית" onClick={() => setKeyboardOpen((v) => !v)}><Icon name="keyboard" /></button>
        </>
      }
    >
      <div className="eq-keys" dir="ltr">
        {PALETTE.find((g) => g.id === tab)!.items.map((item) => (
          <button key={item.latex} className="eq-key" title={item.hint ?? item.latex} onMouseDown={noBlur} onClick={() => insert(item.latex)}>
            {item.label}
          </button>
        ))}
        {tab === "vectors" && (
          <span className="matrix-size" dir="rtl">
            <select aria-label="מספר השורות" value={size.rows} onChange={(e) => setSize({ ...size, rows: Number(e.target.value) })}>
              {SIZES.map((n) => <option key={n}>{n}</option>)}
            </select>
            שורות,
            <select aria-label="מספר העמודות" value={size.cols} onChange={(e) => setSize({ ...size, cols: Number(e.target.value) })}>
              {SIZES.map((n) => <option key={n}>{n}</option>)}
            </select>
            עמודות
            <button className="btn small" onMouseDown={noBlur} onClick={() => insert(matrixLatex(size.rows, size.cols, "#?", "#?"))}>הוסף מטריצה</button>
          </span>
        )}
      </div>
      <div onPasteCapture={(e) => {
        // an equation from Word, or one with its $ signs. The other lines of what was copied belong in a page
        const latex = pastedLatex(e.clipboardData);
        if (!latex) return;
        e.preventDefault();
        e.stopPropagation();
        insertHere(latex);
      }} className={`editor-row ${codeOpen ? "with-code" : ""}`}>
        <div dir="ltr" className="eq-field-wrap">
          <math-field ref={mfRef} math-virtual-keyboard-policy="manual" style={{ fontSize: 26, color }} />
        </div>
        {codeOpen && (
          <div className="slash-anchor">
            <textarea
              ref={codeRef}
              className="code-input"
              dir="ltr"
              aria-label="קוד LaTeX"
              placeholder={String.raw`\frac{x^2-4}{x+2}`}
              spellCheck={false}
              rows={1}
              value={latexText}
              onChange={(e) => {
                setCode(e.target.value);
                slash.refresh();
              }}
              onKeyDown={(e) => {
                if (slash.onKeyDown(e)) return;
                if (e.key === "Enter" && !e.altKey) {
                  e.preventDefault();
                  submit(e.shiftKey ? "next" : "done");
                }
              }}
            />
            {slash.menu}
          </div>
        )}
        <div className="editor-submit">
          <button className="btn primary" onClick={() => submit("done")} title="Enter">{editing ? "עדכן" : "הוסף ללוח"} <kbd dir="ltr">Enter</kbd></button>
          <button className="btn" onClick={() => submit("next")} title="מוסיף שורה ללוח ומשאיר את הביטוי בעורך"><Icon name="nextLine" size={16} /> שורה הבאה <kbd dir="ltr">Shift+Enter</kbd></button>
        </div>
      </div>
      {error && <div className="eq-error" role="alert">{error}</div>}
      {!student && <QuickSolvePanel
        latex={withoutColors(latexText)}
        getLatex={currentLatex}
        onInsert={(latex) => onSubmit({ latex, fontSize, color }, "next")}
        onUseInEditor={(latex) => {
          setCode(latex);
          mfRef.current?.focus();
        }}
      />}
    </EditorDock>
  );
}
