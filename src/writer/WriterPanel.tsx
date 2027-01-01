import { useEffect, useRef, useState } from "react";
import { paraDefaults, renderPara, type ParagraphValue } from "../para/insertParagraph";
import type { FindFormulas } from "../library/search";
import { FLIP_TITLE } from "../para/layout";
import { withoutEmptyEnd } from "../para/sections";
import { loadSetting, saveSetting } from "../settings";
import { askConfirm, toast } from "../ui/dialogs";
import { TintButtons } from "../para/TintButtons";
import { SizeAndColor } from "../ui/EditorDock";
import { Icon } from "../ui/icons";
import { zoomOf } from "../ui/zoom";
import { copyForWord, downloadDocx } from "../word/clipboard";
import type { WordText } from "../word/document";
import { Legend } from "./Legend";
import { PageField } from "./PageField";
import type { Align } from "./source";
import { codeOf, exactSymbol, findSymbols, shortcutOf, SYMBOL_GROUPS, type MathSymbol } from "./symbols";

const ALIGNS: { id: Align; label: string }[] = [
  { id: "right", label: "ימין" },
  { id: "center", label: "מרכז" },
  { id: "left", label: "שמאל" },
];
const LIMIT = 40;

// the last choice is kept for the next page
const fresh = () => ({ ...paraDefaults(), from: JSON.stringify(paraDefaults()), align: "center" as Align, even: true, tab: SYMBOL_GROUPS[0].id });
let last = fresh();
/** The size and the colour start again when the settings were changed. */
const lastStyle = () => {
  const now = fresh();
  if (last.from !== now.from) last = { ...last, ...paraDefaults(), from: now.from };
  return last;
};

/** A symbol, or a formula from the knowledge panel. */
type Item = MathSymbol & { card?: true };
interface Menu { by: "/" | "\\"; query: string; index: number; left: number; top: number; bottom: number }

/** "דף משוואות": an empty page beside the board, for writing lines of text and equations as in Word. */
export function WriterPanel({ initial, editingId, formulas, onSubmit, onClose }: {
  initial?: ParagraphValue;
  /** The element that is being changed. */
  editingId?: string;
  formulas: FindFormulas;
  onSubmit: (value: ParagraphValue) => void;
  onClose: () => void;
}) {
  const key = editingId ?? "new";
  const pageRef = useRef<HTMLDivElement>(null);
  const field = useRef<PageField | null>(null);
  const [draft] = useState(() => {
    const d = loadSetting("pageDraft");
    return d.key === key && d.source?.trim() && d.source !== initial?.source ? d.source : null;
  });
  const [restored, setRestored] = useState(draft !== null);
  const start = initial?.source ?? "";
  const source = useRef(draft ?? start);
  const [style, setStyle] = useState(() => {
    const last = lastStyle();
    return { fontSize: initial?.fontSize ?? last.fontSize, color: initial?.color ?? last.color, align: initial?.page?.align ?? last.align, even: initial?.page ? initial.page.even !== false : last.even };
  });
  const [tab, setTab] = useState(last.tab);
  const [legend, setLegend] = useState(() => loadSetting("pageLegend"));
  const [own, setOwn] = useState(() => loadSetting("symbolCodes"));
  const [menu, setMenu] = useState<Menu | null>(null);
  const [error, setError] = useState<string | null>(null);
  const items: Item[] = menu ? [...findSymbols(menu.query, own).slice(0, LIMIT), ...(menu.query ? formulas(menu.query) : []).map((x): Item => ({ code: x.id, label: "ƒ", name: x.title, latex: x.body, words: "", card: true }))] : [];

  const submit = () => {
    source.current = field.current?.source() ?? source.current;
    if (!source.current.trim()) return setError("הדף עדיין ריק");
    const value: ParagraphValue = { source: withoutEmptyEnd(source.current), fontSize: style.fontSize, color: style.color, width: initial?.width ?? paraDefaults().width, page: { align: style.align, ...(style.even ? {} : { even: false }) } };
    try {
      renderPara(value); // validate before adding
    } catch (e) {
      return setError((e as Error).message);
    }
    last = { ...last, ...style };
    saveSetting("pageDraft", {});
    onSubmit(value);
  };

  const toWord = (run: (texts: WordText[]) => void) => {
    const text = withoutEmptyEnd(field.current?.source() ?? source.current);
    if (!text.trim()) return setError("הדף עדיין ריק");
    run([{ source: text, color: style.color, page: { align: style.align, even: style.even } }]);
  };

  const close = async () => {
    if (source.current.trim() && source.current !== start) {
      const sure = await askConfirm({ title: "לסגור בלי להוסיף ללוח?", message: "מה שכתבת בדף הזה יימחק.", action: "סגור ומחק", danger: true });
      if (!sure) return field.current?.resume();
    }
    saveSetting("pageDraft", {});
    onClose();
  };

  const pick = (symbol: Item) => {
    setMenu(null);
    field.current?.insert(symbol.latex);
  };

  /** While the menu is open the letters go to its search, and nothing is written on the page. */
  const menuKey = (e: KeyboardEvent): boolean => {
    if (!menu) return false;
    if (["Shift", "Control", "Alt", "Meta", "CapsLock"].includes(e.key)) return false;
    const search = (query: string) => setMenu({ ...menu, query, index: 0 });
    const cancel = (text: string) => {
      setMenu(null);
      if (text) field.current?.type(text);
    };
    if (e.key === "Escape") cancel("");
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") setMenu({ ...menu, index: (menu.index + (e.key === "ArrowDown" ? 1 : -1) + items.length) % Math.max(1, items.length) });
    else if (e.key === "Enter" || e.key === "Tab") items[menu.index] ? pick(items[menu.index]) : cancel("");
    else if (e.key === "Backspace") menu.query ? search(menu.query.slice(0, -1)) : cancel("");
    else if (e.key === " ") {
      const exact = menu.index === 0 ? exactSymbol(menu.query, own) : null;
      const longer = items.some((s) => s.name.includes(`${menu.query} `));
      if (!menu.query) cancel(menu.by === "/" ? "/ " : "");
      else if (longer && menu.by === "/") search(`${menu.query} `);
      else if (exact) pick(exact);
      else if (longer || items[menu.index]?.card) search(`${menu.query} `);
      else if (items[menu.index]) pick(items[menu.index]);
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // after "/word " a letter that no longer name goes on with belongs to what is written after the symbol
      const over = menu.query.endsWith(" ") && !findSymbols(menu.query + e.key, own).length && !formulas(menu.query + e.key).length;
      const exact = /[\p{L}\d]/u.test(e.key) && !over ? null : exactSymbol(menu.query.trimEnd(), own);
      if (exact) {
        // as in Word, "\alpha+" is α and then +
        pick(exact);
        return false;
      } else if (menu.by === "\\" && e.key === "\\" && !menu.query) return true;
      else search(menu.query + e.key);
    } else return false;
    return true;
  };

  const now = useRef({ submit, close, menuKey });
  now.current = { submit, close, menuKey };

  useEffect(() => {
    const page = new PageField(pageRef.current!, source.current, {
      change: (text) => {
        source.current = text;
        setError(null);
        saveSetting("pageDraft", { key, source: text });
      },
      key: (e) => now.current.menuKey(e),
      menu: (by, at) => {
        const panel = pageRef.current!.closest(".writer-panel")!;
        const [box, zoom] = [panel.getBoundingClientRect(), zoomOf(panel)];
        setMenu({ by, query: "", index: 0, left: Math.max(8, Math.min((at.left - box.left) / zoom - 20, box.width / zoom - 330)), top: (at.bottom - box.top) / zoom + 6, bottom: (box.bottom - at.top) / zoom + 6 });
      },
      submit: () => now.current.submit(),
      close: () => void now.current.close(),
    });
    field.current = page;
    const t = setTimeout(() => page.focus(), 30);
    return () => {
      clearTimeout(t);
      page.destroy();
      field.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => field.current?.setEven(style.even), [style]);

  const noBlur = (e: React.MouseEvent) => e.preventDefault();
  const height = pageRef.current?.closest<HTMLElement>(".writer-panel")?.offsetHeight ?? 800;
  const below = menu && height - menu.top > 260;

  return (
    <aside
      className="writer-panel"
      aria-label="דף משוואות"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.defaultPrevented) {
          e.preventDefault();
          void close();
        }
        e.stopPropagation();
      }}
    >
      <header className="writer-head">
        <h2>{editingId ? "עריכת דף משוואות" : "דף משוואות"}</h2>
        <span className="spacer" />
        <SizeAndColor fontSize={style.fontSize} color={style.color} onSize={(fontSize) => setStyle((s) => ({ ...s, fontSize }))} onColor={(color) => setStyle((s) => ({ ...s, color }))} />
        <div className="seg" role="group" aria-label="מיקום המשוואות שלבד בשורה" title="איפה עומדת משוואה שלבד בשורה">
          {ALIGNS.map((a) => (
            <button key={a.id} className={a.id === style.align ? "on" : ""} aria-pressed={a.id === style.align} onMouseDown={noBlur} onClick={() => setStyle((s) => ({ ...s, align: a.id }))}>{a.label}</button>
          ))}
        </div>
        <button className={`chip-btn ${style.even ? "on" : ""}`} aria-pressed={style.even} title="משוואות בשורות רצופות עומדות עם סימן השווה אחד מתחת לשני" onMouseDown={noBlur} onClick={() => setStyle((s) => ({ ...s, even: !s.even }))}>יישור לפי =</button>
        <button className="icon-btn" onClick={() => void close()} title="סגור (Esc)" aria-label="סגור את הדף"><Icon name="close" /></button>
      </header>

      <div className="writer-bar">
        <div className="seg" role="tablist" aria-label="סמלים">
          {SYMBOL_GROUPS.map((g) => (
            <button key={g.id} role="tab" aria-selected={g.id === tab} className={g.id === tab ? "on" : ""} onMouseDown={noBlur} onClick={() => setTab((last.tab = g.id))}>{g.title}</button>
          ))}
        </div>
        <div className="eq-keys" dir="ltr">
          {SYMBOL_GROUPS.find((g) => g.id === tab)!.symbols.map((s) => (
            <button key={s.code} className="eq-key" data-tip={`${s.name}   \u2066${shortcutOf(s, own)}\u2069`} aria-label={`${s.name}, \\${codeOf(s, own)}`} onMouseDown={noBlur} onClick={() => pick(s)}>{s.label}</button>
          ))}
        </div>
      </div>

      <div className="writer-main">
        <div className="writer-paper">
          {restored && (
            <p className="writer-note">
              הדף נשמר מהפעם הקודמת ועדיין לא נוסף ללוח.
              <button className="btn small" onClick={() => {
                setRestored(false);
                field.current?.write(start);
                source.current = start;
                saveSetting("pageDraft", {});
                field.current?.focus();
              }}>{editingId ? "חזור למה שבלוח" : "התחל דף ריק"}</button>
            </p>
          )}
          <div
            ref={pageRef}
            className={`writer-page align-${style.align}`}
            style={{ fontSize: style.fontSize, color: style.color }}
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline
            aria-label="הדף"
            spellCheck={false}
            data-hint={"כאן כותבים. \u2066Alt+=\u2069 פותח משוואה, ו-\u2066\\\u2069 את תפריט הסמלים"}
          />
        </div>
        {legend && (
          <Legend
            own={own}
            onPick={pick}
            onOwn={(codes) => {
              setOwn(codes);
              saveSetting("symbolCodes", codes);
            }}
          />
        )}
      </div>

      <footer className="writer-foot">
        <button className={`chip-btn ${legend ? "on" : ""}`} aria-pressed={legend} onMouseDown={noBlur} onClick={() => {
          setLegend(!legend);
          saveSetting("pageLegend", !legend);
        }}>מקרא קיצורים</button>
        <button className="chip-btn" onMouseDown={noBlur} onClick={() => field.current?.toggle()} title="מעבר בין טקסט למשוואה">טקסט / משוואה <kbd dir="ltr">Alt+=</kbd></button>
        <button className="chip-btn" title={FLIP_TITLE} onMouseDown={noBlur} onClick={() => field.current?.flip()}>תקן שפה</button>
        <TintButtons title="צובע את המילים המסומנות. לחיצה נוספת מורידה" onPick={(i) => { if (!field.current?.tint(i)) toast("מסמנים מילים, או עומדים על מילה, ואז בוחרים צבע."); }} />
        <span className="seg" role="group" aria-label="Word">
          <button onMouseDown={noBlur} title="כל הדף נכנס ללוח ההעתקה. ב-Word מדביקים עם Ctrl+V, והמשוואות נשארות משוואות" onClick={() => toWord((t) => {
            if (copyForWord(t)) toast("הועתק. ב-Word: Ctrl+V");
            else toast("הדפדפן לא אפשר להעתיק. אפשר להוריד את הדף כקובץ Word.", "error");
          })}><Icon name="copy" size={15} /> העתק ל-Word</button>
          <button onMouseDown={noBlur} title="מוריד את הדף כקובץ Word" onClick={() => toWord((t) => downloadDocx(t, "דף משוואות"))}><Icon name="download" size={15} /> קובץ Word</button>
        </span>
        {error && <span className="eq-error" role="alert">{error}</span>}
        <span className="spacer" />
        <button className="btn primary" onClick={submit}>{editingId ? "עדכן בלוח" : "הוסף ללוח"} <kbd dir="ltr">Ctrl+Enter</kbd></button>
      </footer>

      {menu && (
        <div className="writer-menu" role="listbox" aria-label="סמלים" style={{ left: menu.left, ...(below ? { top: menu.top } : { bottom: menu.bottom }) }}>
          <div className="writer-query" dir="ltr">{menu.by}{menu.query || <span className="muted" dir="rtl">שם של סמל או של נוסחה</span>}</div>
          {items.map((s, i) => (
            <button key={s.code} role="option" aria-selected={i === menu.index} className={i === menu.index ? "active" : ""} ref={i === menu.index ? (el) => { el?.scrollIntoView({ block: "nearest" }); } : undefined} onMouseDown={noBlur} onClick={() => pick(s)}>
              <span className="sym" dir="ltr">{s.label}</span>
              <span>{s.name}</span>
              {!s.card && <code dir="ltr">\{codeOf(s, own)}</code>}
            </button>
          ))}
          {!items.length && <p className="muted small">אין סמל או נוסחה כאלה</p>}
        </div>
      )}
    </aside>
  );
}
