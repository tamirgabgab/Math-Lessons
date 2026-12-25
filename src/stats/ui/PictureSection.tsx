import { useEffect, useState } from "react";
import { Preview } from "../../draw/ui";
import type { Skeleton } from "../../probability/shapes";
import { answersHidden } from "../../settings";

/** The picture gives the result away, so it is covered like the answers. `resetKey` changes when the exercise changes. */
export function PictureSection({ title, hint, skeletons, add, resetKey }: { title: string; hint?: string; skeletons: Skeleton[]; add: () => void; resetKey: unknown }) {
  const [shown, setShown] = useState(false);
  useEffect(() => setShown(!answersHidden()), [resetKey]);
  return (
    <section className="tool-section">
      <h3>{title}</h3>
      {shown ? (
        <>
          <Preview skeletons={skeletons} />
          {hint && <p className="tool-hint">{hint}</p>}
          <div className="tool-row"><button className="btn small" onClick={add}>הוסף ציור</button></div>
        </>
      ) : <button className="answer-hidden" onClick={() => setShown(true)}>חשוף את הציור</button>}
    </section>
  );
}
