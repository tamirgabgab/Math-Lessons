import { useEffect, useState } from "react";
import { loadSetting, saveSetting, type Settings } from "../settings";

type TextFont = Settings["textFont"];

const OPTIONS: { value: TextFont; label: string; font: string }[] = [
  { value: "paper", label: "מאמר (LaTeX)", font: "ML Paper, serif" },
  { value: "david", label: "דוד", font: "ML David, serif" },
  { value: "modern", label: "מודרני", font: "Segoe UI, Arial, sans-serif" },
];

/** The font of paragraphs and cards, each shown in itself. The fonts are loaded here, so the home screen doesn't wait for them. */
export function FontChoice() {
  const [font, setFont] = useState<TextFont>(() => loadSetting("textFont"));
  useEffect(() => {
    void import("../fonts/fonts").then((m) => m.installFonts());
  }, []);
  return (
    <div className="font-choice">
      <b>גופן הטקסט</b>
      <span className="muted small">הנוסחאות תמיד בגופן של LaTeX. הבחירה חלה על פסקאות חדשות, כרטיסים ודפי נוסחאות. פסקה שכבר על הלוח מתעדכנת כשעורכים אותה.</span>
      <div role="radiogroup" aria-label="גופן הטקסט">
        {OPTIONS.map((o) => (
          <button key={o.value} role="radio" aria-checked={font === o.value} className={font === o.value ? "on" : ""} onClick={() => { setFont(o.value); saveSetting("textFont", o.value); }}>
            <b>{o.label}</b>
            <span style={{ fontFamily: o.font }}>תהי f פונקציה רציפה בקטע סגור. אז יש לה מקסימום ומינימום, 1234.</span>
          </button>
        ))}
      </div>
    </div>
  );
}
