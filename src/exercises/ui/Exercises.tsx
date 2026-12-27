import { useEffect, useRef, useState } from "react";
import { draggable } from "../../board/drag";
import { topicTitle } from "../../library/topics";
import type { LibraryItem, TopicId } from "../../library/types";
import { ParaView } from "../../para/ParaView";
import type { ProfileId } from "../../profiles/profiles";
import { Icon } from "../../ui/icons";
import { exercisesOf, questionItem, solutionItem } from "../find";
import { exerciseTabs } from "../topics";
import { LEVELS, type Exercise, type Level } from "../types";

type Insert = (item: LibraryItem) => void;
type Bank = readonly Exercise[];

/** What makes a similar exercise. It comes together with the bank, so a card always finds it. */
let again: typeof import("../similar") | null = null;

/** The exercises are a file of their own, loaded when they are first needed. */
export function useBank(wanted: boolean): Bank | null {
  const [bank, setBank] = useState<Bank | null>(null);
  useEffect(() => {
    if (wanted && !bank) void Promise.all([import(".."), import("../similar")]).then(([m, more]) => {
      again = more;
      setBank(m.EXERCISES);
    });
  }, [wanted, bank]);
  return bank;
}

/** A question, and its solution that opens step by step or at once. It always starts closed: the student sees the screen. */
export function ExerciseCard({ exercise, onInsert, onEdit }: { exercise: Exercise; onInsert: Insert; onEdit?: Insert }) {
  const [shown, setShown] = useState(0);
  // the same exercise with other numbers, the last one is what is shown
  const [others, setOthers] = useState<readonly Exercise[]>([]);
  const e = others.at(-1) ?? exercise;
  const other = (next: readonly Exercise[]) => {
    setOthers(next);
    setShown(0);
  };
  const similar = () => {
    const next = again?.similar(exercise, others.map((x) => x.question));
    if (next) other([...others, next]);
  };
  const all = e.solution.length;
  return (
    <article className="lib-card exercise-card" aria-label={`תרגיל: ${topicTitle(e.topic)}, ${LEVELS[e.level]}`}>
      <header>
        <span className="muted small">{topicTitle(e.topic)}</span>
        <span className={`tag level-${e.level}`}>{LEVELS[e.level]}</span>
        <span className="spacer" />
        {onEdit && <button className="icon-btn small" onClick={() => onEdit(questionItem(e))} title="פתח בעורך לפני ההוספה" aria-label="פתח את התרגיל בעורך"><Icon name="edit" size={15} /></button>}
      </header>
      <div className="exercise-text" {...draggable(() => onInsert(questionItem(e)))}><ParaView source={e.question} fontSize={14} /></div>
      {again?.hasSimilar(exercise.id) && (
        <div className="exercise-similar">
          <button className="chip-btn" title="אותו תרגיל עם מספרים אחרים, והפתרון מחושב מחדש" onClick={similar}><Icon name="again" size={14} /> תרגיל דומה</button>
          {others.length > 0 && <button className="chip-btn" onClick={() => other([])}>התרגיל המקורי</button>}
        </div>
      )}
      <div className="exercise-actions">
        <button className="btn small" onClick={() => onInsert(questionItem(e))}><Icon name="plus" size={15} /> הוסף ללוח</button>
        <span className="spacer" />
        {shown < all && <button className="chip-btn" title={`פותח רק את ${shown ? "השורה הבאה" : "השורה הראשונה"} של הפתרון`} onClick={() => setShown(shown + 1)}>צעד</button>}
        <button className="chip-btn" aria-expanded={shown === all} onClick={() => setShown(shown === all ? 0 : all)}>{shown === all ? "הסתר" : "פתרון"}</button>
      </div>
      {shown > 0 && (
        <section className="exercise-solution" aria-label="הפתרון">
          {e.solution.slice(0, shown).map((s) => <div key={s} {...draggable(() => onInsert({ ...solutionItem(e), body: s }))}><ParaView source={s} fontSize={14} /></div>)}
          {shown === all && <button className="btn small" {...draggable(() => onInsert(solutionItem(e)))} onClick={() => onInsert(solutionItem(e))}><Icon name="plus" size={15} /> הוסף את הפתרון ללוח</button>}
        </section>
      )}
    </article>
  );
}

const PAGE = 20;
// remembered while the app is open
let lastLevel: Level | 0 = 0;

/** The exercises of a profile, by topic and level. */
export function ExerciseList({ bank, profile, topic, onTopic, onInsert, onEdit }: {
  bank: Bank | null; profile: ProfileId; topic: TopicId | ""; onTopic: (topic: TopicId | "") => void; onInsert: Insert; onEdit?: Insert;
}) {
  const [level, setLevel] = useState<Level | 0>(lastLevel);
  const [limit, setLimit] = useState(PAGE);
  const top = useRef<HTMLDivElement>(null);
  const pick = (then: () => void) => {
    then();
    setLimit(PAGE);
    if (top.current?.parentElement) top.current.parentElement.scrollTop = 0;
  };
  const list = bank ? exercisesOf(bank, profile, topic, level) : [];
  return (
    <>
      <div className="exercise-filter" ref={top}>
        <select aria-label="נושא התרגילים" value={topic} onChange={(e) => pick(() => onTopic(e.target.value))}>
          <option value="">כל הנושאים</option>
          {exerciseTabs(profile).map((t) => (
            <optgroup key={t.id} label={t.title}>
              {t.topics.map((x) => <option key={x} value={x}>{topicTitle(x)}</option>)}
            </optgroup>
          ))}
        </select>
        <div className="seg" role="group" aria-label="רמת התרגילים">
          {([0, 1, 2, 3] as const).map((n) => (
            <button key={n} className={level === n ? "on" : ""} aria-pressed={level === n} onClick={() => pick(() => setLevel((lastLevel = n)))}>{n ? LEVELS[n] : "הכול"}</button>
          ))}
        </div>
      </div>
      {!bank ? <p className="muted small">טוען תרגילים…</p> : <p className="muted small">{list.length === 1 ? "תרגיל אחד" : `${list.length} תרגילים`}. הפתרון מוסתר עד שלוחצים.</p>}
      {list.slice(0, limit).map((e) => <ExerciseCard key={e.id} exercise={e} onInsert={onInsert} onEdit={onEdit} />)}
      {list.length > limit && <button className="btn small" onClick={() => setLimit(limit + PAGE)}>הצג עוד {Math.min(PAGE, list.length - limit)}</button>}
    </>
  );
}
