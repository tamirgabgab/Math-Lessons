import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { Examples, Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { planeWays } from "../../ways/geometry";
import { OtherWay } from "../../ways/ui/OtherWay";
import { SHAPES, type Shape } from "../shape";
import { solvePlane } from "../solve";

const EXAMPLES: Record<Shape, [string, string, string][]> = {
  triangle: [["שתי צלעות וזווית", "AB=6, AC=8, BAC=60", "BC, ABC, S"], ["שני פתרונות", "BC=5, AC=7, A=40", "B"], ["עם אות", "AB=3a, BC=7a, AC=5a", "A, R"]],
  line: [["קוסינוסים", "AB=5, BD=3, DC=4, B=60", "AC, CAD"], ["סינוסים", "AB=7, ADB=70, B=50, C=30", "AC, DC"]],
  bisector: [["שלוש צלעות", "AB=6, AC=9, BC=10", "AD"], ["עם אות", "AB=4a, AC=6a, BC=8a", "AD"]],
  median: [["לפי התיכון", "AB=7, AC=5, AD=4", "BC, A"], ["צלעות וזווית", "AB=6, BC=10, B=50", "AD"]],
  altitude: [["צלע וזוויות", "AB=10, B=30, C=45", "AC, S"]],
  quad: [["ארבע צלעות וזווית", "AB=5, BC=6, B=70, CD=4, AD=7", "D, S"], ["לפי האלכסון", "BAC=40, ACB=60, AC=8, CAD=35, D=80", "CD, AB"]],
  cyclic: [["ארבע צלעות", "AB=3, BC=5, CD=6, AD=4", "AC, R"], ["לפי הרדיוס", "R=5, B=70, BAC=50, CAD=40", "AC, CD"], ["צלעות וזווית", "AB=5, BC=8, B=60, AD=3", "CD"]],
  parallelogram: [["צלעות וזווית", "AB=8, BC=5, B=110", "AC, S"], ["לפי האלכסון", "AB=8, AC=10, BAC=30", "BC"]],
  trapezoid: [["שלוש צלעות וזווית", "AB=10, AD=5, A=65, CD=4", "AC, BC"]],
  isosceles: [["בסיס, שוק וזווית", "AB=12, A=60, AD=5", "AC, CD, R"]],
};

export function PlanePanel({ board, onClose }: ToolProps) {
  const [shape, setShape] = useKept<Shape>("plane.shape", "line");
  const [data, setData] = useKept("plane.data", EXAMPLES.line[0][1]);
  const [target, setTarget] = useKept("plane.target", EXAMPLES.line[0][2]);
  const [obtuse, setObtuse] = useKept("plane.obtuse", false);
  const { value, error } = useMemo(() => attempt(() => solvePlane({ shape, data, target, obtuse })), [shape, data, target, obtuse]);
  const ways = useMemo(() => (value ? planeWays({ shape, data, target, obtuse }, value) : []), [value]);
  const use = (d: string, t: string) => { setData(d); setTarget(t); };
  return (
    <ToolPanel
      title="מרובעים ומשולשים צמודים"
      onClose={onClose}
      footer={<button className="btn primary" disabled={!value?.sketch.length} onClick={() => value && board.diagram(value.sketch)}>הוסף את הציור</button>}
    >
      {/* the givens belong to a shape, so another shape brings its own */}
      <Pick label="הצורה" value={shape} onChange={(next) => { setShape(next); use(EXAMPLES[next][0][1], EXAMPLES[next][0][2]); }} options={Object.entries(SHAPES) as [Shape, string][]} />
      <Field label="הנתונים" value={data} onChange={setData} width={330} />
      <Field label="מה מחפשים" value={target} onChange={setTarget} width={160} />
      <Examples list={EXAMPLES[shape]} use={use} />
      <p className="tool-hint">צלע: AB. זווית: ABC, או B לבד. שטח: S. רדיוס המעגל החוסם: R. מפרידים בפסיקים. אפשר גם אורכים עם אות: 3a.</p>
      {(value?.two || obtuse) && <Choice label="הזווית שמתקבלת ממשפט הסינוסים" value={obtuse ? "obtuse" : "acute"} onChange={(v) => setObtuse(v === "obtuse")} options={[["acute", "חדה"], ["obtuse", "קהה"]]} />}
      {error && <Problem text={error} />}
      {value && value.sketch.length > 0 && <Preview skeletons={value.sketch} />}
      {value && <Solution answer={value} board={board} />}
      <OtherWay ways={ways} board={board} />
    </ToolPanel>
  );
}
