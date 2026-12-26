import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { Examples, Solution } from "../../steps/ui/Solution";
import { Covered } from "../../study/ui/Covered";
import { ToolPanel } from "../../ui/ToolPanel";
import { Given, type Subject, type Values } from "../core";

/** One panel for all the tools of physics: a subject, a question, its fields and the solution. */
export function PhysicsPanel({ id, title, subjects, board, onClose }: ToolProps & { id: string; title: string; subjects: Subject[] }) {
  const [subjectId, setSubject] = useKept(`${id}.subject`, subjects[0].id);
  const subject = subjects.find((s) => s.id === subjectId) ?? subjects[0];
  const [taskId, setTask] = useKept(`${id}.task`, subject.tasks[0].id);
  const task = subject.tasks.find((t) => t.id === taskId) ?? subject.tasks[0];
  // the values of each question are kept apart, so that going back to it brings them back
  const [kept, setKept] = useKept<Record<string, Values>>(`${id}.values`, {});
  const values = useMemo<Values>(() => ({ ...Object.fromEntries(task.fields.map((f) => [f.key, f.start])), ...kept[task.id] }), [task, kept]);
  const put = (next: Values) => setKept({ ...kept, [task.id]: { ...values, ...next } });
  const { value, error } = useMemo(() => attempt(() => task.solve(new Given(task.fields, values))), [task, values]);
  const figure = value?.figure;
  return (
    <ToolPanel
      title={title}
      onClose={onClose}
      footer={figure || value?.sim ? (
        <>
          {figure && <button className="btn primary" onClick={() => board.diagram(figure)}>הוסף את הציור</button>}
          {value?.sim && <button className="btn" onClick={() => board.simulation(value.sim!.id, value.sim!.state)}>הוסף הדמיה</button>}
        </>
      ) : undefined}
    >
      <Pick label="הנושא" value={subject.id} onChange={(s) => { setSubject(s); setTask(subjects.find((x) => x.id === s)!.tasks[0].id); }} options={subjects.map((s) => [s.id, s.title] as const)} />
      {subject.tasks.length > 1 && <Choice label="השאלה" value={task.id} onChange={setTask} options={subject.tasks.map((t) => [t.id, t.uni ? `${t.title} (אוניברסיטה)` : t.title] as const)} />}
      {task.hint && <p className="tool-hint">{task.hint}</p>}
      {task.examples.length > 0 && <Examples key={task.id} list={task.examples} use={(v: Values) => put(v)} />}
      <div className="tool-row">
        {task.fields.map((f) => f.options
          ? <Pick key={f.key} label={f.label} value={values[f.key]} onChange={(v) => put({ [f.key]: v })} options={f.options} />
          : <Field key={f.key} label={f.label} value={values[f.key]} onChange={(v) => put({ [f.key]: v })} width={f.wide ? "100%" : 104} hint={f.hint ?? (f.optional ? "אפשר ריק" : undefined)} />)}
      </div>
      {error && <Problem text={error} />}
      {value && (
        <Solution key={`answer-${task.id}`} answer={value} board={board}>
          {figure && (value.open ? <Preview skeletons={figure} /> : <Covered title="הציור" skeletons={figure} />)}
        </Solution>
      )}
    </ToolPanel>
  );
}
