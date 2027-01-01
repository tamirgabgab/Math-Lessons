import { loadSetting } from "../settings";
import type { Page } from "../storage/db";

/** Where a page that was built opens, when its right edge is at 0: everything across (`wide`), from the top, whatever the size of the window. */
export function firstView(wide: number): NonNullable<Page["view"]> {
  const pages = 140;
  const width = Math.max(500, window.innerWidth - (pages + (loadSetting("panelOpen") ? 365 : 0)) * loadSetting("uiSize"));
  const zoom = Math.min(1, Math.max(0.5, Math.floor((width / (wide + 80)) * 100) / 100));
  // the bar of the drawing tools covers the top
  return { scrollX: width / zoom - 40, scrollY: 100 / zoom, zoom, width };
}
