import { useEffect, useMemo, useState } from "react";
import {
  createBoard,
  createFromTemplate,
  createStudent,
  listBoards,
  listStudents,
  updateBoardMeta,
  type BoardMeta,
  type Student,
} from "../storage/db";
import { DEFAULT_PROFILE, PROFILES } from "../profiles/profiles";
import { ThemeSwitch } from "../theme/ThemeSwitch";
import { Icon } from "../ui/icons";
import { downloadBackup, readLastBackup } from "./backup";
import { BoardForm, defaultTitle, type BoardFormValues } from "./BoardForm";
import { formatDate, LessonGrid } from "./LessonGrid";
import { SettingsDialog } from "./SettingsDialog";
import { StudentForm } from "./StudentForm";

type Tab = "students" | "lessons" | "templates";
type Form = null | { mode: "new"; templateId?: string } | { mode: "edit"; board: BoardMeta };

const DAY = 24 * 3600 * 1000;
const BACKUP_REMINDER_DAYS = 7;

const uniqueSorted = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, "he"));

export function HomeScreen({ onOpen, onOpenStudent }: { onOpen: (id: string) => void; onOpenStudent: (id: string) => void }) {
  const [boards, setBoards] = useState<BoardMeta[] | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [tab, setTab] = useState<Tab>("students");
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [form, setForm] = useState<Form>(null);
  const [addingStudent, setAddingStudent] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lastBackup, setLastBackup] = useState(readLastBackup);

  const refresh = async () => {
    const [b, s] = await Promise.all([listBoards(), listStudents()]);
    setBoards(b);
    setStudents(s);
  };
  useEffect(() => void refresh(), []);

  const lessons = useMemo(() => (boards ?? []).filter((b) => !b.isTemplate), [boards]);
  const templates = useMemo(() => (boards ?? []).filter((b) => b.isTemplate), [boards]);
  const subjects = useMemo(() => uniqueSorted((boards ?? []).map((b) => b.subject)), [boards]);
  const q = query.trim();

  const visibleBoards = (tab === "templates" ? templates : lessons).filter(
    (b) => (!subject || b.subject === subject) && (!q || [b.title, b.student, b.subject].some((f) => f.includes(q))),
  );
  const visibleStudents = useMemo(() => {
    const last = new Map<string, BoardMeta>();
    for (const b of lessons) if (b.studentId && !last.has(b.studentId)) last.set(b.studentId, b); // newest first
    return students
      .filter((s) => !q || s.name.includes(q))
      .map((s) => ({ student: s, last: last.get(s.id) }))
      .sort((a, b) => (b.last?.updatedAt ?? b.student.updatedAt) - (a.last?.updatedAt ?? a.student.updatedAt));
  }, [students, lessons, q]);

  const needsBackup = lessons.length > 0 && (lastBackup === null || Date.now() - lastBackup > BACKUP_REMINDER_DAYS * DAY);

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
        ...(board.isTemplate ? {} : link),
      });
      setForm(null);
      return refresh();
    }
    const fields = { title: values.title.trim() || defaultTitle(), subject: values.subject, ...link };
    const board = values.templateId ? await createFromTemplate(values.templateId, fields) : await createBoard(fields);
    setForm(null);
    if (board) onOpen(board.id);
  };

  const quickLesson = async (s: Student) => {
    const board = await createBoard({ title: defaultTitle(), student: s.name, studentId: s.id, subject: "" });
    onOpen(board.id);
  };

  const tabs: { id: Tab; title: string; count: number }[] = [
    { id: "students", title: "תלמידים", count: students.length },
    { id: "lessons", title: "שיעורים", count: lessons.length },
    { id: "templates", title: "תבניות", count: templates.length },
  ];

  return (
    <div className="home">
      <header className="home-header">
        <h1>לוח שיעורים</h1>
        <div className="home-actions">
          <ThemeSwitch />
          <button className="btn" onClick={() => setSettingsOpen(true)}><Icon name="settings" /> הגדרות</button>
          <button className="btn" onClick={() => setAddingStudent(true)}><Icon name="user" /> תלמיד חדש</button>
          <button className="btn primary" onClick={() => setForm({ mode: "new" })}><Icon name="plus" /> שיעור חדש</button>
        </div>
      </header>

      {needsBackup && (
        <div className="banner">
          <span>
            {lastBackup === null ? "עדיין אין גיבוי." : `הגיבוי האחרון היה לפני ${Math.floor((Date.now() - lastBackup) / DAY)} ימים.`} השיעורים שמורים רק
            בדפדפן הזה, וקובץ גיבוי מגן עליהם.
          </span>
          <button className="btn small primary" onClick={async () => setLastBackup(await downloadBackup())}>הורד גיבוי</button>
        </div>
      )}

      <div className="tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? "active" : ""} onClick={() => setTab(t.id)}>
            {t.title} <span className="count">{t.count}</span>
          </button>
        ))}
      </div>

      <div className="home-filters">
        <input
          className="search"
          type="search"
          aria-label="חיפוש"
          placeholder={tab === "students" ? "חיפוש תלמיד" : "חיפוש לפי שם, תלמיד או נושא"}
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
      </div>

      {boards === null ? (
        <p className="muted">טוען…</p>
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
            <button className="btn primary" onClick={() => setAddingStudent(true)}>הוסף תלמיד ראשון</button>
          </div>
        )
      ) : visibleBoards.length > 0 ? (
        <LessonGrid
          boards={visibleBoards}
          onOpen={onOpen}
          onEdit={(board) => setForm({ mode: "edit", board })}
          onUseTemplate={(b) => setForm({ mode: "new", templateId: b.id })}
          onChanged={refresh}
        />
      ) : (
        <div className="empty-state">
          {q || subject ? (
            <>
              <p>לא נמצאו תוצאות לסינון הזה.</p>
              <button className="btn" onClick={() => { setQuery(""); setSubject(""); }}>נקה סינון</button>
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

      {form && (
        <BoardForm
          title={form.mode === "new" ? "שיעור חדש" : form.board.isTemplate ? "פרטי התבנית" : "פרטי השיעור"}
          action={form.mode === "new" ? "פתח שיעור" : "שמור"}
          initial={
            form.mode === "edit"
              ? { title: form.board.title, subject: form.board.subject, studentId: form.board.studentId ?? "" }
              : { templateId: form.templateId ?? "", subject: templates.find((t) => t.id === form.templateId)?.subject ?? "" }
          }
          showStudent={form.mode === "new" || !form.board.isTemplate}
          templates={form.mode === "new" ? templates : []}
          students={students}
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
      {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} onRestored={refresh} />}
    </div>
  );
}
