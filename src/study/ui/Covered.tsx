import { useState } from "react";
import { Preview } from "../../draw/ui";
import type { Skeleton } from "../../probability/shapes";
import { answersHidden } from "../../settings";

/** A drawing that gives the answer away, so it's covered until the teacher asks. */
export function Covered({ title, skeletons }: { title: string; skeletons: Skeleton[] }) {
  const [open, setOpen] = useState(() => !answersHidden());
  return (
    <section className="tool-section" aria-label={title}>
      <header className="tool-section-head">
        <h3>{title}</h3>
        <button className="btn small" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "הסתר" : "הצג כאן"}</button>
      </header>
      {open && <Preview skeletons={skeletons} />}
    </section>
  );
}
