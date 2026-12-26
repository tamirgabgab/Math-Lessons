import { Modal } from "../ui/Modal";
import { TOOL_KEYS, TOOLS } from "./tools";

const GROUPS: { title: string; items: [string, string][] }[] = [
  {
    title: "הוספה ללוח",
    items: [
      ["M", "משוואה (גם Alt+=)"],
      ["Alt+T", "פסקה עם נוסחאות"],
      ["Alt+W", "דף משוואות ריק"],
      ["Ctrl+K", "חיפוש בכל האתר: נוסחה, כלי, הדמיה, תרגיל או שיעור קודם"],
      ["Alt+G", "גרף"],
      ["Alt+3", "גרף תלת-ממדי"],
    ],
  },
  {
    title: "כלים",
    items: [["Alt+K", "תפריט הכלים, עם חיפוש"], ...[...TOOL_KEYS.values()].map((id): [string, string] => [TOOLS[id]!.shortcut!, TOOLS[id]!.title])],
  },
  {
    title: "בזמן כתיבה",
    items: [
      ["Enter", "הוספת המשוואה וסגירת העורך"],
      ["Shift+Enter", "הוספת שורה והמשך כתיבה"],
      ["Ctrl+Enter", "הוספת הפסקה"],
      ["/", "סימנים ותבניות, בפסקה ובקוד LaTeX"],
      ["Alt+=", "בדף משוואות: מעבר בין טקסט למשוואה"],
      ["\\", "בדף משוואות: תפריט הסמלים והקיצורים"],
      ["Esc", "סגירת העורך"],
    ],
  },
  {
    title: "עטים",
    items: [
      ["V", "בחירה והזזה"],
      ["P", "עט"],
      ["U", "מרקר"],
      ["E", "מחק"],
      ["K", "מצביע לייזר"],
      ["T", "טקסט חופשי"],
    ],
  },
  {
    title: "לוח ועמודים",
    items: [
      ["Alt+C", "לוח נקי בלי סרגלים, ושוב כדי להחזיר הכול"],
      ["Alt+O", "סידור העמוד, או רק הפריטים המסומנים"],
      ["Enter", "עריכת הפריט המסומן"],
      ["Ctrl+Z", "ביטול פעולה"],
      ["Ctrl+D", "שכפול הפריט המסומן"],
      ["Space + גרירה", "הזזת הלוח"],
      ["Ctrl + גלגלת", "הגדלה והקטנה"],
      ["PageUp / PageDown", "עמוד קודם או הבא, במצב הצגה"],
      ["?", "החלון הזה"],
    ],
  },
];

export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="קיצורי מקלדת" onClose={onClose} className="shortcuts-dialog">
      {GROUPS.map((g) => (
        <section key={g.title}>
          <h3>{g.title}</h3>
          <dl>
            {g.items.map(([keys, what]) => (
              <div key={keys}>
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
