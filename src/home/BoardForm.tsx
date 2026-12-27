import { useState } from "react";
import type { BoardMeta, Student } from "../storage/db";
import { cleanTags } from "../storage/tags";
import { Modal } from "../ui/Modal";
import { TagsField } from "./TagsField";

export type BoardFormValues = { title: string; studentId: string; newStudent: string; subject: string; tags: string[]; templateId: string };

const SUBJECTS = ["אלגברה", "סדרות", "הסתברות", "גאומטריה", "טריגונומטריה", "חדו״א", "אנליטית", "וקטורים", "מרוכבים"];
const NEW = "__new__";

export const defaultTitle = () => `שיעור ${new Date().toLocaleDateString("he-IL")}`;

export function BoardForm({
  title,
  action,
  initial,
  showStudent,
  templates,
  students,
  tags,
  onSubmit,
  onCancel,
}: {
  title: string;
  action: string;
  initial: Partial<BoardFormValues>;
  showStudent: boolean;
  templates: BoardMeta[];
  students: Student[];
  /** The tags of all the lessons, to pick from. */
  tags: string[];
  onSubmit: (values: BoardFormValues) => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState<BoardFormValues>({
    title: "",
    studentId: "",
    newStudent: "",
    subject: "",
    templateId: "",
    ...initial,
    tags: initial.tags ?? [], // a lesson from before the tags
  });
  const tagsIn = (template: string) => templates.find((t) => t.id === template)?.tags ?? [];
  const set = (patch: Partial<BoardFormValues>) => setValues((v) => ({ ...v, ...patch }));

  return (
    <Modal title={title} onClose={onCancel}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({ ...values, tags: cleanTags([...values.tags, String(new FormData(e.currentTarget).get("tag") ?? "")]), studentId: values.studentId === NEW ? "" : values.studentId });
        }}
      >
        <label className="field">
          שם
          <input data-autofocus value={values.title} onChange={(e) => set({ title: e.target.value })} placeholder={defaultTitle()} />
        </label>
        {showStudent && (
          <label className="field">
            תלמיד
            <select value={values.studentId} onChange={(e) => set({ studentId: e.target.value, newStudent: "" })}>
              <option value="">ללא תלמיד</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
              <option value={NEW}>תלמיד חדש…</option>
            </select>
          </label>
        )}
        {values.studentId === NEW && (
          <label className="field">
            שם התלמיד החדש
            <input autoFocus value={values.newStudent} onChange={(e) => set({ newStudent: e.target.value })} />
          </label>
        )}
        <label className="field">
          נושא
          <input value={values.subject} onChange={(e) => set({ subject: e.target.value })} list="subjects-list" />
          <datalist id="subjects-list">
            {SUBJECTS.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </label>
        <TagsField tags={values.tags} known={tags} onChange={(list) => set({ tags: list })} />
        {templates.length > 0 && (
          <label className="field">
            נקודת התחלה
            <select value={values.templateId} onChange={(e) => set({ templateId: e.target.value, tags: cleanTags([...values.tags.filter((t) => !tagsIn(values.templateId).includes(t)), ...tagsIn(e.target.value)]) })}>
              <option value="">לוח ריק</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>תבנית: {t.title}</option>
              ))}
            </select>
          </label>
        )}
        <div className="modal-footer">
          <button type="button" className="btn" onClick={onCancel}>ביטול</button>
          <button type="submit" className="btn primary">{action}</button>
        </div>
      </form>
    </Modal>
  );
}
