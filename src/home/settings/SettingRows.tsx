import { isDefault, LIMITS, loadSetting, PEN_LINES, resetSettings, saveSetting, type PenLine, type Settings } from "../../settings";
import { LINE_NAMES, pens } from "../../board/pens";
import { Icon } from "../../ui/icons";
import type { SettingRow } from "./rows";

/** Takes one setting back. Its place is kept when there is nothing to take back, so the row doesn't move. */
export const Reset = ({ of, title }: { of: keyof Settings; title: string }) => (
  <button type="button" className="icon-btn setting-reset" style={{ visibility: isDefault(of) ? "hidden" : "visible" }} aria-label={`החזר לברירת מחדל: ${title}`} title="החזר לברירת מחדל" onClick={() => resetSettings([of])}>
    <Icon name="undo" size={16} />
  </button>
);

function Control({ row }: { row: SettingRow }) {
  const name = `setting-${row.key}`;
  switch (row.kind) {
    case "number": {
      const { min, max, step } = LIMITS[row.key];
      const value = loadSetting(row.key);
      return (
        <span className="setting-number">
          <input type="range" aria-labelledby={name} min={min} max={max} step={step} value={value} onChange={(e) => saveSetting(row.key, Number(e.target.value))} />
          <output dir="auto">{row.least && value === min ? row.least : `${value}${row.unit === "%" ? "%" : row.unit ? ` ${row.unit}` : ""}`}</output>
        </span>
      );
    }
    case "choice": {
      const value = loadSetting(row.key);
      // the letters A− and A+ on a graph have sizes that aren't in this list
      return (
        <div className="seg" role="radiogroup" aria-labelledby={name}>
          {row.options.map((o) => (
            <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className={o.value === value ? "on" : ""} onClick={() => saveSetting(row.key, o.value as never)}>{o.label}</button>
          ))}
        </div>
      );
    }
    case "switch":
      return <input type="checkbox" className="switch" aria-labelledby={name} checked={loadSetting(row.key)} onChange={(e) => saveSetting(row.key, e.target.checked)} />;
    case "color":
      return <input type="color" aria-labelledby={name} value={loadSetting(row.key)} onChange={(e) => saveSetting(row.key, e.target.value)} />;
    case "texts": {
      const list = loadSetting(row.key);
      const put = (next: string[]) => saveSetting(row.key, next);
      return (
        <span className="setting-texts">
          {list.map((text, i) => (
            <span key={i}>
              <input type="text" dir="auto" autoFocus={!text} maxLength={row.length} aria-label={`${row.each} ${i + 1}`} value={text} onChange={(e) => put(list.map((t, j) => (j === i ? e.target.value : t)))} />
              <button type="button" className="icon-btn" aria-label={`מחק ${row.each} ${i + 1}`} title="מחק" onClick={() => put(list.filter((_, j) => j !== i))}><Icon name="close" size={16} /></button>
            </span>
          ))}
          <button type="button" className="btn small" disabled={list.length >= row.most || list.includes("")} onClick={() => put([...list, ""])}><Icon name="plus" size={16} /> הוסף {row.each}</button>
        </span>
      );
    }
    case "names": {
      const list = loadSetting(row.key);
      // an empty name isn't kept, and the one before it comes back when the field is left
      return (
        <span className="setting-texts">
          {list.map((name, i) => (
            <input key={`${i}-${name}`} type="text" maxLength={14} aria-label={`שם ${i + 1}`} defaultValue={name} onBlur={(e) => (e.target.value.trim() ? saveSetting(row.key, list.map((t, j) => (j === i ? e.target.value.trim() : t))) : void (e.target.value = name))} />
          ))}
        </span>
      );
    }
    case "widths":
      return (
        <span className="setting-widths">
          {pens().map(({ color, width }, i) => (
            <label key={i}>
              <span className="pen-dot" style={{ background: color }} />
              <input type="range" aria-label={`עובי של עט ${i + 1}`} {...LIMITS.penWidth} value={width} onChange={(e) => saveSetting(row.key, loadSetting(row.key).map((w, j) => (j === i ? Number(e.target.value) : w)))} />
              <output>{width}</output>
            </label>
          ))}
        </span>
      );
    case "lines":
      return (
        <span className="setting-widths">
          {pens().map(({ color, line }, i) => (
            <label key={i}>
              <span className={`pen-dot ${line}`} style={{ background: color }} />
              <select aria-label={`סוג הקו של עט ${i + 1}`} value={line} onChange={(e) => saveSetting(row.key, loadSetting(row.key).map((l, j) => (j === i ? (e.target.value as PenLine) : l)))}>
                {PEN_LINES.map((l) => <option key={l} value={l}>{LINE_NAMES[l]}</option>)}
              </select>
            </label>
          ))}
        </span>
      );
    case "colors": {
      const list = loadSetting(row.key);
      return (
        <span className="setting-colors">
          {list.map((color, i) => (
            <input key={i} type="color" aria-label={`${row.each} ${i + 1}`} title={`${row.each} ${i + 1}`} value={color} onChange={(e) => saveSetting(row.key, list.map((c, j) => (j === i ? e.target.value : c)))} />
          ))}
        </span>
      );
    }
  }
}

export function SettingLine({ row }: { row: SettingRow }) {
  return (
    <div className="setting-row">
      <div>
        <b id={`setting-${row.key}`}>{row.title}</b>
        {row.hint && <span className="muted small">{row.hint}</span>}
      </div>
      <div className="setting-control">
        <Control row={row} />
        <Reset of={row.key} title={row.title} />
      </div>
    </div>
  );
}
