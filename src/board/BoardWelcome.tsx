import { WelcomeScreen } from "@excalidraw/excalidraw";
import type { GgbApp } from "../graph/graphs";
import { Icon, SigmaIcon } from "../ui/icons";

/** What an empty page offers. */
export function BoardWelcome({ onEquation, onParagraph, onWriter, onGraph, onProbability }: { onEquation: () => void; onParagraph: () => void; onWriter: () => void; onGraph: (app: GgbApp) => void; onProbability: () => void }) {
  return (
    <WelcomeScreen>
      <WelcomeScreen.Center>
        <WelcomeScreen.Center.Heading>מה נוסיף לעמוד?</WelcomeScreen.Center.Heading>
        <WelcomeScreen.Center.Menu>
          <WelcomeScreen.Center.MenuItem onSelect={onEquation} shortcut="M" icon={<SigmaIcon />}>
            משוואה
          </WelcomeScreen.Center.MenuItem>
          <WelcomeScreen.Center.MenuItem onSelect={onParagraph} shortcut="Alt+T" icon={<Icon name="text" />}>
            פסקה עם נוסחאות
          </WelcomeScreen.Center.MenuItem>
          <WelcomeScreen.Center.MenuItem onSelect={onWriter} shortcut="Alt+W" icon={<Icon name="file" />}>
            דף משוואות ריק, כמו ב-Word
          </WelcomeScreen.Center.MenuItem>
          <WelcomeScreen.Center.MenuItem onSelect={() => onGraph("graphing")} shortcut="Alt+G" icon={<Icon name="graph" />}>
            גרף ומערכת צירים
          </WelcomeScreen.Center.MenuItem>
          <WelcomeScreen.Center.MenuItem onSelect={() => onGraph("3d")} shortcut="Alt+3" icon={<Icon name="cube" />}>
            גרף תלת-ממדי
          </WelcomeScreen.Center.MenuItem>
          <WelcomeScreen.Center.MenuItem onSelect={onProbability} shortcut="Alt+P" icon={<Icon name="tree" />}>
            עץ הסתברויות, דיאגרמת ון וטבלה
          </WelcomeScreen.Center.MenuItem>
        </WelcomeScreen.Center.Menu>
      </WelcomeScreen.Center>
    </WelcomeScreen>
  );
}
