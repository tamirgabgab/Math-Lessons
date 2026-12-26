import type { ProfileId } from "../profiles/profiles";

/** What the home screen says about the demo lessons. The lessons themselves are in lessons.ts, which is loaded on demand. */
export interface DemoInfo { profile: ProfileId; title: string; about: string }

export const DEMOS: readonly DemoInfo[] = [
  { profile: "u5", title: "חקירת פונקציה רציונלית", about: "שאלה, גרף, הנגזרת והקיצון בצעדים, סקיצה ודף נוסחאות" },
  { profile: "u4", title: "התפלגות נורמלית", about: "שאלה, הפעמון עם סליידר, פתרון לפי הטבלה והדמיה" },
  { profile: "al", title: "ערכים עצמיים ולכסון", about: "מטריצה סימטרית, מה היא עושה למעגל, הלכסון בצעדים והדמיה" },
  { profile: "calc1", title: "גבול של פונקציה", about: "גבול מסוג 0/0, הגרף, החישוב בצעדים והדמיה של אפסילון ודלתא" },
  { profile: "calc2", title: "נקודות קיצון של שני משתנים", about: "משטח בתלת-ממד, נקודות קריטיות בצעדים וקווי גובה" },
  { profile: "ode", title: "משוואה לינארית מסדר ראשון", about: "משפחת הפתרונות עם סליידר, הפתרון בצעדים ושדה כיוונים" },
  { profile: "prob", title: "משפט הגבול המרכזי", about: "סכום של 30 קוביות, הקירוב הנורמלי, הערך המדויק והדמיה" },
  { profile: "mech", title: "זריקה במישור", about: "המסלול, הפתרון בצעדים, ציור והדמיה של הזריקה" },
  { profile: "elec", title: "מעגל זרם ישר", about: "נגדים בטור ובמקביל, ההספק של הנגד, פתרון בצעדים והדמיה" },
];

/** The board of a demo has a fixed id, so opening it twice opens the same one. */
export const demoId = (profile: ProfileId) => `demo-${profile}`;
/** A demo isn't a lesson of the teacher: it's in no list, in no count and in no backup. */
export const isDemo = ({ id }: { id: string }) => id.startsWith("demo-");
