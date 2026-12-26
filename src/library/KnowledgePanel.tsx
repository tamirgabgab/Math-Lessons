import { useEffect, useMemo, useRef, useState } from "react";
import { toolInfo, TOOLS } from "../board/tools";
import { PROFILE_LIST, PROFILES, type ProfileId, type ToolId } from "../profiles/profiles";
import { PROGRESS_LABEL } from "../profiles/progress";
import { itemsOf } from "../profiles/scope";
import type { Student } from "../storage/db";
import type { SimId, SimState } from "../sim/types";
import { Icon } from "../ui/icons";
import { BUILTIN } from "./content";
import { LibraryCard } from "./LibraryCard";
import { searchLibrary } from "./search";
import { SheetCard, SheetList } from "./SheetCard";
import { searchSheets } from "./sheets";
import { TOPICS, topicTitle } from "./topics";
import type { LibraryItem, TopicId } from "./types";

export interface PanelActions {
  onInsert: (item: LibraryItem) => void;
  /** Opens the editor with the item's content, before it goes to the board. */
  onEdit?: (item: LibraryItem) => void;
  /** Puts the simulation of a theorem on the board. */
  onSimulate?: (sim: SimId, state?: SimState) => void;
  onTool?: (id: ToolId) => void;
  onEditSnippet?: (item: LibraryItem) => void;
  onDeleteSnippet?: (item: LibraryItem) => void;
}

const PINNED = "__pinned__";
const SHEETS_TAB = "__sheets__";

// remembered per profile while the app is open
const lastTab = new Map<ProfileId, string>();

/** Searchable formulas, theorems and methods, by the tabs of the lesson's profile. */
export function KnowledgePanel({
  profileId,
  student,
  snippets,
  focusSearch,
  onPin,
  onProgress,
  onClose,
  ...actions
}: PanelActions & {
  profileId: ProfileId;
  student: Student | null;
  snippets: LibraryItem[];
  /** Changes when Ctrl+K is pressed. */
  focusSearch: number;
  onPin?: (id: string) => void;
  /** Moves a topic to the next progress state (teacher window only). */
  onProgress?: (topic: TopicId) => void;
  onClose?: () => void;
}) {
  // looking at another profile for a moment doesn't change the lesson or the student
  const [viewed, setViewed] = useState<ProfileId>(profileId);
  useEffect(() => setViewed(profileId), [profileId]);
  const profile = PROFILES[viewed];

  const [filter, setFilter] = useState(profile.defaultFilter ?? "");
  const [tabId, setTabId] = useState(lastTab.get(viewed) ?? profile.tabs[0].id);
  const [topicId, setTopicId] = useState<TopicId | null>(null);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const items = useMemo(() => [...snippets, ...BUILTIN], [snippets]);
  const pinned = student?.pinned ?? [];

  const switchProfile = (id: ProfileId) => {
    setViewed(id);
    setFilter(PROFILES[id].defaultFilter ?? "");
    setTopicId(null);
    setTabId(lastTab.get(id) ?? PROFILES[id].tabs[0].id);
  };
  useEffect(() => switchProfile(profileId), [profileId]);

  const selectTab = (id: string) => {
    setTabId(id);
    setTopicId(null);
    setQuery("");
    lastTab.set(viewed, id);
    listRef.current?.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (!focusSearch) return;
    searchRef.current?.focus();
    searchRef.current?.select();
  }, [focusSearch]);

  const tabs = profile.tabs.filter((t) => !filter || t.filters?.includes(filter));
  const tab = tabs.find((t) => t.id === tabId) ?? tabs[0];
  const showPinned = tabId === PINNED && pinned.length > 0;
  // a closed profile looks elsewhere only when it's asked to, for this one search
  const [everywhere, setEverywhere] = useState("");
  const all = !profile.closed || (everywhere !== "" && everywhere === query.trim());
  const results = useMemo(() => searchLibrary(items, query, viewed, 40, all), [items, query, viewed, all]);
  const sheets = useMemo(() => searchSheets(query, viewed, 4, all), [query, viewed, all]);
  const showSheets = tabId === SHEETS_TAB;
  const searching = query.trim() !== "";

  const card = (item: LibraryItem, from?: string) => (
    <LibraryCard
      key={item.id}
      item={item}
      from={from}
      pinned={pinned.includes(item.id)}
      onPin={onPin && student ? () => onPin(item.id) : undefined}
      {...actions}
    />
  );

  const topicSection = (id: TopicId, removable = false) => {
    const list = itemsOf(items, viewed, id);
    return (
      <section key={id} className="lib-topic">
        <header>
          <h3>{topicTitle(id)}</h3>
          {TOPICS[id]?.tag && <span className="tag">{TOPICS[id].tag}</span>}
          <span className="spacer" />
          {onProgress && student && (
            <button className={`chip-btn progress-${student.progress[id] ?? "none"}`} title="לחיצה מחליפה בין: עוד לא נלמד, בלימוד, נלמד" onClick={() => onProgress(id)}>
              {PROGRESS_LABEL[student.progress[id] ?? "none"]}
            </button>
          )}
          {onPin && student && (
            <button
              className={`icon-btn small ${pinned.includes(id) ? "on" : ""}`}
              aria-pressed={pinned.includes(id)}
              onClick={() => onPin(id)}
              title={pinned.includes(id) ? `הסר את הנושא מהמוצמדים של ${student.name}` : `הצמד את הנושא אל ${student.name}`}
              aria-label={removable ? "הסר הצמדה" : "הצמד את הנושא"}
            >
              <Icon name="pin" size={15} />
            </button>
          )}
        </header>
        {list.length > 0 ? list.map((i) => card(i)) : <p className="muted small">עוד אין כאן תוכן. אפשר לשמור משוואה או פסקה מהלוח לנושא הזה.</p>}
      </section>
    );
  };

  const tools = (tab?.tools ?? []).filter((t) => TOOLS[t]);
  const topics = topicId && tab?.topics.includes(topicId) ? [topicId] : (tab?.topics ?? []);

  return (
    <aside className="library-panel" aria-label="פאנל ידע">
      <div className="lib-search">
        <Icon name="search" size={16} />
        <input
          ref={searchRef}
          type="search"
          aria-label="חיפוש נוסחה, משפט או שיטה"
          placeholder="חיפוש (Ctrl+K)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              if (query) setQuery("");
              else e.currentTarget.blur();
            } else if (e.key === "Enter" && results[0]) {
              actions.onInsert(results[0].item);
            }
          }}
        />
        {onClose && <button className="icon-btn" onClick={onClose} title="סגור את הפאנל" aria-label="סגור את הפאנל"><Icon name="close" size={16} /></button>}
      </div>
      <div className="lib-scope">
        <select aria-label="פרופיל בפאנל" title="הצצה לפרופיל אחר, בלי לשנות את השיעור" value={viewed} onChange={(e) => switchProfile(e.target.value as ProfileId)}>
          {PROFILE_LIST.map((p) => (
            <option key={p.id} value={p.id}>{p.title}</option>
          ))}
        </select>
        {profile.filters.length > 0 && (
          <div className="seg" role="group" aria-label="סינון הלשוניות">
            <button className={filter === "" ? "on" : ""} aria-pressed={filter === ""} onClick={() => setFilter("")}>הכול</button>
            {profile.filters.map((f) => (
              <button key={f.id} className={filter === f.id ? "on" : ""} aria-pressed={filter === f.id} title={f.hint} onClick={() => setFilter(f.id)}>{f.title}</button>
            ))}
          </div>
        )}
      </div>

      <div className="lib-body">
        <nav className="lib-tabs" aria-label="לשוניות">
          <button className={showSheets && !searching ? "on" : ""} onClick={() => selectTab(SHEETS_TAB)}>דפי נוסחאות</button>
          {pinned.length > 0 && (
            <button className={showPinned && !searching ? "on" : ""} onClick={() => selectTab(PINNED)}><Icon name="pin" size={14} /> מוצמד</button>
          )}
          {tabs.map((t) => (
            <button key={t.id} className={!searching && !showPinned && !showSheets && t.id === tab?.id ? "on" : ""} onClick={() => selectTab(t.id)}>{t.title}</button>
          ))}
        </nav>
        <div className="lib-list" ref={listRef}>
          {searching ? (
            results.length + sheets.length > 0 ? (
              <>
                {sheets.map(({ sheet, from }) => <SheetCard key={sheet.id} sheet={sheet} from={from} onInsert={actions.onInsert} />)}
                {results.map(({ item, from }) => card(item, from ?? topicTitle(item.topic)))}
              </>
            ) : (
              <div className="empty-state small">
                <p>לא נמצא "{query.trim()}" {all ? "באף פרופיל" : `בחומר של ${profile.title}`}.</p>
                {!all && <button className="btn small" onClick={() => setEverywhere(query.trim())}>חפש בכל הפרופילים</button>}
                <button className="btn small" onClick={() => setQuery("")}>נקה חיפוש</button>
              </div>
            )
          ) : showSheets ? (
            <SheetList key={viewed} profile={viewed} onInsert={actions.onInsert} />
          ) : showPinned ? (
            <>
              {pinned.filter((id) => !TOPICS[id]).map((id) => items.find((i) => i.id === id)).filter((i): i is LibraryItem => Boolean(i)).map((i) => card(i, topicTitle(i.topic)))}
              {pinned.filter((id) => TOPICS[id]).map((id) => topicSection(id, true))}
            </>
          ) : (
            <>
              {actions.onTool && tools.length > 0 && (
                <div className="lib-tools">
                  {tools.map((id) => [id, toolInfo(id, viewed)] as const).map(([id, t]) => (
                    <button key={id} className="btn small" title={t.description} onClick={() => actions.onTool!(id)}>
                      <Icon name={t.icon} size={15} /> {t.title}
                    </button>
                  ))}
                </div>
              )}
              {tab && tab.topics.length > 1 && (
                <div className="chips">
                  {tab.topics.map((t) => (
                    <button key={t} className={`chip-btn ${topicId === t ? "on" : ""}`} aria-pressed={topicId === t} onClick={() => { setTopicId(topicId === t ? null : t); listRef.current?.scrollTo({ top: 0 }); }}>
                      {topicTitle(t)}
                    </button>
                  ))}
                </div>
              )}
              {topics.map((t) => topicSection(t))}
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
