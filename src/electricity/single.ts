import type { P } from "../draw/figures";
import { axesBox } from "../physics/draw";
import { amount, br, deg, is, isPre, of, pre, rad, same, say, sayPre, type Answer } from "../physics/core";

import { Notes } from "../steps/common";
import { phasorPicture } from "./draw";

/** Questions about one circuit with a fixed shape. */
const EPS0 = 8.85e-12;

/** ε and r from two measurements of the terminal voltage and the current. */
export function battery(I1: number, V1: number, I2: number, V2: number, R: number | null): Answer & { emf: number; r: number } {
  if (I1 === I2) throw new Error("צריך שתי מדידות עם זרמים שונים");
  const r = (V1 - V2) / (I2 - I1);
  const emf = V1 + I1 * r;
  if (r < 0) throw new Error("המתח צריך לרדת כשהזרם גדל. בדקו את המדידות");
  if (emf <= 0) throw new Error("הכא״מ יצא שלילי. בדקו את המדידות");
  const n = new Notes();
  n.tell("**מתח ההדקים:** $V=\\varepsilon-Ir$. כל מדידה נותנת משוואה.");
  n.say("שתי משוואות", `\\begin{cases}${amount(V1)}=\\varepsilon-${br(I1)}r\\\\ ${amount(V2)}=\\varepsilon-${br(I2)}r\\end{cases}`);
  n.say("מחסרים את השנייה מהראשונה", `${amount(V1 - V2)}=${amount(I2 - I1)}r\\ \\Rightarrow\\ r${isPre(r, "Ω")}`);
  n.say("מציבים בראשונה", `\\varepsilon=${amount(V1)}+${br(I1)}\\cdot ${amount(r)}${is(emf, "V")}`);
  if (r) n.say("זרם הקצר, כשההתנגדות החיצונית אפס", `I_{sc}=\\frac{\\varepsilon}{r}${is(emf / r, "A")}`);
  if (R !== null) {
    if (R < 0) throw new Error("ההתנגדות החיצונית לא יכולה להיות שלילית");
    const I = emf / (R + r);
    n.say(`עם נגד של ${sayPre(R, "Ω")}`, `I=\\frac{\\varepsilon}{R+r}${isPre(I, "A")},\\qquad V=IR${isPre(I * R, "V")},\\qquad P=I^2R${isPre(I * I * R, "W")}`);
  }
  n.tell(`**בגרף** של $V$ לפי $I$: קו ישר ששיפועו $-r$, והוא חותך את ציר המתח ב-$\\varepsilon$.`);
  const end = r ? emf / r : Math.max(I1, I2) * 1.5;
  return {
    question: `כשסוללה מספקת זרם של ${say(I1, "A")}, מתח ההדקים שלה ${say(V1, "V")}. בזרם של ${say(I2, "A")} מתח ההדקים ${say(V2, "V")}. מצא את הכא"מ ואת ההתנגדות הפנימית${R === null ? "" : `, ואת הזרם כשמחברים נגד של ${sayPre(R, "Ω")}`}.`,
    steps: n.steps, verified: same(emf - I1 * r, V1, emf) && same(emf - I2 * r, V2, emf), emf, r,
    figure: axesBox([[[0, emf], [end, emf - r * end]]], { x: "I (A)", y: "V (V)" }),
  };
}

/** Lamps with the data of the maker, one after the other or side by side. */
export function lamps(list: readonly (readonly [number, number])[], how: "series" | "parallel", V: number): Answer & { P: number[] } {
  if (list.some(([p, v]) => p <= 0 || v <= 0)) throw new Error("ההספק והמתח הנקובים צריכים להיות חיוביים");
  const n = new Notes();
  const R = list.map(([p, v]) => (v * v) / p);
  list.forEach(([p, v], i) => n.say(i ? "" : "ההתנגדות של כל נורה, מהנתונים הנקובים", `R_${i + 1}=\\frac{V_0^2}{P_0}=\\frac{${amount(v)}^2}{${amount(p)}}${is(R[i], "Ω")}`));
  let P: number[];
  let volts: number[];
  if (how === "series" && list.length > 1) {
    const all = R.reduce((s, x) => s + x, 0);
    const I = V / all;
    n.say("בטור אותו זרם", `I=\\frac{V}{${R.map((_, i) => `R_${i + 1}`).join("+")}}=\\frac{${amount(V)}}{${amount(all)}}${isPre(I, "A")}`);
    P = R.map((x) => I * I * x);
    volts = R.map((x) => I * x);
    P.forEach((p, i) => n.say(i ? "" : "ההספק בפועל", `P_${i + 1}=I^2R_${i + 1}${is(p, "W")}`));
  } else {
    if (list.length > 1) n.tell("**במקביל** המתח על כל נורה הוא מתח המקור.");
    P = R.map((x) => (V * V) / x);
    volts = R.map(() => V);
    P.forEach((p, i) => n.say(i ? "" : "ההספק בפועל", `P_${i + 1}=\\frac{V^2}{R_${i + 1}}=\\frac{${amount(V)}^2}{${amount(R[i])}}${is(p, "W")}`));
  }
  const burnt = list.flatMap(([, v], i) => (volts[i] > v * 1.001 ? [i + 1] : []));
  if (burnt.length) n.tell(`המתח על נורה ${burnt.join(", ")} גדול מהמתח הנקוב, ולכן היא עלולה **להישרף**.`);
  if (list.length > 1) {
    const best = P.indexOf(Math.max(...P));
    n.tell(P.every((p) => same(p, P[0])) ? "**תשובה:** כל הנורות מאירות באותה עוצמה." : `**תשובה:** נורה ${best + 1} מאירה חזק יותר. ${how === "series" ? "בטור ההספק הגדול הוא בהתנגדות **הגדולה**." : "במקביל ההספק הגדול הוא בהתנגדות **הקטנה**."}`);
  }
  n.tell("ההתנגדות של נורת להט תלויה בטמפרטורה. כאן מניחים שהיא קבועה.");
  return {
    question: `${list.map(([p, v], i) => `על נורה ${i + 1} רשום $${of(p, "W")}$, $${of(v, "V")}$`).join(". ")}. ${list.length > 1 ? `מחברים אותן ${how === "series" ? "בטור" : "במקביל"} למקור של` : "מחברים אותה למקור של"} ${say(V, "V")}. מצא את ההספק בפועל${list.length > 1 ? " של כל נורה, ואיזו מאירה חזק יותר" : ""}.`,
    steps: n.steps,
    verified: Math.abs(P.reduce((s, p) => s + p, 0) - (how === "series" && list.length > 1 ? V * V / R.reduce((s, x) => s + x, 0) : R.reduce((s, x) => s + V * V / x, 0))) < 1e-7 * V * V,
    P,
  };
}

export interface Plates { A: number; d: number; er: number; V: number; d2: number; er2: number; joined: boolean }
/** A charged capacitor whose distance or material is changed, connected to the source or not. */
export function plates({ A, d, er, V, d2, er2, joined }: Plates): Answer & { C: [number, number]; Q: [number, number]; U: [number, number]; E: [number, number] } {
  if (er < 1 || er2 < 1) throw new Error("המקדם הדיאלקטרי הוא 1 לפחות");
  const n = new Notes();
  const C1 = (er * EPS0 * A) / d;
  const C2 = (er2 * EPS0 * A) / d2;
  const Q1 = C1 * V;
  const tex = (e: number, dist: number) => `\\frac{${e === 1 ? "" : `${amount(e)}\\cdot `}${amount(EPS0)}\\cdot ${amount(A)}}{${amount(dist)}}`;
  n.say("הקיבול ההתחלתי", `C_1=\\frac{\\varepsilon_r\\varepsilon_0A}{d}=${tex(er, d)}${isPre(C1, "F")}`);
  n.say("המטען ההתחלתי", `Q_1=C_1V_1${isPre(Q1, "C")}`);
  n.say("השדה ההתחלתי", `E_1=\\frac{V_1}{d}${is(V / d, "V/m")}`);
  n.say("האנרגיה ההתחלתית", `U_1=\\tfrac12C_1V_1^2${isPre((C1 * V * V) / 2, "J")}`);
  n.say("הקיבול אחרי השינוי", `C_2=${tex(er2, d2)}${isPre(C2, "F")}`);
  let [Q2, V2] = [C2 * V, V];
  if (joined) {
    n.tell("**הקבל מחובר למקור,** ולכן המתח נשאר קבוע: $V_2=V_1$.");
    n.say("המטען החדש", `Q_2=C_2V_2${isPre(Q2, "C")}`);
  } else {
    [Q2, V2] = [Q1, Q1 / C2];
    n.tell("**הקבל נותק מהמקור,** ולכן המטען נשאר קבוע: $Q_2=Q_1$.");
    n.say("המתח החדש", `V_2=\\frac{Q_2}{C_2}${isPre(V2, "V")}`);
  }
  n.say("השדה החדש", `E_2=\\frac{V_2}{d_2}${is(V2 / d2, "V/m")}`);
  const U = [(Q1 * V) / 2, (Q2 * V2) / 2] as [number, number];
  n.say("האנרגיה החדשה", `U_2=\\tfrac12Q_2V_2${isPre(U[1], "J")}`);
  const more = U[1] > U[0] * (1 + 1e-9);
  if (!same(U[0], U[1])) n.tell(joined
    ? `האנרגיה בקבל ${more ? "גדלה" : "קטנה"}. גם המקור החליף אנרגיה: דרכו עבר מטען של ${sayPre(Math.abs(Q2 - Q1), "C")}.`
    : more ? "האנרגיה גדלה: הלוחות מושכים זה את זה, ומי שהרחיק אותם (או הוציא את החומר) עשה עבודה." : "האנרגיה קטנה: השדה עצמו משך את החומר או את הלוחות, ועשה עבודה.");
  // the energy again, from the density of the energy in the field
  const field = 0.5 * er2 * EPS0 * (V2 / d2) ** 2 * A * d2;
  return {
    question: `קבל לוחות: שטח כל לוח $A=${of(A, "m^2")}$, המרחק ביניהם $d=${pre(d, "m")}$${er === 1 ? " וביניהם אוויר" : `, וביניהם חומר שמקדמו הדיאלקטרי $\\varepsilon_r=${amount(er)}$`}. הוא נטען למתח ${say(V, "V")}, ו${joined ? "נשאר מחובר למקור" : "אחר כך נותק מהמקור"}. ${[d2 !== d ? `שינו את המרחק ל-$${pre(d2, "m")}$` : "", er2 !== er ? (er2 === 1 ? "הוציאו את החומר" : `מילאו את הרווח בחומר שמקדמו $\\varepsilon_r=${amount(er2)}$`) : ""].filter(Boolean).join(" ו") || "לא שינו דבר"}. מצא את הקיבול, המטען, המתח, השדה והאנרגיה לפני ואחרי.`,
    steps: n.steps, verified: same(field, U[1]), C: [C1, C2], Q: [Q1, Q2], U, E: [V / d, V2 / d2],
  };
}

export interface First { kind: "RC" | "RL"; mode: "charge" | "discharge"; V: number; R: number; X: number; t: number | null; goal: number | null }
/** RC or RL: x(t) = x∞ + (x₀ − x∞)e^(−t/τ). `goal` is a voltage of the capacitor, or a current of the coil. */
export function firstOrder({ kind, mode, V, R, X, t, goal }: First): Answer & { tau: number; end: number; when: number | null } {
  const n = new Notes();
  const rc = kind === "RC";
  const up = mode === "charge";
  const tau = rc ? R * X : X / R;
  const end = rc ? V : V / R;
  const [q, u] = rc ? ["V_C", "V"] : ["I", "A"];
  n.tell(rc ? (up ? "**ברגע הסגירה** הקבל לא טעון, והמתח עליו אפס: הוא מתנהג כמו חוט. **אחרי זמן רב** אין זרם, וכל מתח המקור על הקבל." : "**הקבל טעון** ונפרק דרך הנגד. המתח עליו רציף, ויורד לאפס.")
    : up ? "**הזרם בסליל רציף.** ברגע הסגירה הוא אפס, וכל המתח על הסליל. אחרי זמן רב הסליל הוא חוט, והזרם נקבע רק על ידי הנגד." : "**הזרם בסליל רציף.** כשמנתקים את המקור והזרם נסגר דרך הנגד, הוא יורד לאפס בהדרגה.");
  n.say("קבוע הזמן", `\\tau=${rc ? "RC" : "\\frac LR"}${isPre(tau, "s")}`);
  n.say(rc ? "משוואת הלולאה" : "משוואת הלולאה", rc ? `RC\\frac{dV_C}{dt}+V_C=${up ? amount(V) : "0"}` : `L\\frac{dI}{dt}+RI=${up ? amount(V) : "0"}`);
  if (!rc) n.say(up ? "הזרם הסופי" : "הזרם ההתחלתי", `${up ? "I_\\infty" : "I_0"}=\\frac{V}{R}${isPre(end, "A")}`);
  const e = `e^{-t/${amount(tau)}}`;
  n.say(up ? "הפתרון" : "הפתרון: דעיכה", `${q}(t)=${up ? `${amount(end)}\\left(1-${e}\\right)` : `${amount(end)}${e}`}\\ \\mathrm{${u}}`);
  n.say(rc ? "הזרם במעגל" : "המתח על הסליל", rc ? `I(t)=\\frac{${amount(V)}}{${amount(R)}}${e},\\qquad I(0)${isPre(V / R, "A")}` : `|V_L(t)|=${amount(V)}\\,${e},\\qquad |V_L(0)|=${of(V, "V")}`);
  const at = (s: number) => end * (up ? 1 - Math.exp(-s / tau) : Math.exp(-s / tau));
  if (t !== null) {
    if (t < 0) throw new Error("הזמן לא יכול להיות שלילי");
    n.say(`אחרי ${sayPre(t, "s")}`, `${q}=${up ? `${amount(end)}\\left(1-e^{-${amount(t / tau)}}\\right)` : `${amount(end)}e^{-${amount(t / tau)}}`}${isPre(at(t), u)}`);
  }
  let when: number | null = null;
  if (goal !== null) {
    if (goal < 0 || goal >= end || (!up && goal === 0)) throw new Error(`הערך המבוקש צריך להיות בין 0 ל-${amount(end).replace(/\\cdot /, "·")}`);
    const f = up ? 1 - goal / end : goal / end;
    when = -tau * Math.log(f);
    n.say(`מתי $${q}=${pre(goal, u)}$`, `e^{-t/\\tau}=${up ? `1-\\frac{${amount(goal)}}{${amount(end)}}` : `\\frac{${amount(goal)}}{${amount(end)}}`}${is(f)}`);
    if (when) n.say("לוקחים לוגריתם", `t=-\\tau\\ln ${amount(f)}${isPre(when, "s")}`);
  }
  n.say(`האנרגיה ${up ? "שנאגרת בסוף" : "שנהפכת לחום"}`, rc ? `U=\\tfrac12CV^2${isPre((X * V * V) / 2, "J")}` : `U=\\tfrac12LI^2${isPre((X * end * end) / 2, "J")}`);
  // the derivative of the solution, put back in the equation
  const ok = [0.1, 0.7, 2.3].every((k) => { const s = k * tau; const h = tau * 1e-5; const d = (at(s + h) - at(s - h)) / (2 * h); return Math.abs(tau * d + at(s) - (up ? end : 0)) < 1e-6 * end; }) && (when === null || same(at(when), goal!, end));
  const curve = Array.from({ length: 41 }, (_, i): P => [(5 * tau * i) / 40, at((5 * tau * i) / 40)]);
  const [part, value] = rc ? ["קבל", `$C=${pre(X, "F")}$`] : ["סליל", `$L=${pre(X, "H")}$`];
  return {
    question: up
      ? `${part} ${value}${rc ? " לא טעון" : ""} ונגד $R=${pre(R, "Ω")}$ מחוברים בטור למקור של ${sayPre(V, "V")}. ברגע $t=0$ סוגרים את המפסק. מצא את קבוע הזמן, ואת ${rc ? "המתח על הקבל" : "הזרם"} כפונקציה של הזמן.`
      : rc ? `קבל ${value} שנטען למתח ${sayPre(V, "V")} נפרק דרך נגד $R=${pre(R, "Ω")}$. מצא את קבוע הזמן, ואת המתח על הקבל כפונקציה של הזמן.`
        : `סליל ${value} ונגד $R=${pre(R, "Ω")}$ מחוברים זמן רב למקור של ${sayPre(V, "V")}. ברגע $t=0$ מחליפים את המקור בחוט. מצא את קבוע הזמן, ואת הזרם כפונקציה של הזמן.`,
    steps: n.steps, verified: ok, tau, end, when,
    figure: axesBox([curve], { x: "t (s)", y: rc ? "Vc (V)" : "I (A)" }, { marks: false }),
    ...(rc ? { sim: { id: "rc" as const, state: { R, C: X, V, up, t: 1 } } } : {}),
  };
}

export interface Rlc { R: number; L: number; C: number; V0: number; E: number }
/** The voltage of the capacitor in a series RLC, from V₀ and no current. E is the source, zero when there is none. */
export function rlc({ R, L, C, V0, E }: Rlc): Answer & { v: (t: number) => number; type: "under" | "critical" | "over" | "none" } {
  if (V0 === E) throw new Error("המתח ההתחלתי שווה למתח המקור, ולכן שום דבר לא משתנה");
  const n = new Notes();
  const a = R / (2 * L);
  const w0 = 1 / Math.sqrt(L * C);
  const A = V0 - E;
  n.say("משוואת הלולאה", `L\\frac{dI}{dt}+RI+V_C=${amount(E)},\\qquad I=C\\frac{dV_C}{dt}`);
  n.say("ולכן", `V_C''+\\frac RLV_C'+\\frac{1}{LC}V_C=${E ? `\\frac{${amount(E)}}{LC}` : "0"}`);
  n.say("הריסון והתדירות העצמית", `\\alpha=\\frac{R}{2L}${is(a, "s^{-1}")},\\qquad\\omega_0=\\frac{1}{\\sqrt{LC}}${is(w0, "rad/s")}`);
  const plus = E ? `${amount(E)}` : "";
  const join = (first: string) => (plus ? `${plus}${first.startsWith("-") ? "" : "+"}${first}` : first);
  let v: (t: number) => number;
  let type: "under" | "critical" | "over" | "none";
  let slow = a;
  if (R === 0) {
    type = "none";
    n.tell("**אין נגד,** ולכן התנודות לא דועכות.");
    v = (t) => E + A * Math.cos(w0 * t);
    n.say("הפתרון", `V_C(t)=${join(`${amount(A)}\\cos\\left(${amount(w0)}t\\right)`)}`);
  } else if (Math.abs(a - w0) < 1e-9 * w0) {
    type = "critical";
    n.tell("$\\alpha=\\omega_0$: **ריסון קריטי.** לאופייני שורש כפול $s=-\\alpha$.");
    n.say("צורת הפתרון", `V_C=${join(`\\left(A+Bt\\right)e^{-\\alpha t}`)}`);
    n.say("תנאי ההתחלה $V_C(0)$ ו-$V_C'(0)=0$", `A=${amount(A)},\\qquad B=\\alpha A${is(a * A)}`);
    v = (t) => E + A * (1 + a * t) * Math.exp(-a * t);
    n.say("הפתרון", `V_C(t)=${join(`\\left(${amount(A)}${a * A < 0 ? "-" : "+"}${amount(Math.abs(a * A))}t\\right)e^{-${amount(a)}t}`)}`);
  } else if (a < w0) {
    type = "under";
    const w = Math.sqrt(w0 * w0 - a * a);
    const B = (a * A) / w;
    n.tell("$\\alpha<\\omega_0$: **תת-ריסון.** תנודות שדועכות.");
    n.say("תדירות התנודות", `\\omega_d=\\sqrt{\\omega_0^2-\\alpha^2}${is(w, "rad/s")}`);
    n.say("צורת הפתרון", `V_C=${join(`e^{-\\alpha t}\\left(A\\cos\\omega_dt+B\\sin\\omega_dt\\right)`)}`);
    n.say("תנאי ההתחלה $V_C(0)$ ו-$V_C'(0)=0$", `A=${amount(A)},\\qquad B=\\frac{\\alpha A}{\\omega_d}${is(B)}`);
    v = (t) => E + Math.exp(-a * t) * (A * Math.cos(w * t) + B * Math.sin(w * t));
    n.say("הפתרון", `V_C(t)=${join(`e^{-${amount(a)}t}\\left(${amount(A)}\\cos ${amount(w)}t${B < 0 ? "-" : "+"}${amount(Math.abs(B))}\\sin ${amount(w)}t\\right)`)}`);
  } else {
    type = "over";
    // the slow root without subtracting two close numbers
    const d = Math.sqrt(a * a - w0 * w0);
    const s2 = -a - d;
    const s1 = (w0 * w0) / s2;
    slow = -s1;
    const A1 = (A * s2) / (s2 - s1);
    const A2 = (-A * s1) / (s2 - s1);
    n.tell("$\\alpha>\\omega_0$: **ריסון יתר.** שתי דעיכות, בלי תנודות.");
    n.say("שורשי האופייני", `s_{1,2}=-\\alpha\\pm\\sqrt{\\alpha^2-\\omega_0^2}:\\qquad s_1${is(s1)},\\quad s_2${is(s2)}`);
    n.say("תנאי ההתחלה", `\\begin{cases}A_1+A_2=${amount(A)}\\\\ s_1A_1+s_2A_2=0\\end{cases}`);
    v = (t) => E + A1 * Math.exp(s1 * t) + A2 * Math.exp(s2 * t);
    n.say("הפתרון", `V_C(t)=${join(`${amount(A1)}e^{${amount(s1)}t}${A2 < 0 ? "-" : "+"}${amount(Math.abs(A2))}e^{${amount(s2)}t}`)}`);
  }
  n.say("לריסון קריטי דרוש", `R=2\\sqrt{\\frac LC}${isPre(2 * Math.sqrt(L / C), "Ω")}`);
  // followed with small steps from the start, by the method of Runge and Kutta
  const T = type === "none" ? (4 * Math.PI) / w0 : type === "over" ? 3 / slow : 4 / a;
  const f = ([x, y]: P): P => [y, (E - x) * w0 * w0 - 2 * a * y];
  // a very strong damping is followed only at its beginning, where both exponents matter
  const end = Math.min(T, 1500 / (a + w0));
  const steps = Math.max(4000, Math.ceil(end * (a + w0) * 40));
  const h = end / steps;
  let s: P = [V0, 0];
  let ok = true;
  for (let i = 1; i <= steps; i++) {
    const k1 = f(s);
    const k2 = f([s[0] + (h / 2) * k1[0], s[1] + (h / 2) * k1[1]]);
    const k3 = f([s[0] + (h / 2) * k2[0], s[1] + (h / 2) * k2[1]]);
    const k4 = f([s[0] + h * k3[0], s[1] + h * k3[1]]);
    s = [s[0] + (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), s[1] + (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])];
    if (i % 500 === 0 && Math.abs(s[0] - v(i * h)) > 1e-4 * Math.abs(A)) ok = false;
  }
  return {
    question: `נגד $R=${pre(R, "Ω")}$, סליל $L=${pre(L, "H")}$ וקבל $C=${pre(C, "F")}$ מחוברים בטור${E ? ` למקור של ${sayPre(E, "V")}` : ""}. ${V0 ? `הקבל טעון למתח ${sayPre(V0, "V")}` : "הקבל לא טעון"}, וברגע $t=0$ סוגרים את המפסק, כשאין זרם. מצא את המתח על הקבל כפונקציה של הזמן.`,
    steps: n.steps, verified: ok, v, type,
    figure: axesBox([Array.from({ length: 161 }, (_, i): P => [(T * i) / 160, v((T * i) / 160)])], { x: "t (s)", y: "Vc (V)" }, { marks: false }),
  };
}

export interface Series { R: number; L: number | null; C: number | null; V: number; f: number }
/** Resistor, coil and capacitor in series, in an alternating current. V is an effective value. */
export function seriesAc({ R, L, C, V, f }: Series): Answer & { Z: number; I: number; phi: number; P: number } {
  if (!R && !L && !C) throw new Error("צריך לפחות רכיב אחד");
  const n = new Notes();
  const w = 2 * Math.PI * f;
  n.say("התדירות הזוויתית", `\\omega=2\\pi f=2\\pi\\cdot ${amount(f)}${is(w, "rad/s")}`);
  const XL = L ? w * L : 0;
  const XC = C ? 1 / (w * C) : 0;
  if (L) n.say("ההיגב של הסליל", `X_L=\\omega L${isPre(XL, "Ω")}`);
  if (C) n.say("ההיגב של הקבל", `X_C=\\frac{1}{\\omega C}${isPre(XC, "Ω")}`);
  const X = Math.abs(XL - XC) < 1e-9 * (XL + XC) ? 0 : XL - XC;
  const Z = Math.hypot(R, X);
  if (Z === 0) throw new Error("העכבה אפס: תהודה בלי נגד, והזרם לא חסום");
  const xs = L && C ? "\\left(X_L-X_C\\right)" : L ? "X_L" : "X_C";
  n.say("העכבה", `Z=\\sqrt{R^2+${xs}^2}${isPre(Z, "Ω")}`);
  const I = V / Z;
  n.say("הזרם האפקטיבי", `I=\\frac VZ=\\frac{${amount(V)}}{${amount(Z)}}${isPre(I, "A")}`);
  if (R) n.say("המתח על הנגד", `V_R=IR${isPre(I * R, "V")}`);
  if (L) n.say("המתח על הסליל", `V_L=IX_L${isPre(I * XL, "V")}`);
  if (C) n.say("המתח על הקבל", `V_C=IX_C${isPre(I * XC, "V")}`);
  const phi = deg(Math.atan2(X, R));
  n.say("המופע", R ? `\\tan\\varphi=\\frac{${L && C ? "X_L-X_C" : L ? "X_L" : "-X_C"}}{R}${is(X / R)}\\ \\Rightarrow\\ \\varphi${is(phi)}^{\\circ}` : `\\varphi=${X > 0 ? "" : "-"}90^{\\circ}`);
  n.tell(X === 0 ? "**תהודה או מעגל התנגדותי:** המתח והזרם באותו מופע." : X > 0 ? "$\\varphi>0$: המתח **מקדים** את הזרם. המעגל השראותי." : "$\\varphi<0$: הזרם **מקדים** את המתח. המעגל קיבולי.");
  const P = V * I * Math.cos(rad(phi));
  n.say("ההספק הממוצע", `P=VI\\cos\\varphi=I^2R${isPre(R ? P : 0, "W")}`);
  if (L && C) {
    const w0 = 1 / Math.sqrt(L * C);
    n.say("תדירות התהודה", `f_0=\\frac{1}{2\\pi\\sqrt{LC}}${isPre(w0 / (2 * Math.PI), "Hz")}`);
    if (R) n.say("בתהודה הזרם מרבי, וגורם הטיב", `I_{\\max}=\\frac VR${isPre(V / R, "A")},\\qquad Q=\\frac{\\omega_0L}{R}${is((w0 * L) / R)}`);
  }
  // the average of v·i over one period, with the current that solves the differential equation
  let sum = 0;
  let worst = 0;
  const [Vm, Im] = [V * Math.SQRT2, I * Math.SQRT2];
  for (let k = 0; k < 720; k++) {
    const a = (2 * Math.PI * k) / 720;
    const v = Vm * Math.cos(a);
    const i = Im * Math.cos(a - rad(phi));
    sum += v * i;
    worst = Math.max(worst, Math.abs(R * i - XL * Im * Math.sin(a - rad(phi)) + XC * Im * Math.sin(a - rad(phi)) - v));
  }
  return {
    question: `${[R ? `נגד $R=${pre(R, "Ω")}$` : "", L ? `סליל $L=${pre(L, "H")}$` : "", C ? `קבל $C=${pre(C, "F")}$` : ""].filter(Boolean).join(", ")} ${[R, L, C].filter(Boolean).length > 1 ? "מחוברים בטור למקור" : "מחובר למקור"} מתח חילופין שערכו האפקטיבי ${sayPre(V, "V")} ותדירותו ${sayPre(f, "Hz")}. מצא את העכבה, את הזרם, את המתח על כל רכיב, את המופע ואת ההספק.`,
    steps: n.steps, verified: Math.abs(sum / 720 - (R ? P : 0)) < 1e-6 * V * I && worst < 1e-6 * (Vm + Im * (XL + XC)), Z, I, phi, P: R ? P : 0,
    figure: phasorPicture(I * R, I * XL, I * XC),
    ...(R ? { sim: { id: "resonance" as const, state: { R, L: L ?? 0, C: C ?? 0, V, f } } } : {}),
  };
}

/** A capacitor beside an inductive load, so that the current from the source gets smaller. */
export function powerFactor(P: number, V: number, f: number, c1: number, c2: number): Answer & { C: number } {
  if (c1 <= 0 || c1 >= 1 || c2 <= c1 || c2 > 1) throw new Error("גורם ההספק הנוכחי בין 0 ל-1, והרצוי גדול ממנו ולא יותר מ-1");
  const n = new Notes();
  const w = 2 * Math.PI * f;
  const [t1, t2] = [c1, c2].map((c) => Math.sqrt(1 - c * c) / c);
  n.tell("**הקבל מחובר במקביל לעומס,** ולכן המתח וההספק $P$ של העומס לא משתנים. הקבל מספק חלק מההספק ההיגבי.");
  n.say("הזרם לפני התיקון", `I_1=\\frac{P}{V\\cos\\varphi_1}${isPre(P / (V * c1), "A")}`);
  n.say("ההספק ההיגבי לפני", `Q_1=P\\tan\\varphi_1=${amount(P)}\\cdot ${amount(t1)}${isPre(P * t1, "VAR")}`);
  n.say("ההספק ההיגבי הרצוי", `Q_2=P\\tan\\varphi_2${isPre(P * t2, "VAR")}`);
  const Qc = P * (t1 - t2);
  n.say("הקבל מספק את ההפרש", `Q_C=Q_1-Q_2${isPre(Qc, "VAR")}`);
  const C = Qc / (w * V * V);
  n.say("ומכיוון ש-$Q_C=\\omega CV^2$", `C=\\frac{Q_C}{\\omega V^2}=\\frac{${amount(Qc)}}{2\\pi\\cdot ${amount(f)}\\cdot ${amount(V)}^2}${isPre(C, "F")}`);
  n.say("הזרם אחרי התיקון", `I_2=\\frac{P}{V\\cos\\varphi_2}${isPre(P / (V * c2), "A")}`);
  n.say("האובדן בקו, $I^2R$, קטן פי", `\\left(\\frac{I_1}{I_2}\\right)^2=\\left(\\frac{\\cos\\varphi_2}{\\cos\\varphi_1}\\right)^2${is((c2 / c1) ** 2)}`);
  // the currents of the load and of the capacitor added as complex numbers
  const [re, im] = [P / V, -(P * t1) / V + w * C * V];
  return {
    question: `עומס השראותי צורך ${sayPre(P, "W")} במתח אפקטיבי של ${sayPre(V, "V")} ובתדירות ${sayPre(f, "Hz")}, עם גורם הספק $${amount(c1)}$. איזה קבל צריך לחבר במקביל כדי שגורם ההספק יהיה $${amount(c2)}$?`,
    steps: n.steps, verified: same(re / Math.hypot(re, im), c2), C,
  };
}
