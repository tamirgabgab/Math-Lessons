import { ITEM_BUTTONS } from "../../board/itemBar";
import { loadSetting, saveSetting } from "../../settings";
import { Icon } from "../../ui/icons";
import { Reset } from "./SettingRows";

/** The buttons of a selected equation: which of them are always there. */
export function ItemBarRows() {
  const shown = loadSetting("itemBar");
  return (
    <section>
      <h3>כפתורים של משוואה מסומנת <Reset of="itemBar" title="כפתורים של משוואה מסומנת" /></h3>
      <p className="muted small">כפתור מופיע רק כשהוא מתאים למשוואה. מה שלא מסומן כאן נמצא בתפריט ⋯ שבסוף השורה.</p>
      {ITEM_BUTTONS.map(({ id, title, icon }) => (
        <label key={id} className="setting-row">
          <span><Icon name={icon} /> {title}</span>
          <input type="checkbox" className="switch" checked={shown.includes(id)} onChange={(e) => saveSetting("itemBar", ITEM_BUTTONS.map((b) => b.id).filter((x) => (x === id ? e.target.checked : shown.includes(x))))} />
        </label>
      ))}
    </section>
  );
}
