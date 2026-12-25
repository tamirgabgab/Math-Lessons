import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";
import { HomeScreen } from "./home/HomeScreen";
import { DialogHost } from "./ui/dialogs";
import { runAutoBackup } from "./home/autoBackup";
import { emptyOldTrash, requestPersistentStorage } from "./storage/db";

function LoadFailed() {
  return (
    <div className="center-message">
      <p>המסך לא נטען. כדאי לבדוק את החיבור לאינטרנט. השיעורים שמורים בדפדפן ולא נפגעו.</p>
      <button className="btn primary" onClick={() => window.location.reload()}>נסה שוב</button>
    </div>
  );
}

const RELOADED = "math-lessons:reloadedAt";

/**
 * Loads a screen when it's first needed, so that the home screen doesn't wait for the board.
 * After the site was updated, a tab that was open asks for files that no longer exist: it loads itself again, once.
 */
function screen<P>(load: () => Promise<ComponentType<P>>) {
  return lazy(async () => {
    try {
      return { default: (await load()) as ComponentType<P> };
    } catch {
      if (Date.now() - Number(sessionStorage.getItem(RELOADED) ?? 0) < 60_000) return { default: LoadFailed };
      sessionStorage.setItem(RELOADED, String(Date.now()));
      window.location.reload();
      return new Promise<never>(() => {});
    }
  });
}

const loadBoard = () => import("./board/BoardScreen").then((m) => m.BoardScreen);
const BoardScreen = screen(loadBoard);
const StudentPage = screen(() => import("./home/StudentPage").then((m) => m.StudentPage));
const TeacherScreen = screen(() => import("./teacher/TeacherScreen").then((m) => m.TeacherScreen));

type Route = { screen: "home" } | { screen: "board" | "student" | "teacher"; id: string; page?: number };

/** Very small hash router: "#/board/<id>" (or "#/board/<id>/<page>"), "#/student/<id>", "#/teacher/<board id>", anything else is the home screen. */
function parseRoute(): Route {
  const m = /^#\/(board|student|teacher)\/([\w-]+)(?:\/(\d+))?/.exec(window.location.hash);
  return m ? { screen: m[1] as "board" | "student" | "teacher", id: m[2], page: m[3] ? Number(m[3]) : undefined } : { screen: "home" };
}

const go = (hash: string) => {
  window.location.hash = hash;
};
/** `page` counts from 1. */
const openBoard = (id: string, page?: number) => go(`#/board/${id}${page ? `/${page}` : ""}`);

/** The last save of a lesson that was just closed comes first. */
const AFTER_LESSON = 1500;
const BACKUP_EVERY = 10 * 60_000;
const openStudent = (id: string) => go(`#/student/${id}`);

export function App() {
  const [route, setRoute] = useState(parseRoute);

  /** Goes up when a backup was restored inside a lesson, to load the lesson again. */
  const [restored, setRestored] = useState(0);

  useEffect(() => {
    void requestPersistentStorage();
    void emptyOldTrash();
    // the board comes in the background, so a lesson opens without waiting
    const preload = window.setTimeout(() => void loadBoard().catch(() => {}), 500);
    const onHash = () => setRoute(parseRoute());
    window.addEventListener("hashchange", onHash);
    return () => {
      window.clearTimeout(preload);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  // a backup to the teacher's folder when the site opens, after every lesson, and during a long one
  const working = route.screen === "board";
  useEffect(() => {
    if (route.screen === "teacher") return;
    const first = window.setTimeout(() => void runAutoBackup(), AFTER_LESSON);
    const again = window.setInterval(() => void runAutoBackup(), BACKUP_EVERY);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(again);
    };
  }, [working, route.screen]);

  return (
    <>
      <Suspense fallback={<div className="center-message">טוען…</div>}>
        {route.screen === "board" ? (
          <BoardScreen key={`${route.id}/${restored}`} boardId={route.id} page={route.page} onRestored={() => setRestored((n) => n + 1)} onExit={(studentId) => (studentId ? openStudent(studentId) : go(""))} />
        ) : route.screen === "student" ? (
          <StudentPage key={route.id} studentId={route.id} onOpen={openBoard} onExit={() => go("")} />
        ) : route.screen === "teacher" ? (
          <TeacherScreen key={route.id} boardId={route.id} />
        ) : (
          <HomeScreen onOpen={openBoard} onOpenStudent={openStudent} />
        )}
      </Suspense>
      <DialogHost />
    </>
  );
}
