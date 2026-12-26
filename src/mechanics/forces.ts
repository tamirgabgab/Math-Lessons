import { arrow, polygon, type P } from "../draw/figures";
import { amount, cos, deg, G_FIELD, is, of, rad, same, say, sin, sq, tidy, type Answer, type Subject } from "../physics/core";
import { circle, COLORS, line, text, type Skeleton } from "../probability/shapes";
import { Notes } from "../steps/common";

export interface Slope { m: number; angle: number; mus: number; muk: number; F: number; beta: number; g: number; state: "rest" | "up" | "down" }

/** A block on a plane, flat or inclined, with a force. The x axis goes up the plane. */
export function block({ m, angle, mus, muk, F, beta, g, state }: Slope): Answer & { a: number; N: number; f: number } {
  if (angle < 0 || angle >= 90) throw new Error("זווית המישור צריכה להיות בין 0 ל-90 מעלות");
  if (muk > mus) throw new Error("מקדם החיכוך הקינטי לא יכול להיות גדול מהסטטי");
  const n = new Notes();
  const flat = angle === 0;
  const [W, Wx, Wy] = [m * g, m * g * sin(angle), m * g * cos(angle)];
  const [Fx, Fy] = [F * cos(beta), F * sin(beta)];
  const rough = mus > 0 || muk > 0;
  n.tell(`**הכוחות על הגוף:** כובד $mg$, נורמל $N$${F ? ", הכוח $F$" : ""}${rough ? " וחיכוך $f$" : ""}. **צירים:** $x$ ${flat ? "לאורך המשטח, בכיוון הכוח" : "לאורך המישור כלפי מעלה"}, $y$ ניצב למשטח.`);
  if (!flat) n.say("פירוק הכובד", `mg\\sin\\alpha=${amount(W)}\\sin ${of(angle, "°")}${is(Wx, "N")},\\qquad mg\\cos\\alpha${is(Wy, "N")}`);
  if (F && beta) n.say("פירוק הכוח", `F\\cos\\beta${is(Fx, "N")},\\qquad F\\sin\\beta${is(Fy, "N")}`);
  const N = tidy(Wy - Fy, W);
  if (N < 0) throw new Error("הכוח מרים את הגוף מהמשטח: הנורמל יוצא שלילי");
  n.say("אין תנועה בציר $y$", `N${F && beta ? (Fy > 0 ? "+F\\sin\\beta" : "-|F\\sin\\beta|") : ""}=${flat ? "mg" : "mg\\cos\\alpha"}`);
  n.say("הנורמל", `N${is(N, "N")}`);
  const push = tidy(Fx - Wx, W + F);
  const pull = flat ? "F_x" : F ? "F_x-mg\\sin\\alpha" : "-mg\\sin\\alpha";
  let [a, f] = [0, 0];
  const law = (sign: number) => {
    // the friction is −sign·μN
    f = -sign * muk * N;
    if (rough) n.say("חיכוך קינטי, נגד כיוון ההחלקה", `f_k=\\mu_kN=${amount(muk)}\\cdot ${amount(N)}${is(muk * N, "N")}`);
    a = tidy((push + f) / m, g);
    n.say("החוק השני בציר $x$", `${pull}${rough ? (sign > 0 ? "-f_k" : "+f_k") : ""}=ma`);
    n.say("מציבים", `${amount(push)}${rough ? `${sign > 0 ? "-" : "+"}${amount(muk * N)}` : ""}=${amount(m)}a\\ \\Rightarrow\\ a${is(a, "m/s^2")}`);
  };
  let end: string;
  if (state === "rest") {
    if (rough) {
      const most = mus * N;
      n.say("הכוח לאורך המשטח בלי חיכוך", `${pull}${is(push, "N")}`);
      n.say("החיכוך הסטטי המרבי", `f_{s,\\max}=\\mu_sN=${amount(mus)}\\cdot ${amount(N)}${is(most, "N")}`);
      if (Math.abs(push) <= most * (1 + 1e-12)) {
        f = tidy(-push, W);
        n.tell(`$${amount(Math.abs(push))}\\le${amount(most)}$, ולכן הגוף **נשאר במנוחה**.`);
        n.say("החיכוך מאזן את שאר הכוחות", `f_s${is(Math.abs(push), "N")}`);
        end = `הגוף נשאר במנוחה, והחיכוך הסטטי הוא ${say(Math.abs(push), "N")}${push && !flat ? `, ${push < 0 ? "במעלה" : "במורד"} המישור` : ""}`;
      } else {
        n.tell(`$${amount(Math.abs(push))}>${amount(most)}$, ולכן הגוף **מתחיל לנוע** ${flat ? "בכיוון הכוח" : push > 0 ? "במעלה המישור" : "במורד המישור"}.`);
        law(Math.sign(push));
        end = `$a=${of(Math.abs(a), "m/s^2")}$${flat ? "" : push > 0 ? " במעלה המישור" : " במורד המישור"}`;
      }
    } else {
      if (push) law(Math.sign(push));
      end = push ? `$a=${of(Math.abs(a), "m/s^2")}$${flat ? "" : push > 0 ? " במעלה המישור" : " במורד המישור"}` : "הכוחות מאוזנים, והגוף נשאר במנוחה";
    }
  } else {
    n.tell(state === "up" ? `הגוף נע ${flat ? "בכיוון החיובי" : "במעלה המישור"}, ולכן החיכוך בכיוון ההפוך.` : `הגוף נע ${flat ? "בכיוון השלילי" : "במורד המישור"}, ולכן החיכוך בכיוון ההפוך.`);
    law(state === "up" ? 1 : -1);
    const slows = a !== 0 && (a > 0) !== (state === "up");
    end = a === 0 ? "$a=0$, והגוף נע במהירות קבועה" : `$a=${of(a, "m/s^2")}$, והגוף ${slows ? "מאט" : "מאיץ"}`;
    if (slows && rough && !F) n.tell(Math.abs(push) > mus * N ? "אחרי שיעצור הוא יתחיל להחליק במורד, כי $mg\\sin\\alpha>\\mu_sN$. אז כיוון החיכוך מתהפך, והתאוצה אחרת." : "אחרי שיעצור הוא יישאר במנוחה.");
  }
  n.tell(`**תשובה:** ${end}.`);
  // the forces added as vectors, in horizontal and vertical directions
  const [c, s] = [Math.cos(rad(angle)), Math.sin(rad(angle))];
  const X = -N * s + (f + Fx) * c - Fy * s;
  const Y = N * c + (f + Fx) * s + Fy * c - W;
  return {
    question: `גוף שמסתו ${say(m, "kg")} ${{ rest: "מונח במנוחה", up: flat ? "מחליק בכיוון הכוח" : "מחליק במעלה", down: flat ? "מחליק נגד כיוון הכוח" : "מחליק במורד" }[state]}${flat ? " על משטח אופקי" : `${state === "rest" ? " על" : ""} מישור משופע בזווית $${of(angle, "°")}$`}${rough ? `. מקדם החיכוך הסטטי $\\mu_s=${amount(mus)}$ והקינטי $\\mu_k=${amount(muk)}$` : " חלק"}.${F ? ` פועל עליו כוח $F=${of(F, "N")}$${beta ? ` בזווית $${of(Math.abs(beta), "°")}$ ${beta > 0 ? "מעל" : "מתחת ל"}${beta > 0 ? " המשטח" : "משטח"}` : flat ? " אופקי" : " במקביל למישור, כלפי מעלה"}.` : ""} ($g=${of(g, "m/s^2")}$). מצא את הנורמל, את החיכוך ואת התאוצה.`,
    steps: n.steps,
    verified: Math.abs(X - m * a * c) < 1e-6 * (W + F) && Math.abs(Y - m * a * s) < 1e-6 * (W + F),
    a, N, f,
    figure: slopePicture(angle, { N, f, F, beta, W }),
  };
}

/** The plane, the block and the forces on it. The arrows have the right directions; their lengths only hint at the sizes. */
function slopePicture(angle: number, v: { N: number; f: number; F: number; beta: number; W: number }): Skeleton[] {
  const L = 380;
  const u: P = [cos(angle), -sin(angle)];
  const up: P = [-sin(angle), -cos(angle)];
  const at = (x: number, y: number): P => [x * u[0] + y * up[0], x * u[1] + y * up[1]];
  const mid = L / 2;
  const [w, h] = [84, 52];
  const out: Skeleton[] = [];
  if (angle) out.push(polygon([[0, 0], [L * u[0], 0], [L * u[0], L * u[1]]], { color: COLORS.muted }), text(62, -Math.tan(rad(angle / 2)) * 62, "α", { size: 18, color: COLORS.sets[1] }));
  else out.push(line(0, 0, L, 0, { color: COLORS.muted }));
  out.push(polygon([at(mid - w / 2, 0), at(mid + w / 2, 0), at(mid + w / 2, h), at(mid - w / 2, h)], { width: 2 }));
  const most = Math.max(v.W, v.N, v.F, Math.abs(v.f));
  const size = (x: number) => 42 + 78 * (Math.abs(x) / most);
  const force = (from: P, dir: P, value: number, name: string, color: string) => {
    if (!value) return;
    const to: P = [from[0] + dir[0] * size(value), from[1] + dir[1] * size(value)];
    out.push(arrow(from, to, { color, width: 3 }), text(to[0] + dir[0] * 18, to[1] + dir[1] * 18, name, { color, size: 20 }));
  };
  force(at(mid, h / 2), [0, 1], v.W, "mg", COLORS.sets[2]);
  force(at(mid, h), up, v.N, "N", COLORS.sets[0]);
  if (v.f) force(at(v.f > 0 ? mid + w / 2 : mid - w / 2, 6), v.f > 0 ? u : [-u[0], -u[1]], v.f, "f", COLORS.sets[1]);
  if (v.F) {
    const [c, s] = [cos(v.beta), sin(v.beta)];
    force(at(mid + w / 2, h / 2 + 10), [c * u[0] + s * up[0], c * u[1] + s * up[1]], v.F, "F", "#6741d9");
  }
  return out;
}

export interface Pulley { m1: number; m2: number; angle: number; mus: number; muk: number; g: number; d: number | null }
/** m₁ on a plane, tied over a pulley to m₂ that hangs. At 90° both hang. */
export function pulley({ m1, m2, angle, mus, muk, g, d }: Pulley): Answer & { a: number; T: number } {
  if (angle < 0 || angle > 90) throw new Error("זווית המישור צריכה להיות בין 0 ל-90 מעלות");
  if (muk > mus) throw new Error("מקדם החיכוך הקינטי לא יכול להיות גדול מהסטטי");
  const n = new Notes();
  const hang = angle === 90;
  const [N, x1, W2] = [m1 * g * cos(angle), m1 * g * sin(angle), m2 * g];
  const rough = !hang && mus > 0;
  const push = tidy(W2 - x1, W2 + x1);
  const side = hang ? "m_1g" : angle ? "m_1g\\sin\\alpha" : "";
  n.tell("**החוט** לא מתארך וחסר מסה, והגלגלת חסרת מסה וחיכוך: לשני הגופים אותו גודל של תאוצה, והמתיחות $T$ שווה בשני הקצוות.");
  if (!hang) n.say("הנורמל על $m_1$", `N=m_1g${angle ? "\\cos\\alpha" : ""}${is(N, "N")}`);
  n.say("הכוח שמושך את המערכת", `m_2g${side ? `-${side}` : ""}${is(push, "N")}`);
  let [a, T] = [0, W2];
  if (rough) {
    const most = mus * N;
    n.say("החיכוך הסטטי המרבי", `f_{s,\\max}=\\mu_sN${is(most, "N")}`);
    if (Math.abs(push) <= most * (1 + 1e-12)) {
      n.tell(`$${amount(Math.abs(push))}\\le${amount(most)}$, ולכן המערכת **נשארת במנוחה**.`);
      n.say("שיווי משקל של $m_2$", `T=m_2g${is(T, "N")}`);
      n.say("והחיכוך על $m_1$", `f_s${is(Math.abs(push), "N")}`);
      n.tell(`**תשובה:** $a=0$, $T=${of(T, "N")}$.`);
    }
  } else if (!push) n.tell("הכוחות מאוזנים, ולכן $a=0$ ו-$T=m_2g$.");
  const moves = Math.abs(push) > (rough ? mus * N * (1 + 1e-12) : 0);
  const s = Math.sign(push);
  if (moves) {
    n.tell(s > 0 ? "$m_2$ **יורד**. בוחרים כיוון חיובי בכיוון התנועה, לכל גוף." : `$m_2$ **עולה**, ו-$m_1$ ${hang ? "יורד" : "מחליק במורד"}. בוחרים כיוון חיובי בכיוון התנועה, לכל גוף.`);
    const f = rough ? muk * N : 0;
    if (rough) n.say("חיכוך קינטי", `f_k=\\mu_kN${is(f, "N")}`);
    const fk = rough ? "-f_k" : "";
    n.say("החוק השני ל-$m_1$", s > 0 ? `T${side ? `-${side}` : ""}${fk}=m_1a` : `${side}-T${fk}=m_1a`);
    n.say("החוק השני ל-$m_2$", s > 0 ? "m_2g-T=m_2a" : "T-m_2g=m_2a");
    a = (Math.abs(push) - f) / (m1 + m2);
    n.say("מחברים את המשוואות, והמתיחות מצטמצמת", `${amount(Math.abs(push))}${f ? `-${amount(f)}` : ""}=${amount(m1 + m2)}a\\ \\Rightarrow\\ a${is(a, "m/s^2")}`);
    T = m2 * (g - s * a);
    n.say("המתיחות", `T=m_2(g${s > 0 ? "-" : "+"}a)=${amount(m2)}(${amount(g)}${s > 0 ? "-" : "+"}${amount(a)})${is(T, "N")}`);
    if (d !== null) {
      if (d <= 0) throw new Error("המרחק צריך להיות חיובי");
      n.say(`המהירות אחרי ${say(d, "m")} ממנוחה`, `v=\\sqrt{2ad}=\\sqrt{2\\cdot ${amount(a)}\\cdot ${amount(d)}}${is(Math.sqrt(2 * a * d), "m/s")}`);
      n.say("והזמן", `t=\\sqrt{\\frac{2d}{a}}${is(Math.sqrt((2 * d) / a), "s")}`);
    }
    n.tell(`**תשובה:** $a=${of(a, "m/s^2")}$, $T=${of(T, "N")}$.`);
    const own = s > 0 ? T - x1 - f : x1 - T - f;
    return { question: story(), steps: n.steps, verified: same(own, m1 * a, W2) && T > 0, a, T, figure: pulleyPicture(angle), open: true };
  }
  return { question: story(), steps: n.steps, verified: same(T, W2), a, T, figure: pulleyPicture(angle), open: true };
  function story() {
    return `${hang ? `שתי מסות, $m_1=${of(m1, "kg")}$ ו-$m_2=${of(m2, "kg")}$, תלויות בשני צדי גלגלת.` : `גוף $m_1=${of(m1, "kg")}$ מונח על ${angle ? `מישור משופע בזווית $${of(angle, "°")}$` : "שולחן אופקי"}, וקשור בחוט שעובר על גלגלת לגוף $m_2=${of(m2, "kg")}$ שתלוי באוויר. ${rough ? `מקדמי החיכוך: $\\mu_s=${amount(mus)}$, $\\mu_k=${amount(muk)}$.` : "אין חיכוך."}`} המערכת משוחררת ממנוחה ($g=${of(g, "m/s^2")}$). מצא את התאוצה ואת המתיחות${d !== null ? `, ואת המהירות אחרי ${say(d, "m")}` : ""}.`;
  }
}
function pulleyPicture(angle: number): Skeleton[] {
  const box = (c: P, u: P, w: number, h: number, name: string): Skeleton[] => {
    const v: P = [u[1], -u[0]];
    const p = (x: number, y: number): P => [c[0] + x * u[0] + y * v[0], c[1] + x * u[1] + y * v[1]];
    return [polygon([p(-w / 2, 0), p(w / 2, 0), p(w / 2, h), p(-w / 2, h)]), text(...p(0, h / 2), name, { size: 18 })];
  };
  if (angle === 90) return [circle(0, 0, 30), line(0, 0, 0, -56), line(-50, -56, 50, -56, { width: 3 }), line(-30, 0, -30, 100), line(30, 0, 30, 150), ...box([-30, 146], [1, 0], 56, 46, "m₁"), ...box([30, 196], [1, 0], 56, 46, "m₂")];
  const u: P = [cos(angle), -sin(angle)];
  const v: P = [u[1], -u[0]];
  const L = 300;
  const end: P = [L * u[0], L * u[1]];
  // the pulley touches the string that runs along the plane, 23 above it
  const c: P = [end[0] + 16 * u[0] + 5 * v[0], end[1] + 16 * u[1] + 5 * v[1]];
  const top: P = [c[0] + 18 * v[0], c[1] + 18 * v[1]];
  const from: P = [120 * u[0] + 23 * v[0], 120 * u[1] + 23 * v[1]];
  const drop: P = [c[0] + 18, c[1] + 110];
  return [
    ...(angle ? [polygon([[0, 0], [end[0], 0], end], { color: COLORS.muted }), text(58, -Math.tan(rad(angle / 2)) * 58, "α", { size: 18, color: COLORS.sets[1] })] : [line(0, 0, L, 0, { color: COLORS.muted }), line(L, 0, L, 150, { color: COLORS.muted })]),
    ...box([90 * u[0], 90 * u[1]], u, 60, 46, "m₁"),
    line(...from, ...top), circle(...c, 18), line(c[0] + 18, c[1], ...drop), ...box([drop[0], drop[1] + 46], [1, 0], 56, 46, "m₂"),
  ];
}

/** Two blocks tied together and pulled over a floor. */
export function train(m1: number, m2: number, F: number, muk: number, g: number): Answer & { a: number; T: number } {
  const n = new Notes();
  const f = muk * (m1 + m2) * g;
  if (F < f) throw new Error("הכוח קטן מהחיכוך הקינטי, ולכן הגופים לא מאיצים. מגדילים את F או מקטינים את μ");
  if (muk) n.say("החיכוך הכולל", `f_k=\\mu_k(m_1+m_2)g=${amount(muk)}\\cdot ${amount(m1 + m2)}\\cdot ${amount(g)}${is(f, "N")}`);
  const a = (F - f) / (m1 + m2);
  n.say("החוק השני לשני הגופים יחד", `F${muk ? "-f_k" : ""}=(m_1+m_2)a`);
  n.say("התאוצה", `a=\\frac{${amount(F)}${muk ? `-${amount(f)}` : ""}}{${amount(m1 + m2)}}${is(a, "m/s^2")}`);
  const T = m1 * a + muk * m1 * g;
  n.say("החוק השני לגוף האחורי בלבד", `T${muk ? "-\\mu_km_1g" : ""}=m_1a`);
  n.say("המתיחות", `T=${amount(m1)}\\cdot ${amount(a)}${muk ? `+${amount(muk * m1 * g)}` : ""}${is(T, "N")}`);
  return { question: `שני גופים קשורים בחוט על משטח אופקי: $m_1=${of(m1, "kg")}$ מאחור ו-$m_2=${of(m2, "kg")}$ מלפנים. כוח אופקי $F=${of(F, "N")}$ מושך את $m_2$${muk ? `, ומקדם החיכוך הקינטי הוא $${amount(muk)}$ ($g=${of(g, "m/s^2")}$)` : ", ואין חיכוך"}. מצא את התאוצה ואת המתיחות בחוט.`, steps: n.steps, verified: same(F - T - muk * m2 * g, m2 * a, F), a, T };
}

export function elevator(m: number, a: number, g: number): Answer & { N: number } {
  const n = new Notes();
  const N = m * (g + a);
  n.tell("**כיוון חיובי כלפי מעלה.** על האדם פועלים כוח הכובד והנורמל של המאזניים.");
  n.say("החוק השני", "N-mg=ma");
  n.say("הוראת המאזניים", `N=m(g+a)=${amount(m)}(${amount(g)}${a < 0 ? "-" : "+"}${amount(Math.abs(a))})${is(tidy(N, m * g), "N")}`);
  if (a < -g) throw new Error("התאוצה כלפי מטה גדולה מ-g, ולכן האדם מתנתק מהמאזניים");
  n.tell(a === -g ? "הנורמל אפס: חוסר משקל, כמו בנפילה חופשית." : a > 0 ? "הנורמל גדול מ-$mg$: מרגישים כבדים יותר." : a < 0 ? "הנורמל קטן מ-$mg$: מרגישים קלים יותר." : "בלי תאוצה הנורמל שווה ל-$mg$, גם כשהמעלית נעה.");
  return { question: `אדם שמסתו ${say(m, "kg")} עומד על מאזניים במעלית שתאוצתה $${of(a, "m/s^2")}$ (חיובי הוא כלפי מעלה, $g=${of(g, "m/s^2")}$). מה מראות המאזניים?`, steps: n.steps, verified: same(N - m * g, m * a, m * g), N };
}

/** A small body on a string, or on the inside of a loop, in a vertical circle. */
export function loop(m: number, R: number, v0: number, g: number, kind: "string" | "track"): Answer & { full: boolean; top: number | null } {
  const n = new Notes();
  const [F, name] = kind === "string" ? ["T", "המתיחות"] : ["N", "הנורמל"];
  const low = m * g + (m * v0 ** 2) / R;
  n.say(`בתחתית ${name} כלפי מעלה והכובד כלפי מטה`, `${F}-mg=\\frac{mv^2}{r}`);
  n.say(`${name} בתחתית`, `${F}=mg+\\frac{mv^2}{r}=${amount(m * g)}+\\frac{${amount(m)}\\cdot ${sq(v0)}}{${amount(R)}}${is(low, "N")}`);
  n.say("המהירות המינימלית בראש, כשהכובד לבדו מספיק", `mg=\\frac{mv^2}{r}\\ \\Rightarrow\\ v_{\\min}=\\sqrt{gr}${is(Math.sqrt(g * R), "m/s")}`);
  n.say("ולפי שימור אנרגיה, בתחתית צריך", `v\\ge\\sqrt{5gr}${is(Math.sqrt(5 * g * R), "m/s")}`);
  const left = v0 ** 2 - 4 * g * R;
  const full = v0 ** 2 >= 5 * g * R * (1 - 1e-9);
  let top: number | null = null;
  let verified = true;
  if (full) {
    n.tell(`$${amount(v0)}\\ge${amount(Math.sqrt(5 * g * R))}$, ולכן הגוף **משלים סיבוב**.`);
    n.say("שימור אנרגיה מהתחתית לראש", "\\tfrac12mv^2=\\tfrac12mv_t^2+mg\\cdot 2r");
    top = Math.sqrt(left);
    n.say("המהירות בראש", `v_t=\\sqrt{v^2-4gr}=\\sqrt{${sq(v0)}-${amount(4 * g * R)}}${is(top, "m/s")}`);
    const high = tidy((m * left) / R - m * g, m * g);
    n.say(`${name} בראש, יחד עם הכובד לעבר המרכז`, `${F}=\\frac{mv_t^2}{r}-mg${is(high, "N")}`);
    // the two forces always differ by 6mg
    verified = same(low - high, 6 * m * g);
  } else if (v0 ** 2 <= 2 * g * R) {
    const h = v0 ** 2 / (2 * g);
    n.tell("הגוף לא מגיע לגובה המרכז, ולכן הוא עוצר ומתנדנד בחזרה.");
    n.say("הגובה המרבי", `h=\\frac{v^2}{2g}${is(h, "m")}`);
    n.say("הזווית המרבית מהאנך", `\\cos\\theta=1-\\frac hr\\ \\Rightarrow\\ \\theta${is(deg(Math.acos(1 - h / R)), "°")}`);
  } else {
    const c = (2 * g * R - v0 ** 2) / (3 * g * R);
    const h = R * (1 - c);
    n.tell(`הגוף עובר את גובה המרכז אבל לא מגיע לראש. הוא **${kind === "string" ? "עוזב את המסלול המעגלי, כשהחוט מתרפה" : "ניתק מהמסילה"}** כש-$${F}=0$.`);
    n.say("בזווית $\\theta$ מהאנך התחתון", `${F}=\\frac{mv_\\theta^2}{r}+mg\\cos\\theta,\\qquad v_\\theta^2=v^2-2gr(1-\\cos\\theta)`);
    n.say(`מציבים $${F}=0$`, `\\cos\\theta=\\frac{2gr-v^2}{3gr}\\ \\Rightarrow\\ \\theta${is(deg(Math.acos(c)), "°")}`);
    n.say("גובה הניתוק מעל התחתית", `h=r(1-\\cos\\theta)${is(h, "m")}`);
    verified = Math.abs((v0 ** 2 - 2 * g * h) / R + g * c) < 1e-6 * g;
  }
  return { question: `${kind === "string" ? `גוף שמסתו ${say(m, "kg")} קשור לחוט באורך ${say(R, "m")} ומסתובב במעגל אנכי` : `גוף שמסתו ${say(m, "kg")} מחליק בלי חיכוך בצד הפנימי של לולאה אנכית שרדיוסה ${say(R, "m")}`}. בתחתית מהירותו ${say(v0, "m/s")} ($g=${of(g, "m/s^2")}$). מצא את ${name} בתחתית, ובדוק אם הוא משלים סיבוב.`, steps: n.steps, verified, full, top };
}

export function cone(L: number, theta: number, m: number, g: number): Answer & { period: number } {
  if (theta <= 0 || theta >= 90) throw new Error("הזווית צריכה להיות בין 0 ל-90 מעלות");
  const n = new Notes();
  const R = L * sin(theta);
  const T = (m * g) / cos(theta);
  n.say("הגוף לא נע בציר האנכי", `T\\cos\\theta=mg\\ \\Rightarrow\\ T=\\frac{mg}{\\cos\\theta}${is(T, "N")}`);
  n.say("רדיוס המעגל", `r=L\\sin\\theta=${amount(L)}\\sin ${of(theta, "°")}${is(R, "m")}`);
  n.say("הרכיב האופקי מכוון למרכז", "T\\sin\\theta=\\frac{mv^2}{r}");
  n.say("מחלקים את המשוואות", "\\tan\\theta=\\frac{v^2}{rg}");
  const v = Math.sqrt(R * g * Math.tan(rad(theta)));
  n.say("המהירות", `v=\\sqrt{rg\\tan\\theta}${is(v, "m/s")}`);
  const period = (2 * Math.PI * R) / v;
  n.say("זמן המחזור", `T_0=\\frac{2\\pi r}{v}${is(period, "s")}`);
  return { question: `גוף שמסתו ${say(m, "kg")} קשור לחוט באורך ${say(L, "m")} ונע במעגל אופקי, כשהחוט יוצר זווית $${of(theta, "°")}$ עם האנך ($g=${of(g, "m/s^2")}$). מצא את המתיחות, את המהירות ואת זמן המחזור.`, steps: n.steps, verified: same(period, 2 * Math.PI * Math.sqrt((L * cos(theta)) / g)), period };
}

export function curve(R: number, mu: number, v: number, m: number, g: number): Answer & { max: number } {
  const n = new Notes();
  const need = (m * v * v) / R;
  n.say("הכוח שדרוש כדי להישאר במעגל", `\\frac{mv^2}{r}=\\frac{${amount(m)}\\cdot ${sq(v)}}{${amount(R)}}${is(need, "N")}`);
  n.tell("הכוח היחיד לעבר המרכז הוא החיכוך **הסטטי** בין הצמיגים לכביש.");
  n.say("החיכוך הסטטי המרבי", `\\mu_sN=\\mu_smg${is(mu * m * g, "N")}`);
  const max = Math.sqrt(mu * g * R);
  n.say("המהירות המרבית, והיא לא תלויה במסה", `\\mu_smg=\\frac{mv^2}{r}\\ \\Rightarrow\\ v_{\\max}=\\sqrt{\\mu_sgr}${is(max, "m/s")}`);
  n.tell(v <= max * (1 + 1e-9) ? `**תשובה:** $${amount(v)}\\le${amount(max)}$, ולכן המכונית נשארת במסלול. החיכוך בפועל הוא ${say(need, "N")}.` : `**תשובה:** $${amount(v)}>${amount(max)}$, ולכן המכונית מחליקה החוצה.`);
  n.say("הטיית כביש שמתאימה למהירות הזאת בלי חיכוך", `\\tan\\theta=\\frac{v^2}{rg}\\ \\Rightarrow\\ \\theta${is(deg(Math.atan(v ** 2 / (R * g))), "°")}`);
  return { question: `מכונית שמסתה ${say(m, "kg")} נוסעת במהירות ${say(v, "m/s")} בסיבוב אופקי שרדיוסו ${say(R, "m")}. מקדם החיכוך הסטטי $${amount(mu)}$ ($g=${of(g, "m/s^2")}$). האם היא נשארת במסלול, ומה המהירות המרבית?`, steps: n.steps, verified: same((m * max ** 2) / R, mu * m * g), max };
}

const MU = [{ key: "mus", label: "μ סטטי", start: "0.4" }, { key: "muk", label: "μ קינטי", start: "0.3" }];
export const FORCES: Subject[] = [
  {
    id: "forces", title: "כוחות וחוקי ניוטון",
    tasks: [
      {
        id: "block", title: "גוף על משטח או מישור", hint: "זווית מישור 0 היא משטח אופקי. הזווית של F נמדדת מהמשטח: חיובית כשהכוח מושך כלפי חוץ, ושלילית כשהוא לוחץ.",
        fields: [{ key: "m", label: "מסה (ק״ג)", start: "5" }, { key: "angle", label: "זווית המישור", start: "30" }, ...MU, { key: "F", label: "כוח F (ניוטון)", start: "0" }, { key: "beta", label: "זווית F", start: "0" }, { key: "state", label: "הגוף", start: "rest", options: [["rest", "במנוחה"], ["up", "נע במעלה, או עם F"], ["down", "נע במורד, או נגד F"]] }, G_FIELD],
        examples: [
          ["מחליק במורד?", { angle: "30", mus: "0.4", muk: "0.3", F: "0", beta: "0", state: "rest" }],
          ["נשאר במנוחה", { angle: "20", mus: "0.5", muk: "0.4", F: "0", beta: "0", state: "rest" }],
          ["נזרק במעלה", { angle: "30", mus: "0.4", muk: "0.3", F: "0", beta: "0", state: "up" }],
          ["נמשך בזווית", { angle: "0", mus: "0.4", muk: "0.3", F: "30", beta: "37", state: "rest" }],
          ["נדחף במעלה", { angle: "25", mus: "0.3", muk: "0.2", F: "50", beta: "0", state: "rest" }],
        ],
        solve: (g) => block({ m: g.positive("m"), angle: g.num("angle"), mus: g.least("mus"), muk: g.least("muk"), F: g.least("F"), beta: g.num("beta"), g: g.positive("g"), state: g.text("state") as Slope["state"] }),
      },
      {
        id: "pulley", title: "שני גופים וגלגלת", hint: "זווית 0 היא שולחן אופקי, ו-90 היא שתי מסות תלויות.",
        fields: [{ key: "m1", label: "m₁ (ק״ג)", start: "4" }, { key: "m2", label: "m₂ תלוי (ק״ג)", start: "3" }, { key: "angle", label: "זווית המישור", start: "0" }, { key: "mus", label: "μ סטטי", start: "0.3" }, { key: "muk", label: "μ קינטי", start: "0.2" }, G_FIELD, { key: "d", label: "מהירות אחרי (מ׳)", start: "", optional: true }],
        examples: [
          ["שולחן", { m1: "4", m2: "3", angle: "0", mus: "0.3", muk: "0.2" }],
          ["מישור משופע", { m1: "6", m2: "5", angle: "30", mus: "0.25", muk: "0.2" }],
          ["שתי מסות תלויות", { m1: "2", m2: "3", angle: "90", mus: "0", muk: "0" }],
          ["נשאר במנוחה", { m1: "8", m2: "2", angle: "0", mus: "0.4", muk: "0.3" }],
        ],
        solve: (g) => pulley({ m1: g.positive("m1"), m2: g.positive("m2"), angle: g.num("angle"), mus: g.least("mus"), muk: g.least("muk"), g: g.positive("g"), d: g.maybe("d") }),
      },
      {
        id: "train", title: "שני גופים בחוט",
        fields: [{ key: "m1", label: "m₁ מאחור (ק״ג)", start: "2" }, { key: "m2", label: "m₂ מלפנים (ק״ג)", start: "3" }, { key: "F", label: "F (ניוטון)", start: "25" }, { key: "muk", label: "μ קינטי", start: "0.2" }, G_FIELD],
        examples: [["עם חיכוך", { muk: "0.2" }], ["בלי חיכוך", { muk: "0" }]],
        solve: (g) => train(g.positive("m1"), g.positive("m2"), g.positive("F"), g.least("muk"), g.positive("g")),
      },
      {
        id: "elevator", title: "מעלית",
        fields: [{ key: "m", label: "מסה (ק״ג)", start: "60" }, { key: "a", label: "תאוצה (מ׳/ש²)", start: "2" }, G_FIELD],
        examples: [["מאיצה למעלה", { a: "2" }], ["מאטה בעלייה", { a: "-2" }], ["הכבל נקרע", { a: "-10" }]],
        solve: (g) => elevator(g.positive("m"), g.num("a"), g.positive("g")),
      },
    ],
  },
  {
    id: "circular", title: "תנועה מעגלית",
    tasks: [
      {
        id: "loop", title: "מעגל אנכי",
        fields: [{ key: "kind", label: "הגוף", start: "string", options: [["string", "קשור לחוט"], ["track", "בתוך לולאה"]] }, { key: "m", label: "מסה (ק״ג)", start: "0.5" }, { key: "R", label: "רדיוס (מ׳)", start: "0.8" }, { key: "v", label: "מהירות בתחתית", start: "7" }, G_FIELD],
        examples: [["משלים סיבוב", { v: "7" }], ["ניתק בדרך", { v: "5" }], ["מתנדנד", { v: "3" }]],
        solve: (g) => loop(g.positive("m"), g.positive("R"), g.positive("v"), g.positive("g"), g.text("kind") as "string"),
      },
      {
        id: "cone", title: "מטוטלת קונית",
        fields: [{ key: "m", label: "מסה (ק״ג)", start: "0.2" }, { key: "L", label: "אורך החוט (מ׳)", start: "1" }, { key: "theta", label: "זווית מהאנך", start: "37" }, G_FIELD],
        examples: [],
        solve: (g) => cone(g.positive("L"), g.num("theta"), g.positive("m"), g.positive("g")),
      },
      {
        id: "curve", title: "מכונית בסיבוב",
        fields: [{ key: "m", label: "מסה (ק״ג)", start: "1200" }, { key: "R", label: "רדיוס (מ׳)", start: "50" }, { key: "mu", label: "μ סטטי", start: "0.8" }, { key: "v", label: "מהירות (מ׳/ש)", start: "15" }, G_FIELD],
        examples: [["נשארת", { v: "15", mu: "0.8" }], ["כביש רטוב", { v: "15", mu: "0.3" }]],
        solve: (g) => curve(g.positive("R"), g.positive("mu"), g.positive("v"), g.positive("m"), g.positive("g")),
      },
    ],
  },
];
