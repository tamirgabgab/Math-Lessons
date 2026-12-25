import type { FamilyId } from "./distributions";

/** Short questions that lead from a word problem to its distribution. */
export interface Question {
  text: string;
  options: { label: string; next: Question | Found }[];
}
export interface Found {
  family: FamilyId;
  why: string;
}

export const isFound = (x: Question | Found): x is Found => "family" in x;

export const START: Question = {
  text: "מה X סופר או מודד?",
  options: [
    { label: "ניסוי אחד: הצליח או לא", next: { family: "bernoulli", why: "יש ניסוי אחד בלבד, עם שתי תוצאות." } },
    {
      label: "כמה הצלחות היו",
      next: {
        text: "איך בוחרים או חוזרים על הניסוי?",
        options: [
          { label: "n ניסיונות בלתי תלויים, אותה p", next: { family: "binomial", why: "מספר הניסיונות קבוע מראש, הם בלתי תלויים, ולכולם אותה הסתברות." } },
          { label: "מדגם בלי החזרה מקבוצה קטנה", next: { family: "hypergeometric", why: "כל הוצאה משנה את ההסתברות של הבאה, וגודל הקבוצה ידוע." } },
          { label: "מדגם מאוכלוסייה גדולה מאוד", next: { family: "binomial", why: "האוכלוסייה גדולה, ולכן ההוצאות כמעט בלתי תלויות גם בלי החזרה." } },
        ],
      },
    },
    {
      label: "כמה ניסיונות עד הצלחה",
      next: {
        text: "עד איזו הצלחה?",
        options: [
          { label: "הראשונה", next: { family: "geometric", why: "סופרים ניסיונות בלתי תלויים עד ההצלחה הראשונה." } },
          { label: "השנייה, השלישית או ה-r", next: { family: "negative-binomial", why: "סופרים ניסיונות עד הצלחה מספר r. זה סכום של r גאומטריות." } },
        ],
      },
    },
    { label: "כמה אירועים בפרק זמן או בשטח", next: { family: "poisson", why: "סופרים אירועים לפי קצב ממוצע, ואין מספר ניסיונות קבוע." } },
    {
      label: "כמה זמן עד שמשהו קורה",
      next: {
        text: "עד איזה אירוע?",
        options: [
          { label: "האירוע הבא", next: { family: "exponential", why: "מודדים זמן בין אירועים בקצב קבוע. ההתפלגות חסרת זיכרון." } },
          { label: "האירוע השני, השלישי או ה-n", next: { family: "gamma", why: "זה סכום של n זמני המתנה מעריכיים עם אותו קצב." } },
        ],
      },
    },
    {
      label: "ערך שנבחר בלי העדפה",
      next: {
        text: "מאיפה בוחרים?",
        options: [
          { label: "מספרים שלמים", next: { family: "discrete-uniform", why: "כל הערכים השלמים שווי הסתברות." } },
          { label: "קטע רציף", next: { family: "uniform", why: "הצפיפות קבועה בכל הקטע." } },
        ],
      },
    },
    { label: "גובה, משקל, טעות מדידה, או סכום של הרבה", next: { family: "normal", why: "גודל שמושפע מהרבה גורמים קטנים, או סכום וממוצע של הרבה משתנים (משפט הגבול המרכזי)." } },
  ],
};
