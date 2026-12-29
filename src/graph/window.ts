/** The part of the plane that a graph shows, as Desmos writes it. Pure. */
export interface Window { xmin: number; xmax: number; ymin: number; ymax: number }

/** Until Desmos says something else. */
export const FIRST_WINDOW: Window = { xmin: -10, xmax: 10, ymin: -10, ymax: 10 };

const ratio = (w: Window) => (w.xmax - w.xmin) / (w.ymax - w.ymin);

/** One window that contains all of these. When they have the same proportions it has them too, so that a circle stays round. */
export function windowOver(windows: readonly Window[]): Window {
  const all = {
    xmin: Math.min(...windows.map((w) => w.xmin)),
    xmax: Math.max(...windows.map((w) => w.xmax)),
    ymin: Math.min(...windows.map((w) => w.ymin)),
    ymax: Math.max(...windows.map((w) => w.ymax)),
  };
  const kept = ratio(windows[0]);
  if (windows.some((w) => Math.abs(ratio(w) / kept - 1) > 0.02)) return all;
  // the short side grows to both of its ends
  const [dx, dy] = [Math.max(0, (all.ymax - all.ymin) * kept - (all.xmax - all.xmin)) / 2, Math.max(0, (all.xmax - all.xmin) / kept - (all.ymax - all.ymin)) / 2];
  return { xmin: all.xmin - dx, xmax: all.xmax + dx, ymin: all.ymin - dy, ymax: all.ymax + dy };
}
