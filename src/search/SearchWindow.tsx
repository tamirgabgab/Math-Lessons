import { useEffect, useMemo, useRef, useState } from "react";
import { questionItem } from "../exercises/find";
import { LEVELS, type Exercise } from "../exercises/types";
import { formatDate } from "../home/LessonGrid";
import { BUILTIN } from "../library/content";
import { itemHtml } from "../library/LibraryCard";
import { KIND_TITLE } from "../library/search";
import { sheetItem } from "../library/sheets/types";
import { topicTitle } from "../library/topics";
import type { LibraryItem } from "../library/types";
import { svgToDataURL } from "../math/latexToSvg";
import { ParaView } from "../para/ParaView";
import { PROFILES, type ProfileId } from "../profiles/profiles";
import { SIMS, simPicture } from "../sim";
import { listBoards, listSnippets, listStudents, type BoardMeta, type Student } from "../storage/db";
import { Icon } from "../ui/icons";
import { Modal } from "../ui/Modal";
import { boardActionHits, findAll, GROUP_TITLE, homeActionHits, keyOf, lineOf, type Hit, type HitKind } from "./find";

/** How many of each kind are shown before asking for one kind alone. */
const FEW = 5;
// the words stay for the next time the window is opened
let last = "";

/** One search for everything: tools, cards, simulations, exercises, formula sheets and lessons. In a lesson the result goes to the board. */
export default function SearchWindow({ profile, home = false, studentId, boardId, onPick, onClose }: {
  profile: ProfileId;
  home?: boolean;
  studentId?: string;
  /** The lesson that is open. */
  boardId?: string;
  onPick: (hit: Hit) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState(last);
  const [only, setOnly] = useState<HitKind | null>(null);
  const [everywhere, setEverywhere] = useState(false);
  const [at, setAt] = useState(0);
  const [bank, setBank] = useState<readonly Exercise[] | null>(null);
  const [snippets, setSnippets] = useState<LibraryItem[]>([]);
  const [boards, setBoards] = useState<BoardMeta[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  last = query;

  useEffect(() => {
    input.current?.select();
    void import("../exercises").then((m) => setBank(m.EXERCISES));
    void listSnippets().then(setSnippets);
    void listBoards().then(setBoards);
    if (home) void listStudents().then(setStudents);
  }, [home]);

  const all = home || everywhere || !PROFILES[profile].closed;
  const items = useMemo(() => [...snippets, ...BUILTIN], [snippets]);
  const actions = useMemo(() => (home ? homeActionHits() : boardActionHits()), [home]);
  const groups = useMemo(() => findAll(query, { profile, actions, all, items, exercises: bank, boards, students, studentId }), [query, profile, actions, all, items, bank, boards, students, studentId]);
  const shown = groups.filter((g) => !only || g.kind === only || !groups.some((x) => x.kind === only)).map((g) => ({ ...g, hits: only === g.kind ? g.hits : g.hits.slice(0, FEW), more: only === g.kind ? 0 : g.hits.length - FEW }));
  const hits = shown.flatMap((g) => g.hits);
  const current = hits[Math.min(at, hits.length - 1)] ?? null;
  useEffect(() => setAt(0), [query, only]);
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [at, hits.length]);

  const pick = (hit: Hit) => {
    onClose();
    onPick(hit);
  };
  const id = (h: Hit) => `found-${keyOf(h).replace(/[^\w-]/g, "_")}`;

  return (
    <Modal title="חיפוש בכל האתר" onClose={onClose} className="search-window">
      <div className="search-line">
        <Icon name="search" size={18} />
        <input
          ref={input}
          data-autofocus
          type="search"
          role="combobox"
          aria-expanded={hits.length > 0}
          aria-controls="search-found"
          aria-activedescendant={current ? id(current) : undefined}
          aria-label="מה מחפשים"
          placeholder={home ? "תלמיד, שיעור, נוסחה, כלי, פעולה, הדמיה או תרגיל" : "נוסחה, משפט, כלי, פעולה, הדמיה, תרגיל או שיעור קודם"}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            const move = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
            if (move && hits.length) {
              e.preventDefault();
              setAt((Math.min(at, hits.length - 1) + move + hits.length) % hits.length);
            } else if (e.key === "Enter" && current) {
              e.preventDefault();
              pick(current);
            }
          }}
        />
      </div>
      {groups.length > 0 && (
        <div className="chips" role="group" aria-label="סוג התוצאות">
          <button type="button" className={`chip-btn ${only ? "" : "on"}`} aria-pressed={!only} onClick={() => setOnly(null)}>הכול</button>
          {groups.map((g) => <button key={g.kind} type="button" className={`chip-btn ${only === g.kind ? "on" : ""}`} aria-pressed={only === g.kind} onClick={() => { setOnly(only === g.kind ? null : g.kind); input.current?.focus(); }}>{GROUP_TITLE[g.kind]} <span className="count">{g.hits.length}</span></button>)}
        </div>
      )}
      {hits.length ? (
        <div className="search-body">
          <div className="search-list" id="search-found" role="listbox" aria-label="תוצאות" ref={list}>
            {shown.map((g) => (
              <section key={g.kind} role="group" aria-label={GROUP_TITLE[g.kind]}>
                <h3>{GROUP_TITLE[g.kind]}</h3>
                {g.hits.map((h) => {
                  const { title, note } = lineOf(h);
                  const i = hits.indexOf(h);
                  return (
                    <button key={keyOf(h)} id={id(h)} type="button" role="option" tabIndex={-1} aria-selected={h === current} onMouseMove={() => i !== at && setAt(i)} onClick={() => pick(h)}>
                      <span className="search-name">{title}</span>
                      {note && <span className="muted small">{note}</span>}
                    </button>
                  );
                })}
                {g.more > 0 && <button type="button" className="search-more" onClick={() => setOnly(g.kind)}>עוד {g.more}</button>}
              </section>
            ))}
          </div>
          {current && <Preview key={keyOf(current)} hit={current} home={home} here={current.kind === "lesson" && current.board.id === boardId} mine={!studentId || (current.kind === "lesson" && current.board.studentId === studentId)} onPick={() => pick(current)} />}
        </div>
      ) : (
        <div className="empty-state small">
          {query.trim() ? (
            <>
              <p>לא נמצא "{query.trim()}"{all ? "" : ` בחומר של ${PROFILES[profile].title}`}.</p>
              {!all && <button className="btn small" onClick={() => setEverywhere(true)}>חפש בכל הפרופילים</button>}
            </>
          ) : (
            <p>כותבים מילה אחת או יותר. החצים עוברים בין התוצאות, ו-Enter {home ? "פותח" : "מוסיף ללוח, פותח או מבצע"} את התוצאה המסומנת.</p>
          )}
        </div>
      )}
    </Modal>
  );
}

const Card = ({ item }: { item: LibraryItem }) => <div className={item.kind === "formula" ? "rich formula" : "rich"} dangerouslySetInnerHTML={{ __html: itemHtml(item) }} />;

/** What the marked result looks like, and what a click on it does. */
function Preview({ hit: h, home, here, mine, onPick }: { hit: Hit; home: boolean; here: boolean; mine: boolean; onPick: () => void }) {
  const picture = useMemo(() => (h.kind === "sim" ? svgToDataURL(simPicture(h.id, SIMS[h.id].initial, []).svg) : null), [h]);
  const action = h.kind === "action" ? "בצע" : h.kind === "lesson" ? (home ? "פתח את השיעור" : here ? "עבור לעמוד" : "פתח בלשונית חדשה") : h.kind === "student" ? "פתח את הדף של התלמיד" : home ? (h.kind === "tool" ? "פתח את הכלי בשיעור חדש" : "הוסף לשיעור חדש") : h.kind === "tool" ? "פתח את הכלי" : "הוסף ללוח";
  return (
    <aside className="search-preview" aria-label="תצוגה מקדימה">
      <div className="search-shown">
        {h.kind === "action" && <><h4><Icon name={h.info.icon} size={18} /> {h.info.title}</h4><p>{h.info.about}</p>{h.keys && <p className="muted small">קיצור: <bdi>{h.keys}</bdi></p>}</>}
        {h.kind === "tool" && <><h4><Icon name={h.info.icon} size={18} /> {h.info.title}</h4><p>{h.info.description}</p>{h.info.shortcut && <p className="muted small">קיצור בשיעור: {h.info.shortcut}</p>}</>}
        {h.kind === "sim" && <><h4>{SIMS[h.id].title}</h4><p>{SIMS[h.id].about}</p><img className="sim-preview" src={picture!} alt="" /></>}
        {h.kind === "card" && <><h4>{h.item.title}</h4><p className="muted small">{[KIND_TITLE[h.item.kind], topicTitle(h.item.topic), h.from].filter(Boolean).join(" · ")}</p><Card item={h.item} /></>}
        {h.kind === "exercise" && <><h4>{topicTitle(h.exercise.topic)}</h4><p className="muted small">{LEVELS[h.exercise.level]}</p><ParaView source={questionItem(h.exercise).body} fontSize={15} /></>}
        {h.kind === "sheet" && <Card item={sheetItem(h.sheet)} />}
        {h.kind === "lesson" && (
          <>
            <h4>{h.board.title}</h4>
            {/* in a lesson the student sees the screen, so the names of the others stay out */}
            <p className="muted small">{[home || mine ? h.board.student : "", h.board.subject, ...(h.board.tags ?? []), h.board.isTemplate ? "תבנית" : "", formatDate(h.board.updatedAt)].filter(Boolean).join(" · ")}</p>
            {h.line && <p><b>עמוד {h.page}:</b> <bdi>{h.line}</bdi></p>}
            {h.board.thumbnail && <img className="search-thumb" src={h.board.thumbnail} alt="" />}
          </>
        )}
        {h.kind === "student" && <><h4>{h.student.name}</h4><p className="muted small">{h.student.profile ? PROFILES[h.student.profile].title : "בלי פרופיל"}</p></>}
      </div>
      <button className="btn primary" onClick={onPick}>{action}</button>
    </aside>
  );
}
