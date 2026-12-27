import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createBoard,
  db, listBoards,
  deleteStudent,
  updateBoardMeta,
  updateStudent,
  type BoardMeta,
  type Student,
} from "../storage/db";
import { tagsOf } from "../storage/tags";
import { TOPICS, topicTitle } from "../library/topics";
import type { TopicId } from "../library/types";
import { DEFAULT_PROFILE, PROFILES } from "../profiles/profiles";
import { nextProgress, PROGRESS_LABEL as LABEL } from "../profiles/progress";
import { askConfirm } from "../ui/dialogs";
import { Icon } from "../ui/icons";
import { BoardForm, defaultTitle, type BoardFormValues } from "./BoardForm";
import { LessonGrid } from "./LessonGrid";
import { NotebookDialog } from "./NotebookDialog";
import { StudentForm } from "./StudentForm";

export function StudentPage({
  studentId,
  onOpen,
  onExit,
}: {
  studentId: string;
  onOpen: (boardId: string) => void;
  onExit: () => void;
}) {
  const [student, setStudent] = useState<Student | null | undefined>(undefined);
  const [lessons, setLessons] = useState<BoardMeta[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [editing, setEditing] = useState(false);
  const [notebook, setNotebook] = useState(false);
  const [editBoard, setEditBoard] = useState<BoardMeta | null>(null);

  const refresh = useCallback(async () => {
    const s = await db.students.get(studentId);
    setStudent(s ?? null);
    setNotes(s?.notes ?? "");
    const boards = await db.boards.where("studentId").equals(studentId).toArray();
    setLessons(boards.filter((b) => !b.isTemplate && !b.deletedAt).sort((a, b) => b.updatedAt - a.updatedAt));
    setTags(tagsOf(await listBoards()));
  }, [studentId]);
  useEffect(() => void refresh(), [refresh]);

  const profile = PROFILES[student?.profile ?? DEFAULT_PROFILE];
  const topics = useMemo(() => [...new Set(profile.tabs.flatMap((t) => t.topics))], [profile]);

  if (student === undefined) return <div className="center-message">טוען…</div>;
  if (student === null) {
    return (
      <div className="center-message">
        <p>התלמיד לא נמצא.</p>
        <button className="btn primary" onClick={onExit}>חזור למסך הבית</button>
      </div>
    );
  }

  const done = topics.filter((t) => student.progress[t] === "done").length;

  const cycle = async (topic: TopicId) => {
    const progress = nextProgress(student.progress, topic);
    setStudent({ ...student, progress });
    await updateStudent(student.id, { progress });
  };

  const newLesson = async () => {
    const board = await createBoard({ title: defaultTitle(), student: student.name, studentId: student.id, subject: "" });
    onOpen(board.id);
  };

  const remove = async () => {
    const ok = await askConfirm({
      title: `מחיקת התלמיד ${student.name}`,
      message: "ההערות וההתקדמות יימחקו. השיעורים עצמם יישארו בלשונית השיעורים.",
      action: "מחק את התלמיד",
      danger: true,
    });
    if (!ok) return;
    await deleteStudent(student.id);
    onExit();
  };

  const saveBoard = async (values: BoardFormValues) => {
    if (editBoard) await updateBoardMeta(editBoard.id, { title: values.title.trim() || editBoard.title, subject: values.subject.trim(), tags: values.tags });
    setEditBoard(null);
    await refresh();
  };

  return (
    <div className="home">
      <header className="home-header">
        <div className="student-heading">
          <button className="icon-btn" onClick={onExit} title="חזרה לתלמידים" aria-label="חזרה לתלמידים"><Icon name="back" /></button>
          <h1>{student.name}</h1>
          <span className="chip">{profile.title}</span>
        </div>
        <div className="home-actions">
          <button className="btn" onClick={() => setEditing(true)}><Icon name="edit" /> ערוך פרטים</button>
          {lessons.length > 0 && <button className="btn" title="כל השיעורים, או חלק מהם, בקובץ PDF אחד עם תוכן עניינים" onClick={() => setNotebook(true)}><Icon name="book" /> מחברת PDF</button>}
          <button className="btn" onClick={remove}><Icon name="trash" /> מחק תלמיד</button>
          <button className="btn primary" onClick={newLesson}><Icon name="plus" /> שיעור חדש</button>
        </div>
      </header>

      <div className="student-columns">
        <section>
          <h2>שיעורים</h2>
          {lessons.length === 0 ? (
            <div className="empty-state">
              <p>עוד אין שיעורים עם {student.name}.</p>
              <button className="btn primary" onClick={newLesson}>פתח את השיעור הראשון</button>
            </div>
          ) : (
            <LessonGrid boards={lessons} showStudent={false} onOpen={onOpen} onEdit={setEditBoard} onChanged={refresh} />
          )}
        </section>
        <aside>
          <h2>הערות</h2>
          <textarea
            className="notes"
            aria-label="הערות על התלמיד"
            value={notes}
            rows={5}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => notes !== student.notes && void updateStudent(student.id, { notes }).then(refresh)}
          />
          <h2>
            התקדמות <span className="muted small">{done} מתוך {topics.length} נושאים נלמדו</span>
          </h2>
          <div className="progress-bar" role="img" aria-label={`${done} מתוך ${topics.length}`}><span style={{ width: `${(100 * done) / topics.length}%` }} /></div>
          <p className="muted small">לחיצה על נושא מחליפה בין: עוד לא נלמד, בלימוד, נלמד.</p>
          {profile.tabs.map((tab) => (
            <div key={tab.id} className="progress-tab">
              <h3>{tab.title}</h3>
              <div className="chips">
                {tab.topics.map((t) => {
                  const state = student.progress[t] ?? "none";
                  return (
                    <button key={t} className={`chip-btn progress-${state}`} title={LABEL[state]} aria-label={`${topicTitle(t)}: ${LABEL[state]}`} onClick={() => cycle(t)}>
                      {state === "done" && <Icon name="check" size={14} />}
                      {topicTitle(t)}
                      {TOPICS[t]?.tag && <small className="muted"> {TOPICS[t].tag}</small>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>
      </div>

      {notebook && <NotebookDialog student={student.name} lessons={lessons} onClose={() => setNotebook(false)} />}
      {editing && (
        <StudentForm
          initial={student}
          onCancel={() => setEditing(false)}
          onSubmit={async (name, p) => {
            await updateStudent(student.id, { name, profile: p });
            setEditing(false);
            await refresh();
          }}
        />
      )}
      {editBoard && (
        <BoardForm title="פרטי השיעור" action="שמור" initial={editBoard} showStudent={false} templates={[]} students={[]} tags={tags} onSubmit={saveBoard} onCancel={() => setEditBoard(null)} />
      )}
    </div>
  );
}
