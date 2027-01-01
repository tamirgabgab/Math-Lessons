import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { isDemo } from "../demos/list";
import { PROFILE_LIST, PROFILES, type ProfileId, type ToolId } from "../profiles/profiles";
import { loadSetting } from "../settings";
import type { BoardMeta, Student } from "../storage/db";
import { setThemeChoice, useThemeChoice } from "../theme/theme";
import { THEMES, ThemeSwitch } from "../theme/ThemeSwitch";
import { Icon, SigmaIcon } from "../ui/icons";
import { useSettingsVersion } from "../useSettings";
import { actionInfo, keysOf, withKeys, type ActionId } from "./keys";
import { hiddenOf, readBar, shortName, toolOfButton, zoneOf } from "./topBar";
import { Menu, type MenuItem, type MenuSection } from "../ui/Menu";

export type SaveState = "saved" | "dirty" | "saving" | "error";

interface Props {
  meta: BoardMeta;
  student: Student | null;
  profileId: ProfileId;
  saveState: SaveState;
  exporting: boolean;
  knowledgeOpen: boolean;
  graphItems: MenuItem[];
  toolSections: MenuSection[];
  onExit: () => void;
  onRename: (title: string) => void;
  onProfile: (id: ProfileId) => void;
  /** Does what a button says. */
  run: (id: ActionId) => void;
  /** Is this tool offered in the profile of the lesson? */
  offered: (id: ToolId) => boolean;
  onTeacher: () => void;
  /** The colours that the page can have. */
  colours: MenuItem[];
  /** Opens the settings of the bar. */
  onArrange: () => void;
}

/** Are the buttons wider than their place? Then the names go, and the icons stay. */
function useTight(ref: RefObject<HTMLElement | null>, content: string, many: boolean) {
  const [tight, setTight] = useState(false);
  useLayoutEffect(() => {
    const bar = ref.current;
    if (!bar) return;
    const measure = () => {
      const was = bar.classList.contains("tight");
      bar.classList.remove("tight");
      // what is too wide goes out of its group on the side that can't be scrolled to
      const over = [...bar.children].slice(1).some((group) => {
        const place = group.getBoundingClientRect();
        return [...group.children].some((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && (r.left < place.left - 1 || r.right > place.right + 1); });
      }) || bar.scrollWidth > bar.clientWidth + 1 || [...bar.querySelectorAll(".chip-menu")].some((x) => x.scrollWidth > x.clientWidth + 1) || (many && bar.children[0].clientWidth < 300);
      bar.classList.toggle("tight", was);
      setTight(over);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [ref, content, many]);
  return tight;
}

/** The bar above the board. It is hidden while presenting. */
export function TopBar({
  meta, student, profileId, saveState, exporting, knowledgeOpen, graphItems, toolSections, onExit, onRename, onProfile, run, offered, onTeacher, colours, onArrange,
}: Props) {
  useSettingsVersion();
  const theme = useThemeChoice();
  const bar = readBar();
  const shown = (id: ActionId) => { const tool = toolOfButton(id); return !tool || offered(tool); };
  const [main, side] = [bar.main.filter(shown), bar.side.filter(shown)];
  const ref = useRef<HTMLElement>(null);
  const tight = useTight(ref, `${main.join()} ${side.join()} ${profileId} ${student?.name ?? ""}`, main.length + side.length > 7);

  /** `named`: with its name beside the icon. */
  const button = (id: ActionId, named: boolean): ReactNode => {
    const { title, about, icon } = actionInfo(id);
    if (id === "theme") return <ThemeSwitch key={id} />;
    if (id === "graph") return <Menu key={id} title={withKeys("גרף", "graph")} className={named ? "tool-btn" : "icon-btn"} button={named ? <><Icon name="graph" /> <span className="tool-label">גרף</span></> : <Icon name="graph" />} sections={[{ items: graphItems }]} />;
    const hint = { knowledge: "נוסחאות, משפטים ושיטות", pdf: exporting ? "מכין את ה-PDF…" : "הורד PDF לתלמיד, כל העמודים על רקע לבן", writer: "דף משוואות: שורות של טקסט ומשוואות, כמו ב-Word" }[id as string] ?? (about && !["paragraph", "equation"].includes(id) ? `${title}: ${about}` : title);
    const on = id === "knowledge" && knowledgeOpen;
    const look = id === "equation" ? <SigmaIcon /> : <Icon name={icon} />;
    const common = { title: withKeys(hint, id), disabled: id === "pdf" && exporting, onClick: () => run(id), ...(id === "knowledge" ? { "aria-pressed": knowledgeOpen } : {}) };
    // the panel has always had its name, also at the end of the bar
    return named || id === "knowledge" ? (
      <button key={id} className={`tool-btn ${on ? "on" : ""}`} {...common}>{look} <span className="tool-label">{shortName(id)}</span></button>
    ) : (
      <button key={id} className="icon-btn" aria-label={title} {...common}>{look}</button>
    );
  };
  const more = (id: ActionId, label: string, description: string): MenuItem => ({ id, icon: actionInfo(id).icon, label, description, shortcut: keysOf(id), onSelect: () => run(id) });
  /** What was taken off the bar is still here. The graph has a menu of its own there. */
  const hidden = hiddenOf(bar).flatMap((id): MenuItem[] => (id === "graph" ? graphItems : [more(id, actionInfo(id).title, actionInfo(id).about ?? "")]));

  return (
    <header ref={ref} className={`topbar ${tight ? "tight" : ""}`}>
      <div className="topbar-group">
        <button className="icon-btn" onClick={onExit} title={student ? `חזרה אל ${student.name}` : "חזרה למסך הבית"} aria-label="חזרה"><Icon name="back" /></button>
        <input
          className="title-input"
          defaultValue={meta.title}
          key={meta.title}
          onBlur={(e) => onRename(e.target.value)}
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
              items: PROFILE_LIST.map((p) => ({ id: p.id, label: p.title, icon: p.id === profileId ? "check" : "book", onSelect: () => onProfile(p.id) })),
            },
          ]}
        />
        {meta.isTemplate && <span className="template-badge">תבנית</span>}
        {isDemo(meta) && <span className="template-badge" title="לא מופיע ברשימת השיעורים ולא נכנס לגיבוי. כדי לשמור עותק: ⋯ ואז שמור כתבנית">דוגמה</span>}
        <SaveIndicator state={saveState} />
      </div>

      <div className="topbar-group tools">
        {main.map((id) => button(id, true))}
        <Menu
          name="tools" title="כלים"
          button={<><Icon name="tools" /> <span className="tool-label">כלים</span></>}
          tabs
          search="חיפוש כלי"
          sections={toolSections}
        />
      </div>

      <div className="topbar-group end">
        {side.map((id) => button(id, false))}
        <Menu
          title="עוד פעולות"
          className="icon-btn"
          button={<Icon name="more" />}
          brief
          sections={[
            ...(hidden.length ? [{ title: "לא בסרגל", items: hidden }] : []),
            {
              title: "העמוד הזה",
              items: [
                more("tidy", "סדר את העמוד", "טקסט לימין, רווחים שווים וסימני = זה מתחת לזה. ציורים ביד לא זזים"),
                more("space", "הוסף רווח באמצע העמוד", "גוררים קו, וכל מה שמתחתיו זז יחד"),
                more("letter", "החלף אות", "למשל x ב-t, בפריטים המסומנים או בכל העמוד"),
                more("brace", "סוגר עם הסבר", "סוגר אחד גדול ליד כל הפריטים המסומנים"),
                more("style", "העתק עיצוב", "גודל, צבע ומסגרת מהפריט המסומן לפריטים אחרים"),
                more("clearPage", "נקה את העמוד", "מוחק את כל מה שבעמוד הזה, אחרי שאלה. Ctrl+Z מחזיר"),
              ],
            },
            { title: "צבע הרקע של העמוד", chips: true, items: colours },
            {
              title: "העתקה והורדה",
              items: [
                more("copyText", "העתק ל-WhatsApp", "הפריטים המסומנים, או כל העמוד, כטקסט קריא"),
                more("copyPicture", "העתק כתמונה", "הפריטים המסומנים, או כל העמוד, כולל ציורים וגרפים"),
                more("exportPicture", "הורד כתמונה", "קובץ PNG או SVG של העמוד או של הפריטים המסומנים"),
                more("word", "הורד כקובץ Word", "הטקסט והמשוואות של כל העמודים, בלי ציורים"),
                more("latex", "הורד כקובץ LaTeX", "ל-Overleaf: טקסט ומשוואות, והציורים כתמונות. בלי כתב יד"),
              ],
            },
            {
              title: "קבצים ותבניות",
              items: [
                more("openFile", "הוסף עמודים מקובץ Word או LaTeX", "הטקסט, המשוואות והתמונות, אחרי העמוד הנוכחי"),
                more("import", "ייבא שאלה מ-PDF", "סימון שאלה מתוך קובץ במחשב"),
                ...(loadSetting("teacherWindow") ? [{ id: "teacher", icon: "window" as const, label: "פתח חלון מורה", description: "פאנל, תשובות והערות. ב-Zoom משתפים רק את חלון הלוח", onSelect: onTeacher }] : []),
                ...(meta.isTemplate ? [] : [more("template", "שמור כתבנית", "עותק לשימוש חוזר")]),
              ],
            },
            ...(zoneOf(bar, "theme") ? [] : [{ title: "צבעי האתר", chips: true, items: THEMES.map((t) => ({ id: t.value, label: t.label, description: t.title, on: theme === t.value, onSelect: () => setThemeChoice(t.value) })) }]),
            {
              title: "הגדרות",
              items: [
                { id: "arrange", icon: "columns", label: "סדר את הסרגל הזה", description: "אילו כפתורים יהיו כאן למעלה, ובאיזה סדר", onSelect: onArrange },
                { id: "settings", icon: "settings", label: "כל ההגדרות", description: "גדלים, צבעים, קיצורים, PDF וגיבוי", onSelect: () => run("settings") },
                { id: "keys", icon: "keyboard", label: "קיצורי מקלדת", description: "רשימת הקיצורים של הלוח", shortcut: keysOf("help"), onSelect: () => run("help") },
              ],
            },
          ]}
        />
        <button className="btn primary" onClick={() => run("fullscreen")} title={`מסך מלא בלי סרגלים, לשיתוף מסך${keysOf("present") && `. ${keysOf("present")}: לוח נקי בתוך החלון`}`}>
          <Icon name="present" /> <span className="tool-label">הצג</span>
        </button>
      </div>
    </header>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  const text = { saved: "נשמר", dirty: "שומר…", saving: "שומר…", error: "השמירה נכשלה" }[state];
  return <span className={`save-indicator ${state}`}>{text}</span>;
}
