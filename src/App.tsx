import { useEffect, useState } from "react";
import { HomeScreen } from "./home/HomeScreen";
import { StudentPage } from "./home/StudentPage";
import { BoardScreen } from "./board/BoardScreen";
import { TeacherScreen } from "./teacher/TeacherScreen";
import { DialogHost } from "./ui/dialogs";
import { requestPersistentStorage } from "./storage/db";

type Route = { screen: "home" } | { screen: "board" | "student" | "teacher"; id: string };

/** Very small hash router: "#/board/<id>", "#/student/<id>", "#/teacher/<board id>", anything else is the home screen. */
function parseRoute(): Route {
  const m = /^#\/(board|student|teacher)\/([\w-]+)/.exec(window.location.hash);
  return m ? { screen: m[1] as "board" | "student" | "teacher", id: m[2] } : { screen: "home" };
}

const go = (hash: string) => {
  window.location.hash = hash;
};
const openBoard = (id: string) => go(`#/board/${id}`);
const openStudent = (id: string) => go(`#/student/${id}`);

export function App() {
  const [route, setRoute] = useState(parseRoute);

  /** Goes up when a backup was restored inside a lesson, to load the lesson again. */
  const [restored, setRestored] = useState(0);

  useEffect(() => {
    void requestPersistentStorage();
    const onHash = () => setRoute(parseRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  return (
    <>
      {route.screen === "board" ? (
        <BoardScreen key={`${route.id}/${restored}`} boardId={route.id} onRestored={() => setRestored((n) => n + 1)} onExit={(studentId) => (studentId ? openStudent(studentId) : go(""))} />
      ) : route.screen === "student" ? (
        <StudentPage key={route.id} studentId={route.id} onOpen={openBoard} onExit={() => go("")} />
      ) : route.screen === "teacher" ? (
        <TeacherScreen key={route.id} boardId={route.id} />
      ) : (
        <HomeScreen onOpen={openBoard} onOpenStudent={openStudent} />
      )}
      <DialogHost />
    </>
  );
}
