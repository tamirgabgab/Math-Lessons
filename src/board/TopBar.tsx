import { isDemo } from "../demos/list";
import { PROFILE_LIST, PROFILES, type ProfileId } from "../profiles/profiles";
import { loadSetting } from "../settings";
import type { BoardMeta, Student } from "../storage/db";
import { ThemeSwitch } from "../theme/ThemeSwitch";
import { Icon, SigmaIcon } from "../ui/icons";
import { keysOf, withKeys } from "./keys";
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
  onEquation: () => void;
  onParagraph: () => void;
  onWriter: () => void;
  onKnowledge: () => void;
  onPdf: () => void;
  onTidy: () => void;
  onSpace: () => void;
  onLetter: () => void;
  onBrace: () => void;
  onStyle: () => void;
  onWord: () => void;
  onImport: () => void;
  onTeacher: () => void;
  onTemplate: () => void;
  onSettings: () => void;
  onShortcuts: () => void;
  onPresent: () => void;
}

/** The bar above the board. It is hidden while presenting. */
export function TopBar({
  meta, student, profileId, saveState, exporting, knowledgeOpen, graphItems, toolSections,
  onExit, onRename, onProfile, onEquation, onParagraph, onWriter, onKnowledge, onPdf, onTidy, onSpace, onLetter, onBrace, onStyle, onWord, onImport, onTeacher, onTemplate, onSettings, onShortcuts, onPresent,
}: Props) {
  return (
    <header className="topbar">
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
        <button className="tool-btn" onClick={onEquation} title={withKeys("משוואה", "equation")}>
          <SigmaIcon /> <span className="tool-label">משוואה</span>
        </button>
        <button className="tool-btn" onClick={onParagraph} title={withKeys("פסקה עם נוסחאות", "paragraph")}>
          <Icon name="text" /> <span className="tool-label">פסקה</span>
        </button>
        <button className="tool-btn" onClick={onWriter} title={withKeys("דף משוואות: שורות של טקסט ומשוואות, כמו ב-Word", "writer")}>
          <Icon name="file" /> <span className="tool-label">דף</span>
        </button>
        <Menu
          title={withKeys("גרף", "graph")}
          button={<><Icon name="graph" /> <span className="tool-label">גרף</span></>}
          sections={[{ items: graphItems }]}
        />
        <Menu
          name="tools" title="כלים"
          button={<><Icon name="tools" /> <span className="tool-label">כלים</span></>}
          wide
          search="חיפוש כלי"
          sections={toolSections}
        />
      </div>

      <div className="topbar-group end">
        <button className={`tool-btn ${knowledgeOpen ? "on" : ""}`} aria-pressed={knowledgeOpen} onClick={onKnowledge} title="נוסחאות, משפטים ושיטות">
          <Icon name="book" /> <span className="tool-label">ידע</span>
        </button>
        <ThemeSwitch />
        <button className="icon-btn" onClick={onPdf} disabled={exporting} title={exporting ? "מכין את ה-PDF…" : "הורד PDF לתלמיד, כל העמודים על רקע לבן"} aria-label="הורד PDF"><Icon name="download" /></button>
        <Menu
          title="עוד פעולות"
          className="icon-btn"
          button={<Icon name="more" />}
          sections={[
            {
              items: [
                { id: "tidy", icon: "tidy", label: "סדר את העמוד", description: "טקסט לימין, רווחים שווים וסימני = זה מתחת לזה. ציורים ביד לא זזים", shortcut: keysOf("tidy"), onSelect: onTidy },
                { id: "space", icon: "space", label: "הוסף רווח באמצע העמוד", description: "גוררים קו, וכל מה שמתחתיו זז יחד", shortcut: keysOf("space"), onSelect: onSpace },
                { id: "letter", icon: "swap", label: "החלף אות", description: "למשל x ב-t, בפריטים המסומנים או בכל העמוד", shortcut: keysOf("letter"), onSelect: onLetter },
                { id: "brace", icon: "brace", label: "סוגר עם הסבר", description: "סוגר אחד גדול ליד כל הפריטים המסומנים", shortcut: keysOf("brace"), onSelect: onBrace },
                { id: "style", icon: "brush", label: "העתק עיצוב", description: "גודל, צבע ומסגרת מהפריט המסומן לפריטים אחרים", shortcut: keysOf("style"), onSelect: onStyle },
                { id: "word", icon: "file", label: "הורד כקובץ Word", description: "הטקסט והמשוואות של כל העמודים, בלי ציורים", onSelect: onWord },
                { id: "import", icon: "upload", label: "ייבא שאלה מ-PDF", description: "סימון שאלה מתוך קובץ במחשב", onSelect: onImport },
                ...(loadSetting("teacherWindow") ? [{ id: "teacher", icon: "window" as const, label: "פתח חלון מורה", description: "פאנל, תשובות והערות. ב-Zoom משתפים רק את חלון הלוח", onSelect: onTeacher }] : []),
                ...(meta.isTemplate ? [] : [{ id: "tpl", icon: "star" as const, label: "שמור כתבנית", description: "עותק לשימוש חוזר", onSelect: onTemplate }]),
              ],
            },
            { items: [{ id: "settings", icon: "settings", label: "הגדרות", onSelect: onSettings }, { id: "keys", icon: "keyboard", label: "קיצורי מקלדת", shortcut: keysOf("help"), onSelect: onShortcuts }] },
          ]}
        />
        <button className="btn primary" onClick={onPresent} title={`מסך מלא בלי סרגלים, לשיתוף מסך${keysOf("present") && `. ${keysOf("present")}: לוח נקי בתוך החלון`}`}>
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
