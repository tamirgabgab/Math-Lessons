import { useState } from "react";
import { useUpdate } from "../pwa";

/** A new version of the site waits until the teacher asks for it, and never starts under a lesson that is open. */
export function UpdateBanner() {
  const update = useUpdate();
  const [busy, setBusy] = useState(false);
  if (!update) return null;
  return (
    <div className="banner" role="status">
      <span>
        {busy
          ? "יש שיעור פתוח בלשונית אחרת. סוגרים אותו, ואז מעדכנים."
          : "גרסה חדשה של הלוח מוכנה. השיעורים נשארים כמו שהם, וגם בלי ללחוץ היא תופעל אחרי סגירה של כל החלונות."}
      </span>
      <button className="btn small primary" onClick={async () => setBusy(!(await update()))}>עדכן עכשיו</button>
    </div>
  );
}
