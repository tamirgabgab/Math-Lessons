/** A lesson that is open holds a lock with this name and its id (see board/useBoardLock.ts). */
export const OPEN_LESSON = "math-lessons:open:";

/** Is a lesson open, in this tab or in another one? Also while its last save is still running. */
export const lessonIsOpen = async () => ((await navigator.locks?.query())?.held ?? []).some((lock) => lock.name?.startsWith(OPEN_LESSON));
