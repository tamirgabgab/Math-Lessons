import { useMemo, useState } from "react";
import type { Profile } from "../profiles/profiles";
import { loadSetting } from "../settings";
import { Modal } from "../ui/Modal";
import { after, before, topicMap, type MapNode } from "./map";
import { topicTitle } from "./topics";
import type { TopicId } from "./types";

const ROW = { height: 46, gap: 12 };
const EDGE = 8;

/** The topics of the profile and what each one needs. The learning goes from the right to the left. */
export function TopicMap({ profile, filter, onFilter, current, onOpen, onClose }: {
  profile: Profile;
  filter: string;
  onFilter: (id: string) => void;
  /** The tab that is open in the panel. */
  current?: string;
  onOpen: (topic: TopicId, tab: string) => void;
  onClose: () => void;
}) {
  const map = useMemo(() => topicMap(profile.tabs.filter((t) => !filter || t.filters?.includes(filter))), [profile, filter]);
  const [over, setOver] = useState<TopicId | null>(null);
  const [needed, following] = useMemo(() => (over ? [before(map, over), after(map, over)] : [new Set<TopicId>(), new Set<TopicId>()]), [map, over]);
  const tabTitle = (id: string) => profile.tabs.find((t) => t.id === id)?.title ?? "";

  // a long chain gets narrower columns. What still doesn't fit is scrolled, because smaller letters can't be read
  const long = map.columns > 8;
  const BOX = { width: long ? 128 : 150, height: ROW.height };
  const GAP = { x: long ? 30 : 44, y: ROW.gap };
  const width = map.columns * (BOX.width + GAP.x) - GAP.x + 2 * EDGE;
  const height = map.rows * (BOX.height + GAP.y) - GAP.y + 2 * EDGE;
  const [room] = useState(() => { const size = loadSetting("uiSize"); return { width: Math.min(1500, (window.innerWidth / size) * 0.96) - 48, height: (window.innerHeight / size) * 0.92 - 190 }; });
  const scale = Math.min(1.15, Math.max(0.85, Math.min(room.width / width, room.height / height)));
  const right = (n: MapNode) => EDGE + n.column * (BOX.width + GAP.x);
  const top = (n: MapNode) => EDGE + n.row * (BOX.height + GAP.y);
  const at = new Map(map.nodes.map((n) => [n.topic, n]));

  const edges = map.nodes.flatMap((n) =>
    n.needs.map((need) => {
      const from = at.get(need)!;
      const [x1, y1] = [width - right(from) - BOX.width, top(from) + BOX.height / 2];
      const [x2, y2] = [width - right(n), top(n) + BOX.height / 2];
      const bend = Math.max(14, (x1 - x2) / 2);
      const kind = over === null ? "" : (n.topic === over || needed.has(n.topic)) && needed.has(need) ? "before" : need === over ? "after" : "far";
      return { key: `${need}-${n.topic}`, kind, d: `M${x1} ${y1}C${x1 - bend} ${y1} ${x2 + bend} ${y2} ${x2 + 5} ${y2}`, tip: `${x2},${y2} ${x2 + 7},${y2 - 4} ${x2 + 7},${y2 + 4}` };
    }),
  );

  return (
    <Modal title={`מפת הנושאים: ${profile.title}`} className="topic-map" onClose={onClose}>
      <div className="map-head">
        {profile.filters.length > 0 && (
          <div className="seg" role="group" aria-label="סינון המפה">
            <button className={filter === "" ? "on" : ""} aria-pressed={filter === ""} onClick={() => onFilter("")}>הכול</button>
            {profile.filters.map((f) => <button key={f.id} className={filter === f.id ? "on" : ""} aria-pressed={filter === f.id} title={f.hint} onClick={() => onFilter(f.id)}>{f.title}</button>)}
          </div>
        )}
        {over ? (
          <p><b>{topicTitle(over)}</b>: <span className="map-before">{needed.size ? `צריך לדעת קודם ${needed.size === 1 ? "נושא אחד" : `${needed.size} נושאים`}` : "אפשר להתחיל מכאן"}</span>{following.size > 0 && <>, <span className="map-after">ואחריו {following.size === 1 ? "נושא אחד" : `${following.size} נושאים`}</span></>}</p>
        ) : (
          <p className="muted">לומדים מימין לשמאל. מעבר עם העכבר מראה מה צריך לדעת קודם, ולחיצה פותחת את הכרטיסים של הנושא.</p>
        )}
      </div>
      <div className="map-scroll" data-autofocus tabIndex={-1}>
        <div style={{ width: width * scale, height: height * scale }}>
          <div className={`map-canvas ${over ? "active" : ""}`} style={{ width, height, transform: `scale(${scale})` }}>
            <svg width={width} height={height} aria-hidden>
              {[...edges].sort((a, b) => Number(a.kind === "before" || a.kind === "after") - Number(b.kind === "before" || b.kind === "after")).map((e) => (
                <g key={e.key} className={`map-edge ${e.kind}`}><path d={e.d} /><polygon points={e.tip} /></g>
              ))}
            </svg>
            {[...map.nodes].sort((a, b) => a.column - b.column || a.row - b.row).map((n) => (
              <button
                key={n.topic}
                className={`map-node ${n.topic === over ? "over" : needed.has(n.topic) ? "before" : following.has(n.topic) ? "after" : ""} ${n.tab === current ? "current" : ""}`}
                style={{ right: right(n), top: top(n), width: BOX.width, height: BOX.height }}
                aria-label={`${topicTitle(n.topic)}, ${tabTitle(n.tab)}${n.needs.length ? `. צריך לדעת קודם: ${n.needs.map(topicTitle).join(", ")}` : ""}`}
                onMouseEnter={() => setOver(n.topic)}
                onMouseLeave={() => setOver(null)}
                onFocus={(e) => e.currentTarget.matches(":focus-visible") && setOver(n.topic)}
                onBlur={() => setOver(null)}
                onClick={() => onOpen(n.topic, n.tab)}
              >
                <b>{topicTitle(n.topic)}</b>
                <small>{tabTitle(n.tab)}</small>
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
