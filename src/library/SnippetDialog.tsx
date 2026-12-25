import { useState } from "react";
import { PROFILES, type ProfileId } from "../profiles/profiles";
import { Modal } from "../ui/Modal";
import { KIND_TITLE } from "./search";
import { topicTitle } from "./topics";
import type { ItemKind, LibraryItem } from "./types";

const TEXT_KINDS: ItemKind[] = ["method", "definition", "theorem", "pitfall"];

/** Name and place of the teacher's own item in the library. */
export function SnippetDialog({
  item,
  profileId,
  isNew,
  onSave,
  onCancel,
}: {
  item: LibraryItem;
  profileId: ProfileId;
  isNew: boolean;
  onSave: (item: LibraryItem) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(item.title);
  const [topic, setTopic] = useState(item.topic);
  const [kind, setKind] = useState(item.kind);
  const [keywords, setKeywords] = useState(item.keywords.join(", "));
  const [error, setError] = useState(false);
  return (
    <Modal title={isNew ? "שמירה לספרייה" : "פרטי הקטע"} onClose={onCancel} className="small-dialog">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return setError(true);
          onSave({ ...item, title: title.trim(), topic, kind, keywords: keywords.split(",").map((k) => k.trim()).filter(Boolean) });
        }}
      >
        <label className="field">
          שם
          <input data-autofocus value={title} aria-invalid={error} onChange={(e) => { setTitle(e.target.value); setError(false); }} />
          {error && <span className="eq-error">כדי למצוא את הקטע אחר כך צריך שם</span>}
        </label>
        <label className="field">
          נושא
          <select value={topic} onChange={(e) => setTopic(e.target.value)}>
            {PROFILES[profileId].tabs.map((t) => (
              <optgroup key={t.id} label={t.title}>
                {t.topics.map((id) => (
                  <option key={id} value={id}>{topicTitle(id)}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        {item.kind !== "formula" && (
          <label className="field">
            סוג
            <select value={kind} onChange={(e) => setKind(e.target.value as ItemKind)}>
              {TEXT_KINDS.map((k) => (
                <option key={k} value={k}>{KIND_TITLE[k]}</option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          מילות חיפוש, מופרדות בפסיק
          <input value={keywords} onChange={(e) => setKeywords(e.target.value)} />
        </label>
        <div className="modal-footer">
          <button type="button" className="btn" onClick={onCancel}>ביטול</button>
          <button type="submit" className="btn primary">{isNew ? "שמור לספרייה" : "שמור"}</button>
        </div>
      </form>
    </Modal>
  );
}
