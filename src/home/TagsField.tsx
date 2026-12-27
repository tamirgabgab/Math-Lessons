import { useState } from "react";
import { cleanTags } from "../storage/tags";
import { Icon } from "../ui/icons";

/** Several tags: typed with Enter or a comma, or picked from the ones that other lessons have. The form reads what is half typed from `tag`. */
export function TagsField({ tags, known, onChange }: { tags: string[]; known: string[]; onChange: (tags: string[]) => void }) {
  const [typed, setTyped] = useState("");
  const add = (text: string) => {
    if (text.trim()) onChange(cleanTags([...tags, text]));
    setTyped("");
  };
  const offered = known.filter((t) => !tags.includes(t) && t.includes(typed.trim())).slice(0, 12);
  return (
    <div className="stack tags-field">
      <label className="field">
        תגיות
        <input
          name="tag"
          value={typed}
          placeholder="למשל: חזרה למבחן. Enter מוסיף"
          onChange={(e) => (/[,،;]$/.test(e.target.value) ? add(e.target.value) : setTyped(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Enter" && typed.trim()) { e.preventDefault(); add(typed); }
            if (e.key === "Backspace" && !typed) onChange(tags.slice(0, -1));
          }}
        />
      </label>
      {tags.length > 0 && (
        <div className="chips">
          {tags.map((t) => (
            <button type="button" key={t} className="chip-btn on" aria-label={`הסר את התגית ${t}`} title="הסר" onClick={() => onChange(tags.filter((x) => x !== t))}>{t} <Icon name="close" size={12} /></button>
          ))}
        </div>
      )}
      {offered.length > 0 && (
        <div className="chips" aria-label="תגיות משיעורים אחרים">
          {offered.map((t) => <button type="button" key={t} className="chip-btn" onClick={() => add(t)}>+ {t}</button>)}
        </div>
      )}
    </div>
  );
}
