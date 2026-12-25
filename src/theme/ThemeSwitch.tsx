import { setThemeChoice, useThemeChoice } from "./theme";
import type { ThemeChoice } from "../settings";

const OPTIONS: { value: ThemeChoice; label: string; title: string }[] = [
  { value: "auto", label: "Auto", title: "ברירת המחדל: מציג כהה" },
  { value: "dark", label: "כהה", title: "רקע כהה" },
  { value: "light", label: "בהיר", title: "רקע בהיר" },
];

export function ThemeSwitch() {
  const choice = useThemeChoice();
  return (
    <div className="seg" role="radiogroup" aria-label="צבעי המסך">
      {OPTIONS.map((o) => (
        <button key={o.value} role="radio" aria-checked={choice === o.value} className={choice === o.value ? "on" : ""} title={o.title} onClick={() => setThemeChoice(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
