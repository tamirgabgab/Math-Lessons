import { useMemo, useState } from "react";
import type { BinaryFiles } from "@excalidraw/excalidraw/types";
import { usePagePicture } from "../export/pagePicture";
import type { Page } from "../storage/db";
import { Icon } from "../ui/icons";
import { Modal } from "../ui/Modal";
import type { Goto } from "./links";
import { pageTitle } from "./pages";
import { boxOf, unitsOf } from "./units";

/** Where a link leads: first a page, and then, if the teacher wants, one item in it. */
export function LinkDialog({ pages, current, files, now, onChoose, onClose }: { pages: Page[]; current: number; files: BinaryFiles; now: Goto | null; onChoose: (to: Goto | null) => void; onClose: () => void }) {
  const [page, setPage] = useState<number | null>(() => {
    const at = pages.findIndex((p) => p.id === now?.page);
    return at < 0 ? null : at;
  });
  const chosen = page === null ? undefined : pages[page];
  return (
    <Modal
      title={chosen ? `קישור ל${pageTitle(chosen, page!)}` : "לאיזה עמוד הקישור מוביל?"}
      onClose={onClose}
      className="link-dialog"
      footer={(
        <>
          {now && <button className="btn danger" onClick={() => onChoose(null)}>הסר את הקישור</button>}
          {chosen && <button className="btn" onClick={() => setPage(null)}>עמוד אחר</button>}
          {chosen && <button className="btn primary" onClick={() => onChoose({ page: chosen.id })}>קשר לעמוד כולו</button>}
        </>
      )}
    >
      {chosen ? (
        <Target key={chosen.id} page={chosen} files={files} now={now?.page === chosen.id ? now.item : undefined} onItem={(item) => onChoose({ page: chosen.id, item })} />
      ) : (
        <div className="link-pages">
          {pages.map((p, i) => <PageButton key={p.id} page={p} index={i} note={i === current ? "העמוד הזה" : undefined} files={files} onClick={() => setPage(i)} />)}
        </div>
      )}
    </Modal>
  );
}

export function PageButton({ page, index, note, files, onClick }: { page: Page; index: number; note?: string; files: BinaryFiles; onClick: () => void }) {
  const { url } = usePagePicture(page, files, 640);
  return (
    <button type="button" className="link-page" onClick={onClick}>
      <span className="overview-picture">{url ? <img src={url} alt="" /> : <span className="muted small">עמוד ריק</span>}</span>
      <span>{pageTitle(page, index)}{note && ` (${note})`}</span>
    </button>
  );
}

/** The page with a button over every item in it. */
function Target({ page, files, now, onItem }: { page: Page; files: BinaryFiles; now?: string; onItem: (id: string) => void }) {
  const { url, box } = usePagePicture(page, files, 1400);
  const items = useMemo(() => {
    const live = page.elements.filter((el) => !el.isDeleted);
    return [...unitsOf(live).values()]
      .map((els) => ({ id: (els.find((el) => el.customData?.kind) ?? els[0]).id, ids: els.map((el) => el.id), at: boxOf(els) }))
      // a small item on a big one is above it
      .sort((a, b) => b.at.width * b.at.height - a.at.width * a.at.height);
  }, [page.elements]);
  if (!items.length) return <p className="muted">העמוד עדיין ריק, ולכן הקישור מוביל לעמוד כולו.</p>;
  const percent = (v: number, of: number) => `${(v / of) * 100}%`;
  return (
    <>
      <p className="tool-hint"><Icon name="cursor" size={14} /> לחיצה על פריט: הקישור יגיע בדיוק אליו, והוא יהבהב לרגע. אפשר גם לקשר לעמוד כולו.</p>
      <div className="link-target">
        {url && <img src={url} alt="" />}
        {box && items.map(({ id, ids, at }, i) => (
          <button
            key={id}
            type="button"
            className={now && ids.includes(now) ? "on" : undefined}
            aria-label={`פריט ${i + 1} בעמוד`}
            style={{ left: percent(at.x - box.x, box.width), top: percent(at.y - box.y, box.height), width: percent(Math.max(at.width, 8), box.width), height: percent(Math.max(at.height, 8), box.height) }}
            onClick={() => onItem(id)}
          />
        ))}
      </div>
    </>
  );
}
