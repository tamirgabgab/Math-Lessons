import { arrow, polygon, polyline, seg, type P } from "../draw/figures";
import { axesBox } from "../physics/draw";
import { amount, cos, deg, is, isPre, of, pre, readSi, same, say, sayPre, sin, sq, tidy, unit, type Answer } from "../physics/core";
import { circle, COLORS, dot, line, rect, text, type Skeleton } from "../probability/shapes";
import { Notes } from "../steps/common";

/** Fields of charges and currents, particles in them, and induction. */
export const K = 9e9;
export const E0 = 8.85e-12;
export const MU0 = 4e-7 * Math.PI;

export interface Source { q: number; x: number; y: number }
/** "2u, 0, 0; -3u, 0.4, 0". */
export function readSources(raw: string, what: string): Source[] {
  const list = raw.split(/[;\n]/).map((s) => s.trim()).filter(Boolean).map((row) => {
    const v = row.replace(/[()]/g, "").split(",").map((s) => readSi(s));
    if (v.length !== 3 || v.some((x) => x === null)) throw new Error(`לא הצלחתי לקרוא את "${row}". כותבים ${what}, x, y, ובין השורות נקודה-פסיק`);
    if (!v[0]) throw new Error(`${what} לא יכול להיות אפס`);
    return { q: v[0]!, x: v[1]!, y: v[2]! };
  });
  if (!list.length || list.length > 6) throw new Error("צריך בין מקור אחד לשישה");
  return list;
}
export function readPoint(raw: string): P {
  const v = raw.replace(/[()]/g, "").split(",").map((s) => readSi(s));
  if (v.length !== 2 || v.some((x) => x === null)) throw new Error(`לא הצלחתי לקרוא את הנקודה "${raw}". כותבים x, y`);
  return [v[0]!, v[1]!];
}
const where = (p: { x: number; y: number }) => `\\left(${amount(p.x)},\\,${amount(p.y)}\\right)`;
/** The angle of a vector from the x axis. */
const direction = (x: number, y: number) => tidy(deg(Math.atan2(y, x)), 180);

/** The field and the potential of point charges, and the force on a charge that is put there. */
export function pointCharges(list: Source[], at: P, test: number | null): Answer & { E: P; V: number } {
  const n = new Notes();
  const [px, py] = at;
  if (list.some((s) => Math.hypot(px - s.x, py - s.y) < 1e-15)) throw new Error("הנקודה נמצאת על אחד המטענים. כדי למצוא את הכוח על מטען, משמיטים אותו מהרשימה וכותבים אותו כמטען בוחן");
  n.tell("**עקרון הסופרפוזיציה:** מחשבים את השדה של כל מטען לבדו, ומחברים כווקטורים. השדה מכוון החוצה ממטען חיובי ופנימה אל מטען שלילי.");
  const parts = list.map((s, i) => {
    const [dx, dy] = [px - s.x, py - s.y];
    const r = Math.hypot(dx, dy);
    const E = (K * Math.abs(s.q)) / (r * r);
    const [ex, ey] = [((K * s.q) / r ** 3) * dx, ((K * s.q) / r ** 3) * dy];
    n.say(`המטען $q_${i + 1}=${pre(s.q, "C")}$: המרחק`, dx && dy ? `r_${i + 1}=\\sqrt{${sq(dx)}+${sq(dy)}}${is(r, "m")}` : `r_${i + 1}=${of(r, "m")}`);
    n.say("גודל השדה", `E_${i + 1}=\\frac{k|q_${i + 1}|}{r_${i + 1}^2}=\\frac{9\\cdot 10^{9}\\cdot ${amount(Math.abs(s.q))}}{${sq(r)}}${is(E, "N/C")}`);
    n.say("הרכיבים", `E_{${i + 1}x}${is(tidy(ex, E), "N/C")},\\qquad E_{${i + 1}y}${is(tidy(ey, E), "N/C")}`);
    return { ex, ey, E, V: (K * s.q) / r, r };
  });
  const size = parts.reduce((s, p) => s + p.E, 0);
  const E: P = [tidy(parts.reduce((s, p) => s + p.ex, 0), size), tidy(parts.reduce((s, p) => s + p.ey, 0), size)];
  const total = Math.hypot(...E);
  if (list.length > 1) n.say("הסכום", `E_x${is(E[0], "N/C")},\\qquad E_y${is(E[1], "N/C")}`);
  n.say("השדה השקול", `E=\\sqrt{E_x^2+E_y^2}${is(total, "N/C")}${total ? `,\\qquad\\theta${is(direction(...E))}^{\\circ}` : ""}`);
  const vs = parts.reduce((s, p) => s + Math.abs(p.V), 0);
  const V = tidy(parts.reduce((s, p) => s + p.V, 0), vs);
  n.say("הפוטנציאל: מחברים מספרים, עם הסימן", `V=\\sum\\frac{kq_i}{r_i}=${parts.map((p, i) => (i && p.V >= 0 ? `+${amount(p.V)}` : amount(p.V))).join("")}${list.length > 1 ? is(V, "V") : unit("V")}`);
  if (test) {
    n.say(`הכוח על מטען של ${sayPre(test, "C")} בנקודה`, `F=|q|E=${amount(Math.abs(test))}\\cdot ${amount(total)}${is(Math.abs(test) * total, "N")}`);
    if (total) n.tell(test > 0 ? "המטען חיובי, ולכן הכוח בכיוון השדה." : "המטען שלילי, ולכן הכוח **מנוגד** לכיוון השדה.");
    n.say("האנרגיה הפוטנציאלית שלו", `U=qV${is(test * V, "J")}`);
  }
  // the field again, as minus the slope of the potential
  const pot = (x: number, y: number) => list.reduce((s, c) => s + (K * c.q) / Math.hypot(x - c.x, y - c.y), 0);
  const h = Math.min(...parts.map((p) => p.r)) * 1e-4;
  const slope: P = [-(pot(px + h, py) - pot(px - h, py)) / (2 * h), -(pot(px, py + h) - pot(px, py - h)) / (2 * h)];
  return {
    question: `${list.length > 1 ? "המטענים הנקודתיים" : "המטען הנקודתי"} ${list.map((s, i) => `$q_${i + 1}=${pre(s.q, "C")}$ בנקודה $${where(s)}$`).join(", ")} קבועים במקומם (המרחקים במטרים). מצא את השדה החשמלי ואת הפוטנציאל בנקודה $P${where({ x: px, y: py })}$${test ? `, ואת הכוח על מטען של ${sayPre(test, "C")} שמונח בה` : ""}.`,
    steps: n.steps, verified: Math.hypot(slope[0] - E[0], slope[1] - E[1]) < 1e-5 * size, E, V,
    open: false, figure: chargePicture(list, at, parts.map((p): P => [p.ex, p.ey]), E),
    sim: { id: "charges", state: spots(list) },
  };
}
/** The simulation shows at most four charges on a board of its own size. */
function spots(list: Source[]) {
  const max = Math.max(...list.map((s) => Math.abs(s.q)));
  const xs = list.map((s) => s.x);
  const ys = list.map((s) => s.y);
  const [cx, cy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1e-9);
  const k = list.length > 1 ? 4 / span : 1;
  return { charges: list.slice(0, 4).map((s) => `${Number(((3 * s.q) / max).toFixed(2))},${Number(((s.x - cx) * k).toFixed(2))},${Number(((s.y - cy) * k).toFixed(2))}`).join(";") };
}
/** The points at their true places, and the fields as arrows whose lengths show the order of the sizes. */
function chargePicture(list: Source[], at: P, fields: P[], total: P): Skeleton[] {
  const xs = [...list.map((s) => s.x), at[0]];
  const ys = [...list.map((s) => s.y), at[1]];
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
  const k = 300 / span;
  const p = (x: number, y: number): P => [(x - Math.min(...xs)) * k, (Math.max(...ys) - y) * k];
  const out: Skeleton[] = [];
  const o = p(...at);
  list.forEach((s, i) => {
    const c = p(s.x, s.y);
    const color = s.q > 0 ? COLORS.sets[1] : COLORS.sets[0];
    out.push(line(c[0], c[1], o[0], o[1], { color: "#ced4da", dashed: true }), circle(c[0], c[1], 15, { stroke: color }), text(c[0], c[1], s.q > 0 ? "+" : "−", { size: 22, color }), text(c[0], c[1] + 28, `q${"₁₂₃₄₅₆"[i]}`, { size: 18, color }));
  });
  const most = Math.max(...fields.map((f) => Math.hypot(...f)), Math.hypot(...total)) || 1;
  const vector = (f: P, color: string, width: number, name: string) => {
    const m = Math.hypot(...f);
    if (m < 1e-9 * most) return;
    const L = 34 + 76 * (m / most);
    const tip: P = [o[0] + (f[0] / m) * L, o[1] - (f[1] / m) * L];
    out.push(arrow(o, tip, { color, width }), text(tip[0] + (f[0] / m) * 16, tip[1] - (f[1] / m) * 16, name, { size: 18, color }));
  };
  if (fields.length > 1) fields.forEach((f, i) => vector(f, COLORS.sets[2], 2, `E${"₁₂₃₄₅₆"[i]}`));
  vector(total, "#6741d9", 4, "E");
  out.push(dot(o[0], o[1], 5), text(o[0] - 14, o[1] + 16, "P", { size: 18 }));
  return out;
}

const square = (r: string) => (r.length > 1 ? `\\left(${r}\\right)^2` : `${r}^2`);
/** The point on the line of two charges where there is no field. */
export function zeroField(q1: number, q2: number, d: number): Answer & { x: number } {
  if (!q1 || !q2) throw new Error("המטענים לא יכולים להיות אפס");
  const [a, b] = [Math.sqrt(Math.abs(q1)), Math.sqrt(Math.abs(q2))];
  const n = new Notes();
  const alike = q1 * q2 > 0;
  if (!alike && same(a, b)) throw new Error("למטענים שווים בגודל ומנוגדים בסימן אין נקודה כזאת: השדות לא מתאפסים בשום מקום על הישר");
  n.tell(alike ? "**המטענים שווי סימן.** ביניהם השדות מנוגדים, ולכן הנקודה נמצאת **בין** המטענים. מחוץ לקטע השדות באותו כיוון." : `**המטענים שוני סימן.** ביניהם השדות באותו כיוון, ולכן הנקודה מחוץ לקטע, בצד של המטען **הקטן** בגודלו, $q_${a < b ? 1 : 2}$.`);
  n.tell("נסמן ב-$x$ את מקום הנקודה, כש-$q_1$ בראשית ו-$q_2$ ב-$x=d$.");
  // |x| / |x − d| = a/b
  const x = alike ? (a * d) / (a + b) : (a * d) / (a - b);
  const [r1, r2] = alike ? ["x", `${amount(d)}-x`] : x > d ? ["x", `x-${amount(d)}`] : ["-x", `${amount(d)}-x`];
  n.say("גודל השדות שווה", `\\frac{k|q_1|}{${square(r1)}}=\\frac{k|q_2|}{${square(r2)}}`);
  n.say("הוצאת שורש, כשהמרחקים חיוביים", `\\frac{${r2}}{${r1}}=\\sqrt{\\frac{|q_2|}{|q_1|}}${is(b / a)}`);
  n.say("ומכאן", `x${is(x, "m")}`);
  const V = (K * q1) / Math.abs(x) + (K * q2) / Math.abs(x - d);
  n.say("הפוטנציאל בנקודה לא חייב להתאפס", `V=\\frac{kq_1}{r_1}+\\frac{kq_2}{r_2}${is(V, "V")}`);
  const field = (K * q1 * Math.sign(x)) / x ** 2 + (K * q2 * Math.sign(x - d)) / (x - d) ** 2;
  return {
    question: `המטענים $q_1=${pre(q1, "C")}$ ו-$q_2=${pre(q2, "C")}$ נמצאים במרחק ${say(d, "m")} זה מזה. מצא את הנקודה על הישר שעובר דרכם שבה השדה החשמלי מתאפס.`,
    steps: n.steps, verified: Math.abs(field) < 1e-7 * ((K * Math.abs(q1)) / x ** 2), x,
  };
}

export type Shape = "shell" | "ball" | "wire" | "sheet";
/** Gauss's law for the four shapes with enough symmetry. */
export function gaussLaw(shape: Shape, q: number, R: number, r: number): Answer & { E: number } {
  const n = new Notes();
  let E: number;
  const eps = "\\varepsilon_0";
  const flux = "\\oint\\vec E\\cdot d\\vec A=\\frac{q_{in}}{\\varepsilon_0}";
  if (shape === "wire") {
    n.tell("**הסימטריה:** השדה רדיאלי, ותלוי רק במרחק מהתיל. המשטח: גליל שצירו על התיל, רדיוסו $r$ ואורכו $L$. דרך הבסיסים אין שטף.");
    n.say("חוק גאוס", `${flux}\\ \\Rightarrow\\ E\\cdot 2\\pi rL=\\frac{\\lambda L}{${eps}}`);
    E = q / (2 * Math.PI * E0 * r);
    n.say("האורך מצטמצם", `E=\\frac{\\lambda}{2\\pi${eps}r}${is(E, "N/C")}`);
  } else if (shape === "sheet") {
    n.tell("**הסימטריה:** השדה ניצב ללוח, ושווה בשני צידיו. המשטח: גליל ניצב ללוח ששטח בסיסו $A$. השטף רק דרך שני הבסיסים.");
    n.say("חוק גאוס", `${flux}\\ \\Rightarrow\\ 2EA=\\frac{\\sigma A}{${eps}}`);
    E = q / (2 * E0);
    n.say("השטח מצטמצם", `E=\\frac{\\sigma}{2${eps}}${is(E, "N/C")}`);
    n.tell("השדה **לא תלוי במרחק** מהלוח.");
  } else {
    n.tell("**הסימטריה:** השדה רדיאלי, ותלוי רק במרחק מהמרכז. המשטח: מעטפת כדור ברדיוס $r$ סביב אותו מרכז.");
    n.say("חוק גאוס", `${flux}\\ \\Rightarrow\\ E\\cdot 4\\pi r^2=\\frac{q_{in}}{${eps}}`);
    const inside = r < R;
    let qin = q;
    if (shape === "shell" && inside) { qin = 0; n.say("$r<R$: כל המטען על המעטפת, מחוץ למשטח", "q_{in}=0"); }
    else if (inside) { qin = q * (r / R) ** 3; n.say("$r<R$: רק חלק מהמטען בפנים, לפי יחס הנפחים", `q_{in}=q\\frac{r^3}{R^3}=${amount(q)}\\cdot \\frac{${sq(r).replace(/\^2$/, "^3")}}{${sq(R).replace(/\^2$/, "^3")}}${isPre(qin, "C")}`); }
    else n.say("$r\\ge R$: כל המטען בתוך המשטח", `q_{in}=q=${pre(q, "C")}`);
    E = qin / (4 * Math.PI * E0 * r * r);
    n.say("ומכאן השדה", `E=\\frac{q_{in}}{4\\pi${eps}r^2}${is(E, "N/C")}`);
    if (!inside) n.tell("מחוץ לכדור השדה זהה לשדה של מטען נקודתי במרכז.");
  }
  if (E) n.tell(E > 0 ? "השדה מכוון החוצה, כי המטען חיובי." : "המינוס אומר שהשדה מכוון פנימה, כי המטען שלילי.");
  const k = 1 / (4 * Math.PI * E0);
  // Coulomb's law added up over the body
  const sum = (from: number, to: number, f: (x: number) => number, N = 4000) => { const h = (to - from) / N; let s = 0; for (let i = 0; i < N; i++) s += f(from + (i + 0.5) * h); return s * h; };
  const shell = (Q: number, a: number) => (Math.abs(r - a) < 1e-9 * a ? NaN : sum(0, Math.PI, (t) => (((k * Q) / 2) * Math.sin(t) * (r - a * Math.cos(t))) / (r * r + a * a - 2 * a * r * Math.cos(t)) ** 1.5));
  let direct: number;
  // the angle from which a piece of the wire or a ring of the sheet is seen
  if (shape === "wire") direct = sum(-Math.PI / 2, Math.PI / 2, (t) => (k * q * Math.cos(t)) / r);
  else if (shape === "sheet") direct = sum(0, Math.PI / 2, (t) => 2 * Math.PI * k * q * Math.sin(t));
  else if (shape === "shell") direct = r === R ? E : shell(q, R);
  else direct = r >= R ? (k * q) / (r * r) : sum(0, r, (a) => (k * q * 3 * a * a) / (R ** 3 * r * r));
  const body = { shell: `כדור מוליך שרדיוסו ${pre2(R)} טעון במטען ${sayPre(q, "C")}`, ball: `כדור מבודד שרדיוסו ${pre2(R)} טעון במטען ${sayPre(q, "C")}, שמפוזר בנפחו באופן אחיד`, wire: `תיל ישר וארוך מאוד טעון בצפיפות אורכית אחידה $\\lambda=${pre(q, "C/m")}$`, sheet: `לוח גדול מאוד טעון בצפיפות משטחית אחידה $\\sigma=${pre(q, "C/m^2")}$` }[shape];
  return {
    question: `${body}. מצא את השדה החשמלי במרחק ${pre2(r)} ${{ shell: "ממרכז הכדור", ball: "ממרכז הכדור", wire: "מהתיל", sheet: "מהלוח" }[shape]}.`,
    steps: n.steps, verified: Math.abs(direct - E) < 1e-3 * Math.max(Math.abs(E), Math.abs((k * q) / Math.max(r, R) ** 2) * (shape === "shell" || shape === "ball" ? 1 : 0)), E,
  };
}
const pre2 = (m: number) => `$${pre(m, "m")}$`;

export interface Parallel { q: number; m: number; v: number | null; acc: number | null; V: number; d: number; L: number; D: number | null }
/** A particle that enters between two charged plates, in the middle and parallel to them. */
export function deflect({ q, m, v, acc, V, d, L, D }: Parallel): Answer & { v: number; y: number; angle: number; hits: boolean } {
  const n = new Notes();
  if (!q) throw new Error("המטען לא יכול להיות אפס");
  if (v === null && acc === null) throw new Error("ממלאים את המהירות, או את המתח שהאיץ את החלקיק ממנוחה");
  let v0 = v ?? 0;
  if (v === null) {
    if (acc! <= 0) throw new Error("מתח ההאצה צריך להיות חיובי");
    v0 = Math.sqrt((2 * Math.abs(q) * acc!) / m);
    n.say("האצה ממנוחה: שימור אנרגיה", `\\tfrac12mv_0^2=|q|V_a\\ \\Rightarrow\\ v_0=\\sqrt{\\frac{2|q|V_a}{m}}${is(v0, "m/s")}`);
  }
  if (v0 <= 0) throw new Error("המהירות צריכה להיות חיובית");
  if (v0 > 6e7) n.tell(`המהירות ${v0 >= 3e8 ? "יוצאת גדולה ממהירות האור, ולכן הנתונים לא אפשריים בפיזיקה קלאסית" : "גדולה מחמישית ממהירות האור, ולכן החישוב הקלאסי הוא רק קירוב"}.`);
  const E = V / d;
  const a = (Math.abs(q) * E) / m;
  n.say("השדה בין הלוחות", `E=\\frac Vd${is(E, "V/m")}`);
  n.say("התאוצה, לכיוון אחד הלוחות. הכובד זניח", `a=\\frac{|q|E}{m}${is(a, "m/s^2")}`);
  const t = L / v0;
  n.tell("**כמו זריקה אופקית:** לאורך הלוחות מהירות קבועה, ובניצב להם תאוצה קבועה.");
  n.say("הזמן בין הלוחות", `t=\\frac{L}{v_0}${is(t, "s")}`);
  const y = (a * t * t) / 2;
  n.say("הסטייה עד סוף הלוחות", `y=\\tfrac12at^2${isPre(y, "m")}`);
  const hits = y > d / 2 * (1 + 1e-12);
  let angle = deg(Math.atan((a * t) / v0));
  if (hits) {
    const th = Math.sqrt(d / a);
    n.tell(`$y>\\frac d2=${pre(d / 2, "m")}$, ולכן החלקיק **פוגע בלוח** ולא יוצא.`);
    n.say("הזמן עד הפגיעה", `\\tfrac12at_1^2=\\frac d2\\ \\Rightarrow\\ t_1=\\sqrt{\\frac da}${is(th, "s")}`);
    n.say("מקום הפגיעה, מתחילת הלוח", `x=v_0t_1${isPre(v0 * th, "m")}`);
    angle = deg(Math.atan((a * th) / v0));
  } else {
    n.tell(`$y<\\frac d2=${pre(d / 2, "m")}$, ולכן החלקיק **יוצא** מבין הלוחות.`);
    n.say("המהירות הניצבת ביציאה", `v_y=at${is(a * t, "m/s")}`);
    n.say("זווית היציאה", `\\tan\\theta=\\frac{v_y}{v_0}${is((a * t) / v0)}\\ \\Rightarrow\\ \\theta${is(angle)}^{\\circ}`);
    if (D !== null) {
      if (D < 0) throw new Error("המרחק למסך לא יכול להיות שלילי");
      n.say(`אחרי הלוחות הוא נע בקו ישר, ועל מסך במרחק $${pre(D, "m")}$`, `Y=y+D\\tan\\theta${isPre(y + (D * a * t) / v0, "m")}`);
    }
  }
  // the work of the field is the change of the kinetic energy
  const [ye, vy] = hits ? [d / 2, Math.sqrt(a * d)] : [y, a * t];
  const plate = 260;
  const gap = 130;
  const scale = plate / L;
  const lift = (gap / 2) / (d / 2);
  const end = hits ? Math.sqrt(d / a) * v0 : L;
  const up = q * V > 0 ? 1 : -1;
  const path = Array.from({ length: 25 }, (_, i): P => { const x = (end * i) / 24; return [x * scale, -up * ((a * (x / v0) ** 2) / 2) * lift]; });
  const [ex, ey] = path[path.length - 1];
  const figure: Skeleton[] = [
    rect(0, -gap / 2 - 10, plate, 10, { stroke: COLORS.sets[0], fill: "#d0ebff" }), rect(0, gap / 2, plate, 10, { stroke: COLORS.sets[1], fill: "#ffe3e3" }),
    text(plate / 2, -gap / 2 - 26, "−", { size: 24, color: COLORS.sets[0] }), text(plate / 2, gap / 2 + 26, "+", { size: 24, color: COLORS.sets[1] }),
    line(-70, 0, plate + 60, 0, { color: "#ced4da", dashed: true }), arrow([-70, 0], [-6, 0], { color: COLORS.sets[2], width: 3 }), text(-40, -18, "v₀", { size: 18, color: COLORS.sets[2] }),
    polyline(path, { color: "#6741d9", width: 3 }), dot(ex, ey, 5, "#6741d9"),
    ...(hits ? [] : [arrow([ex, ey], [ex + 60, ey - up * 60 * ((a * t) / v0) * (lift / scale)], { color: "#6741d9", width: 3 })]),
  ];
  return {
    question: `חלקיק שמטענו ${say(q, "C")} ומסתו ${say(m, "kg")} ${v === null ? `הואץ ממנוחה במתח ${sayPre(acc!, "V")}, ו` : ""}נכנס ${v === null ? "" : `במהירות ${say(v0, "m/s")} `}במקביל ללוחות קבל, באמצע ביניהם. אורך הלוחות $L=${pre(L, "m")}$, המרחק ביניהם $d=${pre(d, "m")}$ והמתח $V=${pre(V, "V")}$. מצא את הסטייה, ובדוק אם החלקיק יוצא מהקבל${D === null ? "" : ` והיכן הוא פוגע במסך במרחק $${pre(D, "m")}$ מסוף הלוחות`}.`,
    steps: n.steps, verified: same(0.5 * m * vy * vy, Math.abs(q) * E * ye), v: v0, y, angle, hits, figure,
  };
}

export interface Orbit { q: number; m: number; v: number | null; acc: number | null; B: number; angle: number; m2: number | null }
/** A particle in a uniform magnetic field: a circle, or a helix when it doesn't enter at a right angle. */
export function cyclotron({ q, m, v, acc, B, angle, m2 }: Orbit): Answer & { R: number; T: number; pitch: number; v: number } {
  if (!q) throw new Error("המטען לא יכול להיות אפס");
  if (angle <= 0 || angle > 90) throw new Error("הזווית בין המהירות לשדה צריכה להיות בין 0 ל-90 מעלות. במקביל לשדה אין כוח");
  if (v === null && acc === null) throw new Error("ממלאים את המהירות, או את המתח שהאיץ את החלקיק ממנוחה");
  const n = new Notes();
  let v0 = v ?? 0;
  const c = Math.abs(q);
  if (v === null) {
    if (acc! <= 0) throw new Error("מתח ההאצה צריך להיות חיובי");
    v0 = Math.sqrt((2 * c * acc!) / m);
    n.say("האצה ממנוחה: שימור אנרגיה", `\\tfrac12mv^2=|q|V\\ \\Rightarrow\\ v=\\sqrt{\\frac{2|q|V}{m}}${is(v0, "m/s")}`);
  }
  if (v0 <= 0) throw new Error("המהירות צריכה להיות חיובית");
  if (v0 > 6e7) n.tell(`המהירות ${v0 >= 3e8 ? "יוצאת גדולה ממהירות האור, ולכן הנתונים לא אפשריים בפיזיקה קלאסית" : "גדולה מחמישית ממהירות האור, ולכן החישוב הקלאסי הוא רק קירוב"}.`);
  const [vp, vl] = [v0 * sin(angle), v0 * cos(angle)];
  const flat = angle === 90;
  if (!flat) n.say("רכיבי המהירות: ניצב לשדה ומקביל לו", `v_\\perp=v\\sin\\alpha${is(vp, "m/s")},\\qquad v_\\parallel=v\\cos\\alpha${is(vl, "m/s")}`);
  const s = flat ? "v" : "v_{\\perp}";
  n.tell(`**הכוח המגנטי ניצב למהירות.** הוא לא משנה את גודלה, ומשמש כוח לעבר המרכז${flat ? "" : ". הרכיב המקביל לשדה לא משתנה"}.`);
  n.say("החוק השני", `|q|${s}B=\\frac{m${s}^2}{R}`);
  const R = (m * vp) / (c * B);
  n.say("רדיוס המעגל", `R=\\frac{m${s}}{|q|B}=\\frac{${amount(m)}\\cdot ${amount(vp)}}{${amount(c)}\\cdot ${amount(B)}}${isPre(R, "m")}`);
  const T = (2 * Math.PI * m) / (c * B);
  n.say("זמן המחזור, שלא תלוי במהירות", `T=\\frac{2\\pi R}{${s}}=\\frac{2\\pi m}{|q|B}${isPre(T, "s")}`);
  const pitch = flat ? 0 : vl * T;
  if (!flat) n.say("המסלול בורגי, והפסיעה שלו", `h=v_\\parallel T${isPre(pitch, "m")}`);
  if (m2 !== null) {
    if (m2 <= 0) throw new Error("המסה השנייה צריכה להיות חיובית");
    if (v !== null) n.tell("לחלקיק השני אותו מטען ואותה מהירות.");
    else n.tell("לחלקיק השני אותו מטען, והוא הואץ באותו מתח. לכן $R=\\frac1B\\sqrt{\\frac{2mV}{|q|}}$, והרדיוס יחסי ל-$\\sqrt m$.");
    const R2 = v !== null ? (R * m2) / m : R * Math.sqrt(m2 / m);
    n.say("הרדיוס של החלקיק השני", `R_2${isPre(R2, "m")}`);
    n.say("המרחק בין נקודות הפגיעה אחרי חצי סיבוב", `|2R_2-2R|${isPre(2 * Math.abs(R2 - R), "m")}`);
  }
  // follows the particle: after a period it is back at its place
  let [x, y, ux, uy] = [0, 0, vp, 0];
  const steps = 2000;
  const turn = (-2 * Math.PI) / steps;
  let far = 0;
  for (let i = 0; i < steps; i++) {
    // the exact turn of the velocity in a small time, and the place by the middle of the step
    const [mx, my] = [ux * Math.cos(turn / 2) - uy * Math.sin(turn / 2), ux * Math.sin(turn / 2) + uy * Math.cos(turn / 2)];
    [x, y] = [x + (mx * T) / steps, y + (my * T) / steps];
    [ux, uy] = [ux * Math.cos(turn) - uy * Math.sin(turn), ux * Math.sin(turn) + uy * Math.cos(turn)];
    far = Math.max(far, Math.hypot(x, y));
  }
  // the rate of the turn is that of the force: a = |q|vB/m
  const ok = Math.abs((Math.abs(turn) * vp * steps) / T - (c * vp * B) / m) < 1e-6 * ((c * vp * B) / m) && Math.hypot(x, y) < 1e-6 * R && Math.abs(far - 2 * R) < 1e-4 * R;
  return {
    question: `חלקיק שמטענו ${say(q, "C")} ומסתו ${say(m, "kg")} ${v === null ? `הואץ ממנוחה במתח ${sayPre(acc!, "V")}, ו` : ""}נכנס ${v === null ? "" : `במהירות ${say(v0, "m/s")} `}לשדה מגנטי אחיד $B=${pre(B, "T")}$${flat ? ", בניצב לשדה" : `, בזווית $${of(angle, "°")}$ לכיוון השדה`}. מצא את רדיוס המסלול ואת זמן המחזור${flat ? "" : ", ואת הפסיעה של המסלול הבורגי"}${m2 === null ? "" : `. חלקיק שני, שמסתו ${say(m2, "kg")}, ${v === null ? "הואץ באותו מתח" : "נכנס באותה מהירות"}. מצא את המרחק ביניהם אחרי חצי סיבוב`}.`,
    steps: n.steps, verified: ok, R, T, pitch, v: v0,
    sim: { id: "cyclotron", state: { sign: q > 0, B: 1, E: 0, v: 2, t: 0.4 } },
  };
}

/** Crossed fields: the speed that passes straight through. */
export function selector(E: number, B: number, v: number | null, q: number, m: number): Answer & { pass: number } {
  if (!q) throw new Error("המטען לא יכול להיות אפס");
  const n = new Notes();
  const pass = E / B;
  n.tell("**השדות ניצבים זה לזה ולמהירות,** כך שהכוח החשמלי והכוח המגנטי מנוגדים.");
  n.say("בלי סטייה הכוחות שווים", "|q|E=|q|vB");
  n.say("והמטען מצטמצם", `v=\\frac EB=\\frac{${amount(E)}}{${amount(B)}}${is(pass, "m/s")}`);
  n.tell("המהירות הזאת לא תלויה במטען, בסימנו או במסה.");
  let ok = same(pass * B, E);
  if (v !== null) {
    if (v <= 0) throw new Error("המהירות צריכה להיות חיובית");
    const c = Math.abs(q);
    const F = c * (v * B - E);
    n.say(`חלקיק במהירות ${say(v, "m/s")}`, `F_E=|q|E${is(c * E, "N")},\\qquad F_B=|q|vB${is(c * v * B, "N")}`);
    if (same(v, pass)) n.tell("הכוחות שווים, והחלקיק ממשיך **ישר**.");
    else {
      n.say("הכוח השקול ברגע הכניסה", `|F_B-F_E|${is(Math.abs(F), "N")},\\qquad a=\\frac Fm${is(Math.abs(F) / m, "m/s^2")}`);
      n.tell(v > pass ? "הוא **מהיר מדי**: הכוח המגנטי גדול יותר, והחלקיק סוטה לכיוונו." : "הוא **איטי מדי**: הכוח החשמלי גדול יותר, והחלקיק סוטה לכיוונו.");
    }
    ok = ok && Math.sign(tidy(F, c * E)) === Math.sign(tidy(v - pass, pass));
  }
  return {
    question: `בבורר מהירויות שדה חשמלי $E=${of(E, "V/m")}$ ושדה מגנטי $B=${pre(B, "T")}$ ניצבים זה לזה, והחלקיקים נכנסים בניצב לשניהם. מצא את המהירות של החלקיקים שעוברים בלי סטייה${v === null ? "" : `, וקבע לאן סוטה חלקיק (${say(q, "C")}, ${say(m, "kg")}) שמהירותו ${say(v, "m/s")}`}.`,
    steps: n.steps, verified: ok, pass,
    sim: { id: "cyclotron", state: { sign: q > 0, B: 1, E: 2, v: v === null || same(v, pass) ? 2 : v > pass ? 3 : 1, t: 0.4 } },
  };
}

/** Long straight wires, perpendicular to the page. A positive current comes out of it. */
export function wiresField(list: Source[], at: P, test: number | null): Answer & { B: P } {
  const n = new Notes();
  const [px, py] = at;
  if (list.some((s) => Math.hypot(px - s.x, py - s.y) < 1e-15)) throw new Error("הנקודה נמצאת על אחד התילים. כדי למצוא את הכוח על תיל, משמיטים אותו מהרשימה וכותבים את הזרם שלו בשדה הנוסף");
  n.tell("**התילים ניצבים לדף.** זרם חיובי יוצא מהדף. לפי כלל יד ימין השדה של זרם שיוצא מהדף מקיף אותו **נגד** כיוון השעון, והוא ניצב לקו שמחבר את התיל עם הנקודה.");
  const parts = list.map((s, i) => {
    const [dx, dy] = [px - s.x, py - s.y];
    const r = Math.hypot(dx, dy);
    const B = (MU0 * Math.abs(s.q)) / (2 * Math.PI * r);
    const k = (MU0 * s.q) / (2 * Math.PI * r * r);
    n.say(`התיל $I_${i + 1}=${of(s.q, "A")}$: המרחק`, dx && dy ? `r_${i + 1}=\\sqrt{${sq(dx)}+${sq(dy)}}${is(r, "m")}` : `r_${i + 1}=${of(r, "m")}`);
    n.say("גודל השדה", `B_${i + 1}=\\frac{\\mu_0|I_${i + 1}|}{2\\pi r_${i + 1}}=\\frac{2\\cdot 10^{-7}\\cdot ${amount(Math.abs(s.q))}}{${amount(r)}}${isPre(B, "T")}`);
    n.say("הרכיבים", `B_{${i + 1}x}${isPre(tidy(-k * dy, B), "T")},\\qquad B_{${i + 1}y}${isPre(tidy(k * dx, B), "T")}`);
    return { b: [-k * dy, k * dx] as P, B, r };
  });
  const size = parts.reduce((s, p) => s + p.B, 0);
  const B: P = [tidy(parts.reduce((s, p) => s + p.b[0], 0), size), tidy(parts.reduce((s, p) => s + p.b[1], 0), size)];
  const total = Math.hypot(...B);
  if (list.length > 1) n.say("הסכום", `B_x${isPre(B[0], "T")},\\qquad B_y${isPre(B[1], "T")}`);
  n.say("השדה השקול", `B=\\sqrt{B_x^2+B_y^2}${isPre(total, "T")}${total ? `,\\qquad\\theta${is(direction(...B))}^{\\circ}` : ""}`);
  if (test) {
    // I ẑ × B
    const f: P = [-test * B[1], test * B[0]];
    n.say(`הכוח על מטר אחד של תיל מקביל עם זרם ${say(test, "A")}`, `\\frac FL=|I|B=${amount(Math.abs(test))}\\cdot ${amount(total)}${isPre(Math.abs(test) * total, "N/m")}`);
    if (total) n.say("כיוון הכוח, $\\vec F=I\\vec L\\times\\vec B$", `\\theta_F${is(direction(...f))}^{\\circ}`);
    n.tell("זרמים **באותו כיוון** נמשכים, וזרמים **מנוגדים** נדחים.");
  }
  // Biot–Savart over long pieces of the wires, by the angle from which each piece is seen
  const N = 2000;
  const again = list.map((s) => { const r = Math.hypot(px - s.x, py - s.y); let sum = 0; for (let i = 0; i < N; i++) sum += Math.cos(-Math.PI / 2 + ((i + 0.5) * Math.PI) / N) * (Math.PI / N); const b = ((1e-7 * s.q) / r) * sum; return [(-b * (py - s.y)) / r, (b * (px - s.x)) / r] as P; });
  return {
    question: `${list.length > 1 ? "תילים ארוכים, ישרים ומקבילים," : "תיל ארוך וישר"} ${list.length > 1 ? "ניצבים" : "ניצב"} לדף: ${list.map((s, i) => `$I_${i + 1}=${of(Math.abs(s.q), "A")}$ ${s.q > 0 ? "החוצה מהדף" : "אל תוך הדף"}, בנקודה $${where(s)}$`).join("; ")} (המרחקים במטרים). מצא את השדה המגנטי בנקודה $P${where({ x: px, y: py })}$${test ? `, ואת הכוח ליחידת אורך על תיל מקביל שעובר בה וזורם בו זרם של $${of(Math.abs(test), "A")}$ ${test > 0 ? "החוצה מהדף" : "אל תוך הדף"}` : ""}.`,
    steps: n.steps, verified: Math.hypot(...([0, 1] as const).map((i) => again.reduce((s, b) => s + b[i], 0) - B[i])) < 1e-5 * size, B,
    figure: wirePicture(list, at, parts.map((p) => p.b), B),
  };
}
function wirePicture(list: Source[], at: P, fields: P[], total: P): Skeleton[] {
  // the charges' drawing, with the signs of currents instead
  const dots = list.map((s) => ({ ...s, q: Math.abs(s.q) }));
  const out = chargePicture(dots, at, fields, total);
  let i = 0;
  return out.flatMap((k): Skeleton[] => {
    if (k.type === "text" && k.text === "+") { const s = list[i++]; return s.q > 0 ? [dot(k.x, k.y, 4, COLORS.sets[1])] : [seg([k.x - 9, k.y - 9], [k.x + 9, k.y + 9], { color: COLORS.sets[1] }), seg([k.x - 9, k.y + 9], [k.x + 9, k.y - 9], { color: COLORS.sets[1] })]; }
    if (k.type === "text") return [{ ...k, text: k.text!.replace("q", "I").replace("E", "B") }];
    return [k];
  });
}

export interface Rod { B: number; L: number; R: number; v: number | null; F: number | null; m: number | null }
/** A rod that slides on rails: at a constant speed, or pulled by a constant force until its speed stops changing. */
export function rod({ B, L, R, v, F, m }: Rod): Answer & { I: number; end: number } {
  if (v === null && F === null) throw new Error("ממלאים את המהירות של המוט, או את הכוח הקבוע שמושך אותו");
  if (v !== null && F !== null) throw new Error("ממלאים מהירות קבועה או כוח קבוע, לא את שניהם");
  const n = new Notes();
  let end: number;
  let I: number;
  if (v !== null) {
    if (v <= 0) throw new Error("המהירות צריכה להיות חיובית");
    end = v;
    n.say("השטף גדל עם השטח", `\\Phi=BLx\\ \\Rightarrow\\ |\\varepsilon|=\\frac{d\\Phi}{dt}=BLv`);
    n.say("הכא״מ המושרה", `\\varepsilon=${amount(B)}\\cdot ${amount(L)}\\cdot ${amount(v)}${isPre(B * L * v, "V")}`);
    I = (B * L * v) / R;
    n.say("הזרם", `I=\\frac{\\varepsilon}{R}${isPre(I, "A")}`);
    n.tell("**לפי חוק לנץ** הזרם מתנגד לגידול בשטף, ולכן הכוח המגנטי על המוט **מנוגד לתנועה**.");
    n.say("הכוח המגנטי", `F_B=BIL${isPre(B * I * L, "N")}`);
    n.say("כדי שהמהירות תישאר קבועה מושכים באותו כוח, בכיוון התנועה", `F=F_B${isPre(B * I * L, "N")}`);
    n.say("הספק המשיכה", `P=Fv${isPre(B * I * L * v, "W")}`);
    n.say("שווה להספק החום בנגד", `P=I^2R${isPre(I * I * R, "W")}`);
  } else {
    if (F! <= 0) throw new Error("הכוח צריך להיות חיובי");
    n.tell("**המוט מתחיל ממנוחה.** ככל שהוא מהיר יותר הזרם גדול יותר, והכוח המגנטי שבולם אותו גדל.");
    n.say("הכוח המגנטי במהירות $v$", "F_B=BIL=\\frac{B^2L^2v}{R}");
    n.say("החוק השני", "F-\\frac{B^2L^2v}{R}=ma");
    end = (F! * R) / (B * L) ** 2;
    n.say("המהירות הסופית, כש-$a=0$", `v_{\\max}=\\frac{FR}{B^2L^2}=\\frac{${amount(F!)}\\cdot ${amount(R)}}{${sq(B)}\\cdot ${sq(L)}}${is(end, "m/s")}`);
    I = (B * L * end) / R;
    n.say("הזרם במהירות הסופית", `I=\\frac{BLv_{\\max}}{R}=\\frac{F}{BL}${isPre(I, "A")}`);
    if (m !== null) {
      if (m <= 0) throw new Error("המסה צריכה להיות חיובית");
      const tau = (m * R) / (B * L) ** 2;
      n.say("פתרון המשוואה הדיפרנציאלית", `v(t)=v_{\\max}\\left(1-e^{-t/\\tau}\\right),\\qquad\\tau=\\frac{mR}{B^2L^2}${isPre(tau, "s")}`);
      n.say("התאוצה ההתחלתית", `a_0=\\frac Fm${is(F! / m, "m/s^2")}`);
    }
    n.say("במהירות הסופית כל ההספק הופך לחום", `Fv_{\\max}=I^2R${isPre(I * I * R, "W")}`);
  }
  const [w, h] = [230, 130];
  const figure: Skeleton[] = [
    ...[0, 1, 2, 3, 4].flatMap((i) => [0, 1, 2].flatMap((j) => { const [x, y] = [28 + i * 46, 22 + j * 43]; return [seg([x - 5, y - 5], [x + 5, y + 5], { color: "#adb5bd" }), seg([x - 5, y + 5], [x + 5, y - 5], { color: "#adb5bd" })]; })),
    line(0, 0, w + 40, 0), line(0, h, w + 40, h), line(0, 0, 0, h / 2 - 24), line(0, h / 2 + 24, 0, h), polygon([[-9, h / 2 - 24], [9, h / 2 - 24], [9, h / 2 + 24], [-9, h / 2 + 24]]),
    text(-26, h / 2, "R", { size: 18, color: COLORS.prob }), line(170, -8, 170, h + 8, { width: 6, color: COLORS.sets[1] }), arrow([170, h / 2], [236, h / 2], { color: COLORS.sets[2], width: 3 }), text(250, h / 2, "v", { size: 20, color: COLORS.sets[2] }), text(w + 62, 0, "B ⊗", { size: 18, color: COLORS.muted }),
  ];
  return {
    question: `מוט מוליך באורך ${sayPre(L, "m")} מחליק בלי חיכוך על שתי מסילות מוליכות אופקיות, שמחוברות בקצה בנגד ${sayPre(R, "Ω")}. שדה מגנטי אחיד $B=${pre(B, "T")}$ ניצב למישור המסילות. ${v !== null ? `המוט נע במהירות קבועה ${say(v, "m/s")}. מצא את הכא"מ, את הזרם, את הכוח הדרוש ואת ההספק.` : `מושכים את המוט ממנוחה בכוח קבוע ${say(F!, "N")}${m === null ? "" : `, ומסתו ${say(m, "kg")}`}. מצא את המהירות הסופית ואת הזרם אז.`}`,
    steps: n.steps, verified: same((B * L * end) ** 2 / R, v !== null ? B * I * L * v : F! * end), I, end, open: true, figure,
  };
}

/** A coil in a field that changes at a steady rate. */
export function faraday(N: number, A: number, B1: number, B2: number, dt: number, angle: number, R: number | null): Answer & { emf: number } {
  if (angle < 0 || angle > 90) throw new Error("הזווית בין השדה לניצב ללולאה צריכה להיות בין 0 ל-90 מעלות");
  const n = new Notes();
  const flux = (B: number) => tidy(B * A * cos(angle), Math.abs(B * A));
  n.say("השטף דרך ליפוף אחד", "\\Phi=BA\\cos\\theta");
  n.say("בהתחלה ובסוף", `\\Phi_1${isPre(flux(B1), "Wb")},\\qquad\\Phi_2${isPre(flux(B2), "Wb")}`);
  const d = flux(B2) - flux(B1);
  const emf = (N * Math.abs(d)) / dt;
  n.say("חוק פאראדיי, גודל הכא״מ", `|\\varepsilon|=N\\frac{|\\Delta\\Phi|}{\\Delta t}=${amount(N)}\\cdot \\frac{${amount(Math.abs(d))}}{${amount(dt)}}${isPre(emf, "V")}`);
  if (!d) n.tell("השטף לא משתנה, ולכן **אין כא״מ מושרה**.");
  else n.tell(B1 * B2 < 0 ? "**לפי חוק לנץ** הזרם המושרה יוצר בתוך הלולאה שדה שמתנגד לשינוי: בכיוון השדה המקורי, שקטן ואז מתהפך." : Math.abs(B2) > Math.abs(B1) ? "**לפי חוק לנץ:** השטף גדל, ולכן השדה של הזרם המושרה **מנוגד** לשדה החיצוני." : "**לפי חוק לנץ:** השטף קטן, ולכן השדה של הזרם המושרה **באותו כיוון** כמו השדה החיצוני.");
  let ok = same(emf * dt, N * Math.abs(d), 1e-12);
  if (R !== null) {
    if (R <= 0) throw new Error("ההתנגדות צריכה להיות חיובית");
    n.say("הזרם המושרה", `I=\\frac{\\varepsilon}{R}${isPre(emf / R, "A")}`);
    n.say("המטען שעבר, שלא תלוי בזמן", `q=I\\,\\Delta t=\\frac{N|\\Delta\\Phi|}{R}${isPre((N * Math.abs(d)) / R, "C")}`);
    ok = ok && same((emf / R) * dt, (N * Math.abs(d)) / R, 1e-15);
  }
  return {
    question: `סליל בעל ${amount(N)} ליפופים, ששטח כל אחד מהם ${say(A, "m^2")}, נמצא בשדה מגנטי אחיד. ${angle ? `הזווית בין השדה לניצב ללולאות היא $${of(angle, "°")}$` : "השדה ניצב למישור הלולאות"}. השדה משתנה בקצב קבוע מ-${sayPre(B1, "T")} ל-${sayPre(B2, "T")} במשך ${sayPre(dt, "s")}. מצא את הכא"מ המושרה${R === null ? "" : `, ואת הזרם והמטען כשהתנגדות המעגל ${sayPre(R, "Ω")}`}.`,
    steps: n.steps, verified: ok, emf,
  };
}

/** A loop that turns in a uniform field. */
export function generator(N: number, B: number, A: number, f: number, R: number): Answer & { peak: number } {
  const n = new Notes();
  const w = 2 * Math.PI * f;
  const peak = N * B * A * w;
  n.say("השטף, כשמודדים את הזמן מהרגע שבו המישור ניצב לשדה", "\\Phi=BA\\cos\\omega t");
  n.say("חוק פאראדיי", "\\varepsilon=-N\\frac{d\\Phi}{dt}=NBA\\omega\\sin\\omega t");
  n.say("התדירות הזוויתית", `\\omega=2\\pi f${is(w, "rad/s")}`);
  n.say("הכא״מ המרבי", `\\varepsilon_{\\max}=NBA\\omega${isPre(peak, "V")}`);
  n.say("הכא״מ האפקטיבי", `\\varepsilon_{eff}=\\frac{\\varepsilon_{\\max}}{\\sqrt2}${isPre(peak / Math.SQRT2, "V")}`);
  n.say("הזרם האפקטיבי", `I_{eff}=\\frac{\\varepsilon_{eff}}{R}${isPre(peak / Math.SQRT2 / R, "A")}`);
  n.say("ההספק הממוצע", `P=I_{eff}^2R${isPre(peak ** 2 / (2 * R), "W")}`);
  n.tell("הכא״מ מרבי כשמישור הלולאה **מקביל** לשדה (השטף אפס, ומשתנה הכי מהר), ומתאפס כשהמישור **ניצב** לשדה.");
  let s = 0;
  for (let i = 0; i < 1000; i++) s += (peak * Math.sin((2 * Math.PI * i) / 1000)) ** 2 / R / 1000;
  return {
    question: `מסגרת של ${amount(N)} ליפופים ששטחה ${say(A, "m^2")} מסתובבת בתדירות ${sayPre(f, "Hz")} בשדה מגנטי אחיד ${sayPre(B, "T")}, סביב ציר שניצב לשדה. היא מחוברת לנגד ${sayPre(R, "Ω")}. מצא את הכא"מ כפונקציה של הזמן, את ערכו המרבי והאפקטיבי ואת ההספק הממוצע.`,
    steps: n.steps, verified: same(s, peak ** 2 / (2 * R)), peak,
    figure: axesBox([Array.from({ length: 81 }, (_, i): P => [((2 / f) * i) / 80, peak * Math.sin((4 * Math.PI * i) / 80)])], { x: "t (s)", y: "ε (V)" }, { marks: false }),
  };
}

/** An ideal transformer with a load, and optionally the loss in the line. */
export function transformer(V1: number, N1: number, N2: number, R: number): Answer & { V2: number; I1: number } {
  const n = new Notes();
  const V2 = (V1 * N2) / N1;
  n.say("יחס המתחים", `\\frac{V_1}{V_2}=\\frac{N_1}{N_2}\\ \\Rightarrow\\ V_2=${amount(V1)}\\cdot \\frac{${amount(N2)}}{${amount(N1)}}${isPre(V2, "V")}`);
  n.tell(N2 > N1 ? "$N_2>N_1$: שנאי **מעלה מתח**." : N2 < N1 ? "$N_2<N_1$: שנאי **מוריד מתח**." : "$N_1=N_2$: המתח לא משתנה.");
  const I2 = V2 / R;
  n.say("הזרם במשני", `I_2=\\frac{V_2}{R}${isPre(I2, "A")}`);
  const I1 = (V2 * I2) / V1;
  n.say("בשנאי אידאלי ההספק נשמר", `V_1I_1=V_2I_2\\ \\Rightarrow\\ I_1=\\frac{V_2I_2}{V_1}${isPre(I1, "A")}`);
  n.say("ההספק", `P=V_2I_2${isPre(V2 * I2, "W")}`);
  return {
    question: `לשנאי אידאלי ${amount(N1)} ליפופים בסליל הראשי ו-${amount(N2)} בסליל המשני. הסליל הראשי מחובר למתח חילופין אפקטיבי של ${sayPre(V1, "V")}, והמשני לנגד ${sayPre(R, "Ω")}. מצא את המתח במשני, את הזרמים ואת ההספק.`,
    steps: n.steps, verified: same(I2 / I1, N1 / N2), V2, I1,
  };
}
/** The loss in a line, at a given voltage and at another. */
export function transmission(P: number, R: number, V: number, high: number): Answer & { loss: [number, number] } {
  const n = new Notes();
  const row = (U: number, k: string): number => {
    const I = P / U;
    const loss = I * I * R;
    n.say(`במתח $${pre(U, "V")}$: הזרם בקו`, `I_${k}=\\frac{P}{V_${k}}${isPre(I, "A")}`);
    n.say("האובדן בקו", `P_{loss}=I_${k}^2R${isPre(loss, "W")}`);
    n.say("החלק שאבד", `\\frac{P_{loss}}{P}${is((100 * loss) / P)}\\%`);
    return loss;
  };
  const a = row(V, "1");
  if (a >= P) n.tell("האובדן גדול מההספק שנשלח: במתח כזה **אי אפשר** להעביר את ההספק הזה בקו הזה.");
  const b = row(high, "2");
  n.say("היחס", `\\left(\\frac{V_2}{V_1}\\right)^2${is((high / V) ** 2)}`);
  n.tell(`העלאת המתח פי $${amount(high / V)}$ הקטינה את האובדן פי $${amount((high / V) ** 2)}$.`);
  return {
    question: `תחנת כוח שולחת הספק של ${sayPre(P, "W")} בקו שהתנגדותו ${sayPre(R, "Ω")}. מצא את האובדן בקו כשהמתח בתחילת הקו הוא ${sayPre(V, "V")}, וכשהוא ${sayPre(high, "V")}.`,
    steps: n.steps, verified: same(a / b, (high / V) ** 2), loss: [a, b],
  };
}
