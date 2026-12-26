import type { BoardActions } from "../board/boardActions";
import type { LibraryItem } from "../library/types";
import type { ProfileId, ToolId } from "../profiles/profiles";

/** What the teacher window needs to know about the board. */
export interface BoardState {
  title: string;
  profileId: ProfileId;
  studentId: string | null;
  /** LaTeX of the selected equation. */
  selected: string | null;
  page: number;
  pageCount: number;
}

export type ToTeacher = { type: "state"; state: BoardState } | { type: "closed" };
export type ToBoard =
  | { type: "hello" }
  | { type: "bye" }
  | { type: "do"; action: keyof BoardActions; args: unknown[] }
  | { type: "insert" | "edit"; item: LibraryItem }
  | { type: "tool"; id: ToolId }
  /** The student or the snippets were changed in the database. */
  | { type: "refresh" };

/** Both windows are the same site in the same browser, so they can talk directly. */
export const boardChannel = (boardId: string) => new BroadcastChannel(`math-lessons:board:${boardId}`);

/** Board actions that run in the other window. */
export function remoteActions(send: (message: ToBoard) => void): BoardActions {
  const run = (action: keyof BoardActions) => (...args: unknown[]) => send({ type: "do", action, args });
  return { paragraph: run("paragraph"), equation: run("equation"), diagram: run("diagram"), graph: run("graph"), picture: run("picture"), simulation: run("simulation"), axes: run("axes") };
}

/** Opens (or brings back) the teacher window. false = the browser blocked it. */
export function openTeacherWindow(boardId: string): boolean {
  const win = window.open(`${window.location.pathname}#/teacher/${boardId}`, `teacher-${boardId}`, "popup,width=480,height=860");
  win?.focus();
  return win !== null;
}
