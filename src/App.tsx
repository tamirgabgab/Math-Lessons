import { useEffect, useState } from "react";
import { HomeScreen } from "./home/HomeScreen";
import { StudentPage } from "./home/StudentPage";
import { BoardScreen } from "./board/BoardScreen";
import { DialogHost } from "./ui/dialogs";
import { requestPersistentStorage } from "./storage/db";

type Route = { screen: "home" } | { screen: "board" | "student"; id: string };

/** Very small hash router: "#/board/<id>", "#/student/<id>", anything else is the home screen. */
function parseRoute(): Route {
  const m = /^#\/(board|student)\/([\w-]+)/.exec(window.location.hash);
  return m ? { screen: m[1] as "board" | "student", id: m[2] } : { screen: "home" };
}

const go = (hash: string) => {
  window.location.hash = hash;
};
const openBoard = (id: string) => go(`#/board/${id}`);
const openStudent = (id: string) => go(`#/student/${id}`);

export function App() {
  const [route, setRoute] = useState(parseRoute);

  useEffect(() => {
    void requestPersistentStorage();
    const onHash = () => setRoute(parseRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  return (
    <>
      {route.screen === "board" ? (
        <BoardScreen key={route.id} boardId={route.id} onExit={(studentId) => (studentId ? openStudent(studentId) : go(""))} />
      ) : route.screen === "student" ? (
        <StudentPage key={route.id} studentId={route.id} onOpen={openBoard} onExit={() => go("")} />
      ) : (
        <HomeScreen onOpen={openBoard} onOpenStudent={openStudent} />
      )}
      <DialogHost />
    </>
  );
}
