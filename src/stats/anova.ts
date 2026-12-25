import type { Answer } from "../draw/answers";
import { COLORS, type Skeleton } from "../probability/shapes";
import { mean, squares, sum } from "./descriptive";
import { checkAlpha, pValue } from "./hypothesis";
import { lawPicture } from "./lawPicture";
import { fisher, type Law } from "./laws";
import { lookup, tableFigure } from "./tables";
import { eq, num, probability } from "./write";

export interface Anova { k: number; n: number; grand: number; means: number[]; ssb: number; ssw: number; f: number; p: number; law: Law }

export function anova(groups: readonly (readonly number[])[]): Anova {
  const k = groups.length;
  if (k < 2) throw new Error("צריך לפחות שתי קבוצות, כל אחת בעמודה");
  if (groups.some((g) => g.length < 2)) throw new Error("בכל קבוצה צריך לפחות שתי תצפיות");
  const all = groups.flat();
  const n = all.length;
  const [grand, means] = [mean(all), groups.map(mean)];
  if (groups.every((g) => g.every((x) => x === g[0]))) throw new Error("אין שונות בתוך הקבוצות, ולכן אי אפשר לחשב F");
  const ssb = sum(groups.map((g, i) => g.length * (means[i] - grand) ** 2));
  const ssw = sum(groups.map((g) => squares(g)));
  const law = fisher(k - 1, n - k);
  const f = ssb / (k - 1) / (ssw / (n - k));
  return { k, n, grand, means, ssb, ssw, f, p: pValue(law, f, "right"), law };
}

const short = (v: number) => String(Number(v.toFixed(4)));

export function anovaAnswers(groups: readonly (readonly number[])[], alpha: number): { answers: Answer[]; picture: Skeleton[] } {
  checkAlpha(alpha);
  const { k, n, grand, means, ssb, ssw, f, p, law } = anova(groups);
  const [msb, msw, c] = [ssb / (k - 1), ssw / (n - k), law.quantile(1 - alpha)];
  const names = groups.map((_, i) => `\\overline x_{${i + 1}}${eq(means[i])}`);
  return {
    picture: lawPicture(law, [[c, Infinity]], [{ at: c }, { at: f, color: COLORS.sets[0], tall: true, label: num(f) }]),
    answers: [
      { id: "hypotheses", title: "1. ההשערות", question: `נתונות $${k}$ קבוצות. בדוק ברמת מובהקות $\\alpha=${short(alpha)}$ אם יש הבדל בין התוחלות.`, answer: `$$H_0:\\ \\mu_1=\\dots=\\mu_{${k}}\\qquad H_1:\\ \\exists i,j:\\ \\mu_i\\ne\\mu_j$$\n**הנחות:** הקבוצות בלתי תלויות, נורמליות, ועם אותה שונות.` },
      { id: "means", title: "2. הממוצעים", answer: `$${names.join("$, $")}$\nהממוצע הכללי של כל $${n}$ התצפיות: $\\overline x${eq(grand)}$` },
      { id: "squares", title: "3. סכומי הריבועים", answer: `בין הקבוצות: $$SSB=\\sum n_i(\\overline x_i-\\overline x)^2${eq(ssb)}$$\nבתוך הקבוצות: $$SSW=\\sum\\sum(x_{ij}-\\overline x_i)^2${eq(ssw)}$$\nבדיקה: $SSB+SSW${eq(ssb + ssw)}$, וזה סכום הריבועים הכולל $SST$.` },
      { id: "table", title: "4. טבלת ניתוח השונות", answer: `$$\\begin{array}{c|cccc}&SS&df&MS&F\\\\\\hline \\text{between}&${num(ssb)}&${k - 1}&${num(msb)}&${num(f)}\\\\ \\text{within}&${num(ssw)}&${n - k}&${num(msw)}&\\\\\\hline \\text{total}&${num(ssb + ssw)}&${n - 1}&&\\end{array}$$\n$MS$ הוא $SS$ חלקי $df$, ו-$F=\\frac{MSB}{MSW}$. השורות: בין הקבוצות, בתוך הקבוצות, סך הכול.` },
      { id: "region", title: "5. אזור הדחייה וה-p-value", answer: `תחת $H_0$ הסטטיסטי מתפלג $${law.name}$. רק $F$ גדול מעיד על הבדל, ולכן דוחים אם $F>${law.at(short(1 - alpha))}\\approx ${num(c)}$.\n**מהטבלה:** ${lookup(law, 1 - alpha).text}\n$p=P(F\\ge ${num(f)})${probability(p)}$`, figure: tableFigure(law, 1 - alpha) },
      { id: "conclusion", title: "6. המסקנה", answer: f > c ? `$F${eq(f)}$ באזור הדחייה, וגם $p<\\alpha$. **דוחים את $H_0$**: לפחות שתי תוחלות שונות. המבחן לא אומר **אילו**.` : `$F${eq(f)}$ לא באזור הדחייה, וגם $p\\ge\\alpha$. **לא דוחים את $H_0$**: אין די ראיות להבדל בין התוחלות.` },
      ...(k === 2 ? [{ id: "t", title: "הקשר למבחן t", answer: "בשתי קבוצות זה אותו מבחן כמו $t$ עם שונויות שוות, דו-צדדי: $F=T^2$." }] : []),
    ],
  };
}
