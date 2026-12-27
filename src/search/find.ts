import { ACTIONS, keysOf, type ActionInfo, type BoardAction } from "../board/keys";
import { TOOL_GROUPS, toolGroups, toolInfo, type ToolInfo } from "../board/tools";
import { searchExercises } from "../exercises/find";
import type { Exercise } from "../exercises/types";
import { normalize, searchLibrary } from "../library/search";
import { searchSheets } from "../library/sheets";
import type { Sheet } from "../library/sheets/types";
import { topicTitle } from "../library/topics";
import type { LibraryItem } from "../library/types";
import { PROFILES, type ProfileId, type ToolId } from "../profiles/profiles";
import { FOUR_SIMS, SIM_GROUPS, SIMS } from "../sim";
import type { SimId } from "../sim/types";
import type { BoardMeta, Student } from "../storage/db";
import { findInPages, readable } from "../storage/searchText";
import { HOME_ACTIONS } from "./homeActions";

/** One thing that was found. `page` counts from 1. */
export type Hit =
  /** Something that the board or the home screen does. `keys`: its shortcut. */
  | { kind: "action"; id: string; info: ActionInfo; keys: string }
  | { kind: "tool"; id: ToolId; info: ToolInfo }
  | { kind: "sim"; id: SimId }
  | { kind: "card"; item: LibraryItem; from?: string }
  | { kind: "exercise"; exercise: Exercise }
  | { kind: "sheet"; sheet: Sheet; from?: string }
  | { kind: "lesson"; board: BoardMeta; page?: number; line?: string }
  | { kind: "student"; student: Student };
export type HitKind = Hit["kind"];

export const GROUP_TITLE: Record<HitKind, string> = { action: "פעולות", student: "תלמידים", lesson: "שיעורים", tool: "כלים", card: "כרטיסים", sim: "הדמיות", exercise: "תרגילים", sheet: "דפי נוסחאות" };

export interface Sources {
  profile: ProfileId;
  /** What can be done from here. */
  actions: readonly Extract<Hit, { kind: "action" }>[];
  /** Everything that the app has, and not only what fits the profile. */
  all: boolean;
  items: readonly LibraryItem[];
  /** null until it is loaded. */
  exercises: readonly Exercise[] | null;
  boards: readonly BoardMeta[];
  /** Only on the home screen. */
  students: readonly Student[];
  /** The student of the open lesson: their lessons come first. */
  studentId?: string;
}

type ActionHit = Extract<Hit, { kind: "action" }>;
/** The actions of the open lesson, with the keys that they have now. */
export const boardActionHits = (): ActionHit[] => (Object.keys(ACTIONS) as BoardAction[]).filter((id) => !ACTIONS[id].quiet).map((id) => ({ kind: "action", id, info: ACTIONS[id], keys: keysOf(id) }));
export const homeActionHits = (): ActionHit[] => Object.entries(HOME_ACTIONS).map(([id, info]) => ({ kind: "action", id, info, keys: "" }));

/** How well the words fit: the name counts more than what is written about it. 0 when a word is missing. */
export function fit(query: string, title: string, rest = ""): number {
  const words = normalize(query).split(" ").filter(Boolean);
  const [name, more] = [normalize(title), normalize(rest)];
  let total = 0;
  for (const w of words) {
    const bare = w.length > 4 && /^[הבלומכש]/.test(w) ? w.slice(1) : w;
    const has = (s: string) => s.includes(w) || s.includes(bare);
    if (name === w) total += 12;
    else if (name.split(" ").some((t) => t.startsWith(w) || t.startsWith(bare))) total += 8;
    else if (has(name)) total += 5;
    else if (has(more)) total += 1;
    else return 0;
  }
  return total;
}
const best = <T,>(list: readonly T[], score: (x: T) => number): T[] =>
  list.map((x, i) => ({ x, i, s: score(x) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s || a.i - b.i).map((r) => r.x);

const nameOf = (hit: Hit): string => (hit.kind === "tool" || hit.kind === "action" ? hit.info.title : hit.kind === "sim" ? SIMS[hit.id].title : hit.kind === "card" ? hit.item.title : hit.kind === "sheet" ? hit.sheet.title : hit.kind === "lesson" ? hit.board.title : hit.kind === "student" ? hit.student.name : "");

/** Everything that has the words, by kinds. The kind whose first result fits best by its name comes first, because Enter opens it. */
export function findAll(query: string, s: Sources): { kind: HitKind; hits: Hit[] }[] {
  if (!normalize(query)) return [];
  const four = PROFILES[s.profile].closed && !s.all;
  const groups = four ? toolGroups(s.profile) : TOOL_GROUPS;
  const tools = [...new Set([...PROFILES[s.profile].tabs.flatMap((t) => t.tools), ...groups.flatMap((g) => g.tools)])].filter((id) => TOOL_GROUPS.some((g) => g.tools.includes(id)));
  const subject = (id: ToolId) => TOOL_GROUPS.find((g) => g.tools.includes(id))?.title ?? "";
  const sims = SIM_GROUPS.flatMap((g) => g.sims.map((id) => ({ id, group: g.title }))).filter((x) => !four || FOUR_SIMS.includes(x.id));
  const both = s.exercises && (s.all ? [...new Set([...searchExercises(s.exercises, query, s.profile), ...(["u5", "u4"] as const).flatMap((p) => searchExercises(s.exercises!, query, p))])] : searchExercises(s.exercises, query, s.profile));
  const mine = (b: BoardMeta) => (s.studentId && b.studentId === s.studentId ? 100 : 0);
  const found: { kind: HitKind; hits: Hit[] }[] = [
    { kind: "student", hits: best(s.students, (x) => fit(query, x.name)).map((student) => ({ kind: "student", student })) },
    { kind: "action", hits: best(s.actions, (a) => fit(query, a.info.title, `${a.info.about ?? ""} ${a.info.group}`)) },
    { kind: "tool", hits: best(tools.map((id) => ({ id, info: toolInfo(id, s.profile) })), (t) => fit(query, t.info.title, `${t.info.description} ${subject(t.id)}`)).map((t) => ({ kind: "tool", ...t })) },
    { kind: "card", hits: searchLibrary(s.items, query, s.profile, 60, s.all).map((x) => ({ kind: "card", ...x })) },
    { kind: "sim", hits: best(sims, (x) => fit(query, SIMS[x.id].title, `${SIMS[x.id].about} ${x.group} הדמיה`)).map(({ id }) => ({ kind: "sim", id })) },
    { kind: "exercise", hits: (both ?? []).slice(0, 60).map((exercise) => ({ kind: "exercise", exercise })) },
    { kind: "sheet", hits: searchSheets(query, s.profile, 20, s.all).map((x) => ({ kind: "sheet", ...x })) },
    {
      kind: "lesson",
      hits: s.boards
        .map((board, i) => ({ board, i, match: findInPages(board.text, query), name: fit(query, `${board.title}`, `${board.student} ${board.subject} ${board.tags?.join(" ") ?? ""}`) }))
        .filter((x) => x.match || x.name)
        .sort((a, b) => mine(b.board) + b.name - mine(a.board) - a.name || a.i - b.i)
        .slice(0, 60)
        .map(({ board, match }) => ({ kind: "lesson", board, ...(match ? { page: match.page + 1, line: match.line } : {}) })),
    },
  ];
  const wantsExercise = /תרגיל/.test(query);
  const rank = (g: (typeof found)[number]) => (g.kind === "exercise" && wantsExercise ? 100 : fit(query, nameOf(g.hits[0])));
  return found.filter((g) => g.hits.length).map((g, i) => ({ g, i, r: rank(g) })).sort((a, b) => b.r - a.r || a.i - b.i).map((x) => x.g);
}

export const keyOf = (h: Hit): string =>
  h.kind === "card" ? `card/${h.item.id}` : h.kind === "exercise" ? `exercise/${h.exercise.id}` : h.kind === "sheet" ? `sheet/${h.sheet.id}` : h.kind === "lesson" ? `lesson/${h.board.id}` : h.kind === "student" ? `student/${h.student.id}` : `${h.kind}/${h.id}`;

/** The one line that a result has in the list, and the small text beside it. */
export function lineOf(h: Hit): { title: string; note: string } {
  switch (h.kind) {
    case "action":
      return { title: h.info.title, note: h.keys };
    case "tool":
      return { title: h.info.title, note: h.info.shortcut ?? "" };
    case "sim":
      return { title: SIMS[h.id].title, note: "" };
    case "card":
      return { title: h.item.title, note: h.from ?? topicTitle(h.item.topic) };
    case "exercise":
      return { title: h.exercise.question.replace(/\$\$?([^$]*)\$?\$/g, (_, latex: string) => `\u2066${readable(latex)}\u2069`).replace(/[*#\n]/g, " ").replace(/\s+/g, " ").trim(), note: topicTitle(h.exercise.topic) };
    case "sheet":
      return { title: h.sheet.title, note: h.from ?? "" };
    case "lesson":
      return { title: h.board.title, note: h.page ? `עמוד ${h.page}` : "" };
    case "student":
      return { title: h.student.name, note: h.student.profile ? PROFILES[h.student.profile].short : "" };
  }
}
