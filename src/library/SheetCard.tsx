import { useMemo, useState } from "react";
import { draggable } from "../board/drag";
import { PROFILES, type ProfileId } from "../profiles/profiles";
import { LetterFormula } from "../meaning/LetterFormula";
import { ParaView } from "../para/ParaView";
import { toast } from "../ui/dialogs";
import { Icon } from "../ui/icons";
import { sheetsOf } from "./sheets";
import { rowItem, sheetItem, type Sheet, type SheetRow } from "./sheets/types";
import type { LibraryItem } from "./types";

type Insert = (item: LibraryItem) => void;

// sheets that were opened stay open while moving between the tabs
const opened = new Set<string>();

function Row({ sheet, row, onInsert }: { sheet: Sheet; row: SheetRow; onInsert?: Insert }) {
  const item = useMemo(() => rowItem(sheet, row), [sheet, row]);
  const [onLetter, setOnLetter] = useState(false);
  const line = (
    <span className="sheet-line">
      {row.label && <span className="muted"><ParaView source={row.label} fontSize={12.5} /></span>}
      <LetterFormula id={item.id} latex={item.body} onTip={setOnLetter} />
    </span>
  );
  if (!onInsert) return <div className="sheet-row">{line}</div>;
  return (
    <button className="sheet-row" {...draggable(() => onInsert(item))} onClick={() => onInsert(item)} title={onLetter ? undefined : "הוסף את הנוסחה ללוח, או גרור אותה למקום הרצוי"} aria-label={`הוסף ללוח: ${row.label ?? row.latex}`}>
      {line}
      <Icon name="plus" size={15} />
    </button>
  );
}

/** Downloads sheets as a PDF, and says when it can't. */
function usePdf() {
  const [busy, setBusy] = useState(false);
  const download = async (sheets: readonly Sheet[], title: string) => {
    setBusy(true);
    try {
      await (await import("../export/sheetsPdf")).exportSheetsPdf(sheets, title);
    } catch (e) {
      toast(`יצירת ה-PDF נכשלה: ${(e as Error).message}`, "error");
    } finally {
      setBusy(false);
    }
  };
  return { busy, download };
}

/** One formula sheet. Without `onInsert` it is only for reading and downloading. */
export function SheetCard({ sheet, from, onInsert }: { sheet: Sheet; from?: string; onInsert?: Insert }) {
  const [open, setOpen] = useState(opened.has(sheet.id));
  const pdf = usePdf();
  const toggle = () => {
    if (open) opened.delete(sheet.id);
    else opened.add(sheet.id);
    setOpen(!open);
  };
  return (
    <article className="lib-card sheet-card">
      <header>
        <button className="lib-title" aria-expanded={open} onClick={toggle}>
          <span>{sheet.title}{from && <span className="muted small"> · {from}</span>}</span>
          <span className="chevron" aria-hidden="true" />
        </button>
      </header>
      {open && (
        <>
          <div className="sheet-actions">
            {onInsert && <button className="btn small" onClick={() => onInsert(sheetItem(sheet))}><Icon name="plus" size={15} /> הוסף את כל הדף</button>}
            <button className="btn small" disabled={pdf.busy} onClick={() => void pdf.download([sheet], sheet.title)}><Icon name="download" size={15} /> הורד PDF</button>
          </div>
          {sheet.groups.map((g) => (
            <section key={g.title} className="sheet-group">
              <h4><ParaView source={g.title} fontSize={12} /></h4>
              {g.rows.map((row) => <Row key={row.latex} sheet={sheet} row={row} onInsert={onInsert} />)}
            </section>
          ))}
        </>
      )}
    </article>
  );
}

/** All the sheets of a profile, and one file with all of them. */
export function SheetList({ profile, onInsert }: { profile: ProfileId; onInsert?: Insert }) {
  const sheets = useMemo(() => sheetsOf(profile), [profile]);
  const pdf = usePdf();
  return (
    <div className="sheet-list">
      <div>
        <button className="btn small" disabled={pdf.busy} onClick={() => void pdf.download(sheets, `דפי נוסחאות - ${PROFILES[profile].title}`)}>
          <Icon name="download" size={15} /> {pdf.busy ? "מכין את הקובץ…" : `הורד את כל ${sheets.length} הדפים (PDF)`}
        </button>
      </div>
      {sheets.map((s) => <SheetCard key={s.id} sheet={s} onInsert={onInsert} />)}
    </div>
  );
}
