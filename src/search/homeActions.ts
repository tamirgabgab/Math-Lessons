import type { ActionInfo } from "../board/keys";

/** What can be done from the home screen, for its search. */
export type HomeAction = "newLesson" | "newStudent" | "homeSettings" | "homeKeys" | "sheets" | "demos" | "backup" | "homeTheme" | "homeOpen";
const group = "מסך הבית";
export const HOME_ACTIONS: Record<HomeAction, ActionInfo> = {
  newLesson: { title: "שיעור חדש", about: "פותח לוח ריק, עם תלמיד או מתבנית", icon: "plus", group },
  newStudent: { title: "תלמיד חדש", about: "הוסף תלמיד עם פרופיל", icon: "user", group },
  homeSettings: { title: "הגדרות", about: "גדלים, צבעים, גופן, עטים, רקע, PDF וגיבוי", icon: "settings", group },
  homeKeys: { title: "קיצורי מקלדת", about: "רשימת הקיצורים, והחלפה שלהם", icon: "keyboard", group },
  homeOpen: { title: "פתח קובץ Word או LaTeX", about: "קובץ docx, קובץ tex או ZIP של Overleaf נהיה שיעור חדש שאפשר לערוך", icon: "upload", group },
  sheets: { title: "דפי נוסחאות", about: "כל הדפים, עם הורדה ל-PDF", icon: "book", group },
  demos: { title: "שיעורי דוגמה", about: "שיעור מוכן לכל פרופיל", icon: "star", group },
  backup: { title: "הורד גיבוי", about: "קובץ עם כל השיעורים והתלמידים", icon: "download", group },
  homeTheme: { title: "החלף בין כהה לבהיר", about: "צבעי האתר, מצב לילה", icon: "moon", group },
};
