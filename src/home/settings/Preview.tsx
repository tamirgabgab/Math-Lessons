import { useEffect, useMemo, useRef } from "react";
import { drawBackground } from "../../board/background";
import { pens } from "../../board/pens";
import { framed } from "../../math/frame";
import { latexToSvg, svgToDataURL } from "../../math/latexToSvg";
import { parseParagraph } from "../../para/parse";
import { renderParagraph } from "../../para/renderParagraph";
import { installFonts } from "../../fonts/fonts";
import { loadSetting } from "../../settings";
import { useSettingsVersion } from "../../useSettings";

/** The size of the piece of board that is shown, in board units. */
const [WIDTH, HEIGHT] = [900, 330];
const PX = 2;

/** How a new equation, paragraph and stroke look with these settings. Loaded on demand, because it needs MathJax. */
export default function Preview() {
  const version = useSettingsVersion();
  const paper = useRef<HTMLCanvasElement>(null);
  useEffect(() => installFonts(), []);
  const items = useMemo(() => {
    const [fontSize, color] = [loadSetting("equationSize"), loadSetting("equationColor")];
    const equation = latexToSvg("x^{2}-5x+6=0", { fontSize, color, pixelScale: PX });
    const answer = latexToSvg("x=2,\\ x=3", { fontSize, color, pixelScale: PX });
    const text = renderParagraph(parseParagraph("נתונה הפונקציה $f(x)=x^2-5x+6$. מצאו את נקודות החיתוך שלה עם ציר $x$."), { fontSize: loadSetting("paragraphSize"), color: loadSetting("paragraphColor"), width: loadSetting("paragraphWidth"), pixelScale: PX, even: false });
    const box = framed(answer, loadSetting("frameStyle"), { fontSize, color, from: 0, to: answer.width, scale: PX });
    const top = 24 + text.height + loadSetting("lineGap");
    return [
      { id: "text", ...text, x: WIDTH - text.width - 24, y: 24 },
      { id: "equation", ...equation, x: 60, y: top },
      { id: "answer", ...box, x: 60, y: top + equation.height + loadSetting("lineGap") },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);
  useEffect(() => {
    const canvas = paper.current!;
    canvas.width = WIDTH * PX;
    canvas.height = HEIGHT * PX;
    drawBackground(canvas.getContext("2d")!, loadSetting("pageBackground"), { x: 0, y: 0, zoom: PX, width: canvas.width, height: canvas.height }, PX);
  }, [version]);
  const list = pens();
  const wave = (x: number, y: number) => `M${x} ${y}c20 -26 32 26 52 0s32 -26 52 0`;
  return (
    <div className="settings-preview" role="img" aria-label="דוגמה: פסקה, משוואה, תשובה במסגרת וקווים, לפי ההגדרות">
      <canvas ref={paper} />
      {items.map((p) => <img key={p.id} src={svgToDataURL(p.svg)} alt="" style={{ insetInlineStart: "auto", left: `${(p.x / WIDTH) * 100}%`, top: `${(p.y / HEIGHT) * 100}%`, width: `${(p.width / WIDTH) * 100}%` }} />)}
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} fill="none" strokeLinecap="round">
        {/* Excalidraw draws a stroke of the pen about four times wider than its number */}
        {list.map(({ color, width, line }, i) => <path key={i} d={wave(400 + i * 120, 220)} stroke={color} strokeWidth={width * 2} strokeDasharray={line === "dashed" ? `8 ${8 + width * 2}` : undefined} />)}
        <path d="M400 280H640" stroke={loadSetting("markerColor")} strokeWidth={loadSetting("markerWidth") * 4} opacity={loadSetting("markerOpacity") / 100} />
      </svg>
    </div>
  );
}
