import { Notes, NoWay } from "../steps/common";
import {
  angleOf, arrow, combo, cross, dot, dotTex, eq, isZero, lengthOf, lineTex, minus, moving, norm, normalOf, parallel, paren, planeBy, planeTex, planeThrough, plus, pointPlane, quotient, root, solveLinear, times,
  under, vec, W, zero, type Answer, type Plane, type V3,
} from "./common";

/** Vectors in coordinates. One function for each question. */

const r = String.raw;
const [U, V, N] = [under("u"), under("v"), under("n")];
const near = (a: V3, b: V3) => norm(minus(a, b)) < 1e-7 * (1 + norm(a) + norm(b));
const on = (p: V3, { n, d }: Plane) => Math.abs(dot(n, p) + d) < 1e-7 * (1 + norm(n) * norm(p) + Math.abs(d));
const done = (question: string, notes: Notes, verified = true): Answer => ({ question, steps: notes.steps, verified });
const needDirection = (u: V3, what = "וקטור הכיוון של ישר") => { if (isZero(u)) throw new NoWay(`${what} לא יכול להיות וקטור האפס`); };

/** AB = B − A, written out. */
function between(a: V3, b: V3, A: string, B: string, notes: Notes): V3 {
  const v = minus(b, a);
  notes.say("וקטור בין שתי נקודות: סוף פחות התחלה", r`${arrow(A + B)}=\left(${b.map((x, i) => `${W(x)}-${paren(a[i])}`).join(",\\ ")}\right)=${vec(v)}`);
  return v;
}
const times1 = (u: V3, v: V3) => { const i = u.findIndex((x) => !zero(x)); return v[i] / u[i]; };

// ---------- two vectors ----------

export function twoVectors(u: V3, v: V3): Answer {
  const notes = new Notes();
  notes.say("הסכום וההפרש: מחברים ומחסרים כל שיעור בנפרד", r`${U}+${V}=${vec(plus(u, v))},\qquad ${U}-${V}=${vec(minus(u, v))}`);
  lengthOf(U, u, notes);
  lengthOf(V, v, notes);
  notes.say("המכפלה הסקלרית", r`${U}\cdot ${V}=${dotTex(u, v)}=${W(dot(u, v))}`);
  if (isZero(u) || isZero(v)) notes.tell("אחד הווקטורים הוא וקטור האפס, ולכן אין זווית ביניהם.");
  else {
    angleOf(U, V, u, v, notes);
    if (zero(dot(u, v))) notes.tell("המכפלה הסקלרית היא אפס, ולכן **הווקטורים מאונכים**.");
    if (parallel(u, v)) notes.tell(`$${V}=${combo([[times1(u, v), U]])}$, ולכן **הווקטורים מקבילים**.`);
  }
  return done(`נתונים הווקטורים $${U}=${vec(u)}$ ו-$${V}=${vec(v)}$. מצא את הסכום, את ההפרש, את האורכים ואת הזווית ביניהם.`, notes);
}

export function perpendicular(u: V3, v: V3): Answer {
  const notes = new Notes();
  const n = normalOf(U, V, u, v, notes, false);
  if (isZero(n)) {
    notes.tell("קיבלנו את וקטור האפס, ולכן **הווקטורים מקבילים** ואין להם נורמל אחד.");
  } else {
    notes.say("בדיקה: המכפלה הסקלרית עם כל אחד מהם היא אפס", r`${N}\cdot ${U}=${dotTex(n, u)}=0,\qquad ${N}\cdot ${V}=${dotTex(n, v)}=0`);
    notes.say("שטח המקבילית שהם יוצרים", r`S=|${U}\times ${V}|=${root(dot(n, n))}`);
    notes.say("שטח המשולש הוא חצי מזה", r`S_{\triangle}${eq(norm(n) / 2)}`);
  }
  return done(`נתונים הווקטורים $${U}=${vec(u)}$ ו-$${V}=${vec(v)}$. מצא וקטור שמאונך לשניהם, ואת שטח המקבילית והמשולש שהם יוצרים.`, notes, zero(dot(n, u)) && zero(dot(n, v)));
}

export function projection(u: V3, v: V3): Answer {
  needDirection(v, `הווקטור $${V}$`);
  const notes = new Notes();
  const k = dot(u, v) / dot(v, v);
  const p = times(k, v);
  const rest = minus(u, p);
  notes.say(`ההיטל הוא כפולה של $${V}$, וההפרש מאונך ל-$${V}$`, r`\underline{p}=k${V},\qquad \left(${U}-k${V}\right)\cdot ${V}=0\ \Rightarrow\ k=\frac{${U}\cdot ${V}}{${V}\cdot ${V}}`);
  notes.say("המכפלות הסקלריות", r`${U}\cdot ${V}=${dotTex(u, v)}=${W(dot(u, v))},\qquad ${V}\cdot ${V}=${dotTex(v, v)}=${W(dot(v, v))}`);
  notes.say("המקדם", `k=${quotient(dot(u, v), dot(v, v))}`);
  notes.say(`ההיטל של $${U}$ על $${V}$`, r`\underline{p}=${W(k)}${vec(v)}=${vec(p)}`);
  notes.say(`החלק של $${U}$ שמאונך ל-$${V}$`, r`${U}-\underline{p}=${vec(rest)}`);
  notes.say("אורך ההיטל", r`|\underline{p}|=\frac{\left|${U}\cdot ${V}\right|}{|${V}|}${zero(k) ? "=0" : eq(norm(p))}`);
  return done(`נתונים הווקטורים $${U}=${vec(u)}$ ו-$${V}=${vec(v)}$. מצא את ההיטל של $${U}$ על $${V}$.`, notes, zero(dot(rest, v) / (1 + norm(v))));
}

export function division(a: V3, b: V3, k: number, l: number): Answer {
  if (!(k > 0 && l > 0)) throw new NoWay("שני המספרים ביחס צריכים להיות חיוביים");
  const notes = new Notes();
  const ab = between(a, b, "A", "B", notes);
  const t = k / (k + l);
  const p = plus(a, ab, t);
  notes.say("היחס מתחיל מ-$A$, ולכן $P$ נמצאת בחלק הזה של הדרך", r`${arrow("AP")}=\frac{${W(k)}}{${W(k)}+${W(l)}}${arrow("AB")}=${combo([[t, arrow("AB")]])}=${vec(times(t, ab))}`);
  notes.say("מוסיפים לנקודה $A$", r`P=${vec(a)}+${vec(times(t, ab))}=${vec(p)}`);
  const [d1, d2] = [norm(minus(p, a)), norm(minus(b, p))];
  if (d1 > 0) notes.say("בדיקה: היחס בין הקטעים", r`|AP|:|PB|=${W(d1)}:${W(d2)}=${W(k)}:${W(l)}`);
  return done(`נתונות הנקודות $A${vec(a)}$ ו-$B${vec(b)}$. הנקודה $P$ על הקטע $AB$, ו-$AP:PB=${W(k)}:${W(l)}$. מצא את $P$.`, notes, isZero(ab) || Math.abs(d1 * l - d2 * k) < 1e-7 * (1 + d1));
}

// ---------- planes ----------

export function plane3(a: V3, b: V3, c: V3): Answer {
  const real = planeThrough(a, b, c);
  const notes = new Notes();
  const u = between(a, b, "A", "B", notes);
  const v = between(a, c, "A", "C", notes);
  notes.say("הצגה פרמטרית: נקודה ושני כיוונים", r`\underline{x}=${vec(a)}+t${vec(u)}+s${vec(v)}`);
  const n = normalOf(arrow("AB"), arrow("AC"), u, v, notes);
  const plane = planeBy(n, a, "A", notes);
  notes.say("בדיקה: גם $B$ ו-$C$ מקיימות את המשוואה", r`B:\ ${dotTex(n, b)}${plane.d < 0 ? "" : "+"}${W(plane.d)}=0,\qquad C:\ ${dotTex(n, c)}${plane.d < 0 ? "" : "+"}${W(plane.d)}=0`);
  return done(`מצא את משוואת המישור שעובר בנקודות $A${vec(a)}$, $B${vec(b)}$ ו-$C${vec(c)}$.`, notes, [a, b, c].every((p) => on(p, plane)) && !isZero(real.n));
}

export function planeOf(p: V3, u: V3, v: V3): Answer {
  if (parallel(u, v)) throw new NoWay("שני הכיוונים מקבילים, ולכן הם לא קובעים מישור");
  const notes = new Notes();
  notes.say("המישור בהצגה פרמטרית", r`\underline{x}=${vec(p)}+t${vec(u)}+s${vec(v)}`);
  const n = normalOf(U, V, u, v, notes);
  const plane = planeBy(n, p, "P", notes);
  return done(`מצא את משוואת המישור $\\underline{x}=${vec(p)}+t${vec(u)}+s${vec(v)}$.`, notes, on(p, plane) && on(plus(p, u), plane) && on(plus(p, v), plane));
}

export function twoPlanes(a: Plane, b: Plane): Answer {
  const notes = new Notes();
  notes.say("הנורמלים, לפי המקדמים", r`\underline{n}_1=${vec(a.n)},\qquad \underline{n}_2=${vec(b.n)}`);
  const question = `נתונים המישורים $${planeTex(a)}$ ו-$${planeTex(b)}$. קבע את המצב ההדדי ביניהם. אם הם נחתכים, מצא את ישר החיתוך ואת הזווית. אם הם מקבילים, מצא את המרחק.`;
  if (parallel(a.n, b.n)) {
    const k = times1(a.n, b.n);
    notes.say("הנורמלים מקבילים, ולכן המישורים מקבילים או מתלכדים", r`\underline{n}_2=${combo([[k, r`\underline{n}_1`]])}`);
    const same = { n: times(1 / k, b.n), d: b.d / k };
    if (!zero(k - 1)) notes.say(`מביאים את המשוואה השנייה לאותו נורמל: מחלקים ב-$${W(k)}$`, planeTex(same));
    if (zero(same.d - a.d)) {
      notes.tell("קיבלנו אותה משוואה, ולכן **המישורים מתלכדים**.");
      return done(question, notes);
    }
    notes.tell("המספר החופשי שונה, ולכן **המישורים מקבילים**.");
    const d = Math.abs(a.d - same.d) / norm(a.n);
    notes.say("המרחק בין מישורים מקבילים", r`d=\frac{|D_1-D_2|}{|\underline{n}|}=\frac{\left|${W(a.d)}-${paren(same.d)}\right|}{${W(norm(a.n))}}${eq(d)}`);
    const p = plus([0, 0, 0], a.n, -a.d / dot(a.n, a.n));
    return done(question, notes, Math.abs(pointPlane(p, b) - d) < 1e-7);
  }
  notes.tell("הנורמלים לא מקבילים, ולכן **המישורים נחתכים בישר**.");
  const u = normalOf(r`\underline{n}_1`, r`\underline{n}_2`, a.n, b.n, notes);
  notes.tell("ישר החיתוך מאונך לשני הנורמלים, ולכן זה הכיוון שלו.");
  // a point on both: the coordinate that is set to zero has to leave a system with a solution
  const i = [2, 1, 0].find((k) => !zero(u[k]))!;
  const names = ["x", "y", "z"];
  const free = [0, 1, 2].filter((k) => k !== i);
  notes.aside(`מחפשים נקודה אחת על הישר. בוחרים $${names[i]}=0$`, r`\begin{cases}${combo([...free.map((k) => [a.n[k], names[k]] as const), [a.d, ""]])}=0\\${combo([...free.map((k) => [b.n[k], names[k]] as const), [b.d, ""]])}=0\end{cases}`);
  const [s, t] = solveLinear([[...free.map((k) => a.n[k]), -a.d], [...free.map((k) => b.n[k]), -b.d]], free.map((k) => names[k]), notes)!;
  const p: number[] = [0, 0, 0];
  [p[free[0]], p[free[1]]] = [s, t];
  const point = p as unknown as V3;
  notes.say("ישר החיתוך", lineTex(point, u));
  angleOf(r`\underline{n}_1`, r`\underline{n}_2`, a.n, b.n, notes, { sharp: true });
  return done(question, notes, [point, plus(point, u)].every((q) => on(q, a) && on(q, b)));
}

// ---------- lines ----------

export function linePlane(p: V3, u: V3, plane: Plane): Answer {
  needDirection(u);
  const notes = new Notes();
  const { n, d } = plane;
  const question = `נתונים הישר $${lineTex(p, u)}$ והמישור $${planeTex(plane)}$. קבע את המצב ההדדי ביניהם, ומצא את נקודת החיתוך ואת הזווית אם הם נחתכים.`;
  notes.say("הכיוון של הישר והנורמל של המישור", r`${U}=${vec(u)},\qquad ${N}=${vec(n)}`);
  const s = dot(u, n);
  notes.say("המכפלה הסקלרית שלהם", r`${U}\cdot ${N}=${dotTex(u, n)}=${W(s)}`);
  const tail = d < 0 ? "" : "+";
  if (zero(s)) {
    notes.tell("המכפלה היא אפס, ולכן הישר מקביל למישור או מוכל בו.");
    const value = dot(n, p) + d;
    notes.say("מציבים במשוואת המישור נקודה של הישר", r`${dotTex(n, p)}${tail}${W(d)}=${W(value)}`);
    if (zero(value)) notes.tell("הנקודה במישור, ולכן **הישר מוכל במישור**.");
    else {
      notes.tell("הנקודה לא במישור, ולכן **הישר מקביל למישור**.");
      notes.say("המרחק ביניהם הוא המרחק של הנקודה מהמישור", r`d=\frac{\left|${W(value)}\right|}{${W(norm(n))}}${eq(Math.abs(value) / norm(n))}`);
    }
    return done(question, notes);
  }
  notes.tell("המכפלה שונה מאפס, ולכן **הישר חותך את המישור**.");
  const t = -(dot(n, p) + d) / s;
  const x = plus(p, u, t);
  notes.say("נקודה כללית על הישר", r`\left(x,\ y,\ z\right)=${moving(p, u)}`);
  notes.say("מציבים אותה במשוואת המישור", `${[0, 1, 2].filter((i) => !zero(n[i])).map((i, j) => { const inside = combo([[p[i], ""], [u[i], "t"]]);
    if (zero(p[i]) || zero(u[i])) { const alone = zero(u[i]) ? r`${W(Math.abs(n[i]))}\cdot ${paren(p[i])}` : combo([[Math.abs(n[i]) * u[i], "t"]]); return `${n[i] < 0 ? "-" : j ? "+" : ""}${alone.startsWith("-") ? r`\left(${alone}\right)` : alone}`; } return `${j && n[i] > 0 ? "+" : ""}${zero(n[i] - 1) ? r`\left(${inside}\right)` : zero(n[i] + 1) ? r`-\left(${inside}\right)` : r`${W(n[i])}\left(${inside}\right)`}`; }).join("")}${zero(d) ? "" : `${tail}${W(d)}`}=0`);
  notes.say("פותחים סוגריים ומכנסים", `${combo([[s, "t"], [dot(n, p) + d, ""]])}=0`);
  notes.say("הפתרון", `t=${W(t)}`);
  notes.say("מציבים את $t$ בישר. זו נקודת החיתוך", r`P=${vec(x)}`);
  if (parallel(u, n)) notes.tell(`$${U}$ ו-$${N}$ מקבילים, ולכן **הישר מאונך למישור**.`);
  else angleOf(U, N, u, n, notes, { sine: true });
  return done(question, notes, on(x, plane));
}

/** The point of the line that is closest to p. */
function footOnLine(p: V3, a: V3, u: V3, P: string, notes: Notes): V3 {
  const w = minus(a, p);
  notes.say("נקודה כללית על הישר", r`Q=${moving(a, u)}`);
  notes.say(`הווקטור מ-$${P}$ אליה`, r`${arrow(`${P}Q`)}=${moving(w, u)}`);
  notes.say("רגל האנך: הווקטור מאונך לכיוון הישר", r`${arrow(`${P}Q`)}\cdot ${U}=0`);
  const [k, c] = [dot(u, u), dot(w, u)];
  notes.say("מציבים ומכנסים", `${combo([[k, "t"], [c, ""]])}=0`);
  const t = -c / k + 0;
  notes.say("הפתרון", `t=${W(t)}`);
  const q = plus(a, u, t);
  notes.say("רגל האנך", `Q=${vec(q)}`);
  const gap = minus(q, p);
  notes.say("המרחק הוא אורך הקטע", r`d=|${arrow(`${P}Q`)}|=|${vec(gap)}|=${root(dot(gap, gap))}`);
  return q;
}

export function twoLines(p: V3, u: V3, q: V3, v: V3): Answer {
  needDirection(u);
  needDirection(v);
  const notes = new Notes();
  const question = `נתונים הישרים $\\ell_1:\\ ${lineTex(p, u)}$ ו-$\\ell_2:\\ ${lineTex(q, v, "s")}$. קבע את המצב ההדדי ביניהם, ומצא את הזווית ואת המרחק.`;
  if (parallel(u, v)) {
    notes.say("הכיוונים מקבילים", r`${V}=${combo([[times1(u, v), U]])}`);
    const w = minus(q, p);
    if (parallel(w, u)) {
      const t = isZero(w) ? 0 : times1(u, w);
      notes.say(`הנקודה $${vec(q)}$ של הישר השני נמצאת על הראשון`, r`t=${W(t)}:\quad ${vec(p)}${t < 0 ? "" : "+"}${W(t)}${vec(u)}=${vec(q)}`);
      notes.tell("לישרים אותו כיוון ונקודה משותפת, ולכן **הישרים מתלכדים**.");
      return done(question, notes);
    }
    notes.tell(`הנקודה $B=${vec(q)}$ של הישר השני לא על הישר הראשון, ולכן **הישרים מקבילים**. המרחק ביניהם הוא המרחק של $B$ מהישר הראשון.`);
    const foot = footOnLine(q, p, u, "B", notes);
    return done(question, notes, zero(dot(minus(foot, q), u) / (1 + norm(u))));
  }
  notes.tell(`$${U}$ ו-$${V}$ לא מקבילים, ולכן הישרים נחתכים או מצטלבים.`);
  notes.say("משווים כל שיעור בנפרד", r`\begin{cases}${[0, 1, 2].map((i) => `${combo([[p[i], ""], [u[i], "t"]])}=${combo([[q[i], ""], [v[i], "s"]])}`).join(r`\\`)}\end{cases}`);
  // two equations that decide t and s, and the third is the test
  const n = cross(u, v);
  const third = [2, 1, 0].find((k) => !zero(n[k]))!;
  const pair = [0, 1, 2].filter((k) => k !== third);
  const order = ["ראשונה", "שנייה", "שלישית"];
  notes.tell(`פותרים את המשוואות ה${order[pair[0]]} וה${order[pair[1]]}, ובודקים ב${order[third]}.`);
  const [t, s] = solveLinear(pair.map((i) => [u[i], -v[i], q[i] - p[i]]), ["t", "s"], notes)!;
  const [left, right] = [p[third] + t * u[third], q[third] + s * v[third]];
  const meet = Math.abs(left - right) < 1e-7 * (1 + Math.abs(left));
  notes.say(`בדיקה במשוואה ה${order[third]}`, meet ? `${W(left)}=${W(right)}` : r`${W(left)}\ne ${W(right)}`);
  let good = true;
  if (meet) {
    const x = plus(p, u, t);
    good = near(x, plus(q, v, s));
    notes.tell("המשוואה מתקיימת, ולכן **הישרים נחתכים**.");
    notes.say(`מציבים את $t$ בישר הראשון. זו נקודת החיתוך`, `P=${vec(x)}`);
    angleOf(U, V, u, v, notes, { sharp: true });
  } else {
    notes.tell("המשוואה לא מתקיימת, ולכן **הישרים מצטלבים**.");
    angleOf(U, V, u, v, notes, { sharp: true });
    notes.tell("המרחק: בונים מישור שמכיל את הישר הראשון ומקביל לשני. המרחק של כל נקודה על הישר השני מהמישור הוא המרחק בין הישרים.");
    const normal = normalOf(U, V, u, v, notes);
    const plane = planeBy(normal, p, "A", notes);
    const value = dot(normal, q) + plane.d;
    notes.say(`המרחק של $B=${vec(q)}$ מהמישור`, r`d=\frac{\left|${dotTex(normal, q)}${plane.d < 0 ? "" : "+"}${W(plane.d)}\right|}{\sqrt{${W(dot(normal, normal))}}}=\frac{${W(Math.abs(value))}}{${W(norm(normal))}}${eq(Math.abs(value) / norm(normal))}`);
    good = Math.abs(Math.abs(value) / norm(normal) - Math.abs(dot(minus(q, p), n)) / norm(n)) < 1e-7;
  }
  return done(question, notes, good);
}

// ---------- distances ----------

export function distancePlane(p: V3, plane: Plane): Answer {
  const { n, d } = plane;
  const notes = new Notes();
  const value = dot(n, p) + d;
  const question = `נתונים הנקודה $P${vec(p)}$ והמישור $${planeTex(plane)}$. מצא את המרחק ביניהם, את היטל הנקודה על המישור ואת הנקודה הסימטרית לה.`;
  const tail = zero(d) ? "" : `${d < 0 ? "" : "+"}${W(d)}`;
  if (zero(value)) {
    notes.say("מציבים את הנקודה במשוואת המישור", r`${dotTex(n, p)}${tail}=0`);
    notes.tell("**הנקודה נמצאת במישור.** המרחק הוא אפס, והנקודה היא ההיטל של עצמה.");
    return done(question, notes);
  }
  notes.say("המרחק של נקודה ממישור", r`d=\frac{|Ax_0+By_0+Cz_0+D|}{\sqrt{A^2+B^2+C^2}}=\frac{\left|${dotTex(n, p)}${tail}\right|}{\sqrt{${W(dot(n, n))}}}=\frac{${W(Math.abs(value))}}{${W(norm(n))}}${eq(Math.abs(value) / norm(n))}`);
  notes.say("ההיטל: ישר דרך $P$ בכיוון הנורמל", lineTex(p, n));
  notes.say("מציבים את הישר במשוואת המישור", `${combo([[dot(n, n), "t"], [value, ""]])}=0`);
  const t = -value / dot(n, n);
  notes.say("הפתרון", `t=${W(t)}`);
  const foot = plus(p, n, t);
  notes.say("היטל הנקודה על המישור", `P'=${vec(foot)}`);
  const mirror = plus(p, n, 2 * t);
  notes.say("הנקודה הסימטרית: ממשיכים עוד פעם את אותה דרך, $2t$", `P''=${vec(mirror)}`);
  return done(question, notes, on(foot, plane) && Math.abs(norm(minus(foot, p)) - pointPlane(p, plane)) < 1e-7 && zero(pointPlane(mirror, plane) - pointPlane(p, plane)));
}

export function distanceLine(p: V3, a: V3, u: V3): Answer {
  needDirection(u);
  const notes = new Notes();
  const q = footOnLine(p, a, u, "P", notes);
  if (near(p, q)) notes.tell("המרחק הוא אפס: **הנקודה על הישר**.");
  else notes.say("הנקודה הסימטרית ל-$P$ ביחס לישר: $Q$ באמצע", r`P'=2Q-P=${vec(minus(times(2, q), p))}`);
  return done(`נתונים הנקודה $P${vec(p)}$ והישר $${lineTex(a, u)}$. מצא את רגל האנך מ-$P$ לישר ואת המרחק ביניהם.`, notes, zero(dot(minus(p, q), u) / (1 + norm(u))));
}

export function pyramid(a: V3, b: V3, c: V3, s: V3): Answer {
  const base = planeThrough(a, b, c);
  const notes = new Notes();
  const u = between(a, b, "A", "B", notes);
  const v = between(a, c, "A", "C", notes);
  const w = between(a, s, "A", "S", notes);
  const n = normalOf(arrow("AB"), arrow("AC"), u, v, notes, false);
  const area = norm(n) / 2;
  notes.say("שטח הבסיס", r`S_{\triangle ABC}=\frac{1}{2}|${arrow("AB")}\times ${arrow("AC")}|=\frac{1}{2}\sqrt{${W(dot(n, n))}}${eq(area)}`);
  const m = dot(n, w);
  notes.say("הנפח לפי המכפלה המעורבת", r`V=\frac{1}{6}\left|\left(${arrow("AB")}\times ${arrow("AC")}\right)\cdot ${arrow("AS")}\right|=\frac{1}{6}\left|${dotTex(n, w)}\right|${zero(m) ? "=0" : eq(Math.abs(m) / 6)}`);
  if (zero(m)) notes.tell("הנפח הוא אפס: **ארבע הנקודות באותו מישור**.");
  else notes.say("הגובה לבסיס", r`h=\frac{3V}{S}${eq(Math.abs(m) / 2 / area)}`);
  return done(`נתונות הנקודות $A${vec(a)}$, $B${vec(b)}$, $C${vec(c)}$ ו-$S${vec(s)}$. חשב את שטח המשולש $ABC$, את נפח הפירמידה $SABC$ ואת הגובה לבסיס $ABC$.`, notes, Math.abs(pointPlane(s, base) - Math.abs(m) / 2 / area) < 1e-7);
}
