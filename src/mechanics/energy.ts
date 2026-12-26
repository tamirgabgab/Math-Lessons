import { amount, br, cos, deg, G_FIELD, is, of, rad, same, say, sq, tidy, type Answer, type FieldDef, type Given, type Subject } from "../physics/core";
import { Notes } from "../steps/common";

export type EnergyKey = "m" | "v1" | "h1" | "x1" | "v2" | "h2" | "x2" | "k" | "mu" | "d" | "W";
const SYMBOL: Record<EnergyKey, [string, string, string]> = {
  m: ["m", "kg", "המסה"], v1: ["v_1", "m/s", "המהירות בהתחלה"], h1: ["h_1", "m", "הגובה בהתחלה"], x1: ["x_1", "m", "הכיווץ בהתחלה"],
  v2: ["v_2", "m/s", "המהירות בסוף"], h2: ["h_2", "m", "הגובה בסוף"], x2: ["x_2", "m", "הכיווץ בסוף"],
  k: ["k", "N/m", "קבוע הקפיץ"], mu: ["\\mu", "", "מקדם החיכוך"], d: ["d", "m", "הדרך עם חיכוך"], W: ["W", "J", "העבודה של הכוח החיצוני"],
};

/** E₁ + W − f·d = E₂ with one unknown. Between the two states anything may happen, as long as the energy is counted. */
export function energy(given: Partial<Record<EnergyKey, number>>, ask: EnergyKey, g: number, angle: number): Answer & { value: number } {
  const n = new Notes();
  const squared = /^[vx]/.test(ask);
  const value = (key: EnergyKey, s: number) => (key === ask ? s : given[key] ?? 0);
  // v and x appear only squared, so the balance is linear in v² or x²
  const two = (key: EnergyKey, s: number) => (key === ask ? s : (given[key] ?? 0) ** 2);
  const m = (s: number) => value("m", s);
  const friction = (s: number) => value("mu", s) * m(s) * g * cos(angle) * value("d", s);
  const balance = (s: number) => (m(s) * two("v1", s)) / 2 + m(s) * g * value("h1", s) + (value("k", s) * two("x1", s)) / 2 + value("W", s) - friction(s)
    - (m(s) * two("v2", s)) / 2 - m(s) * g * value("h2", s) - (value("k", s) * two("x2", s)) / 2;
  const has = (...keys: EnergyKey[]) => keys.every((x) => x === ask || (given[x] ?? 0) !== 0);
  if (!has("m")) throw new Error("חסרה מסה");
  const N = (key: EnergyKey, square = false) => (key === ask ? `${SYMBOL[key][0]}${square ? "^2" : ""}` : square ? sq(given[key] ?? 0) : br(given[key] ?? 0));
  type Term = [on: boolean, name: string, numbers: string];
  const kinetic = (v: EnergyKey): Term => [has(v), `\\tfrac12mv_${v[1]}^2`, `\\tfrac12\\cdot ${N("m")}\\cdot ${N(v, true)}`];
  const height = (h: EnergyKey): Term => [has(h), `mgh_${h[1]}`, `${N("m")}\\cdot ${amount(g)}\\cdot ${N(h)}`];
  const elastic = (x: EnergyKey): Term => [has("k", x), `\\tfrac12kx_${x[1]}^2`, `\\tfrac12\\cdot ${N("k")}\\cdot ${N(x, true)}`];
  const slope = angle ? `\\cos ${of(angle, "°")}` : "";
  const rub: Term = [has("mu", "d"), `\\mu mg${angle ? "\\cos\\alpha\\," : ""}d`, `${N("mu")}\\cdot ${N("m")}\\cdot ${amount(g)}${slope ? `\\cdot ${slope}` : ""}\\cdot ${N("d")}`];
  const write = (terms: Term[], i: 1 | 2) => terms.filter((t) => t[0]).map((t) => t[i]).join("+") || "0";
  const start = [kinetic("v1"), height("h1"), elastic("x1"), [has("W"), "W", N("W")] as Term];
  const end = [kinetic("v2"), height("h2"), elastic("x2")];
  const line = (i: 1 | 2) => `${write(start, i)}${rub[0] ? `-${rub[i]}` : ""}=${write(end, i)}`;
  n.tell(rub[0] || has("W") ? "**האנרגיה המכנית לא נשמרת:** כוחות לא משמרים עושים עבודה, ומוסיפים אותה למאזן." : "**האנרגיה המכנית נשמרת:** רק הכובד והקפיץ עושים עבודה.");
  n.say("המאזן בין המצב הראשון לשני", rub[0] || has("W") ? "E_1+W_{nc}=E_2" : "E_1=E_2");
  n.say("כל האנרגיות", line(1));
  n.say("מציבים", line(2));
  const [at0, at1] = [balance(0), balance(1)];
  const slopeOf = at1 - at0;
  if (Math.abs(slopeOf) < 1e-15) throw new Error(`${SYMBOL[ask][2]} לא מופיעה במאזן עם הנתונים האלה, ולכן אי אפשר למצוא אותה`);
  const s = tidy(-at0 / slopeOf, 1);
  if (squared && s < 0) throw new Error("אין מצב כזה: אין מספיק אנרגיה כדי להגיע אליו");
  const answer = squared ? Math.sqrt(s) : s;
  const [symbol, u] = SYMBOL[ask];
  if (squared) n.say("מבודדים", `${symbol}^2${is(s, ask[0] === "v" ? "m^2/s^2" : "m^2")}`);
  n.say(squared ? "ומכאן" : "מבודדים", `${symbol}${is(answer, u)}`);
  if (rub[0] && ask !== "mu" && ask !== "d" && ask !== "m") n.say("האנרגיה שהפכה לחום", `f_kd${is(friction(s), "J")}`);
  if (!squared && answer < 0 && ask !== "W" && !ask.startsWith("h")) throw new Error("יצא ערך שלילי, ולכן הנתונים סותרים זה את זה");
  // checked by putting the answer back
  const full = { ...given, [ask]: answer } as Record<EnergyKey, number>;
  const v = (k: EnergyKey) => full[k] ?? 0;
  const [E1, E2] = [(v("m") * v("v1") ** 2) / 2 + v("m") * g * v("h1") + (v("k") * v("x1") ** 2) / 2, (v("m") * v("v2") ** 2) / 2 + v("m") * g * v("h2") + (v("k") * v("x2") ** 2) / 2];
  const lost = v("mu") * v("m") * g * cos(angle) * v("d");
  const list = (keys: EnergyKey[]) => keys.filter((x) => x !== ask && (given[x] ?? 0) !== 0).map((x) => `$${SYMBOL[x][0]}=${of(given[x]!, SYMBOL[x][1])}$`).join(", ");
  const first = list(["v1", "h1", "x1"]);
  const second = list(["v2", "h2", "x2"]);
  return {
    question: `גוף${has("m") && ask !== "m" ? ` שמסתו ${say(given.m!, "kg")}` : ""} עובר ממצב 1 למצב 2. בהתחלה: ${first || (ask.endsWith("1") ? "לא ידוע" : "במנוחה, בגובה אפס")}. בסוף: ${second || (ask.endsWith("2") ? "לא ידוע" : "במנוחה, בגובה אפס")}.${list(["k"]) ? ` קבוע הקפיץ ${list(["k"])}.` : ""}${has("mu", "d") ? ` בדרך יש חיכוך: ${list(["mu", "d"])}${angle ? `, על מישור בזווית $${of(angle, "°")}$` : ""}.` : ""}${ask !== "W" && has("W") ? ` כוח חיצוני עושה עבודה של ${say(given.W!, "J")}.` : ""} ($g=${of(g, "m/s^2")}$). מצא את ${SYMBOL[ask][2]}.`,
    steps: n.steps,
    verified: same(E1 + v("W") - lost, E2, Math.abs(E1) + Math.abs(lost)),
    value: answer,
  };
}

export function lift(m: number, h: number, t: number, eta: number, g: number): Answer & { input: number } {
  if (eta <= 0 || eta > 100) throw new Error("הנצילות צריכה להיות בין 0 ל-100 אחוזים");
  const n = new Notes();
  const W = m * g * h;
  n.say("העבודה המועילה, הרמה במהירות קבועה", `W=mgh=${amount(m)}\\cdot ${amount(g)}\\cdot ${amount(h)}${is(W, "J")}`);
  n.say("ההספק המועיל", `P=\\frac{W}{t}=\\frac{${amount(W)}}{${amount(t)}}${is(W / t, "W")}`);
  const input = W / t / (eta / 100);
  if (eta < 100) n.say("ההספק שהמנוע צורך", `P_{in}=\\frac{P}{\\eta}=\\frac{${amount(W / t)}}{${amount(eta / 100)}}${is(input, "W")}`);
  const E = (input * t) / 3.6e6;
  n.say("האנרגיה שנצרכה בקילוואט-שעה", `E=P_{in}t${is(input * t, "J")}${is(E, "kWh")}`);
  return { question: `מנוע מרים משא של ${say(m, "kg")} לגובה ${say(h, "m")} במהירות קבועה תוך ${say(t, "s")}. הנצילות $${amount(eta)}\\%$ ($g=${of(g, "m/s^2")}$). מצא את ההספק המועיל, את ההספק שהמנוע צורך ואת האנרגיה שנצרכה.`, steps: n.steps, verified: same(((input * eta) / 100) * t, m * g * h), input };
}

export type Hit = "plastic" | "elastic" | "e" | "known";
/** Two bodies on one line. The signs of the velocities are their directions. */
export function collision({ m1, v1, m2, v2, kind, e = 0, u1: seen = 0, dt = null }: { m1: number; v1: number; m2: number; v2: number; kind: Hit; e?: number; u1?: number; dt?: number | null }): Answer & { u1: number; u2: number; lost: number } {
  if (kind !== "known" && v1 <= v2) throw new Error("הגופים לא מתנגשים: הראשון, שנמצא משמאל, צריך להיות מהיר מהשני");
  if (kind === "e" && (e < 0 || e > 1)) throw new Error("מקדם התקומה הוא בין 0 ל-1");
  const n = new Notes();
  const p = m1 * v1 + m2 * v2;
  n.tell("**כיוון חיובי ימינה.** אין כוח חיצוני בכיוון התנועה, ולכן התנע הכולל נשמר.");
  let [u1, u2] = [0, 0];
  if (kind === "plastic") {
    n.say("אחרי ההתנגשות הם נעים יחד", "m_1v_1+m_2v_2=(m_1+m_2)u");
    u1 = u2 = tidy(p / (m1 + m2), Math.abs(v1) + Math.abs(v2));
    n.say("המהירות המשותפת", `u=\\frac{${amount(m1)}\\cdot ${br(v1)}+${amount(m2)}\\cdot ${br(v2)}}{${amount(m1 + m2)}}${is(u1, "m/s")}`);
  } else if (kind === "known") {
    u1 = seen;
    n.say("שימור תנע", "m_1v_1+m_2v_2=m_1u_1+m_2u_2");
    n.say("מציבים", `${amount(p)}=${amount(m1)}\\cdot ${br(u1)}+${amount(m2)}u_2`);
    u2 = tidy((p - m1 * u1) / m2, Math.abs(v1) + Math.abs(v2) + Math.abs(u1));
    n.say("ומכאן", `u_2${is(u2, "m/s")}`);
    if (u2 < u1 - 1e-9) n.tell("**שים לב:** יצא ש-$u_1>u_2$, כלומר הגוף הראשון עובר דרך השני. בודקים את הנתונים ואת הסימנים.");
  } else {
    const c = kind === "elastic" ? 1 : e;
    n.say("שימור תנע", `${amount(m1)}\\cdot ${br(v1)}+${amount(m2)}\\cdot ${br(v2)}=${amount(m1)}u_1+${amount(m2)}u_2`);
    if (kind === "elastic") n.say("בהתנגשות אלסטית גם האנרגיה הקינטית נשמרת, ומכאן", "v_1+u_1=v_2+u_2");
    else n.say("מקדם התקומה", "e=\\frac{u_2-u_1}{v_1-v_2}");
    const gap = c * (v1 - v2);
    n.say("ולכן", `u_2=u_1${gap < 0 ? "-" : "+"}${amount(Math.abs(gap))}`);
    const size = Math.abs(v1) + Math.abs(v2);
    u1 = tidy((p - m2 * gap) / (m1 + m2), size);
    u2 = tidy(u1 + gap, size);
    n.say("מציבים בשימור התנע", `${amount(p)}=${amount(m1 + m2)}u_1+${amount(m2 * gap)}\\ \\Rightarrow\\ u_1${is(u1, "m/s")}`);
    n.say("ומכאן", `u_2${is(u2, "m/s")}`);
    if (kind === "elastic" && m1 === m2) n.tell("המסות שוות, ולכן הגופים החליפו מהירויות.");
  }
  const [K1, K2] = [(m1 * v1 ** 2 + m2 * v2 ** 2) / 2, (m1 * u1 ** 2 + m2 * u2 ** 2) / 2];
  n.say("האנרגיה הקינטית לפני", `E_1=\\tfrac12m_1v_1^2+\\tfrac12m_2v_2^2${is(K1, "J")}`);
  n.say("ואחרי", `E_2${is(tidy(K2, K1), "J")}`);
  const lost = tidy(K1 - K2, K1);
  n.tell(lost === 0 ? "האנרגיה נשמרה, ולכן ההתנגשות אלסטית." : lost > 0 ? `הלכו לאיבוד ${say(lost, "J")}.` : `**שים לב:** האנרגיה הקינטית גדלה ב-${say(-lost, "J")}. זה אפשרי רק אם השתחררה אנרגיה, למשל מקפיץ או מפיצוץ.`);
  if (dt) {
    const J = m1 * (u1 - v1);
    n.say("המתקף על הגוף הראשון", `J=m_1(u_1-v_1)${is(tidy(J, m1 * Math.abs(v1)), "N·s")}`);
    n.say("הכוח הממוצע בזמן המגע", `F=\\frac{J}{\\Delta t}=\\frac{${amount(J)}}{${amount(dt)}}${is(J / dt, "N")}`);
  }
  const name = { plastic: "ההתנגשות פלסטית, והגופים נדבקים", elastic: "ההתנגשות אלסטית לחלוטין", e: `מקדם התקומה הוא $${amount(e)}$`, known: `מיד אחרי ההתנגשות מהירות הראשון $${of(u1, "m/s")}$` }[kind];
  return {
    question: `גוף $m_1=${of(m1, "kg")}$ נע במהירות $v_1=${of(v1, "m/s")}$, ומתנגש בגוף $m_2=${of(m2, "kg")}$ ${v2 === 0 ? "שנמצא במנוחה" : `שנע במהירות $v_2=${of(v2, "m/s")}$`}. ${name}${dt ? `, ומשך המגע ${say(dt, "s")}` : ""}. מצא את המהירויות אחרי ההתנגשות ואת אובדן האנרגיה הקינטית${dt ? ", ואת הכוח הממוצע" : ""}.`,
    steps: n.steps,
    verified: same(m1 * u1 + m2 * u2, p, m1 * Math.abs(v1) + m2 * Math.abs(v2)) && (kind !== "elastic" || same(K1, K2)),
    u1, u2, lost,
    sim: kind === "known" ? undefined : { id: "collision", state: { m1, m2, v1, v2, e: kind === "elastic" ? 1 : kind === "plastic" ? 0 : e, t: 1 } },
  };
}

export function ballistic(m: number, M: number, v: number, L: number, g: number): Answer & { h: number } {
  const n = new Notes();
  const u = (m * v) / (m + M);
  n.tell("**שלב ראשון, הפגיעה.** היא קצרה מאוד, ולכן התנע נשמר. ההתנגשות פלסטית, והאנרגיה לא נשמרת.");
  n.say("שימור תנע", `mv=(m+M)u\\ \\Rightarrow\\ u=\\frac{${amount(m)}\\cdot ${amount(v)}}{${amount(m + M)}}${is(u, "m/s")}`);
  n.tell("**שלב שני, העלייה.** המתיחות ניצבת לתנועה ולא עושה עבודה, ולכן האנרגיה המכנית נשמרת.");
  const h = u ** 2 / (2 * g);
  n.say("שימור אנרגיה", `\\tfrac12(m+M)u^2=(m+M)gh\\ \\Rightarrow\\ h=\\frac{u^2}{2g}${is(h, "m")}`);
  if (h > 2 * L) n.tell("הגובה גדול מ-$2L$, ולכן המטוטלת משלימה סיבוב.");
  else n.say("הזווית המרבית", `\\cos\\theta=1-\\frac hL\\ \\Rightarrow\\ \\theta${is(deg(Math.acos(1 - h / L)), "°")}`);
  const [K1, K2] = [(m * v * v) / 2, ((m + M) * u * u) / 2];
  n.say("האנרגיה שאבדה בפגיעה", `\\tfrac12mv^2-\\tfrac12(m+M)u^2${is(K1 - K2, "J")}`);
  return { question: `קליע שמסתו ${say(m, "kg")} נע אופקית במהירות ${say(v, "m/s")}, ונתקע בגוף עץ שמסתו ${say(M, "kg")} שתלוי בחוט באורך ${say(L, "m")} ($g=${of(g, "m/s^2")}$). לאיזה גובה עולה הגוף, ומהי הזווית המרבית?`, steps: n.steps, verified: same((m + M) * Math.sqrt(2 * g * h), m * v), h };
}

export function impulse(m: number, v: number, u: number, dt: number): Answer & { F: number } {
  const n = new Notes();
  n.tell("**כיוון חיובי: כיוון התנועה לפני הפגיעה.** מהירות בכיוון ההפוך היא שלילית.");
  const J = m * (u - v);
  n.say("המתקף שווה לשינוי בתנע", `J=\\Delta p=m(u-v)=${amount(m)}(${amount(u)}-${br(v)})${is(J, "N·s")}`);
  n.say("הכוח הממוצע", `F=\\frac{J}{\\Delta t}=\\frac{${amount(J)}}{${amount(dt)}}${is(J / dt, "N")}`);
  n.tell(J < 0 ? "המינוס אומר שהכוח מנוגד לכיוון התנועה ההתחלתי." : "הכוח בכיוון התנועה ההתחלתי.");
  return { question: `כדור שמסתו ${say(m, "kg")} פוגע בקיר במהירות ${say(v, "m/s")}, ומהירותו מיד אחרי הפגיעה $${of(u, "m/s")}$. משך הפגיעה ${say(dt, "s")}. מצא את המתקף ואת הכוח הממוצע.`, steps: n.steps, verified: same(v + (J / dt / m) * dt, u, Math.abs(v)), F: J / dt };
}

const ALL: EnergyKey[] = ["m", "v1", "h1", "x1", "v2", "h2", "x2", "k", "mu", "d", "W"];
const LABEL: Record<EnergyKey, string> = { m: "m (ק״ג)", v1: "v₁ (מ׳/ש)", h1: "h₁ (מ׳)", x1: "כיווץ קפיץ x₁", v2: "v₂ (מ׳/ש)", h2: "h₂ (מ׳)", x2: "כיווץ קפיץ x₂", k: "k (N/m)", mu: "μ קינטי", d: "דרך עם חיכוך", W: "עבודה חיצונית W" };
const empty = Object.fromEntries(ALL.map((k) => [k, ""]));
const fields: FieldDef[] = ALL.map((key) => ({ key, label: LABEL[key], start: { m: "2", h1: "5", v2: "?" }[key as string] ?? "", optional: true }));
function readEnergy(g: Given): Answer {
  const asked = ALL.filter((k) => g.text(k).trim() === "?");
  if (asked.length !== 1) throw new Error("כותבים ? בשדה אחד בדיוק, זה שמחפשים");
  const given = Object.fromEntries(ALL.filter((k) => k !== asked[0]).map((k) => [k, g.maybe(k)]).filter(([, v]) => v !== null)) as Partial<Record<EnergyKey, number>>;
  return energy(given, asked[0], g.positive("g"), g.num("angle"));
}

export const ENERGY: Subject[] = [
  {
    id: "energy", title: "עבודה, אנרגיה והספק",
    tasks: [
      {
        id: "balance", title: "מאזן אנרגיה", hint: "כותבים ? בשדה שמחפשים. שדה ריק הוא אפס. x הוא ההתארכות או הכיווץ של הקפיץ, במטרים.",
        fields: [...fields, { key: "angle", label: "זווית המישור", start: "0" }, G_FIELD],
        examples: [
          ["החלקה בלי חיכוך", { ...empty, m: "2", h1: "5", v2: "?", angle: "0" }],
          ["קפיץ יורה כלפי מעלה", { ...empty, m: "0.1", x1: "0.2", k: "200", h2: "?", angle: "0" }],
          ["בלימה בחיכוך", { ...empty, m: "3", v1: "6", mu: "0.3", d: "?", angle: "0" }],
          ["מדרון עם חיכוך", { ...empty, m: "4", h1: "3", mu: "0.2", d: "6", v2: "?", angle: "30" }],
          ["נעצר על קפיץ", { ...empty, m: "2", v1: "5", k: "800", x2: "?", angle: "0" }],
        ],
        solve: readEnergy,
      },
      {
        id: "power", title: "הספק ונצילות",
        fields: [{ key: "m", label: "מסה (ק״ג)", start: "500" }, { key: "h", label: "גובה (מ׳)", start: "12" }, { key: "t", label: "זמן (ש׳)", start: "20" }, { key: "eta", label: "נצילות (%)", start: "75" }, G_FIELD],
        examples: [],
        solve: (g) => lift(g.positive("m"), g.positive("h"), g.positive("t"), g.num("eta"), g.positive("g")),
      },
    ],
  },
  {
    id: "momentum", title: "תנע והתנגשויות",
    tasks: [
      {
        id: "collision", title: "התנגשות בקו ישר", hint: "הגוף הראשון משמאל. מהירות שמאלה היא שלילית.",
        fields: [{ key: "m1", label: "m₁ (ק״ג)", start: "2" }, { key: "v1", label: "v₁ (מ׳/ש)", start: "6" }, { key: "m2", label: "m₂ (ק״ג)", start: "4" }, { key: "v2", label: "v₂ (מ׳/ש)", start: "0" }, { key: "kind", label: "ההתנגשות", start: "elastic", options: [["elastic", "אלסטית"], ["plastic", "פלסטית"], ["e", "לפי מקדם תקומה"], ["known", "u₁ ידועה"]] }, { key: "e", label: "מקדם תקומה e", start: "0.5" }, { key: "u1", label: "u₁ (מ׳/ש)", start: "1" }, { key: "dt", label: "זמן המגע (ש׳)", start: "", optional: true }],
        examples: [["אלסטית", { m1: "2", v1: "6", m2: "4", v2: "0", kind: "elastic" }], ["פלסטית, חזיתית", { m1: "3", v1: "4", m2: "2", v2: "-5", kind: "plastic" }], ["מסות שוות", { m1: "1", v1: "5", m2: "1", v2: "-3", kind: "elastic" }], ["מקדם תקומה", { m1: "2", v1: "6", m2: "4", v2: "0", kind: "e", e: "0.5" }]],
        solve: (g) => collision({ m1: g.positive("m1"), v1: g.num("v1"), m2: g.positive("m2"), v2: g.num("v2"), kind: g.text("kind") as Hit, e: g.maybe("e") ?? 0, u1: g.maybe("u1") ?? 0, dt: g.maybe("dt") }),
      },
      {
        id: "ballistic", title: "מטוטלת בליסטית",
        fields: [{ key: "m", label: "הקליע m (ק״ג)", start: "0.01" }, { key: "v", label: "v (מ׳/ש)", start: "400" }, { key: "M", label: "הגוף M (ק״ג)", start: "1.99" }, { key: "L", label: "אורך החוט (מ׳)", start: "1" }, G_FIELD],
        examples: [],
        solve: (g) => ballistic(g.positive("m"), g.positive("M"), g.positive("v"), g.positive("L"), g.positive("g")),
      },
      {
        id: "impulse", title: "מתקף וכוח ממוצע",
        fields: [{ key: "m", label: "מסה (ק״ג)", start: "0.2" }, { key: "v", label: "v לפני", start: "15" }, { key: "u", label: "u אחרי, עם סימן", start: "-10" }, { key: "dt", label: "זמן המגע (ש׳)", start: "0.02" }],
        examples: [["חוזר מהקיר", { u: "-10" }], ["נעצר", { u: "0" }]],
        solve: (g) => impulse(g.positive("m"), g.num("v"), g.num("u"), g.positive("dt")),
      },
    ],
  },
];

/** A mass on a spring that is let go from A. */
export function springMass(m: number, k: number, A: number, x: number | null, t: number | null): Answer & { T: number } {
  if (x !== null && Math.abs(x) > A) throw new Error("המקום x לא יכול להיות רחוק מהמשרעת");
  const n = new Notes();
  const w = Math.sqrt(k / m);
  const T = (2 * Math.PI) / w;
  n.say("הכוח המחזיר יחסי למרחק", "ma=-kx\\ \\Rightarrow\\ a=-\\frac kmx");
  n.say("התדירות הזוויתית", `\\omega=\\sqrt{\\frac km}=\\sqrt{\\frac{${amount(k)}}{${amount(m)}}}${is(w, "rad/s")}`);
  n.say("זמן המחזור", `T=\\frac{2\\pi}{\\omega}${is(T, "s")},\\qquad f=\\frac1T${is(1 / T, "Hz")}`);
  n.say("משחררים ממנוחה בקצה, ולכן", `x(t)=A\\cos\\omega t=${amount(A)}\\cos(${amount(w)}t)`);
  n.say("המהירות המרבית, במרכז", `v_{\\max}=\\omega A${is(w * A, "m/s")}`);
  n.say("התאוצה המרבית, בקצוות", `a_{\\max}=\\omega^2A${is(w * w * A, "m/s^2")}`);
  const E = (k * A * A) / 2;
  n.say("האנרגיה", `E=\\tfrac12kA^2${is(E, "J")}`);
  let verified = same((m * (w * A) ** 2) / 2, E);
  if (x !== null) {
    const v = w * Math.sqrt(A * A - x * x);
    n.say(`גודל המהירות ב-$x=${of(x, "m")}$`, `|v|=\\omega\\sqrt{A^2-x^2}${is(v, "m/s")}`);
    verified = verified && same((m * v * v) / 2 + (k * x * x) / 2, E);
  }
  if (t !== null) n.say(`המקום והמהירות אחרי $${of(t, "s")}$`, `x${is(tidy(A * Math.cos(w * t), A), "m")},\\qquad v=-A\\omega\\sin\\omega t${is(tidy(-A * w * Math.sin(w * t), A * w), "m/s")}`);
  return { question: `גוף שמסתו ${say(m, "kg")} מחובר לקפיץ שקבועו $k=${of(k, "N/m")}$ על משטח חלק. מסיטים אותו ${say(A, "m")} משיווי המשקל ומשחררים ממנוחה. מצא את זמן המחזור, את המהירות והתאוצה המרביות ואת האנרגיה${x !== null ? `, ואת גודל המהירות במקום $x=${of(x, "m")}$` : ""}${t !== null ? `, ואת המקום אחרי ${say(t, "s")}` : ""}.`, steps: n.steps, verified, T };
}

export function pendulumTask(L: number, theta: number, m: number, g: number): Answer & { T: number; v: number } {
  if (theta <= 0 || theta > 90) throw new Error("הזווית ההתחלתית צריכה להיות בין 0 ל-90 מעלות");
  const n = new Notes();
  const T = 2 * Math.PI * Math.sqrt(L / g);
  n.say("זמן המחזור בזוויות קטנות", `T=2\\pi\\sqrt{\\frac Lg}=2\\pi\\sqrt{\\frac{${amount(L)}}{${amount(g)}}}${is(T, "s")}`);
  // the exact period, by the arithmetic–geometric mean
  let [a, b] = [1, Math.cos(rad(theta / 2))];
  for (let i = 0; i < 30; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
  const exact = T / a;
  if (theta > 10) n.say("זו זווית גדולה, והערך המדויק מעט גדול יותר", `T${is(exact, "s")}`);
  const h = L * (1 - Math.cos(rad(theta)));
  n.say("הגובה ההתחלתי מעל הנקודה הנמוכה", `h=L(1-\\cos\\theta)=${amount(L)}(1-\\cos ${of(theta, "°")})${is(h, "m")}`);
  const v = Math.sqrt(2 * g * h);
  n.say("שימור אנרגיה", `mgh=\\tfrac12mv^2\\ \\Rightarrow\\ v=\\sqrt{2gh}${is(v, "m/s")}`);
  const S = m * g + (m * v * v) / L;
  n.say("המתיחות בנקודה הנמוכה", `S=mg+\\frac{mv^2}{L}${is(S, "N")}`);
  return { question: `מטוטלת: גוף שמסתו ${say(m, "kg")} על חוט באורך ${say(L, "m")} משוחרר ממנוחה בזווית $${of(theta, "°")}$ מהאנך ($g=${of(g, "m/s^2")}$). מצא את זמן המחזור, את המהירות המרבית ואת המתיחות המרבית.`, steps: n.steps, verified: same(S, m * g * (3 - 2 * Math.cos(rad(theta)))), T, v, sim: { id: "pendulum", state: { L, deg: theta, g, b: 0, t: 1 } } };
}

const BIG_G = 6.674e-11;
/** A satellite around a planet that is known by its g and its radius, or by its mass. */
export function orbit({ M, R, g0, h, T }: { M: number | null; R: number; g0: number | null; h: number | null; T: number | null }): Answer & { r: number; v: number; T: number } {
  if ((h === null) === (T === null)) throw new Error("ממלאים את הגובה או את זמן המחזור, אחד מהם בלבד");
  if ((M === null) === (g0 === null)) throw new Error("ממלאים את המסה של כוכב הלכת או את תאוצת הכובד על פניו, אחת מהן בלבד");
  const n = new Notes();
  const mu = M !== null ? BIG_G * M : g0! * R * R;
  if (M !== null) n.say("הגודל שחוזר בכל הנוסחאות", `GM=6.674\\cdot 10^{-11}\\cdot ${amount(M)}${is(mu, "m^3/s^2")}`);
  else n.say("על פני כוכב הלכת", `g_0=\\frac{GM}{R^2}\\ \\Rightarrow\\ GM=g_0R^2${is(mu, "m^3/s^2")}`);
  n.say("הכבידה היא הכוח לעבר המרכז", "\\frac{GMm}{r^2}=\\frac{mv^2}{r}\\ \\Rightarrow\\ v=\\sqrt{\\frac{GM}{r}}");
  let r: number;
  let period: number;
  if (h !== null) {
    r = R + h;
    n.say("המרחק ממרכז כוכב הלכת", `r=R+h${is(r, "m")}`);
    period = 2 * Math.PI * Math.sqrt(r ** 3 / mu);
  } else {
    period = T!;
    n.say("החוק השלישי של קפלר", `\\frac{T^2}{r^3}=\\frac{4\\pi^2}{GM}\\ \\Rightarrow\\ r=\\sqrt[3]{\\frac{GMT^2}{4\\pi^2}}`);
    r = Math.cbrt((mu * period ** 2) / (4 * Math.PI ** 2));
    n.say("הרדיוס של המסלול", `r${is(r, "m")}`);
    if (r <= R) throw new Error("יצא רדיוס קטן מרדיוס כוכב הלכת, ולכן אין מסלול כזה");
    n.say("הגובה מעל הקרקע", `h=r-R${is(r - R, "m")}`);
  }
  const v = Math.sqrt(mu / r);
  n.say("המהירות", `v=\\sqrt{\\frac{GM}{r}}${is(v, "m/s")}`);
  if (h !== null) n.say("זמן המחזור", `T=\\frac{2\\pi r}{v}${is(period, "s")}${is(period / 3600, "h")}`);
  n.say("תאוצת הכובד בגובה הזה", `g=\\frac{GM}{r^2}${is(mu / r ** 2, "m/s^2")}`);
  n.say("האנרגיה הכוללת לכל קילוגרם", `\\frac Em=-\\frac{GM}{2r}${is(-mu / (2 * r), "J/kg")}`);
  n.say("מהירות המילוט מפני כוכב הלכת", `v_{esc}=\\sqrt{\\frac{2GM}{R}}${is(Math.sqrt((2 * mu) / R), "m/s")}`);
  return { question: `לוויין נע במסלול מעגלי סביב כוכב לכת שרדיוסו ${say(R, "m")} ${M !== null ? `ומסתו ${say(M, "kg")}` : `ותאוצת הכובד על פניו $${of(g0!, "m/s^2")}$`}. ${h !== null ? `גובהו מעל פני הקרקע ${say(h, "m")}. מצא את המהירות, את זמן המחזור` : `זמן המחזור שלו ${say(period, "s")}. מצא את גובהו, את מהירותו`} ואת תאוצת הכובד בגובה הזה.`, steps: n.steps, verified: same((v * v) / r, mu / r ** 2) && same((2 * Math.PI * r) / v, period), r, v, T: period };
}

const SHAPES: Record<string, [string, number, string]> = { ring: ["טבעת או גליל חלול", 1, "MR^2"], disk: ["דיסקה או גליל מלא", 0.5, "\\tfrac12MR^2"], sphere: ["כדור מלא", 0.4, "\\tfrac25MR^2"], shell: ["כדור חלול", 2 / 3, "\\tfrac23MR^2"] };
export function rolling(shape: string, theta: number, h: number, g: number): Answer & { a: number; v: number } {
  if (theta <= 0 || theta >= 90) throw new Error("הזווית צריכה להיות בין 0 ל-90 מעלות");
  const n = new Notes();
  const [name, c, I] = SHAPES[shape];
  n.say("מומנט ההתמד סביב מרכז המסה", `I=${I}`);
  n.say("התנועה של מרכז המסה", "Mg\\sin\\theta-f=Ma");
  n.say("הסיבוב סביב מרכז המסה, רק החיכוך יוצר מומנט", "fR=I\\alpha");
  n.say("גלגול בלי החלקה", `\\alpha=\\frac aR\\ \\Rightarrow\\ f=\\frac{I}{R^2}a=${c === 1 ? "" : amount(c)}Ma`);
  const a = (g * Math.sin(rad(theta))) / (1 + c);
  n.say("מציבים, והמסה והרדיוס מצטמצמים", `a=\\frac{g\\sin\\theta}{1+${amount(c)}}${is(a, "m/s^2")}`);
  const v = Math.sqrt((2 * a * h) / Math.sin(rad(theta)));
  n.say("המהירות בתחתית", `v=\\sqrt{2a\\cdot\\frac{h}{\\sin\\theta}}=\\sqrt{\\frac{2gh}{1+${amount(c)}}}${is(v, "m/s")}`);
  const mu = (c * a) / (g * Math.cos(rad(theta)));
  n.say("מקדם החיכוך הסטטי המינימלי", `\\mu_s\\ge\\frac{f}{Mg\\cos\\theta}${is(mu)}`);
  return { question: `${name} מתגלגל בלי החלקה, ממנוחה, במורד מישור משופע בזווית $${of(theta, "°")}$ מגובה ${say(h, "m")} ($g=${of(g, "m/s^2")}$). מצא את התאוצה, את המהירות בתחתית ואת מקדם החיכוך הסטטי הדרוש.`, steps: n.steps, verified: same((v * v) / 2 + (c * v * v) / 2, g * h), a, v };
}

export function heavyPulley(m1: number, m2: number, M: number, g: number): Answer & { a: number; T1: number; T2: number } {
  if (m1 === m2) throw new Error("המסות שוות, ולכן המערכת מאוזנת. בוחרים מסות שונות");
  const n = new Notes();
  const s = Math.sign(m2 - m1);
  const [light, heavy] = s > 0 ? ["m_1", "m_2"] : ["m_2", "m_1"];
  const [a1, a2] = s > 0 ? ["T_1", "T_2"] : ["T_2", "T_1"];
  n.tell(`לגלגלת יש מסה, ולכן **המתיחויות בשני הצדדים שונות**. $${heavy}$ יורד.`);
  n.say(`החוק השני ל-$${heavy}$`, `${heavy}g-${a2}=${heavy}a`);
  n.say(`החוק השני ל-$${light}$`, `${a1}-${light}g=${light}a`);
  n.say("סיבוב הגלגלת, דיסקה מלאה", `(${a2}-${a1})R=\\tfrac12MR^2\\cdot\\frac aR\\ \\Rightarrow\\ ${a2}-${a1}=\\tfrac12Ma`);
  const a = (Math.abs(m2 - m1) * g) / (m1 + m2 + M / 2);
  n.say("מחברים את שלוש המשוואות", `a=\\frac{(${heavy}-${light})g}{m_1+m_2+\\frac12M}=\\frac{${amount(Math.abs(m2 - m1) * g)}}{${amount(m1 + m2 + M / 2)}}${is(a, "m/s^2")}`);
  const [T1, T2] = [m1 * (g + s * a), m2 * (g - s * a)];
  n.say("המתיחויות", `T_1${is(T1, "N")},\\qquad T_2${is(T2, "N")}`);
  return { question: `שתי מסות, $m_1=${of(m1, "kg")}$ ו-$m_2=${of(m2, "kg")}$, תלויות משני צדי גלגלת. הגלגלת היא דיסקה אחידה שמסתה ${say(M, "kg")}, והחוט לא מחליק עליה ($g=${of(g, "m/s^2")}$). מצא את התאוצה ואת המתיחות בכל צד.`, steps: n.steps, verified: same(Math.abs(T2 - T1), (M * a) / 2, T1), a, T1, T2 };
}

export function drag(m: number, b: number, t: number, g: number): Answer & { v: number } {
  const n = new Notes();
  const [end, tau] = [(m * g) / b, m / b];
  n.say("החוק השני, כיוון חיובי למטה", "m\\frac{dv}{dt}=mg-bv");
  n.say("המהירות הסופית, כשהתאוצה מתאפסת", `v_\\infty=\\frac{mg}{b}${is(end, "m/s")}`);
  n.say("הפרדת משתנים", "\\int_0^v\\frac{dv}{v_\\infty-v}=\\int_0^t\\frac bm\\,dt");
  n.say("אחרי האינטגרציה", "-\\ln\\left(1-\\frac{v}{v_\\infty}\\right)=\\frac{b}{m}t");
  n.say("ולכן", `v(t)=v_\\infty\\left(1-e^{-bt/m}\\right)=${amount(end)}\\left(1-e^{-t/${amount(tau)}}\\right)`);
  const v = end * (1 - Math.exp(-t / tau));
  n.say(`אחרי $${of(t, "s")}$`, `v${is(v, "m/s")}`);
  n.say("והדרך שעבר", `y=v_\\infty t-v_\\infty\\frac mb\\left(1-e^{-bt/m}\\right)${is(end * t - tau * v, "m")}`);
  // Runge–Kutta on the equation itself
  let u = 0;
  const h = t / 2000;
  const acc = (x: number) => g - (b * x) / m;
  for (let i = 0; i < 2000; i++) { const k1 = acc(u); const k2 = acc(u + (h * k1) / 2); const k3 = acc(u + (h * k2) / 2); const k4 = acc(u + h * k3); u += (h * (k1 + 2 * k2 + 2 * k3 + k4)) / 6; }
  return { question: `גוף שמסתו ${say(m, "kg")} נופל ממנוחה, וכוח הגרר עליו $F=bv$ עם $b=${of(b, "kg/s")}$ ($g=${of(g, "m/s^2")}$). מצא את המהירות הסופית ואת $v(t)$, וחשב את המהירות ואת הדרך אחרי ${say(t, "s")}.`, steps: n.steps, verified: Math.abs(u - v) < 1e-6 * end, v };
}

export const MORE: Subject[] = [
  {
    id: "oscillation", title: "תנועה הרמונית",
    tasks: [
      {
        id: "spring", title: "מסה על קפיץ",
        fields: [{ key: "m", label: "מסה (ק״ג)", start: "0.5" }, { key: "k", label: "k (N/m)", start: "200" }, { key: "A", label: "משרעת (מ׳)", start: "0.1" }, { key: "x", label: "מהירות ב-x (מ׳)", start: "0.06", optional: true }, { key: "t", label: "מצב בזמן (ש׳)", start: "", optional: true }],
        examples: [],
        solve: (g) => springMass(g.positive("m"), g.positive("k"), g.positive("A"), g.maybe("x"), g.maybe("t")),
      },
      {
        id: "pendulum", title: "מטוטלת",
        fields: [{ key: "L", label: "אורך (מ׳)", start: "1.6" }, { key: "theta", label: "זווית התחלתית", start: "8" }, { key: "m", label: "מסה (ק״ג)", start: "0.3" }, G_FIELD],
        examples: [["זווית קטנה", { theta: "8" }], ["זווית גדולה", { theta: "60" }]],
        solve: (g) => pendulumTask(g.positive("L"), g.num("theta"), g.positive("m"), g.positive("g")),
      },
    ],
  },
  {
    id: "gravity", title: "כבידה ולוויינים",
    tasks: [{
      id: "orbit", title: "לוויין", hint: "ממלאים את הגובה או את זמן המחזור, ואת המסה או את g על פני כוכב הלכת.",
      fields: [{ key: "R", label: "רדיוס כוכב הלכת (מ׳)", start: "6.37e6" }, { key: "g0", label: "g על פניו", start: "9.8", optional: true }, { key: "M", label: "או המסה (ק״ג)", start: "", optional: true }, { key: "h", label: "גובה (מ׳)", start: "4e5", optional: true }, { key: "T", label: "או זמן מחזור (ש׳)", start: "", optional: true }],
      examples: [["תחנת חלל", { R: "6.37e6", g0: "9.8", M: "", h: "4e5", T: "" }], ["לוויין נייח", { R: "6.37e6", g0: "9.8", M: "", h: "", T: "86400" }], ["סביב הירח", { R: "1.74e6", g0: "", M: "7.35e22", h: "1e5", T: "" }]],
      solve: (g) => orbit({ M: g.maybe("M"), R: g.positive("R"), g0: g.maybe("g0"), h: g.maybe("h"), T: g.maybe("T") }),
    }],
  },
  {
    id: "rigid", title: "גוף קשיח וגרר (אוניברסיטה)",
    tasks: [
      {
        id: "rolling", title: "גלגול במורד מישור",
        fields: [{ key: "shape", label: "הגוף", start: "sphere", options: Object.entries(SHAPES).map(([id, [name]]) => [id, name] as const) }, { key: "theta", label: "זווית המישור", start: "30" }, { key: "h", label: "גובה (מ׳)", start: "1.4" }, G_FIELD],
        examples: [["כדור", { shape: "sphere" }], ["טבעת", { shape: "ring" }]],
        solve: (g) => rolling(g.text("shape"), g.num("theta"), g.positive("h"), g.positive("g")),
      },
      {
        id: "pulley", title: "גלגלת עם מסה",
        fields: [{ key: "m1", label: "m₁ (ק״ג)", start: "2" }, { key: "m2", label: "m₂ (ק״ג)", start: "3" }, { key: "M", label: "הגלגלת M (ק״ג)", start: "2" }, G_FIELD],
        examples: [],
        solve: (g) => heavyPulley(g.positive("m1"), g.positive("m2"), g.positive("M"), g.positive("g")),
      },
      {
        id: "drag", title: "נפילה עם גרר",
        fields: [{ key: "m", label: "מסה (ק״ג)", start: "2" }, { key: "b", label: "b (ק״ג/ש)", start: "0.5" }, { key: "t", label: "זמן (ש׳)", start: "4" }, G_FIELD],
        examples: [],
        solve: (g) => drag(g.positive("m"), g.positive("b"), g.positive("t"), g.positive("g")),
      },
    ],
  },
];
