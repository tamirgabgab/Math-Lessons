import type { ReactNode } from "react";
import { loadSetting } from "../settings";
import { Icon, SigmaIcon } from "../ui/icons";
import { withKeys } from "./keys";
import { keepFocus } from "./overlay";
import { dotSize } from "./pens";
import type { StudentTool } from "./useStudent";

/** In the place of the pens, while the student has the mouse. */
export function StudentBar({ tool, onTool, onEquation, canUndo, onUndo, pageIndex, pageCount, onPage, onKeep, onClean }: {
  tool: StudentTool;
  onTool: (tool: StudentTool) => void;
  onEquation: () => void;
  canUndo: boolean;
  onUndo: () => void;
  pageIndex: number;
  pageCount: number;
  onPage: (index: number) => void;
  onKeep: () => void;
  onClean: () => void;
}) {
  const size = dotSize(loadSetting("studentWidth"));
  const button = (title: string, content: ReactNode, onClick: () => void, { disabled, on }: { disabled?: boolean; on?: boolean } = {}) => <button className={`icon-btn ${on ? "on" : ""}`} aria-pressed={on} title={title} aria-label={title} disabled={disabled} onClick={onClick}>{content}</button>;
  const pick = (id: StudentTool, title: string, content: ReactNode) => button(title, content, () => onTool(id), { on: tool === id });
  return (
    <div className="pen-bar student-bar" role="toolbar" aria-label="העט של התלמיד" onMouseDown={keepFocus}>
      <span className="student-name"><Icon name="user" size={16} /> התלמיד כותב</span>
      <span className="divider" />
      {pick("freedraw", "עט", <span className="pen-dot" style={{ background: loadSetting("studentColor"), width: size, height: size }} />)}
      {pick("line", "קו ישר", <Icon name="line" />)}
      {pick("eraser", "מחק, רק את מה שהתלמיד כתב", <Icon name="eraser" />)}
      {button("משוואה מוקלדת", <SigmaIcon />, onEquation)}
      {button("בטל את מה שהתלמיד עשה (Ctrl+Z)", <Icon name="undo" />, onUndo, { disabled: !canUndo })}
      <span className="divider" />
      {button("עמוד קודם", <Icon name="back" />, () => onPage(pageIndex - 1), { disabled: pageIndex === 0 })}
      <span className="page-indicator">{pageIndex + 1} מתוך {pageCount}</span>
      {button("עמוד הבא", <Icon name="forward" />, () => onPage(pageIndex + 1), { disabled: pageIndex === pageCount - 1 })}
      <span className="divider" />
      <button className="btn small primary" onClick={onKeep} title={withKeys("הכתב של התלמיד נשאר בלוח", "student")}>סיים ושמור</button>
      <button className="btn small" onClick={onClean} title="מוחק את מה שנכתב עכשיו, בכל העמודים. אפשר להחזיר">סיים ונקה</button>
    </div>
  );
}
