import { useLayoutEffect, useRef } from "react";
import type { EquationValue } from "../math/insertEquation";
import type { ParagraphValue } from "../para/insertParagraph";
import { Icon } from "../ui/icons";
import { useSettingsVersion } from "../useSettings";
import { readClosed } from "./closedDraft";

/** What was being written when an editor was closed without adding it. */
export type Closed = { kind: "math"; value: Pick<EquationValue, "latex" | "fontSize" | "color"> } | { kind: "para"; value: ParagraphValue };

/**
 * Reports what is lost when an editor goes away, in whatever way: Esc, another editor, another page, or closing the tab.
 * `read` returns null when everything that is typed is already on the board.
 */
export function useUnsaved(read: () => Closed | null, onLost: (typed: Closed) => void) {
  const latest = useRef({ read, onLost });
  latest.current = { read, onLost };
  // before the fields are taken down
  useLayoutEffect(() => {
    const check = () => {
      const typed = latest.current.read();
      if (typed) latest.current.onLost(typed);
    };
    window.addEventListener("pagehide", check);
    return () => {
      window.removeEventListener("pagehide", check);
      check();
    };
  }, []);
}

/** For whoever missed the message: the same thing in the next editor of its kind. */
export function BringBack({ kind, onClick }: { kind: Closed["kind"]; onClick: () => void }) {
  useSettingsVersion();
  const draft = readClosed();
  if (draft?.kind !== kind) return null;
  const text = draft.kind === "math" ? draft.value.latex : draft.value.source;
  return (
    <button type="button" className="chip-btn bring-back" title={`נסגר בלי להוסיף ללוח: ${text.length > 120 ? `${text.slice(0, 120)}…` : text}`} onClick={onClick}>
      <Icon name="undo" size={14} /> החזר את מה שנסגר
    </button>
  );
}
