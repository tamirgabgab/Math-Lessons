import { Icon, SigmaIcon } from "../ui/icons";
import { withKeys } from "./keys";
import { Menu, type MenuItem, type MenuSection } from "../ui/Menu";

interface Props {
  pageIndex: number;
  pageCount: number;
  toolOpen: boolean;
  knowledgeOpen: boolean;
  graphItems: MenuItem[];
  toolSections: MenuSection[];
  onEquation: () => void;
  onKnowledge: () => void;
  onPage: (index: number) => void;
  onStop: () => void;
}

/** What is added to the pen bar while presenting, when the top bar and the pages panel are hidden. */
export function PresentBar({ pageIndex, pageCount, toolOpen, knowledgeOpen, graphItems, toolSections, onEquation, onKnowledge, onPage, onStop }: Props) {
  return (
    <>
      <span className="divider" />
      <button className="icon-btn" onClick={onEquation} title={withKeys("משוואה", "equation")} aria-label="משוואה"><SigmaIcon /></button>
      <Menu title={withKeys("גרף", "graph")} className="icon-btn" button={<Icon name="graph" />} sections={[{ items: graphItems }]} />
      <Menu name="tools" title="כלים" className={`icon-btn ${toolOpen ? "on" : ""}`} button={<Icon name="tools" />} wide search="חיפוש כלי" sections={toolSections} />
      <button className={`icon-btn ${knowledgeOpen ? "on" : ""}`} aria-pressed={knowledgeOpen} onClick={onKnowledge} title="נוסחאות, משפטים ושיטות" aria-label="ידע"><Icon name="book" /></button>
      <span className="divider" />
      <button className="icon-btn" onClick={() => onPage(pageIndex - 1)} disabled={pageIndex === 0} title={withKeys("עמוד קודם", "prevPage")} aria-label="עמוד קודם"><Icon name="back" /></button>
      <span className="page-indicator">{pageIndex + 1} מתוך {pageCount}</span>
      <button className="icon-btn" onClick={() => onPage(pageIndex + 1)} disabled={pageIndex === pageCount - 1} title={withKeys("עמוד הבא", "nextPage")} aria-label="עמוד הבא"><Icon name="forward" /></button>
      <span className="divider" />
      <button className="btn small" onClick={onStop} title={withKeys("חזרה לכל הסרגלים", "present")}>סיים הצגה</button>
    </>
  );
}
