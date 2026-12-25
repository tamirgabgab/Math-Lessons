import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { SLASH_GROUPS, type SlashCommand } from "./slashCommands";
import { applyCommand, filterCommands, findTrigger, isInsideMath, type SlashContext } from "./slashInsert";

/** "/" commands for a textarea. The list is anchored to the textarea's container (.slash-anchor). */
export function useSlashMenu({
  ref,
  value,
  onChange,
  context,
}: {
  ref: RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (value: string) => void;
  context: SlashContext;
}) {
  const [trigger, setTrigger] = useState<{ start: number; query: string } | null>(null);
  const [index, setIndex] = useState(0);
  const caretRef = useRef<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // the caret can only be placed after React has written the new value
  useEffect(() => {
    if (caretRef.current === null || !ref.current) return;
    ref.current.focus();
    ref.current.setSelectionRange(caretRef.current, caretRef.current);
    caretRef.current = null;
  }, [value, ref]);

  const commands = trigger ? filterCommands(trigger.query, context, isInsideMath(value, trigger.start)) : [];
  const open = commands.length > 0;
  const active = Math.min(index, commands.length - 1);

  useEffect(() => {
    listRef.current?.querySelector(".active")?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const refresh = () => {
    const el = ref.current;
    setTrigger(el ? findTrigger(el.value, el.selectionStart) : null);
    setIndex(0);
  };

  const pick = (cmd: SlashCommand) => {
    if (!trigger || !ref.current) return;
    const next = applyCommand(value, trigger, ref.current.selectionStart, cmd, context);
    caretRef.current = next.caret;
    setTrigger(null);
    onChange(next.value);
  };

  /** Returns true when the key was used by the menu. */
  const onKeyDown = (e: KeyboardEvent): boolean => {
    if (!open) return false;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") setIndex((active + (e.key === "ArrowDown" ? 1 : -1) + commands.length) % commands.length);
    else if (e.key === "Enter" || e.key === "Tab") pick(commands[active]);
    else if (e.key === "Escape") setTrigger(null);
    else return false;
    e.preventDefault();
    e.stopPropagation();
    return true;
  };

  const menu = open ? (
    <div className="slash-menu" role="listbox" aria-label="הוספת סימן או תבנית" ref={listRef}>
      {commands.map((c, i) => (
        <div key={c.id}>
          {(i === 0 || commands[i - 1].group !== c.group) && <div className="dropdown-group">{SLASH_GROUPS[c.group]}</div>}
          <button
            type="button"
            role="option"
            aria-selected={i === active}
            className={i === active ? "active" : ""}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(c)}
          >
            <span>{c.label}</span>
            <code dir="ltr">/{c.id}</code>
          </button>
        </div>
      ))}
    </div>
  ) : null;

  return { refresh, onKeyDown, menu, open };
}
