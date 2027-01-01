import { useEffect, useRef } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { PageBackground } from "../settings";
import { drawBackground } from "./background";

/** Lines, dots, or squares that nothing holds on to: a canvas behind the board, which is without a colour of its own. */
export function PageBackdrop({ api, background, color, sizes }: { api: ExcalidrawImperativeAPI; background: PageBackground | undefined; color?: string; sizes: { grid: number; ruled: number } }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { grid, ruled } = sizes;
  useEffect(() => {
    let before = "";
    const draw = () => {
      const canvas = ref.current;
      const s = api.getAppState();
      const px = window.devicePixelRatio || 1;
      const now = [s.scrollX, s.scrollY, s.zoom.value, s.width, s.height, px].join();
      if (!canvas || now === before) return;
      before = now;
      canvas.width = Math.round(s.width * px); // this also clears it
      canvas.height = Math.round(s.height * px);
      canvas.style.width = `${s.width}px`;
      canvas.style.height = `${s.height}px`;
      drawBackground(canvas.getContext("2d")!, background, { x: -s.scrollX, y: -s.scrollY, zoom: s.zoom.value * px, width: canvas.width, height: canvas.height }, px, { grid, ruled });
    };
    draw();
    const off = [api.onChange(draw), api.onScrollChange(() => queueMicrotask(draw))];
    return () => off.forEach((f) => f());
  }, [api, background, grid, ruled]);
  return <canvas ref={ref} className="page-backdrop" style={{ background: color }} aria-hidden="true" />;
}
