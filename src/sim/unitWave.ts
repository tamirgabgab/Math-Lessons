import { nice } from "../draw/nice";
import { angleOf, arc, at, circle, dot, INK, line, norm, path, text, type P } from "./svg";
import type { Sim } from "./types";

type State = { deg: number; fn: string };

const O: P = [138, 190];
const R = 104;
const LEFT = 290;
const RIGHT = 622;
/** Two whole turns, so that the period can be seen. */
export const TURNS = 720;
const X = (deg: number) => LEFT + ((RIGHT - LEFT) * deg) / TURNS;
const FN = {
  sin: { color: INK.red, value: (d: number) => Math.sin((d * Math.PI) / 180) },
  cos: { color: INK.blue, value: (d: number) => Math.cos((d * Math.PI) / 180) },
};

const show = (v: number) => {
  const r = nice(v);
  return r.exact ? r.text : `≈ ${r.text}`;
};

export const unitWave: Sim<State> = {
  id: "unit-wave",
  title: "ממעגל היחידה לגרף",
  about: "הנקודה מסתובבת על המעגל ומציירת את הגרף של סינוס או קוסינוס",
  play: "מסובב את הנקודה",
  initial: { deg: 50, fn: "sin" },
  draw(s, shown) {
    const p = at(O, R, s.deg);
    const which = (["sin", "cos"] as const).filter((f) => s.fn === f || s.fn === "both");
    const wave = (f: "sin" | "cos", to: number) => {
      let d = "";
      for (let deg = 0; deg <= to; deg += 3) d += `${deg ? "L" : "M"}${X(deg).toFixed(1)} ${(O[1] - R * FN[f].value(deg)).toFixed(1)}`;
      return `${d}${to > 0 ? "L" : "M"}${X(to).toFixed(1)} ${(O[1] - R * FN[f].value(to)).toFixed(1)}`;
    };
    const turn = norm(s.deg) || (s.deg > 0 ? 360 : 0);
    const foot: P = [p[0], O[1]];
    const graph = which.flatMap((f) => {
      const q: P = [X(s.deg), O[1] - R * FN[f].value(s.deg)];
      return [
        path(wave(f, TURNS), { color: FN[f].color, width: 1.2, dashed: true }),
        path(wave(f, s.deg), { color: FN[f].color, width: 3 }),
        line([q[0], O[1]], q, { color: FN[f].color, width: 3 }),
      ];
    });
    return {
      svg: [
        ...[90, 180, 270, 360, 450, 540, 630, 720].map((d) => line([X(d), O[1] - R], [X(d), O[1] + R], { color: INK.grid, width: 1 })),
        ...[-1, 1].flatMap((v) => [line([LEFT, O[1] - v * R], [RIGHT, O[1] - v * R], { color: INK.grid, width: 1 }), text(LEFT - 8, O[1] - v * R, String(v), { size: 13, color: INK.soft, anchor: "end" })]),
        circle(O, R),
        line([O[0] - R - 20, O[1]], [O[0] + R + 20, O[1]], { color: INK.soft, width: 1.5 }), line([O[0], O[1] - R - 20], [O[0], O[1] + R + 20], { color: INK.soft, width: 1.5 }),
        line([LEFT, O[1]], [RIGHT + 8, O[1]], { color: INK.soft, width: 1.5 }), line([LEFT, O[1] - R - 20], [LEFT, O[1] + R + 20], { color: INK.soft, width: 1.5 }),
        ...[180, 360, 540, 720].map((d) => text(X(d), O[1] + R + 18, `${d}°`, { size: 13, color: INK.soft })),
        ...graph,
        // the height of the point is the height of the graph
        s.fn !== "cos" ? line(p, [X(s.deg), p[1]], { color: INK.red, dashed: true, width: 1.2 }) : "",
        arc(O, 28, 0, turn, { color: INK.green, fill: INK.green, opacity: 0.18 }, true),
        line(O, p, { width: 2.5 }),
        which.includes("cos") ? line(O, foot, { color: INK.blue, width: 5 }) : "",
        which.includes("sin") ? line(foot, p, { color: INK.red, width: 5 }) : "",
        dot(O, INK.line, 3),
        shown("angle") ? text(...at(O, 48, turn / 2), `${Math.round(s.deg)}°`, { size: 16, color: INK.green }) : "",
        which.map((f, i) => text(LEFT + 16 + i * 60, O[1] - R - 34, f === "sin" ? "sin x" : "cos x", { size: 18, color: FN[f].color, anchor: "start" })).join(""),
      ].join(""),
      handles: [
        { id: "p", label: "הנקודה על המעגל", x: p[0], y: p[1], color: INK.green },
        { id: "g", label: "הנקודה על הגרף", x: X(s.deg), y: O[1] - R * FN[which[0] ?? "sin"].value(s.deg), color: FN[which[0] ?? "sin"].color },
      ],
      facts: [
        { id: "angle", label: "הזווית", value: `${Math.round(s.deg)}° ${show((Math.round(s.deg) * Math.PI) / 180).replace(/^(?!≈)/, "= ")}` },
        { id: "sin", label: "סינוס, הגובה", value: show(FN.sin.value(Math.round(s.deg))) },
        { id: "cos", label: "קוסינוס, הרוחב", value: show(FN.cos.value(Math.round(s.deg))) },
      ],
    };
  },
  controls: (s) => [
    { kind: "choice", label: "הגרף", value: s.fn, options: [["sin", "סינוס"], ["cos", "קוסינוס"], ["both", "שניהם"]], set: (fn) => ({ ...s, fn }) },
    { kind: "slider", label: "הזווית", value: Math.round(s.deg), text: "", min: 0, max: TURNS, step: 1, set: (deg) => ({ ...s, deg }) },
  ],
  drag(s, handle, x, y) {
    const near = (d: number) => {
      const round = Math.round(d / 15) * 15;
      return Math.min(TURNS, Math.max(0, Math.abs(round - d) < 2.5 ? round : Math.round(d)));
    };
    if (handle === "g") return { ...s, deg: near(((x - LEFT) / (RIGHT - LEFT)) * TURNS) };
    // the turn nearest to where the point was, so it can be dragged past 360°
    const change = ((angleOf(O, [x, y]) - norm(s.deg) + 540) % 360) - 180;
    return { ...s, deg: near(s.deg + change) };
  },
  start: (s) => (s.deg >= TURNS ? { ...s, deg: 0 } : s),
  step(s, dt) {
    const deg = s.deg + 70 * dt;
    return deg >= TURNS ? { state: { ...s, deg: TURNS }, done: true } : { state: { ...s, deg }, done: false };
  },
};
