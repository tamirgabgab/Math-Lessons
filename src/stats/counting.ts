/** Counting problems: which formula fits, the exact number and why. */
export type CountMode = "choose" | "arrange" | "identical" | "circle" | "boxes";

export interface CountInput {
  mode: CountMode;
  n: number;
  k: number;
  order: boolean;
  repeats: boolean;
  /** Sizes of the groups of identical items. */
  groups: number[];
  /** Boxes: every box gets at least one ball. */
  filled: boolean;
}
export interface CountResult {
  formula: string;
  value: bigint;
  why: string;
}

export function factorial(n: number): bigint {
  let out = 1n;
  for (let i = 2; i <= n; i++) out *= BigInt(i);
  return out;
}
export function choose(n: number, k: number): bigint {
  if (k < 0 || k > n) return 0n;
  let out = 1n;
  for (let i = 1; i <= Math.min(k, n - k); i++) out = (out * BigInt(n - i + 1)) / BigInt(i);
  return out;
}

const check = (v: number, name: string, min = 0) => {
  if (!Number.isInteger(v) || v < min || v > 500) throw new Error(`${name} צריך להיות מספר שלם בין ${min} ל-500`);
};

export function count({ mode, n, k, order, repeats, groups, filled }: CountInput): CountResult {
  if (mode === "identical") {
    if (groups.length < 1) throw new Error("צריך להזין את גודל הקבוצות, למשל 3, 2, 1");
    groups.forEach((g) => check(g, "גודל קבוצה", 1));
    const total = groups.reduce((a, b) => a + b, 0);
    check(total, "מספר האיברים", 1);
    const repeated = groups.filter((g) => g > 1);
    return {
      formula: repeated.length ? `\\frac{${total}!}{${repeated.map((g) => `${g}!`).join(" \\cdot ")}}` : `${total}!`,
      value: groups.reduce((v, g) => v / factorial(g), factorial(total)),
      why: "מסדרים את כולם, ומחלקים בסידורים הפנימיים של כל קבוצת איברים זהים, כי הם לא יוצרים סידור חדש.",
    };
  }
  check(n, "n", mode === "circle" || mode === "boxes" ? 1 : 0);
  if (mode === "arrange") return { formula: `${n}!`, value: factorial(n), why: "כל האיברים שונים, וכולם משתתפים: n אפשרויות למקום הראשון, n-1 לשני, וכן הלאה." };
  if (mode === "circle") return { formula: `(${n}-1)!`, value: factorial(n - 1), why: "סיבוב של המעגל לא יוצר סידור חדש, ולכן מקבעים איבר אחד ומסדרים את השאר." };
  check(k, "k");
  if (mode === "boxes") {
    if (!filled) return { formula: `\\binom{${n}+${k}-1}{${n}-1}`, value: choose(n + k - 1, n - 1), why: "k כדורים זהים ו-n-1 מחיצות: בוחרים מקומות למחיצות. זה גם מספר הפתרונות השלמים האי-שליליים של סכום n משתנים ששווה ל-k." };
    return { formula: `\\binom{${k}-1}{${n}-1}`, value: k < n ? 0n : choose(k - 1, n - 1), why: k < n ? "אין מספיק כדורים כדי שבכל תא יהיה לפחות אחד." : "בכל תא לפחות כדור אחד, ולכן בוחרים n-1 מתוך k-1 הרווחים שבין הכדורים." };
  }
  if (order && repeats) return { formula: `${n}^{${k}}`, value: BigInt(n) ** BigInt(k), why: "הסדר חשוב ומותר לחזור: בכל אחת מ-k הבחירות יש n אפשרויות." };
  if (order) return { formula: k <= n ? `\\frac{${n}!}{(${n}-${k})!}` : "0", value: k > n ? 0n : factorial(n) / factorial(n - k), why: k > n ? "בלי חזרות אי אפשר לבחור יותר איברים ממה שיש." : "הסדר חשוב ואין חזרות: n אפשרויות לראשון, n-1 לשני, עד שנבחרו k." };
  if (repeats) return { formula: `\\binom{${n}+${k}-1}{${k}}`, value: n === 0 ? BigInt(k === 0) : choose(n + k - 1, k), why: "הסדר לא חשוב ומותר לחזור: קובע רק כמה פעמים נבחר כל איבר, כמו חלוקה של k כדורים זהים ל-n תאים." };
  return { formula: `\\binom{${n}}{${k}}`, value: choose(n, k), why: k > n ? "בלי חזרות אי אפשר לבחור יותר איברים ממה שיש." : "הסדר לא חשוב ואין חזרות: סופרים בחירות לפי סדר ומחלקים ב-k! הסידורים של אותה קבוצה." };
}

/** 14400 → 14,400, and a rounded power of ten when the number is very long. */
export function showCount(v: bigint): string {
  const s = v.toString();
  if (s.length <= 24) return s.replace(/\B(?=(\d{3})+$)/g, "{,}");
  return `${s[0]}.${s.slice(1, 4)} \\cdot 10^{${s.length - 1}}`;
}
