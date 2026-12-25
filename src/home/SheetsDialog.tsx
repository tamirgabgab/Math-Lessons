import { useState } from "react";
import { SheetList } from "../library/SheetCard";
import { DEFAULT_PROFILE, PROFILE_LIST, type ProfileId } from "../profiles/profiles";
import { Modal } from "../ui/Modal";

/** The formula sheets without a lesson: to read, or to download for a student. */
export function SheetsDialog({ onClose }: { onClose: () => void }) {
  const [profile, setProfile] = useState<ProfileId>(DEFAULT_PROFILE);
  return (
    <Modal title="דפי נוסחאות" className="sheets-dialog" onClose={onClose}>
      <label className="field">
        <span>פרופיל</span>
        <select value={profile} onChange={(e) => setProfile(e.target.value as ProfileId)}>
          {PROFILE_LIST.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
      </label>
      <SheetList key={profile} profile={profile} />
    </Modal>
  );
}
