import { useEffect, useMemo, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { seenAt, useBoardChanges } from "../board/overlay";
import { getMathData, renderEquation, type MathData } from "../math/insertEquation";
import { svgToDataURL } from "../math/latexToSvg";
import { followers, settle, type Followed } from "./followActions";
import { onGraphMove } from "./graphs";

/** How long the sliders rest before the lines are written. Until then they are pictures over the board: a new picture of an element blinks. */
const REST = 250;

/** The lines that are connected to sliders, while they move. */
export function FollowLines({ api, paper }: { api: ExcalidrawImperativeAPI; paper: string }) {
  const [moving, setMoving] = useState<readonly Followed[]>([]);
  useEffect(() => {
    let [frame, timer] = [0, 0];
    const waiting = new Set<string>();
    const now = () => [...waiting].flatMap((key) => followers(api, key));
    const write = () => {
      settle(api, now());
      waiting.clear();
      // the element has its picture a moment later
      timer = window.setTimeout(() => { timer = 0; setMoving([]); }, REST);
    };
    const off = onGraphMove((key) => {
      waiting.add(key);
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        const lines = now();
        if (lines.every(({ el, math }) => getMathData(el)!.latex === math.latex) && !timer) return waiting.clear();
        setMoving(lines);
        window.clearTimeout(timer);
        timer = window.setTimeout(write, REST);
      });
    });
    return () => {
      off();
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [api]);
  return moving.map(({ el, math }) => <FollowLine key={el.id} api={api} paper={paper} id={el.id} math={math} />);
}

function FollowLine({ api, paper, id, math }: { api: ExcalidrawImperativeAPI; paper: string; id: string; math: MathData }) {
  useBoardChanges(api);
  const picture = useMemo(() => { const { svg, width, height } = renderEquation(math).rendered; return { src: svgToDataURL(svg), width, height }; }, [math.latex]); // eslint-disable-line react-hooks/exhaustive-deps
  const zoom = api.getAppState().zoom.value;
  const el = api.getSceneElements().find((x) => x.id === id);
  const old = getMathData(el);
  if (!el || !old) return null;
  const scale = (el.width / old.baseWidth) * zoom;
  const { x: left, y: top } = seenAt(api, el);
  return (
    <div className="follow-line math-img" style={{ left, top, minWidth: el.width * zoom, minHeight: el.height * zoom, background: paper }}>
      <img src={picture.src} alt="" style={{ width: picture.width * scale, height: picture.height * scale }} />
    </div>
  );
}
