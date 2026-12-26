import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { hasPanel, ToolHost } from "../board/ToolHost";
import { KnowledgePanel } from "../library/KnowledgePanel";
import type { LibraryItem } from "../library/types";
import { ProbabilityDialog } from "../probability/ProbabilityDialog";
import type { ToolId } from "../profiles/profiles";
import { nextProgress } from "../profiles/progress";
import { MathView } from "../math/MathView";
import { QuickSolvePanel } from "../solve/QuickSolvePanel";
import { db, listSnippets, updateBoardMeta, updateStudent, type Student } from "../storage/db";
import { toast } from "../ui/dialogs";
import { boardChannel, remoteActions, type BoardState, type ToBoard, type ToTeacher } from "./channel";

type Tab = "library" | "solve" | "notes";
const TABS: [Tab, string][] = [["library", "ידע וכלים"], ["solve", "פתרון"], ["notes", "הערות"]];

/** Notes are saved while typing, because the window may be closed without leaving the field. */
function Notes({ label, rows, initial, onSave }: { label: string; rows: number; initial: string; onSave: (text: string) => void }) {
  const [text, setText] = useState(initial);
  const timer = useRef<number | undefined>(undefined);
  return (
    <label className="field">
      {label}
      <textarea
        className="notes" rows={rows} value={text}
        onChange={(e) => {
          const next = e.target.value;
          setText(next);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => onSave(next), 300);
        }}
      />
    </label>
  );
}

/** A second window with everything the student shouldn't see. Only the board window is shared on Zoom. */
export function TeacherScreen({ boardId }: { boardId: string }) {
  const [state, setState] = useState<BoardState | null>(null);
  const [connected, setConnected] = useState(false);
  const [student, setStudent] = useState<Student | null>(null);
  const [snippets, setSnippets] = useState<LibraryItem[]>([]);
  const [lessonNotes, setLessonNotes] = useState("");
  const [tab, setTab] = useState<Tab>("library");
  const [tool, setTool] = useState<{ id: ToolId; selected?: string } | null>(null);
  const [focusSearch, setFocusSearch] = useState(0);
  const channel = useRef<BroadcastChannel | null>(null);
  const send = useCallback((message: ToBoard) => channel.current?.postMessage(message), []);

  useEffect(() => {
    const ch = boardChannel(boardId);
    channel.current = ch;
    let online = false;
    ch.onmessage = (e: MessageEvent<ToTeacher>) => {
      if (e.data.type === "closed") online = false;
      else if (e.data.type === "state" && !online) {
        online = true;
        send({ type: "hello" }); // the board was opened after this window
      }
      setConnected(online);
      if (e.data.type !== "state") return;
      setState(e.data.state);
    };
    send({ type: "hello" });
    const bye = () => ch.postMessage({ type: "bye" } satisfies ToBoard);
    window.addEventListener("pagehide", bye);
    void listSnippets().then(setSnippets);
    void db.boards.get(boardId).then((b) => setLessonNotes(b?.notes ?? ""));
    return () => {
      window.removeEventListener("pagehide", bye);
      bye();
      ch.close();
    };
  }, [boardId, send]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.code !== "KeyK") return;
      e.preventDefault();
      setTab("library");
      setTool(null);
      setFocusSearch(Date.now());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (state) document.title = `חלון מורה: ${state.title}`;
  }, [state?.title]);

  const studentId = state?.studentId;
  useEffect(() => {
    if (!studentId) return setStudent(null);
    void db.students.get(studentId).then((s) => setStudent(s ?? null));
  }, [studentId]);

  const patchStudent = async (patch: Partial<Student>) => {
    if (!student) return;
    setStudent({ ...student, ...patch });
    await updateStudent(student.id, patch);
    send({ type: "refresh" });
  };

  const added = () => toast("נוסף ללוח.");
  const board = useMemo(() => remoteActions((m) => { send(m); added(); }), [send]);
  const openTool = (id: ToolId) => {
    if (id === "prob" || hasPanel(id)) setTool({ id, selected: state?.selected ?? undefined });
    else send({ type: "tool", id });
  };

  if (!state) {
    return (
      <div className="center-message">
        <p>החלון מחכה ללוח.<br />פתח את השיעור בחלון הראשי, והוא יתחבר לבד.</p>
      </div>
    );
  }

  return (
    <div className="teacher-screen">
      <header className="teacher-head">
        <div>
          <h1>{state.title}</h1>
          <p className="muted small">{[student?.name, `עמוד ${state.page} מתוך ${state.pageCount}`].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="seg" role="group" aria-label="מה להציג">
          {TABS.map(([id, title]) => <button key={id} className={tab === id ? "on" : ""} aria-pressed={tab === id} onClick={() => setTab(id)}>{title}</button>)}
        </div>
      </header>
      {!connected && <p className="tool-warning teacher-off" role="status">הלוח סגור כרגע. החלון יתחבר שוב כשהשיעור ייפתח בחלון הראשי.</p>}

      <main className="teacher-body">
        {tab === "library" && (tool && tool.id !== "prob" ? (
          <ToolHost profile={state.profileId} key={tool.id} id={tool.id} selected={tool.selected} board={board} onClose={() => setTool(null)} />
        ) : (
          <KnowledgePanel
            profileId={state.profileId}
            student={student}
            snippets={snippets}
            focusSearch={focusSearch}
            onInsert={(item) => { send({ type: "insert", item }); added(); }}
            onEdit={(item) => send({ type: "edit", item })}
            onSimulate={board.simulation}
            onTool={openTool}
            onPin={(id) => void patchStudent({ pinned: student!.pinned.includes(id) ? student!.pinned.filter((p) => p !== id) : [...student!.pinned, id] })}
            onProgress={(topic) => void patchStudent({ progress: nextProgress(student!.progress, topic) })}
          />
        ))}
        {tab === "solve" && (
          <section className="teacher-pad">
            {state.selected ? (
              <>
                <div className="answer-row"><MathView latex={state.selected} /></div>
                <QuickSolvePanel
                  key={state.selected}
                  latex={state.selected}
                  getLatex={() => state.selected ?? ""}
                  onInsert={(latex) => board.equation(latex)}
                  onUseInEditor={(latex) => send({ type: "edit", item: { id: "", topic: "", kind: "formula", title: "", body: latex, keywords: [], builtin: false } })}
                />
              </>
            ) : <p className="muted">סמן משוואה בלוח, והפתרון שלה יופיע כאן.</p>}
          </section>
        )}
        {tab === "notes" && (
          <section className="teacher-pad">
            <Notes label="הערות לשיעור הזה" rows={10} initial={lessonNotes} onSave={(notes) => { setLessonNotes(notes); void updateBoardMeta(boardId, { notes }); }} />
            {student && <Notes key={student.id} label={`הערות על ${student.name}`} rows={6} initial={student.notes} onSave={(notes) => void patchStudent({ notes })} />}
            <p className="muted small">ההערות לא מופיעות בלוח ולא ב-PDF.</p>
          </section>
        )}
      </main>
      {tool?.id === "prob" && <ProbabilityDialog onInsert={(s, source) => { board.diagram(s, source); setTool(null); }} onCancel={() => setTool(null)} />}
    </div>
  );
}
