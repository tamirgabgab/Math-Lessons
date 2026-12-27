import { useEffect, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { sheetsOf } from "../export/sheets";
import { useSettingsVersion } from "../useSettings";

/** Where the PDF is going to cut this page: a thin line where each sheet begins, only when there is more than one. */
export function SheetLines({ api, first }: { api: ExcalidrawImperativeAPI; first: boolean }) {
  const settings = useSettingsVersion();
  const [cuts, setCuts] = useState<number[]>([]);
  const [view, setView] = useState({ scrollY: 0, zoom: 1 });
  useEffect(() => {
    let timer = 0;
    let seen = -1;
    const read = () => {
      const sheets = sheetsOf(api.getSceneElements(), api.getFiles(), first);
      const next = sheets?.parts.slice(1).map((part) => sheets.box.y + part.from) ?? [];
      setCuts((old) => (old.join() === next.join() ? old : next));
    };
    const look = () => {
      const { scrollY, zoom } = api.getAppState();
      setView((old) => (old.scrollY === scrollY && old.zoom === zoom.value ? old : { scrollY, zoom: zoom.value }));
    };
    // the sheets are calculated when the hand rests, and not while something is drawn or dragged
    const later = () => {
      look();
      const now = api.getSceneElementsIncludingDeleted().reduce((sum, el) => sum + el.version, 0);
      if (now === seen) return;
      seen = now;
      window.clearTimeout(timer);
      timer = window.setTimeout(read, 500);
    };
    later();
    const off = [api.onChange(later), api.onScrollChange(() => queueMicrotask(look))];
    return () => {
      off.forEach((f) => f());
      window.clearTimeout(timer);
    };
  }, [api, first, settings]);
  return cuts.map((y, i) => <div key={i} className="sheet-line" style={{ top: (y + view.scrollY) * view.zoom }}><span>דף {i + 2} ב-PDF</span></div>);
}
