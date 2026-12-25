import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Icon } from "../ui/icons";
import { Modal } from "../ui/Modal";
import { cropBetween, isRealCrop, WHOLE_PAGE, type Crop } from "./crop";
import { cropPage, opened, openPdf, renderPage } from "./pdf";

export interface PdfPicture {
  dataURL: string;
  width: number;
  height: number;
}

/** Marks a question in a PDF file and adds it to the page. */
export function PdfDialog({ onInsert, onClose }: { onInsert: (picture: PdfPicture) => void; onClose: () => void }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(opened.doc);
  const [page, setPage] = useState(opened.page);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [crop, setCrop] = useState<Crop | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);

  const open = async (file: File) => {
    setError(null);
    setBusy("פותח את הקובץ…");
    try {
      setDoc(await openPdf(file));
      setPage(1);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(null);
  };

  const go = (n: number) => {
    if (!doc) return;
    setPage(Math.min(doc.numPages, Math.max(1, n)));
  };

  useEffect(() => {
    if (!doc) return;
    opened.page = page;
    setCrop(null);
    let cancelled = false;
    const width = view.current!.clientWidth - 24;
    renderPage(doc, page, width * Math.min(2, window.devicePixelRatio || 1)).then(
      (canvas) => {
        if (cancelled) return;
        canvas.setAttribute("aria-label", `עמוד ${page}`);
        paper.current!.querySelector("canvas")?.remove();
        paper.current!.prepend(canvas);
        view.current!.scrollTop = 0;
      },
      () => !cancelled && setError("העמוד הזה לא נטען. אפשר לנסות עמוד אחר"),
    );
    return () => {
      cancelled = true;
    };
  }, [doc, page]);

  const at = (e: React.PointerEvent) => {
    const r = paper.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };

  const insert = async (part: Crop) => {
    if (!doc) return;
    setBusy("מוסיף ללוח…");
    try {
      onInsert(await cropPage(doc, page, part));
    } catch {
      setError("ההוספה לא הצליחה. אפשר לסמן שטח קטן יותר ולנסות שוב");
      setBusy(null);
    }
  };

  return (
    <Modal
      title="ייבוא שאלה מ-PDF"
      className="pdf-dialog"
      onClose={onClose}
      footer={doc && (
        <>
          <span className="hint">{isRealCrop(crop) ? "אפשר לסמן מחדש, או להוסיף" : "גרור עם העכבר מסביב לשאלה"}</span>
          <button className="btn" disabled={busy !== null} onClick={() => void insert(WHOLE_PAGE)}>הוסף את כל העמוד</button>
          <button className="btn primary" disabled={busy !== null || !isRealCrop(crop)} onClick={() => isRealCrop(crop) && void insert(crop)}>הוסף את הסימון</button>
        </>
      )}
    >
      <input
        ref={fileInput} type="file" accept="application/pdf,.pdf" hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void open(file);
          e.target.value = "";
        }}
      />
      {error && <p className="tool-warning" role="alert">{error}</p>}
      {busy && <p className="muted small" role="status">{busy}</p>}
      {doc ? (
        <>
          <div className="pdf-bar">
            <button className="icon-btn" disabled={page === 1} onClick={() => go(page - 1)} title="העמוד הקודם בקובץ" aria-label="העמוד הקודם בקובץ"><Icon name="back" /></button>
            <label className="mini-field">עמוד <input type="number" min={1} max={doc.numPages} value={page} onChange={(e) => e.target.value && go(Number(e.target.value))} /> מתוך {doc.numPages}</label>
            <button className="icon-btn" disabled={page === doc.numPages} onClick={() => go(page + 1)} title="העמוד הבא בקובץ" aria-label="העמוד הבא בקובץ"><Icon name="forward" /></button>
            <span className="pdf-name" dir="auto">{opened.name}</span>
            <button className="btn small" onClick={() => fileInput.current?.click()}>פתח קובץ אחר</button>
          </div>
          <div className="pdf-view" ref={view}>
            <div
              ref={paper}
              className="pdf-paper"
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                start.current = at(e);
                setCrop(null);
              }}
              onPointerMove={(e) => start.current && setCrop(cropBetween(start.current, at(e)))}
              onPointerUp={() => (start.current = null)}
              onPointerCancel={() => (start.current = null)}
            >
              {crop && <div className="pdf-crop" style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.w * 100}%`, height: `${crop.h * 100}%` }} />}
            </div>
          </div>
        </>
      ) : (
        <div className="empty-state">
          <p>בחר שאלון או דף עבודה מהמחשב, וסמן את השאלה שצריך.<br />הקובץ נשאר במחשב שלך. ללוח נכנס רק מה שסימנת.</p>
          <button className="btn primary" data-autofocus disabled={busy !== null} onClick={() => fileInput.current?.click()}>בחר קובץ PDF</button>
        </div>
      )}
    </Modal>
  );
}
