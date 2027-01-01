import { useEffect, useState } from "react";
import { loadSetting } from "../settings";
import { isTypingTarget } from "./boardItems";
import { actionOf } from "./keys";

/** How near to the bottom of the window the mouse has to be, in pixels. */
const NEAR = 90;
/** Nothing goes away while one of these is in use. */
const IN_USE = ".dropdown, .modal, .pen-bar:hover, .pen-bar :focus-visible, .item-bar:hover, .panel-strip:hover";
const SEEN = { bars: false, frame: false };

/**
 * What is hidden while presenting, a few seconds after it was last needed (setting `presentHide`). The bars come back when the mouse is
 * at the bottom or with a shortcut, and the frame of the selected item, which stays selected, with any movement of the mouse.
 */
export function useIdle(presenting: boolean) {
  const [hidden, setHidden] = useState(SEEN);
  useEffect(() => {
    const wait = loadSetting("presentHide") * 1000;
    if (!presenting || !wait) return;
    const timers = { bars: 0, frame: 0 };
    const show = (...what: (keyof typeof SEEN)[]) => {
      setHidden((now) => (what.some((k) => now[k]) ? { ...now, ...Object.fromEntries(what.map((k) => [k, false])) } : now));
      for (const k of what) {
        window.clearTimeout(timers[k]);
        timers[k] = window.setTimeout(() => (document.querySelector(IN_USE) ? show(k) : setHidden((now) => ({ ...now, [k]: true }))), wait);
      }
    };
    const onMouse = (e: PointerEvent) => (e.clientY > window.innerHeight - NEAR ? show("bars", "frame") : show("frame"));
    const onKey = (e: KeyboardEvent) => void (!isTypingTarget(e.target) && actionOf(e) && show("bars", "frame"));
    show("bars", "frame");
    window.addEventListener("pointermove", onMouse, true);
    window.addEventListener("pointerdown", onMouse, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      Object.values(timers).forEach((t) => window.clearTimeout(t));
      window.removeEventListener("pointermove", onMouse, true);
      window.removeEventListener("pointerdown", onMouse, true);
      window.removeEventListener("keydown", onKey, true);
      setHidden(SEEN);
    };
  }, [presenting]);
  return hidden;
}
