import type { BinaryFiles } from "@excalidraw/excalidraw/types";
import type { Page } from "../storage/db";
import { Icon } from "../ui/icons";
import { Modal } from "../ui/Modal";
import { PageButton } from "./LinkDialog";

/** Where the selected items go: a new page, or one of the others. */
export function MoveDialog({ pages, current, files, onChoose, onClose }: { pages: Page[]; current: number; files: BinaryFiles; onChoose: (to: Page | null) => void; onClose: () => void }) {
  return (
    <Modal title="לאיזה עמוד להעביר?" onClose={onClose} className="link-dialog">
      <div className="link-pages">
        <button type="button" className="link-page" onClick={() => onChoose(null)}>
          <span className="overview-picture"><Icon name="plus" size={34} /></span>
          <span>עמוד חדש, אחרי העמוד הזה</span>
        </button>
        {pages.map((p, i) => i !== current && <PageButton key={p.id} page={p} index={i} note={i === current + 1 ? "העמוד הבא" : undefined} files={files} onClick={() => onChoose(p)} />)}
      </div>
    </Modal>
  );
}
