import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { Examples, Solution } from "../../steps/ui/Solution";
import { useFourUnits } from "../../profiles/scope";
import { ToolPanel } from "../../ui/ToolPanel";
import { planeWays } from "../../ways/geometry";
import { OtherWay } from "../../ways/ui/OtherWay";
import { SHAPES, type Shape } from "../shape";
import { solvePlane } from "../solve";

const EXAMPLES: Record<Shape, [string, string, string][]> = {
  triangle: [["שתי צלעות וזווית", "AB=6, AC=8, BAC=60", "BC, ABC, S"], ["שני פתרונות", "BC=5, AC=7, A=40", "B"], ["עם אות", "AB=3a, BC=7a, AC=5a", "A, R"], ["סינוסים", "BC=9, A=50, B=70", "AC, AB, S"], ["עם נעלם", "AB=x, AC=x+3, BC=7, A=60", "x, S"], ["סכום צלעות", "AB+BC=17, B=60, AC=13", "AB, BC"], ["לפי השטח", "S=20, AB=8, A=30", "AC, BC"], ["זוויות עם נעלם", "A=x, B=2x, C=3x, AB=10", "x, BC"]],
  line: [["קוסינוסים", "AB=5, BD=3, DC=4, B=60", "AC, CAD"], ["סינוסים", "AB=7, ADB=70, B=50, C=30", "AC, DC"], ["עם נעלם", "AB=5, B=60, BD=x, DC=x+1, AC=7", "x, AD"], ["יחס שטחים", "S_{ABD}=6, S_{ACD}=9, BC=10", "BD"]],
  bisector: [["שלוש צלעות", "AB=6, AC=9, BC=10", "AD"], ["עם אות", "AB=4a, AC=6a, BC=8a", "AD"], ["צלע ושתי זוויות", "AB=8, BAC=60, B=50", "AD, BD"], ["עם נעלם", "AB=6, AC=9, BC=x, BD=x-6", "x, AD"]],
  median: [["לפי התיכון", "AB=7, AC=5, AD=4", "BC, A"], ["צלעות וזווית", "AB=6, BC=10, B=50", "AD"]],
  altitude: [["צלע וזוויות", "AB=10, B=30, C=45", "AC, S"], ["לפי השטח", "S=40, BC=10, B=45", "AD, AB"], ["עם נעלם", "AD=x, BC=x+4, S=30", "x"]],
  quad: [["ארבע צלעות וזווית", "AB=5, BC=6, B=70, CD=4, AD=7", "D, S"], ["לפי האלכסון", "BAC=40, ACB=60, AC=8, CAD=35, D=80", "CD, AB"], ["האלכסון BD", "AB=5, AD=6, A=60, BC=4, CD=7", "BD, C, S"]],
  cyclic: [["ארבע צלעות", "AB=3, BC=5, CD=6, AD=4", "AC, R"], ["לפי הרדיוס", "R=5, B=70, BAC=50, CAD=40", "AC, CD"], ["צלעות וזווית", "AB=5, BC=8, B=60, AD=3", "CD"], ["האלכסון BD", "AB=5, AD=8, A=60, BC=3", "BD, CD"]],
  parallelogram: [["צלעות וזווית", "AB=8, BC=5, B=110", "AC, S"], ["לפי האלכסון", "AB=8, AC=10, BAC=30", "BC"], ["אלכסון וזוויות", "AC=10, BAC=30, B=110", "AB, BC, S"], ["שני האלכסונים", "AC=10, BD=6, AB=7", "BC"], ["לפי השטח", "S=40, AB=10, A=30", "AD, BD"], ["עם נעלם", "AB=x, BC=x+3, AC=7, B=60", "x, S"]],
  trapezoid: [["שלוש צלעות וזווית", "AB=10, AD=5, A=65, CD=4", "AC, BC"], ["אלכסון וזוויות", "AC=12, BAC=35, D=110, B=60", "AD, CD, AB"], ["ארבע צלעות", "AB=10, BC=5, CD=4, AD=4", "A, S"], ["לפי השטח", "S=28, AB=10, CD=4, A=30", "AD"]],
  isosceles: [["בסיס, שוק וזווית", "AB=12, A=60, AD=5", "AC, CD, R"], ["אלכסון וזוויות", "AC=10, BAC=40, B=65", "AB, BC, R"], ["הבסיסים והשוק", "AB=10, CD=4, AD=6", "A, S"], ["לפי ההיקף", "P=30, AB=x+6, CD=x, AD=6", "x, A"]],
};

/** The exercises that need only the law of sines, and the shapes that have any. */
const FOUR = Object.fromEntries((Object.keys(EXAMPLES) as Shape[]).map((shape) => [shape, EXAMPLES[shape].filter(([, data, target]) => {
  try { return solvePlane({ shape, data, target, obtuse: false, sinesOnly: true }).verified; } catch { return false; }
})])) as Record<Shape, [string, string, string][]>;

export function PlanePanel({ board, onClose }: ToolProps) {
  const four = useFourUnits();
  const examples = four ? FOUR : EXAMPLES;
  const [shape, setShape] = useKept<Shape>("plane.shape", "line");
  const [data, setData] = useKept("plane.data", examples.line[0][1]);
  const [target, setTarget] = useKept("plane.target", examples.line[0][2]);
  const [obtuse, setObtuse] = useKept("plane.obtuse", false);
  const { value, error } = useMemo(() => attempt(() => solvePlane({ shape, data, target, obtuse, sinesOnly: four })), [shape, data, target, obtuse, four]);
  // the other ways need the law of cosines or the distance between points, and 4 units have only the law of sines here
  const ways = useMemo(() => (value && !four ? planeWays({ shape, data, target, obtuse }, value) : []), [value, four]);
  const use = (d: string, t: string) => { setData(d); setTarget(t); };
  return (
    <ToolPanel
      title="מרובעים ומשולשים צמודים"
      onClose={onClose}
      footer={<button className="btn primary" disabled={!value?.sketch.length} onClick={() => value && board.diagram(value.sketch)}>הוסף את הציור</button>}
    >
      {/* the givens belong to a shape, so another shape brings its own */}
      <Pick label="הצורה" value={shape} onChange={(next) => { setShape(next); use(examples[next][0][1], examples[next][0][2]); }} options={(Object.entries(SHAPES) as [Shape, string][]).filter(([id]) => examples[id].length)} />
      <Field label="הנתונים" value={data} onChange={setData} width={330} />
      <Field label="מה מחפשים" value={target} onChange={setTarget} width={160} />
      <Examples list={examples[shape]} use={use} />
      <p className="tool-hint">צלע: AB. זווית: ABC, או B לבד. שטח: S. רדיוס המעגל החוסם: R. מפרידים בפסיקים. אפשר גם אורכים עם אות: 3a. עם נעלם: AB=x, AC=x+2, או AB+BC=17, או AB=2BC. היקף: P=30.</p>
      {(value?.two || obtuse) && <Choice label="הזווית שמתקבלת ממשפט הסינוסים" value={obtuse ? "obtuse" : "acute"} onChange={(v) => setObtuse(v === "obtuse")} options={[["acute", "חדה"], ["obtuse", "קהה"]]} />}
      {error && <Problem text={error} />}
      {value && value.sketch.length > 0 && <Preview skeletons={value.sketch} />}
      {value && <Solution answer={value} board={board} />}
      <OtherWay ways={ways} board={board} />
    </ToolPanel>
  );
}
