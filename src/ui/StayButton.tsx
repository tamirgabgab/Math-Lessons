import { loadSetting, saveSetting } from "../settings";
import { useSettingsVersion } from "../useSettings";
import { Icon } from "./icons";

/** The panels beside the board don't fold when the work on the board begins. */
export function StayButton() {
  useSettingsVersion();
  const stay = loadSetting("panelsStay");
  return (
    <button className={`icon-btn ${stay ? "on" : ""}`} aria-pressed={stay} aria-label="השאר פתוח" title={stay ? "הפאנל נשאר פתוח תמיד. לחיצה: שיתקפל כשעובדים על הלוח" : "השאר את הפאנל פתוח גם כשעובדים על הלוח"} onClick={() => saveSetting("panelsStay", !stay)}>
      <Icon name="pin" size={16} />
    </button>
  );
}
