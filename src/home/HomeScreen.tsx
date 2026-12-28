import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  createBoard,
  createFromTemplate,
  createStudent,
  indexOldBoards,
  listBoards,
  listStudents,
  listTrash,
  createFilled,
  updateBoardMeta,
  type BoardMeta,
  type Student,
} from "../storage/db";
import { findInPages, type TextMatch } from "../storage/searchText";
import { hasTags, tagsOf } from "../storage/tags";
import { DEFAULT_PROFILE, PROFILES } from "../profiles/profiles";
import { actionOf, keysOf, withKeys } from "../board/keys";
import type { Hit } from "../search/find";
import type { HomeAction } from "../search/homeActions";
import { toast } from "../ui/dialogs";
import { choosePages } from "../open/choose";
import { leave } from "../search/handoff";
import { toggleTheme } from "../theme/theme";
import { ThemeSwitch } from "../theme/ThemeSwitch";
import { Icon } from "../ui/icons";
import { BackupBanner } from "./BackupBanner";
import { UpdateBanner } from "./UpdateBanner";
import { BoardForm, defaultTitle, type BoardFormValues } from "./BoardForm";
import { formatDate, LessonGrid } from "./LessonGrid";
import { DemosDialog } from "./DemosDialog";
import { downloadBackup } from "./backup";
import { loadSetting, saveSetting } from "../settings";
import type { GroupId } from "./settings/rows";
import { SettingsView } from "./settings/SettingsView";
import { StudentForm } from "./StudentForm";
import { TrashList } from "./TrashList";

/** Loaded when opened: the formulas need MathJax. */
const SheetsDialog = lazy(() => import("./SheetsDialog").then((m) => ({ default: m.SheetsDialog })));

const SearchWindow = lazy(() => import("../search/SearchWindow"));

type Tab = "students" | "lessons" | "templates" | "trash" | "settings";
type Form = null | { mode: "new"; templateId?: string } | { mode: "edit"; board: BoardMeta };

const uniqueSorted = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, "he"));

export function HomeScreen({ onOpen, onOpenStudent }: { onOpen: (id: string, page?: number) => void; onOpenStudent: (id: string) => void }) {
  const [boards, setBoards] = useState<BoardMeta[] | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [tab, setTab] = useState<Tab>(() => loadSetting("homeTab"));
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [wanted, setWanted] = useState<string[]>([]);
  const [form, setForm] = useState<Form>(null);
  const [addingStudent, setAddingStudent] = useState(false);
  /** The group to open when something else led to the settings. */
  const [settingsAt, setSettingsAt] = useState<GroupId | undefined>();
  const [sheetsOpen, setSheetsOpen] = useState(false);
  const [demosOpen, setDemosOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [trash, setTrash] = useState<BoardMeta[]>([]);

  const refresh = async (first = false) => {
    const [b, s, t] = await Promise.all([listBoards(), listStudents(), listTrash()]);
    setBoards(b);
    setStudents(s);
    setTrash(t);
    // without students there is nothing to see in their tab
    if (first && s.length === 0 && b.length > 0) setTab((now) => (now === "students" ? "lessons" : now));
    if (t.length === 0) setTab((now) => (now === "trash" ? "lessons" : now));
  };
  /** The tab is there again the next time. */
  const openTab = (id: Tab) => {
    setTab(id);
    if (id === "students" || id === "lessons" || id === "templates") saveSetting("homeTab", id);
  };
  /** Lessons from before the search was added, and from an old backup, are read once in the background. */
  const refreshAndIndex = async () => {
    await refresh(true);
    if (await indexOldBoards()) await refresh();
  };
  useEffect(() => void refreshAndIndex(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (actionOf(e) !== "search" || !/^(?:Ctrl|Alt)/.test(keysOf("search")) || document.querySelector(".modal")) return;
      e.preventDefault();
      setSearching(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const openSettings = (at?: GroupId) => {
    setSettingsAt(at);
    setTab("settings");
  };
  /** A file of Word or LaTeX is a new lesson with its name. */
  const openFile = async () => {
    const built = await choosePages("פתח שיעור");
    if (!built) return;
    try {
      onOpen((await createFilled({ title: built.title, student: "", subject: "" }, built)).id);
    } catch (e) {
      console.error(e);
      toast("לא הצלחתי לשמור את השיעור. אולי אין מקום פנוי בדפדפן", "error");
    }
  };
  const homeActions: Record<HomeAction, () => void> = {
    newLesson: () => setForm({ mode: "new" }),
    newStudent: () => setAddingStudent(true),
    homeSettings: () => openSettings(),
    homeKeys: () => openSettings("keys"),
    sheets: () => setSheetsOpen(true),
    demos: () => setDemosOpen(true),
    backup: () => void downloadBackup(),
    homeTheme: toggleTheme,
    homeOpen: () => void openFile(),
  };
  /** A lesson or a student is opened. Anything else goes to a new lesson. */
  const openHit = async (hit: Hit) => {
    if (hit.kind === "action") return homeActions[hit.id as HomeAction]();
    if (hit.kind === "lesson") return onOpen(hit.board.id, hit.page);
    if (hit.kind === "student") return onOpenStudent(hit.student.id);
    const board = await createBoard({ title: defaultTitle(), student: "", subject: "" });
    leave(board.id, hit);
    onOpen(board.id);
  };

  const lessons = useMemo(() => (boards ?? []).filter((b) => !b.isTemplate), [boards]);
  const templates = useMemo(() => (boards ?? []).filter((b) => b.isTemplate), [boards]);
  const subjects = useMemo(() => uniqueSorted((boards ?? []).map((b) => b.subject)), [boards]);
  const tags = useMemo(() => tagsOf(boards ?? []), [boards]);
  /** A tag that was taken off its last lesson doesn't filter any more. */
  const chosen = wanted.filter((t) => tags.includes(t));
  const q = query.trim();

  const matches = useMemo(() => {
    const found = new Map<string, TextMatch>();
    for (const b of boards ?? []) {
      const match = findInPages(b.text, q);
      if (match) found.set(b.id, match);
    }
    return found;
  }, [boards, q]);
  const matching = (b: BoardMeta) => (!subject || b.subject === subject) && hasTags(b, chosen) && (!q || matches.has(b.id) || [b.title, b.student, b.subject, ...(b.tags ?? [])].some((f) => f.includes(q)));
  const visibleBoards = (tab === "templates" ? templates : lessons).filter(matching);
  /** For a search in the tab of the students, which shows only names. */
  const inLessons = q ? lessons.filter((b) => matches.has(b.id)).length : 0;
  const visibleStudents = useMemo(() => {
    const last = new Map<string, BoardMeta>();
    for (const b of lessons) if (b.studentId && !last.has(b.studentId)) last.set(b.studentId, b); // newest first
    return students
      .filter((s) => !q || s.name.includes(q))
      .map((s) => ({ student: s, last: last.get(s.id) }))
      .sort((a, b) => (b.last?.updatedAt ?? b.student.updatedAt) - (a.last?.updatedAt ?? a.student.updatedAt));
  }, [students, lessons, q]);

  const submitForm = async (values: BoardFormValues) => {
    const student = values.newStudent.trim()
      ? await createStudent(values.newStudent, DEFAULT_PROFILE)
      : students.find((s) => s.id === values.studentId);
    const link = { student: student?.name ?? "", studentId: student?.id };
    if (form?.mode === "edit") {
      const { board } = form;
      await updateBoardMeta(board.id, {
        title: values.title.trim() || board.title,
        subject: values.subject.trim(),
        tags: values.tags,
        ...(board.isTemplate ? {} : link),
      });
      setForm(null);
      return refresh();
    }
    const fields = { title: values.title.trim() || defaultTitle(), subject: values.subject, tags: values.tags, ...link };
    const board = values.templateId ? await createFromTemplate(values.templateId, fields) : await createBoard(fields);
    setForm(null);
    if (board) onOpen(board.id);
  };

  const quickLesson = async (s: Student) => {
    const board = await createBoard({ title: defaultTitle(), student: s.name, studentId: s.id, subject: "" });
    onOpen(board.id);
  };

  const tabs: { id: Tab; title: string; count?: number }[] = [
    { id: "students", title: "תלמידים", count: students.length },
    { id: "lessons", title: "שיעורים", count: lessons.length },
    { id: "templates", title: "תבניות", count: templates.length },
    ...(trash.length > 0 ? [{ id: "trash" as const, title: "סל מיחזור", count: trash.length }] : []),
    { id: "settings", title: "הגדרות" },
  ];

  return (
    <div className="home">
      <header className="home-header">
        <h1>לוח שיעורים</h1>
        <div className="home-actions">
          <ThemeSwitch />
          <button className="btn" onClick={() => setSearching(true)} title={withKeys("שיעור, תלמיד, נוסחה, כלי, פעולה, הדמיה או תרגיל", "search")}><Icon name="search" /> חיפוש</button>
          <button className="btn" onClick={() => setSheetsOpen(true)}><Icon name="book" /> דפי נוסחאות</button>
          <button className="btn" onClick={() => setDemosOpen(true)}><Icon name="star" /> שיעורי דוגמה</button>
          <button className="btn" onClick={() => void openFile()} title="קובץ Word, קובץ LaTeX או ZIP של Overleaf נהיה שיעור חדש"><Icon name="upload" /> פתח קובץ</button>
          <button className="btn" onClick={() => setAddingStudent(true)}><Icon name="user" /> תלמיד חדש</button>
          <button className="btn primary" onClick={() => setForm({ mode: "new" })}><Icon name="plus" /> שיעור חדש</button>
        </div>
      </header>

      <UpdateBanner />
      <BackupBanner hasLessons={lessons.length > 0} />

      <div className="tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? "active" : ""} onClick={() => { setSettingsAt(undefined); openTab(t.id); }}>
            {t.title} {t.count !== undefined && <span className="count">{t.count}</span>}
          </button>
        ))}
      </div>

      {tab !== "trash" && tab !== "settings" && <div className="home-filters">
        <input
          className="search"
          type="search"
          aria-label="חיפוש"
          placeholder={tab === "students" ? "חיפוש תלמיד" : "חיפוש לפי שם, תלמיד, נושא, תגית או מה שכתוב בשיעור"}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {tab !== "students" && subjects.length > 0 && (
          <select value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="סינון לפי נושא">
            <option value="">כל הנושאים</option>
            {subjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        )}
        {tab !== "students" && tags.length > 0 && (
          <div className="chips" role="group" aria-label="סינון לפי תגיות">
            {tags.map((t) => (
              <button key={t} className={`chip-btn ${chosen.includes(t) ? "on" : ""}`} aria-pressed={chosen.includes(t)} onClick={() => setWanted(chosen.includes(t) ? chosen.filter((x) => x !== t) : [...chosen, t])}>{t}</button>
            ))}
          </div>
        )}
        {tab === "students" && inLessons > 0 && (
          <button className="btn" onClick={() => { setSubject(""); setWanted([]); openTab("lessons"); }}>
            {inLessons === 1 ? `"${q}" מופיע בשיעור אחד` : `"${q}" מופיע ב-${inLessons} שיעורים`}
          </button>
        )}
      </div>}

      {tab === "settings" ? (
        <SettingsView key={settingsAt} start={settingsAt} onRestored={() => void refreshAndIndex()} />
      ) : boards === null ? (
        <p className="muted">טוען…</p>
      ) : tab === "trash" ? (
        <TrashList boards={trash} onChanged={() => void refresh()} />
      ) : tab === "students" ? (
        visibleStudents.length > 0 ? (
          <div className="student-grid">
            {visibleStudents.map(({ student: s, last }) => (
              <article key={s.id} className="student-card">
                <button className="student-open" onClick={() => onOpenStudent(s.id)}>
                  <b>{s.name}</b>
                  <span className="chip">{s.profile ? PROFILES[s.profile].title : "בלי פרופיל"}</span>
                  <span className="muted small">{last ? `${last.title} · ${formatDate(last.updatedAt)}` : "עוד אין שיעורים"}</span>
                </button>
                <div className="button-row">
                  {last && <button className="btn small primary" onClick={() => onOpen(last.id)}>המשך שיעור</button>}
                  <button className={`btn small ${last ? "" : "primary"}`} onClick={() => quickLesson(s)}><Icon name="plus" size={16} /> שיעור חדש</button>
                </div>
              </article>
            ))}
          </div>
        ) : students.length > 0 ? (
          <div className="empty-state">
            <p>אין תלמיד בשם "{q}".</p>
            <button className="btn" onClick={() => setQuery("")}>נקה חיפוש</button>
          </div>
        ) : (
          <div className="empty-state">
            <p>כאן יופיעו התלמידים, כל אחד עם הפרופיל, השיעורים וההתקדמות שלו.</p>
            <div className="button-row">
              <button className="btn primary" onClick={() => setAddingStudent(true)}>הוסף תלמיד ראשון</button>
              <button className="btn" onClick={() => setDemosOpen(true)}>ראה שיעור דוגמה</button>
            </div>
          </div>
        )
      ) : visibleBoards.length > 0 ? (
        <LessonGrid
          boards={visibleBoards}
          matches={matches}
          onOpen={onOpen}
          onEdit={(board) => setForm({ mode: "edit", board })}
          onUseTemplate={(b) => setForm({ mode: "new", templateId: b.id })}
          onChanged={() => void refresh()}
        />
      ) : (
        <div className="empty-state">
          {q || subject || chosen.length > 0 ? (
            <>
              <p>לא נמצאו תוצאות לסינון הזה.</p>
              <button className="btn" onClick={() => { setQuery(""); setSubject(""); setWanted([]); }}>נקה סינון</button>
            </>
          ) : tab === "templates" ? (
            <p>תבנית היא שיעור שמוכן לשימוש חוזר. יוצרים אותה מתוך שיעור: תפריט "עוד" ואז "שמור כתבנית".</p>
          ) : (
            <>
              <p>עדיין אין שיעורים.</p>
              <button className="btn primary" onClick={() => setForm({ mode: "new" })}>פתח שיעור ראשון</button>
            </>
          )}
        </div>
      )}

      {sheetsOpen && <Suspense fallback={null}><SheetsDialog onClose={() => setSheetsOpen(false)} /></Suspense>}
      {searching && <Suspense fallback={null}><SearchWindow home profile={DEFAULT_PROFILE} onPick={(hit) => void openHit(hit)} onClose={() => setSearching(false)} /></Suspense>}
      {demosOpen && <DemosDialog onOpen={onOpen} onClose={() => setDemosOpen(false)} />}
      {form && (
        <BoardForm
          title={form.mode === "new" ? "שיעור חדש" : form.board.isTemplate ? "פרטי התבנית" : "פרטי השיעור"}
          action={form.mode === "new" ? "פתח שיעור" : "שמור"}
          initial={
            form.mode === "edit"
              ? { title: form.board.title, subject: form.board.subject, tags: form.board.tags ?? [], studentId: form.board.studentId ?? "" }
              : { templateId: form.templateId ?? "", subject: templates.find((t) => t.id === form.templateId)?.subject ?? "", tags: templates.find((t) => t.id === form.templateId)?.tags ?? [] }
          }
          showStudent={form.mode === "new" || !form.board.isTemplate}
          templates={form.mode === "new" ? templates : []}
          students={students}
          tags={tags}
          onSubmit={submitForm}
          onCancel={() => setForm(null)}
        />
      )}
      {addingStudent && (
        <StudentForm
          onCancel={() => setAddingStudent(false)}
          onSubmit={async (name, profile) => {
            const s = await createStudent(name, profile);
            setAddingStudent(false);
            onOpenStudent(s.id);
          }}
        />
      )}
    </div>
  );
}
