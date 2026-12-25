import { useEffect, useState } from "react";

/** The board without the bars and the panels, for sharing the screen. */
export function usePresenting<T extends { key: number }>(tool: T | null) {
  const [presenting, setPresenting] = useState(false);
  /** The knowledge panel while presenting. It starts closed, whatever it was before. */
  const [presentPanel, setPresentPanel] = useState(false);
  /** Key of the tool that was open when presenting began. It stays loaded, so it comes back exactly as it was. */
  const [hiddenTool, setHiddenTool] = useState<number | null>(null);

  const stop = () => {
    setPresenting(false);
    setHiddenTool(null);
  };
  /** The button opens a full screen, Alt+C stays in the window (the way a window is shared in Zoom). */
  const togglePresenting = async (fullscreen: boolean) => {
    if (presenting) {
      stop();
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      return;
    }
    setPresenting(true);
    setPresentPanel(false);
    setHiddenTool(tool?.key ?? null);
    // when a full screen isn't allowed, the bars are still hidden
    if (fullscreen) await document.documentElement.requestFullscreen().catch(() => {});
  };

  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement) stop();
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  return { presenting, presentPanel, setPresentPanel, togglePresenting, shownTool: tool && tool.key !== hiddenTool ? tool : null };
}
