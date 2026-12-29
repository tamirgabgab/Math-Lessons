import { loadSetting } from "../settings";
import { useSettingsVersion } from "../useSettings";

/** The three markers, by their names. `chosen`: the one in the hand. */
export function TintButtons({ onPick, chosen, title }: { onPick: (tint: number) => void; chosen?: number | null; title: string }) {
  useSettingsVersion();
  const colors = loadSetting("tintColors");
  return (
    <span className="tints" role="group" aria-label="מרקר על מילים">
      {loadSetting("tintNames").map((name, i) => (
        <button key={i} type="button" className={chosen === i ? "on" : ""} aria-pressed={chosen === undefined ? undefined : chosen === i} title={title} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(i)}>
          <span style={{ background: colors[i] }}>{name}</span>
        </button>
      ))}
    </span>
  );
}
