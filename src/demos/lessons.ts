import { TOOLS } from "../board/tools";
import type { GraphSeed } from "../graph/seed";
import { diagonalize } from "../linalg/eigen";
import { setting, type El } from "../linalg/cases";
import type { Step } from "../linalg/answers";
import { MECHANICS } from "../mechanics/subjects";
import { CIRCUITS } from "../electricity/subjects";
import { SHEETS } from "../library/sheets";
import { sheetItem } from "../library/sheets/types";
import { readSurface } from "../multi/common";
import { criticalPoints } from "../multi/surface";
import { solveFirst } from "../ode/first";
import { frameOf } from "../ode/pictures";
import { readOde, type First } from "../ode/read";
import { Given, type Answer, type Subject } from "../physics/core";
import type { Skeleton } from "../probability/shapes";
import { PROFILES, type ProfileId, type ToolId } from "../profiles/profiles";
import type { SimId, SimState } from "../sim/types";
import { clt } from "../stats/clt";
import { normal } from "../stats4/solve";
import { readExercise, solveExercise } from "../steps/read";
import { study } from "../study/study";

/** One thing on a page. `mark` circles it by hand, the way a teacher does. */
export type Block =
  | { kind: "para"; source: string; mark?: boolean }
  | { kind: "math"; latex: string; mark?: boolean }
  | { kind: "figure"; shapes: Skeleton[] }
  | { kind: "graph"; seed: GraphSeed; app?: "graphing" | "3d" }
  | { kind: "sim"; sim: SimId; state?: SimState };

/** A page has a column of text on the right, and what is seen and played with on the left. */
export interface DemoPage { text: Block[]; side: Block[] }
export interface Demo { pages: DemoPage[]; /** Every solution in it passed its own check. */ verified: boolean }

const r = String.raw;
const para = (source: string, mark = false): Block => ({ kind: "para", source, mark });
const math = (latex: string, mark = false): Block => ({ kind: "math", latex, mark });
const graph = (seed: GraphSeed, app?: "3d"): Block => ({ kind: "graph", seed, ...(app ? { app } : {}) });
const sim = (id: SimId, state?: SimState): Block => ({ kind: "sim", sim: id, state });
const figure = (shapes: Skeleton[]): Block => ({ kind: "figure", shapes });

const name = (id: ToolId) => TOOLS[id]!.title;

/** The steps of a tool, the way it adds them to the board with their explanations. */
const steps = (list: readonly Step[]): Block[] =>
  list.map((s) => (s.why ? para(`${s.why}: ${s.latex ? `$\\displaystyle ${s.latex}$` : (s.text ?? "")}`) : para(s.latex ? `$\\displaystyle ${s.latex}$` : (s.text ?? ""))));

const sheet = (id: string): Block => para(sheetItem(SHEETS.find((s) => s.id === id)!).body);

interface Parts {
  profile: ProfileId;
  title: string;
  question: string;
  equation: string;
  seed: GraphSeed;
  app?: "3d";
  /** What to do with the graph. */
  play: string;
  tool: ToolId;
  solution: Block[];
  side: Block[];
  /** What to do with the simulation. */
  look: string;
  sheet: string;
  /** Things to try, for this subject. */
  tries: string[];
  verified: boolean;
}

/** All the demos have the same three pages: a question with a graph, the solution of a tool, and a formula sheet. */
const lesson = (p: Parts): Demo => ({
  verified: p.verified,
  pages: [
    {
      text: [para(`# ${p.title}\nזה שיעור דוגמה. אפשר לכתוב עליו, למחוק ולשנות הכול.`), para(p.question), math(p.equation, true), para(`**הגרף:** ${p.play}`)],
      side: [graph(p.seed, p.app)],
    },
    {
      text: [para(`## הפתרון בצעדים\nנכתב בכלי **${name(p.tool)}**, מתפריט "כלים". בשיעור אמיתי מוסיפים צעד אחר צעד.`), ...p.solution],
      side: [...p.side, para(p.look)],
    },
    {
      text: [sheet(p.sheet)],
      side: [
        para([
          "## מה כדאי לנסות עכשיו",
          ...p.tries,
          "לחיצה כפולה על משוואה או על פסקה פותחת אותה לעריכה",
          `הכפתור "ידע" פותח את הנוסחאות ואת דפי הנוסחאות של ${PROFILES[p.profile].title}`,
          "הכפתור \"הצג\" מנקה את המסך לשיתוף, והחץ למטה בסרגל מוריד PDF לתלמיד",
        ].map((x, i) => (i ? `- ${x}` : x)).join("\n")),
      ],
    },
  ],
});

function answerOf(subjects: readonly Subject[], subject: string, task: string, example: number): Answer {
  const t = subjects.find((s) => s.id === subject)!.tasks.find((x) => x.id === task)!;
  return t.solve(new Given(t.fields, { ...Object.fromEntries(t.fields.map((f) => [f.key, f.start])), ...t.examples[example][1] }));
}

const BLUE = "#2d70b3";
const RED = "#c74440";
const GREEN = "#388c46";

const LESSONS: Record<ProfileId, () => Demo> = {
  u5: () => {
    const f = r`f(x)=\frac{x^2}{x-1}`;
    const s = study(f);
    const part = (id: string) => steps(s.sections.find((x) => x.id === id)!.steps);
    return lesson({
      profile: "u5",
      title: "חקירת פונקציה",
      question: "נתונה הפונקציה שלמטה. מצא את תחום ההגדרה, את נקודות הקיצון ואת תחומי העלייה והירידה.",
      equation: f,
      seed: s.seed,
      play: "גוררים אותו ומגדילים בגלגלת. אפשר גם להוסיף בו פונקציות. מה קורה ליד $x=1$?",
      tool: "study",
      solution: [...part("domain"), ...part("derivative"), ...part("extrema"), ...part("monotonic")],
      side: [figure(s.sketch)],
      look: "את הסקיצה הוסיף אותו כלי. בשיעור כדאי לתת לתלמיד לצייר קודם.",
      sheet: "function",
      tries: ['בפאנל הידע, בלשונית "תרגילים": תרגילים לפי נושא ורמה, עם פתרון מוסתר', "לסמן את הפונקציה בעמוד הראשון וללחוץ \"הצג בגרף\""],
      verified: s.verified,
    });
  },
  u4: () => {
    const s = normal({ ask: "between", mean: 70, sd: 10, x: 60, x2: 85 });
    const bell = r`\frac{1}{10\sqrt{2\pi}}e^{-\frac{\left(x-70\right)^2}{200}}`;
    return lesson({
      profile: "u4",
      title: "התפלגות נורמלית",
      question: s.question,
      equation: r`z=\frac{x-\overline{x}}{S}`,
      seed: {
        expressions: [
          { latex: `y=${bell}`, color: BLUE },
          { latex: "t=85", slider: { min: 40, max: 100, step: 1, caption: "הציון" } },
          { latex: r`0\le y\le ${bell}\left\{x\le t\right\}`, color: BLUE },
          { latex: r`x=70`, color: "#888888", dashed: true },
        ],
        bounds: { left: 35, right: 105, bottom: -0.005, top: 0.045 },
      },
      play: "מזיזים את הסליידר של הציון, והשטח הצבוע הוא חלק הנבחנים שקיבלו פחות ממנו.",
      tool: "stats4",
      solution: steps(s.steps),
      side: [sim("normal", { mean: 70, sd: 10, z1: -1, z2: 1.5, kind: "between" })],
      look: "בהדמיה גוררים את הגבולות, וההסתברות מתעדכנת.",
      sheet: "four-statistics",
      tries: ['בפאנל הידע, בלשונית "תרגילים": תרגילים לפי נושא ורמה, עם פתרון מוסתר', 'בתפריט "כלים": מדדים, רגרסיה ובדיקת השערות באותו כלי'],
      verified: s.verified,
    });
  },
  al: () => {
    const cells = [["2", "1"], ["1", "2"]];
    const s = setting("R", cells.flat());
    const A = cells.map((row) => row.map(s.read)) as El[][];
    const w = diagonalize(s.F, A);
    return lesson({
      profile: "al",
      title: "ערכים עצמיים ולכסון",
      question: "מצא את הערכים העצמיים ואת הווקטורים העצמיים של המטריצה, ובדוק אם היא לכסינה.",
      equation: r`A=\begin{pmatrix}2&1\\1&2\end{pmatrix}`,
      seed: {
        expressions: [
          { latex: "x^2+y^2=1", color: "#888888", dashed: true },
          { latex: r`\frac{\left(x+y\right)^2}{18}+\frac{\left(x-y\right)^2}{2}=1`, color: BLUE },
          { latex: "y=x", color: RED },
          { latex: "y=-x", color: GREEN },
        ],
        bounds: { left: -4, right: 4, bottom: -3, top: 3 },
      },
      play: "המטריצה הופכת את מעגל היחידה לאליפסה. על שני הישרים הכיוון לא משתנה, ורק האורך נכפל.",
      tool: "eigen",
      solution: steps(w.steps),
      side: [sim("eigen", { a: 2, b: 1, c: 1, d: 2, deg: 15 })],
      look: "מסובבים את $x$ ומחפשים מתי $Ax$ נמצא על אותו ישר. כמה פעמים זה קורה בסיבוב שלם?",
      sheet: "eigen",
      tries: [`לסמן את המטריצה בעמוד הראשון ולפתוח את "${name("rowreduce")}"`, "להוסיף מטריצה בתוך פסקה: כותבים /3x3"],
      verified: w.answers.every((a) => a.verified !== false),
    });
  },
  calc1: () => {
    const f = r`\frac{1-\cos x}{x^2}`;
    const latex = r`\lim_{x\to 0}${f}`;
    const s = solveExercise(readExercise(latex));
    return lesson({
      profile: "calc1",
      title: "גבול מסוג 0/0",
      question: "חשב את הגבול בלי כלל לופיטל.",
      equation: latex,
      seed: {
        expressions: [
          { latex: `y=${f}`, color: BLUE },
          { latex: r`y=\frac{1}{2}`, color: "#888888", dashed: true },
          { latex: r`\left(0,\frac{1}{2}\right)`, color: BLUE, open: true },
        ],
        bounds: { left: -8, right: 8, bottom: -0.3, top: 0.8 },
      },
      play: "בנקודה $x=0$ הפונקציה לא מוגדרת, ולכן יש שם עיגול ריק. לאיזה גובה הגרף מתקרב?",
      tool: "steps",
      solution: steps(s.steps),
      side: [sim("limit", { latex: `f(x)=${f}`, a: 0, eps: 0.2, delta: 0.5, auto: true, left: -4, right: 4 })],
      look: "מקטינים את $\\varepsilon$, ו-$\\delta$ מתאים את עצמו.",
      sheet: "limits",
      tries: ["לסמן את הגבול בעמוד הראשון וללחוץ \"פתור בצעדים\"", "בכלי לבחור לופיטל, ולהשוות בין שתי הדרכים"],
      verified: s.verified,
    });
  },
  calc2: () => {
    const f = "x^3-3x+y^2";
    const s = criticalPoints(readSurface(f));
    return lesson({
      profile: "calc2",
      title: "נקודות קיצון של פונקציה בשני משתנים",
      question: "מצא את הנקודות הקריטיות של הפונקציה, וקבע את סוגן.",
      equation: `f(x,y)=${f}`,
      seed: {
        expressions: [
          { latex: `z=${f}`, color: BLUE },
          ...s.points.map((p) => ({ latex: `\\left(${p.x.value},${p.y.value},${p.x.value ** 3 - 3 * p.x.value + p.y.value ** 2}\\right)`, color: p.kind === "min" ? GREEN : RED })),
        ],
      },
      app: "3d",
      play: "מסובבים את המשטח עם העכבר, ומחפשים את תחתית העמק ואת האוכף.",
      tool: "surface",
      solution: steps(s.steps),
      side: [sim("level", { f, size: 3, x: 0.5, y: 1 })],
      look: "גוררים את $P$. הגרדיאנט תמיד מאונך לקו הגובה, ובנקודה קריטית הוא נעלם.",
      sheet: "extrema2",
      tries: ["באותו כלי: קיצון עם אילוץ, בשיטת כופלי לגרנז׳", `הכלי "${name("double")}" והדמיית הסריקה של התחום`],
      verified: s.verified,
    });
  },
  ode: () => {
    const latex = "y'=x-y,\\ y(0)=1";
    const e = readOde(latex) as First;
    const s = solveFirst(e);
    return lesson({
      profile: "ode",
      title: "משוואה לינארית מסדר ראשון",
      question: "פתור את המשוואה, ומצא את הפתרון שמקיים את תנאי ההתחלה.",
      equation: latex,
      seed: {
        expressions: [
          { latex: "C=2", slider: { min: -3, max: 3, step: 0.1, caption: "הקבוע" } },
          { latex: "y=x-1+Ce^{-x}", color: BLUE },
          { latex: "y=x-1", color: "#888888", dashed: true },
          { latex: r`\left(0,1\right)`, color: RED },
        ],
        bounds: { left: -3, right: 6, bottom: -3, top: 4 },
      },
      play: "מזיזים את $C$ ועוברים בין הפתרונות. עבור איזה $C$ הגרף עובר בנקודה המסומנת?",
      tool: "ode",
      solution: steps(s.steps),
      side: [sim("slope", frameOf(e, s.particular))],
      look: "גוררים את נקודת ההתחלה, והפתרון הולך אחרי הכיוונים.",
      sheet: "ode-first",
      tries: ["בכלי אפשר לבחור דרך אחרת לאותה משוואה", 'ההדמיה "קפיץ: ריסון ותהודה", למשוואות מסדר שני'],
      verified: s.verified,
    });
  },
  prob: () => {
    const c = clt({ id: "discrete-uniform", values: [1, 6], n: 30, scale: "sum", kind: "between", a: 100, b: 110 });
    const [mean, variance] = [c.law.mean, c.law.variance];
    const bell = r`\frac{1}{\sqrt{2\pi\cdot ${variance}}}e^{-\frac{\left(x-${mean}\right)^2}{2\cdot ${variance}}}`;
    return lesson({
      profile: "prob",
      title: "משפט הגבול המרכזי",
      question: "מטילים קובייה הוגנת 30 פעמים. מה בקירוב ההסתברות שסכום התוצאות יהיה בין 100 ל-110, כולל הקצוות?",
      equation: r`S_{30}=X_1+X_2+\dots+X_{30}`,
      seed: {
        expressions: [
          { latex: `y=${bell}`, color: BLUE },
          { latex: `0\\le y\\le ${bell}\\left\\{99.5\\le x\\le 110.5\\right\\}`, color: BLUE },
          { latex: `x=${mean}`, color: "#888888", dashed: true },
        ],
        bounds: { left: 72, right: 138, bottom: -0.005, top: 0.05 },
      },
      play: "הצפיפות של הנורמלית המתאימה. השטח הצבוע הוא התשובה בקירוב.",
      tool: "clt",
      solution: c.answers.map((a) => para(`**${a.title}**\n${a.answer}`)),
      side: [sim("clt", { of: "die", n: 1 })],
      look: "מגדילים את $n$ ורואים איך הסכום של קוביות מתקרב לפעמון.",
      sheet: "moments",
      tries: [`הכלי "${name("distribution")}", עם הסתברות לכל מאורע`, "אותה שאלה עם מטבע לא הוגן: בכלי מחליפים את ההתפלגות"],
      verified: c.answers.every((a) => a.verified !== false),
    });
  },
  mech: () => {
    const a = answerOf(MECHANICS, "throw", "projectile", 0);
    return lesson({
      profile: "mech",
      title: "זריקה במישור",
      question: a.question,
      equation: r`\begin{cases}x=v_0\cos\alpha\cdot t\\y=v_0\sin\alpha\cdot t-\frac{gt^2}{2}\end{cases}`,
      seed: {
        expressions: [
          { latex: "A=30", slider: { min: 5, max: 85, step: 1, caption: "הזווית" } },
          { latex: r`y=x\tan\left(\frac{A\pi}{180}\right)-\frac{10x^2}{2\cdot 20^2\cos\left(\frac{A\pi}{180}\right)^2}\left\{y\ge 0\right\}`, color: BLUE },
          { latex: r`y=20-\frac{x^2}{80}\left\{y\ge 0\right\}`, color: "#888888", dashed: true },
        ],
        bounds: { left: -4, right: 46, bottom: -5, top: 25 },
      },
      play: "מסלול הגוף במהירות 20 מטר לשנייה. מזיזים את הזווית: באיזו זווית הטווח הגדול ביותר? הקו המקווקו הוא הגבול שאי אפשר לעבור.",
      tool: "mechanics",
      solution: steps(a.steps),
      side: [...(a.sim ? [sim(a.sim.id, a.sim.state)] : [])],
      look: "בהדמיה לוחצים על הפעלה, ואפשר לשנות מהירות, זווית וגובה.",
      sheet: "me-kinematics",
      tries: ["באותו כלי: מישור משופע, תנועה מעגלית, תנע ואנרגיה", 'ההדמיות "מטוטלת" ו"התנגשות"'],
      verified: a.verified,
    });
  },
  elec: () => {
    const a = answerOf(CIRCUITS, "dc", "net", 0);
    return lesson({
      profile: "elec",
      title: "מעגל זרם ישר",
      question: a.question,
      equation: r`R=4+\frac{6\cdot 3}{6+3}`,
      seed: {
        expressions: [
          { latex: "k=2", slider: { min: 0.5, max: 6, step: 0.1, caption: "פנימית" } },
          { latex: r`y=\frac{12^2x}{\left(x+k\right)^2}\left\{x\ge 0\right\}`, color: BLUE },
          { latex: "x=k", color: "#888888", dashed: true },
          { latex: r`\left(k,\frac{12^2}{4k}\right)`, color: RED },
        ],
        bounds: { left: -1, right: 20, bottom: -3, top: 40 },
      },
      play: "שאלת המשך: ההספק של נגד $x$ שמחובר למקור של 12 וולט עם התנגדות פנימית $k$. מתי הוא מקסימלי?",
      tool: "circuits",
      solution: steps(a.steps),
      side: [...(a.figure ? [figure(a.figure)] : []), sim("circuit", { E: 12, r: 0, R1: 4, R2: 6, R3: 3, on: true, t: 0 })],
      look: "אותו מעגל עם נורות. מה קורה לבהירות כשפותחים את המפסק?",
      sheet: "em-dc",
      tries: ["בכלי לכתוב מעגל אחר, למשל $5+(20||(10+10))$", `הכלי "${name("electric")}"`],
      verified: a.verified,
    });
  },
};

export const demoLesson = (profile: ProfileId): Demo => LESSONS[profile]();
