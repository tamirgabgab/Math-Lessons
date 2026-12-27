import { Modal } from "../ui/Modal";
import { ACTION_IDS, ACTIONS, actionInfo, keysOf, type ActionId } from "./keys";

/** Keys that nobody changes. */
const FIXED: Record<string, [string, string][]> = {
  "סידור ועריכה": [["Enter", "עריכת הפריט המסומן"], ["Ctrl+Z", "ביטול פעולה"], ["Ctrl+D", "שכפול הפריט המסומן"], ["Space + גרירה", "הזזת הלוח"], ["Ctrl + גלגלת", "הגדלה והקטנה"], ["Alt, כשהעכבר על פונקציה", "גרף קטן לידה, כל עוד המקש לחוץ"]],
  "בזמן כתיבה": [
    ["Enter", "הוספת המשוואה וסגירת העורך"],
    ["Shift+Enter", "הוספת שורה והמשך כתיבה"],
    ["Ctrl+Enter", "הוספת הפסקה"],
    ["/", "סימנים ותבניות, בפסקה ובקוד LaTeX"],
    ["Alt+9", "בפסקה ובדף משוואות: תיקון טקסט שנכתב בשפה הלא נכונה"],
    ["Tab", "כותב את האיבר האפור, מהשורה הקודמת"],
    ["Tab", "בסעיף א. או 1.: תת־סעיף. Shift+Tab יוצא ממנו"],
    ["Alt+=", "בדף משוואות: מעבר בין טקסט למשוואה"],
    ["\\", "בדף משוואות: תפריט הסמלים והקיצורים"],
    ["Esc", "סגירת העורך"],
  ],
};
const NOTE: Partial<Record<ActionId, string>> = { nextPage: "עמוד הבא, במצב הצגה", prevPage: "עמוד קודם, במצב הצגה" };

/** What has keys now, by groups, with what the teacher changed. */
function groups(): { title: string; items: [string, string][] }[] {
  const out = new Map<string, [string, string][]>();
  for (const id of ACTION_IDS) {
    const keys = keysOf(id);
    const info = actionInfo(id);
    if (keys) out.set(info.group, [...(out.get(info.group) ?? []), [keys, NOTE[id] ?? info.title]]);
  }
  for (const [title, items] of Object.entries(FIXED)) out.set(title, [...(out.get(title) ?? []), ...items]);
  const order = [ACTIONS.equation.group, "כלים", "בזמן כתיבה"];
  return [...out].map(([title, items]) => ({ title, items })).sort((a, b) => (order.indexOf(a.title) + 1 || 9) - (order.indexOf(b.title) + 1 || 9));
}

export function ShortcutsDialog({ onClose, onChange }: { onClose: () => void; onChange: () => void }) {
  return (
    <Modal title="קיצורי מקלדת" onClose={onClose} className="shortcuts-dialog" footer={<button className="btn" onClick={onChange}>החלף קיצורים</button>}>
      {groups().map((g) => (
        <section key={g.title}>
          <h3>{g.title}</h3>
          <dl>
            {g.items.map(([keys, what]) => (
              <div key={`${keys} ${what}`}>
                <dt>{what}</dt>
                <dd><kbd dir="ltr">{keys}</kbd></dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </Modal>
  );
}
