import { useMemo, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { installFonts, textFont } from "../fonts/fonts";
import { latexToSvg } from "../math/latexToSvg";
import { loadSetting } from "../settings";
import { unitText } from "../units/units";
import { meaningOf, type Meaning } from "./letters";
import { markLetters } from "./mark";

interface Drawn { html: string; names: string[] }
const cache = new Map<string, Drawn>();

function drawn(id: string, latex: string): Drawn {
  installFonts();
  const key = `${id} ${textFont()} ${latex}`;
  const kept = cache.get(key);
  if (kept) return kept;
  const draw = (s: string) => latexToSvg(s, { fontSize: 17, color: "currentColor" }).svg;
  let out: Drawn = { html: "", names: [] };
  try {
    const marked = markLetters(latex, (n) => !!meaningOf(id, n));
    // an attribute and not an id, because the same formula may be on the page twice
    out = { html: draw(marked.latex).replace(/id="letter-(\d+)"/g, 'class="letter" data-letter="$1"'), names: marked.names };
  } catch (e) {
    console.error(e);
  }
  cache.set(key, out);
  return out;
}

/** A formula whose letters say what they are when the mouse is on them. `id` is its card or its sheet. */
export function LetterFormula({ id, latex, onTip }: { id: string; latex: string; onTip?: (on: boolean) => void }) {
  const { html, names } = useMemo(() => drawn(id, latex), [id, latex]);
  const [tip, setTip] = useState<{ meaning: Meaning; x: number; y: number } | null>(null);
  const show = (next: typeof tip) => {
    setTip(next);
    onTip?.(!!next);
  };
  const over = (e: MouseEvent) => {
    const at = (e.target as Element).closest("[data-letter]");
    const meaning = at && meaningOf(id, names[Number(at.getAttribute("data-letter"))]);
    if (!at || !meaning) {
      if (tip) show(null);
      return;
    }
    const box = at.getBoundingClientRect();
    const size = loadSetting("uiSize"); // the hint is in pixels of its own
    show({ meaning, x: Math.min(Math.max((box.left + box.width / 2) / size, 130), window.innerWidth / size - 130), y: box.top / size });
  };
  return (
    <>
      <span className="rich formula" onMouseOver={over} onMouseLeave={() => show(null)} dangerouslySetInnerHTML={{ __html: html }} />
      {tip && createPortal(
        <div className="letter-tip" role="tooltip" dir="rtl" style={{ left: tip.x, top: tip.y }}>
          {tip.meaning.text}
          {tip.meaning.unit && tip.meaning.unit !== "1" && <bdi dir="ltr">{unitText(tip.meaning.unit)}</bdi>}
        </div>,
        document.body,
      )}
    </>
  );
}
