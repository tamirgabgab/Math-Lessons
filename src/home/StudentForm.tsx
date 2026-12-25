import { useState } from "react";
import { DEFAULT_PROFILE, PROFILE_LIST, type ProfileId } from "../profiles/profiles";
import { Modal } from "../ui/Modal";

export function StudentForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial?: { name: string; profile: ProfileId | null };
  onSubmit: (name: string, profile: ProfileId) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [profile, setProfile] = useState<ProfileId>(initial?.profile ?? DEFAULT_PROFILE);
  const [error, setError] = useState(false);
  return (
    <Modal title={initial ? "פרטי התלמיד" : "תלמיד חדש"} onClose={onCancel} className="small-dialog">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return setError(true);
          onSubmit(name.trim(), profile);
        }}
      >
        <label className="field">
          שם
          <input
            data-autofocus
            value={name}
            aria-invalid={error}
            onChange={(e) => {
              setName(e.target.value);
              setError(false);
            }}
          />
          {error && <span className="eq-error">כדי לשמור צריך שם</span>}
        </label>
        <label className="field">
          פרופיל לימוד
          <select value={profile} onChange={(e) => setProfile(e.target.value as ProfileId)}>
            {PROFILE_LIST.map((p) => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </select>
        </label>
        <div className="modal-footer">
          <button type="button" className="btn" onClick={onCancel}>ביטול</button>
          <button type="submit" className="btn primary">{initial ? "שמור" : "הוסף תלמיד"}</button>
        </div>
      </form>
    </Modal>
  );
}
