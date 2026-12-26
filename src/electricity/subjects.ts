import type { FieldDef, Given, Subject } from "../physics/core";
import { cyclotron, deflect, faraday, gaussLaw, generator, pointCharges, readPoint, readSources, rod, selector, transformer, transmission, wiresField, zeroField, type Shape } from "./fields";
import { capacitors, impedances, resistors } from "./network";
import { nodal, readBranches, twoNodes } from "./nodal";
import { battery, firstOrder, lamps, plates, powerFactor, rlc, seriesAc } from "./single";

/** What the two tools of electricity ask. A letter after a number is a prefix: 2u is two millionths. */
const f = (key: string, label: string, start: string, more: Partial<FieldDef> = {}): FieldDef => ({ key, label, start, ...more });
const empty = (key: string, label: string, start = "") => f(key, label, start, { optional: true });
const wide = (key: string, label: string, start: string, hint?: string) => f(key, label, start, { wide: true, hint });
const PREFIX = "אפשר לכתוב קידומות: u מיקרו, n ננו, m מילי, k קילו. למשל 2u הוא שני מיליוניות.";
const optional = (g: Given, key: string) => { const v = g.maybe(key); if (v !== null && v <= 0) g.positive(key); return v; };
const PROTON = { q: "1.6e-19", m: "1.67e-27" };
const ELECTRON = { q: "-1.6e-19", m: "9.11e-31" };

export const FIELDS: Subject[] = [
  {
    id: "charges", title: "מטענים, שדה ופוטנציאל", tasks: [
      {
        id: "points", title: "שדה ופוטנציאל בנקודה", hint: `מטען, x, y ובין המטענים נקודה-פסיק, המרחקים במטרים. ${PREFIX}`,
        fields: [wide("list", "המטענים: q, x, y", "2u,0,0; -2u,0.4,0"), f("at", "הנקודה: x, y", "0.2,0.2"), empty("test", "מטען בנקודה (C)")],
        examples: [
          ["דיפול", { list: "2u,0,0; -2u,0.4,0", at: "0.2,0.2", test: "" }],
          ["הכוח על מטען שלישי", { list: "3u,0,0; 3u,0.6,0", at: "0.3,0.4", test: "-1u" }],
          ["שלוש פינות של ריבוע", { list: "1u,0,0; 1u,0.3,0; 1u,0,0.3", at: "0.3,0.3", test: "" }],
          ["באמצע בין שניים", { list: "4u,0,0; 4u,1,0", at: "0.5,0", test: "2u" }],
        ],
        solve: (g) => pointCharges(readSources(g.text("list"), "מטען"), readPoint(g.text("at")), g.maybe("test")),
      },
      {
        id: "zero", title: "איפה השדה מתאפס", hint: PREFIX,
        fields: [f("q1", "q₁ (C)", "4u"), f("q2", "q₂ (C)", "1u"), f("d", "המרחק (מ׳)", "0.6")],
        examples: [["שווי סימן", { q1: "4u", q2: "1u", d: "0.6" }], ["שוני סימן", { q1: "-9u", q2: "4u", d: "0.5" }]],
        solve: (g) => zeroField(g.num("q1"), g.num("q2"), g.positive("d")),
      },
      {
        id: "gauss", title: "חוק גאוס", hint: "ממלאים מטען כולל בכדור, צפיפות אורכית (C/m) בתיל, או צפיפות משטחית (C/m²) בלוח.",
        fields: [f("shape", "הגוף", "ball", { options: [["shell", "כדור מוליך"], ["ball", "כדור טעון בנפח"], ["wire", "תיל אינסופי"], ["sheet", "לוח אינסופי"]] }), f("q", "q, λ או σ", "6n"), f("R", "רדיוס הכדור (מ׳)", "0.1"), f("r", "המרחק r (מ׳)", "0.05")],
        examples: [["בתוך כדור טעון", { shape: "ball", q: "6n", R: "0.1", r: "0.05" }], ["בתוך מוליך", { shape: "shell", q: "6n", R: "0.1", r: "0.05" }], ["מחוץ למוליך", { shape: "shell", q: "6n", R: "0.1", r: "0.2" }], ["תיל", { shape: "wire", q: "2n", r: "0.1" }], ["לוח", { shape: "sheet", q: "-5n", r: "0.1" }]],
        solve: (g) => { const q = g.num("q"); if (!q) throw new Error("המטען לא יכול להיות אפס"); return gaussLaw(g.text("shape") as Shape, q, g.positive("R"), g.positive("r")); },
      },
      {
        id: "deflect", title: "חלקיק בין לוחות קבל", hint: "ממלאים מהירות, או מתח שהאיץ את החלקיק. הכובד זניח.",
        fields: [f("q", "q (C)", ELECTRON.q), f("m", "m (ק״ג)", ELECTRON.m), empty("v", "מהירות (מ׳/ש)"), empty("acc", "מתח האצה (V)", "2000"), f("V", "מתח הלוחות (V)", "100"), f("d", "מרחק (מ׳)", "0.02"), f("L", "אורך (מ׳)", "0.06"), empty("D", "מרחק מסך (מ׳)", "0.2")],
        examples: [["אלקטרון יוצא", { ...ELECTRON, v: "", acc: "2000", V: "100", d: "0.02", L: "0.06", D: "0.2" }], ["פוגע בלוח", { ...ELECTRON, v: "", acc: "500", V: "200", d: "0.02", L: "0.08", D: "" }], ["פרוטון במהירות נתונה", { ...PROTON, v: "4e5", acc: "", V: "300", d: "0.03", L: "0.1", D: "" }]],
        solve: (g) => deflect({ q: g.num("q"), m: g.positive("m"), v: g.maybe("v"), acc: g.maybe("acc"), V: g.positive("V"), d: g.positive("d"), L: g.positive("L"), D: g.maybe("D") }),
      },
    ],
  },
  {
    id: "magnetic", title: "שדה מגנטי", tasks: [
      {
        id: "wires", title: "שדה של תילים", hint: "זרם, x, y ובין התילים נקודה-פסיק. התילים ניצבים לדף, וזרם חיובי יוצא ממנו.",
        fields: [wide("list", "התילים: I, x, y", "3,0,0; 4,0.1,0"), f("at", "הנקודה: x, y", "0.05,0"), empty("test", "זרם בתיל בנקודה (A)")],
        examples: [["אותו כיוון, באמצע", { list: "3,0,0; 4,0.1,0", at: "0.05,0", test: "" }], ["הכוח בין שני תילים", { list: "10,0,0", at: "0.04,0", test: "5" }], ["משולש", { list: "6,0,0; -6,0.08,0", at: "0.04,0.03", test: "2" }]],
        solve: (g) => wiresField(readSources(g.text("list"), "זרם"), readPoint(g.text("at")), g.maybe("test")),
      },
      {
        id: "cyclotron", title: "חלקיק בשדה מגנטי", hint: "ממלאים מהירות, או מתח שהאיץ את החלקיק. מסה שנייה מתאימה לספקטרוגרף מסות.",
        fields: [f("q", "q (C)", PROTON.q), f("m", "m (ק״ג)", PROTON.m), empty("v", "מהירות (מ׳/ש)", "1e6"), empty("acc", "מתח האצה (V)"), f("B", "B (T)", "0.2"), f("angle", "זווית עם השדה", "90"), empty("m2", "מסה שנייה (ק״ג)")],
        examples: [["פרוטון במעגל", { ...PROTON, v: "1e6", acc: "", B: "0.2", angle: "90", m2: "" }], ["ספקטרוגרף: שני איזוטופים", { q: "1.6e-19", m: "3.32e-26", v: "", acc: "1000", B: "0.1", angle: "90", m2: "3.65e-26" }], ["מסלול בורגי", { ...ELECTRON, v: "2e6", acc: "", B: "0.01", angle: "60", m2: "" }]],
        solve: (g) => cyclotron({ q: g.num("q"), m: g.positive("m"), v: g.maybe("v"), acc: g.maybe("acc"), B: g.positive("B"), angle: g.num("angle"), m2: g.maybe("m2") }),
      },
      {
        id: "selector", title: "בורר מהירויות",
        fields: [f("E", "E (V/m)", "20k"), f("B", "B (T)", "0.1"), empty("v", "מהירות לבדיקה", "3e5"), f("q", "q (C)", PROTON.q), f("m", "m (ק״ג)", PROTON.m)],
        examples: [["חלקיק מהיר מדי", { E: "20k", B: "0.1", v: "3e5" }], ["חלקיק איטי מדי", { E: "20k", B: "0.1", v: "1e5" }], ["רק המהירות", { E: "6k", B: "0.02", v: "" }]],
        solve: (g) => selector(g.positive("E"), g.positive("B"), g.maybe("v"), g.num("q"), g.positive("m")),
      },
    ],
  },
  {
    id: "induction", title: "השראה וזרם חילופין", tasks: [
      {
        id: "rod", title: "מוט על מסילות", hint: "ממלאים מהירות קבועה, או כוח קבוע שמושך את המוט ממנוחה.",
        fields: [f("B", "B (T)", "0.5"), f("L", "אורך (מ׳)", "0.4"), f("R", "R (Ω)", "2"), empty("v", "מהירות (מ׳/ש)", "6"), empty("F", "כוח קבוע (N)"), empty("m", "מסה (ק״ג)")],
        examples: [["מהירות קבועה", { B: "0.5", L: "0.4", R: "2", v: "6", F: "", m: "" }], ["כוח קבוע: מהירות סופית", { B: "0.8", L: "0.5", R: "1.6", v: "", F: "0.4", m: "0.1" }]],
        solve: (g) => rod({ B: g.positive("B"), L: g.positive("L"), R: g.positive("R"), v: g.maybe("v"), F: g.maybe("F"), m: g.maybe("m") }),
      },
      {
        id: "faraday", title: "סליל בשדה משתנה", hint: "הזווית היא בין השדה לניצב ללולאה. 0 הוא שדה ניצב למישור הלולאה.",
        fields: [f("N", "ליפופים", "200"), f("A", "שטח (מ²)", "0.01"), f("B1", "B בהתחלה (T)", "0.1"), f("B2", "B בסוף (T)", "0.5"), f("dt", "משך (ש׳)", "0.2"), f("angle", "זווית", "0"), empty("R", "R (Ω)", "10")],
        examples: [["השדה גדל", { N: "200", A: "0.01", B1: "0.1", B2: "0.5", dt: "0.2", angle: "0", R: "10" }], ["השדה מתהפך", { N: "50", A: "0.02", B1: "0.3", B2: "-0.3", dt: "0.1", angle: "0", R: "4" }], ["בזווית", { N: "100", A: "0.05", B1: "0.4", B2: "0", dt: "0.5", angle: "60", R: "" }]],
        solve: (g) => faraday(g.positive("N"), g.positive("A"), g.num("B1"), g.num("B2"), g.positive("dt"), g.num("angle"), g.maybe("R")),
      },
      {
        id: "generator", title: "מחולל זרם חילופין",
        fields: [f("N", "ליפופים", "100"), f("B", "B (T)", "0.2"), f("A", "שטח (מ²)", "0.03"), f("f", "תדירות (Hz)", "50"), f("R", "R (Ω)", "20")],
        examples: [["50 הרץ", { N: "100", B: "0.2", A: "0.03", f: "50", R: "20" }], ["איטי", { N: "40", B: "0.5", A: "0.02", f: "2", R: "5" }]],
        solve: (g) => generator(g.positive("N"), g.positive("B"), g.positive("A"), g.positive("f"), g.positive("R")),
      },
      {
        id: "transformer", title: "שנאי אידאלי",
        fields: [f("V1", "V₁ (V)", "230"), f("N1", "N₁", "1150"), f("N2", "N₂", "60"), f("R", "עומס (Ω)", "6")],
        examples: [["מוריד מתח", { V1: "230", N1: "1150", N2: "60", R: "6" }], ["מעלה מתח", { V1: "12", N1: "100", N2: "2000", R: "4.8k" }]],
        solve: (g) => transformer(g.positive("V1"), g.positive("N1"), g.positive("N2"), g.positive("R")),
      },
      {
        id: "line", title: "הולכה במתח גבוה",
        fields: [f("P", "הספק (W)", "2M"), f("R", "התנגדות הקו (Ω)", "5"), f("V", "מתח ראשון (V)", "20k"), f("high", "מתח שני (V)", "200k")],
        examples: [["פי עשרה במתח", { P: "2M", R: "5", V: "20k", high: "200k" }]],
        solve: (g) => { const [V, high] = [g.positive("V"), g.positive("high")]; if (high <= V) throw new Error("המתח השני צריך להיות גדול מהראשון"); return transmission(g.positive("P"), g.positive("R"), V, high); },
      },
    ],
  },
];

const NET = "סימן + הוא חיבור בטור, ו-|| הוא חיבור במקביל. למשל 10+(20||30).";
const BRANCHES = "כל ענף הוא שני צמתים ורכיבים, ובין הענפים נקודה-פסיק. צומת 0 הוא האדמה. מקור מתח: הפלוס בצומת הראשון. מקור זרם: מהצומת הראשון לשני.";
export const CIRCUITS: Subject[] = [
  {
    id: "dc", title: "זרם ישר", tasks: [
      {
        id: "net", title: "נגדים בטור ובמקביל", hint: NET,
        fields: [wide("expr", "החיבור (Ω)", "4+(6||3)"), empty("emf", "כא״מ (V)", "12"), empty("r", "r פנימית (Ω)", "0")],
        examples: [["טור ומקביל", { expr: "4+(6||3)", emf: "12", r: "0" }], ["עם התנגדות פנימית", { expr: "5+(20||(10+10))", emf: "24", r: "1" }], ["שלושה במקביל", { expr: "2k||3k||6k", emf: "9", r: "" }], ["רק נגד שקול", { expr: "(10+20)||(15+15)", emf: "", r: "" }]],
        solve: (g) => resistors(g.text("expr"), g.maybe("emf"), g.least("r")),
      },
      {
        id: "two", title: "קירכהוף: ענפים במקביל", hint: "כא״מ, התנגדות ובין הענפים נקודה-פסיק. ענף בלי מקור: 0. מקור הפוך: מינוס.",
        fields: [wide("rows", "הענפים: ε, R", "12,2; 6,1; 0,4")],
        examples: [["שני מקורות ונגד", { rows: "12,2; 6,1; 0,4" }], ["מקור הפוך", { rows: "10,2; -4,3; 0,6" }], ["טעינת מצבר", { rows: "14,1; 12,0.5" }]],
        solve: (g) => twoNodes(g.text("rows").split(/[;\n]/).map((x) => x.trim()).filter(Boolean).map((row) => {
          const v = row.split(",").map(Number);
          if (v.length !== 2 || v.some((x) => !Number.isFinite(x))) throw new Error(`לא הצלחתי לקרוא את הענף "${row}". כותבים כא״מ, התנגדות, למשל 12,2`);
          return [v[0], v[1]] as const;
        })),
      },
      {
        id: "battery", title: "כא״מ והתנגדות פנימית",
        fields: [f("I1", "I₁ (A)", "1"), f("V1", "V₁ (V)", "11"), f("I2", "I₂ (A)", "4"), f("V2", "V₂ (V)", "8"), empty("R", "נגד לחיבור (Ω)", "5")],
        examples: [["שתי מדידות", { I1: "1", V1: "11", I2: "4", V2: "8", R: "5" }], ["מדידה במעגל פתוח", { I1: "0", V1: "9", I2: "1.5", V2: "7.5", R: "" }]],
        solve: (g) => battery(g.least("I1"), g.num("V1"), g.least("I2"), g.num("V2"), g.maybe("R")),
      },
      {
        id: "lamps", title: "נורות והספק", hint: "הספק נקוב, מתח נקוב ובין הנורות נקודה-פסיק.",
        fields: [wide("rows", "הנורות: P₀, V₀", "60,220; 100,220"), f("how", "החיבור", "series", { options: [["series", "בטור"], ["parallel", "במקביל"]] }), f("V", "מתח המקור (V)", "220")],
        examples: [["שתי נורות בטור", { rows: "60,220; 100,220", how: "series", V: "220" }], ["במקביל", { rows: "60,220; 100,220", how: "parallel", V: "220" }], ["מתח נמוך מהנקוב", { rows: "100,220", how: "parallel", V: "110" }]],
        solve: (g) => {
          const list = g.text("rows").split(/[;\n]/).map((x) => x.trim()).filter(Boolean).map((row) => { const v = row.split(",").map(Number); if (v.length !== 2 || v.some((x) => !Number.isFinite(x))) throw new Error(`לא הצלחתי לקרוא את הנורה "${row}". כותבים הספק, מתח, למשל 60,220`); return [v[0], v[1]] as const; });
          if (!list.length || list.length > 6) throw new Error("צריך בין נורה אחת לשש");
          return lamps(list, g.text("how") as "series", g.positive("V"));
        },
      },
    ],
  },
  {
    id: "capacitor", title: "קבלים", tasks: [
      {
        id: "caps", title: "קבלים בטור ובמקביל", hint: `${NET} ${PREFIX}`,
        fields: [wide("expr", "החיבור (F)", "3u+(4u||2u)"), empty("V", "מתח המקור (V)", "12")],
        examples: [["טור ומקביל", { expr: "3u+(4u||2u)", V: "12" }], ["שלושה בטור", { expr: "2u+3u+6u", V: "30" }], ["רק קיבול שקול", { expr: "(10n+10n)||5n", V: "" }]],
        solve: (g) => capacitors(g.text("expr"), g.maybe("V")),
      },
      {
        id: "plates", title: "שינוי בקבל לוחות",
        fields: [f("A", "שטח לוח (מ²)", "0.02"), f("d", "מרחק (מ׳)", "2m"), f("er", "εᵣ", "1"), f("V", "מתח (V)", "100"), f("d2", "מרחק חדש (מ׳)", "4m"), f("er2", "εᵣ חדש", "1"), f("joined", "הקבל", "no", { options: [["no", "נותק מהמקור"], ["yes", "נשאר מחובר"]] })],
        examples: [["מנותק, מרחיקים לוחות", { d: "2m", er: "1", d2: "4m", er2: "1", joined: "no" }], ["מחובר, מרחיקים לוחות", { d: "2m", er: "1", d2: "4m", er2: "1", joined: "yes" }], ["מנותק, מכניסים חומר", { d: "2m", er: "1", d2: "2m", er2: "3", joined: "no" }]],
        solve: (g) => plates({ A: g.positive("A"), d: g.positive("d"), er: g.positive("er"), V: g.positive("V"), d2: g.positive("d2"), er2: g.positive("er2"), joined: g.text("joined") === "yes" }),
      },
      {
        id: "first", title: "טעינה ופריקה: RC ו-RL",
        fields: [f("kind", "המעגל", "RC", { options: [["RC", "נגד וקבל"], ["RL", "נגד וסליל"]] }), f("mode", "מה קורה", "charge", { options: [["charge", "מחברים למקור"], ["discharge", "מנתקים את המקור"]] }), f("V", "מתח (V)", "12"), f("R", "R (Ω)", "10k"), f("X", "C (F) או L (H)", "100u"), empty("t", "מצב בזמן (ש׳)", "0.5"), empty("goal", "מתי מגיע ל-", "6")],
        examples: [["טעינת קבל", { kind: "RC", mode: "charge", V: "12", R: "10k", X: "100u", t: "0.5", goal: "6" }], ["פריקת קבל", { kind: "RC", mode: "discharge", V: "100", R: "2k", X: "50u", t: "", goal: "10" }], ["זרם גדל בסליל", { kind: "RL", mode: "charge", V: "24", R: "8", X: "0.4", t: "0.05", goal: "" }]],
        solve: (g) => firstOrder({ kind: g.text("kind") as "RC", mode: g.text("mode") as "charge", V: g.positive("V"), R: g.positive("R"), X: g.positive("X"), t: g.maybe("t"), goal: g.maybe("goal") }),
      },
    ],
  },
  {
    id: "nodes", title: "צמתים, תוונן ונורטון (אוניברסיטה)", tasks: [
      {
        id: "nodal", title: "מתחי צמתים", hint: BRANCHES,
        fields: [wide("net", "הענפים", "A-0: 12V, 2; A-B: 4; B-0: 6; 0-B: 1A")],
        examples: [["מקור מתח ומקור זרם", { net: "A-0: 12V, 2; A-B: 4; B-0: 6; 0-B: 1A" }], ["שני מקורות מתח", { net: "A-0: 10V; A-B: 5; B-0: 10; B-C: 5; C-0: 20V" }], ["צומת-על", { net: "A-0: 4; A-B: 6V; B-0: 8; 0-A: 3A" }], ["גשר", { net: "A-0: 12V; A-B: 10; A-C: 20; B-C: 30; B-0: 20; C-0: 10" }]],
        solve: (g) => nodal(readBranches(g.text("net")), { w: 0 }),
      },
      {
        id: "thevenin", title: "שקול תוונן ונורטון", hint: `${BRANCHES} העומס לא מופיע בענפים.`,
        fields: [wide("net", "הענפים, בלי העומס", "A-0: 24V, 6; A-0: 3; A-B: 4"), f("a", "הדק ראשון", "B"), f("b", "הדק שני", "0"), empty("load", "עומס (Ω)", "6")],
        examples: [["מחלק מתח", { net: "A-0: 24V, 6; A-0: 3; A-B: 4", a: "B", b: "0", load: "6" }], ["מקור מתח ומקור זרם", { net: "A-0: 10V, 5; A-B: 5; 0-B: 2A; B-0: 20", a: "B", b: "0", load: "" }], ["בין שני צמתים בגשר", { net: "A-0: 12V; A-B: 10; A-C: 20; B-0: 20; C-0: 10", a: "B", b: "C", load: "5" }]],
        solve: (g) => { const [a, b] = [g.text("a").trim().toUpperCase(), g.text("b").trim().toUpperCase()]; if (!a || !b) throw new Error("כותבים את שני ההדקים, למשל B ו-0"); return nodal(readBranches(g.text("net")), { w: 0, a, b, load: g.maybe("load") }); },
      },
    ],
  },
  {
    id: "ac", title: "חילופין ופאזורים (אוניברסיטה)", tasks: [
      {
        id: "series", title: "RLC בטור", hint: "המתח הוא ערך אפקטיבי. רכיב שלא קיים משאירים ריק.",
        fields: [f("R", "R (Ω)", "30"), empty("L", "L (H)", "0.3"), empty("C", "C (F)", "50u"), f("V", "V אפקטיבי", "100"), f("f", "תדירות (Hz)", "50")],
        examples: [["RLC", { R: "30", L: "0.3", C: "50u", V: "100", f: "50" }], ["RL", { R: "40", L: "0.1", C: "", V: "230", f: "50" }], ["RC", { R: "100", L: "", C: "20u", V: "24", f: "60" }]],
        solve: (g) => seriesAc({ R: g.least("R"), L: optional(g, "L"), C: optional(g, "C"), V: g.positive("V"), f: g.positive("f") }),
      },
      {
        id: "impedance", title: "עכבות בטור ובמקביל", hint: `${NET} רכיבים: 10 הוא נגד, 5mH סליל, 100uF קבל, j20 ו- -j5 היגב נתון. המתח אפקטיבי.`,
        fields: [wide("expr", "החיבור", "10+(20||50mH)"), empty("V", "V אפקטיבי", "100"), f("w", "ω (rad/s)", "400")],
        examples: [["נגד במקביל לסליל", { expr: "10+(20||50mH)", V: "100", w: "400" }], ["היגבים נתונים", { expr: "4+(j6||-j3)", V: "10", w: "1" }], ["עם קבל", { expr: "(100+0.2H)||20uF", V: "230", w: "314" }]],
        solve: (g) => impedances(g.text("expr"), g.maybe("V"), g.least("w")),
      },
      {
        id: "acnodal", title: "צמתים ותוונן בפאזורים", hint: `${BRANCHES} מקור עם מופע: 10V<30. הערכים הם ערכי שיא. להדקים ריקים מתקבלים מתחי הצמתים.`,
        fields: [wide("net", "הענפים", "A-0: 10V, 5; A-0: 10mH; A-B: 5; B-0: 100uF"), f("w", "ω (rad/s)", "1000"), empty("a", "הדק ראשון"), empty("b", "הדק שני"), empty("load", "עומס (Ω)")],
        examples: [["מתחי צמתים", { net: "A-0: 10V, 5; A-0: 10mH; A-B: 5; B-0: 100uF", w: "1000", a: "", b: "", load: "" }], ["תוונן", { net: "A-0: 20V<30, 4; A-0: -j8; A-B: j3", w: "1", a: "B", b: "0", load: "5" }], ["שני מקורות", { net: "A-0: 10V, 2; A-B: j4; B-0: 5V<90, 3", w: "1", a: "", b: "", load: "" }]],
        solve: (g) => { const a = g.text("a").trim().toUpperCase(); return nodal(readBranches(g.text("net")), { w: g.positive("w"), a: a || undefined, b: g.text("b").trim().toUpperCase() || "0", load: a ? g.maybe("load") : null }); },
      },
      {
        id: "factor", title: "תיקון גורם הספק",
        fields: [f("P", "הספק (W)", "4k"), f("V", "V אפקטיבי", "230"), f("f", "תדירות (Hz)", "50"), f("c1", "cosφ נוכחי", "0.7"), f("c2", "cosφ רצוי", "0.95")],
        examples: [["מנוע", { P: "4k", V: "230", f: "50", c1: "0.7", c2: "0.95" }], ["תיקון מלא", { P: "1k", V: "230", f: "50", c1: "0.6", c2: "1" }]],
        solve: (g) => powerFactor(g.positive("P"), g.positive("V"), g.positive("f"), g.num("c1"), g.num("c2")),
      },
      {
        id: "rlc", title: "תופעת מעבר ב-RLC", hint: "המעגל נסגר ב-t=0, כשאין זרם.",
        fields: [f("R", "R (Ω)", "20"), f("L", "L (H)", "0.1"), f("C", "C (F)", "100u"), f("V0", "מתח התחלתי (V)", "50"), f("E", "מקור (V)", "0")],
        examples: [["תת-ריסון", { R: "20", L: "0.1", C: "100u", V0: "50", E: "0" }], ["ריסון קריטי", { R: "200", L: "0.1", C: "10u", V0: "50", E: "0" }], ["ריסון יתר, עם מקור", { R: "300", L: "0.1", C: "10u", V0: "0", E: "24" }]],
        solve: (g) => rlc({ R: g.least("R"), L: g.positive("L"), C: g.positive("C"), V0: g.num("V0"), E: g.num("E") }),
      },
    ],
  },
];
