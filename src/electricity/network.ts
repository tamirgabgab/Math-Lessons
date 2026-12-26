import { amount, is, isPre, pre, readSi, scaled, unit, type Answer } from "../physics/core";
import { Notes } from "../steps/common";
import { abs, add, arg, clean, conj, cx, div, eq, inv, mul, near, paren, phasor, rect, type Cx } from "./complex";
import { label, treePicture } from "./draw";
import { impedance, solveWires, wires, type Branch, type Item } from "./nodal";

/** A network of components in series and in parallel, written as 10+(20||30). */
export type Net = { t: "el"; name: string; kind: "R" | "L" | "C" | "Z"; item: Item; label: string } | { t: "ser" | "par"; list: Net[] };
type Mode = "R" | "C" | "Z";

export function readNet(source: string, mode: Mode): Net {
  const s = source.replace(/\s+/g, "").replace(/∥|\/\//g, "||").replace(/−/g, "-").replace(/Ω|ohm/gi, "");
  if (!s) throw new Error("כותבים את החיבור, למשל 10+(20||30)");
  // without the spaces "10 20" would be read as 1020
  if (/[\w.]\s+[\w.]/.test(source.replace(/\s+(?=[a-zA-ZΩ]+\s*([+|)/∥]|$))/g, ""))) throw new Error("חסר סימן בין שני רכיבים: + לטור או || למקביל");
  let i = 0;
  let count = 0;
  const fail = () => new Error(`לא הצלחתי לקרוא את החיבור ליד "${s.slice(i, i + 8) || "הסוף"}". סימן + הוא טור, || הוא מקביל, ואפשר סוגריים: 10+(20||30)`);
  const atom = (): Net => {
    if (s[i] === "(") {
      i++;
      const inner = sum();
      if (s[i++] !== ")") { i--; throw fail(); }
      return inner;
    }
    const m = /^(-?j[\d.]*|-?[\d.]+j|[\d.]+(?:e-?\d+)?[kMmuμµnp]?[HF]?)/.exec(s.slice(i));
    if (!m) throw fail();
    const raw = m[1];
    const j = /^(-?)j([\d.]*)$|^(-?)([\d.]+)j$/.exec(raw);
    let item: Item;
    if (j) {
      if (mode !== "Z") throw fail();
      item = { kind: "Z", value: 0, z: cx(0, (j[1] || j[3] ? -1 : 1) * Number(j[2] || j[4] || 1)) };
    } else {
      const u = /[HF]$/.exec(raw)?.[0];
      const v = readSi(u ? raw.slice(0, -1) : raw);
      if (v === null || v <= 0) throw fail();
      if ((mode === "R" && u) || (mode === "C" && u === "H")) throw fail();
      item = { kind: mode === "C" ? "C" : u === "H" ? "L" : u === "F" ? "C" : "R", value: v };
    }
    i += raw.length;
    count++;
    const text = item.z ? `${item.z.im < 0 ? "−" : ""}j${amount(Math.abs(item.z.im))} Ω` : label(item.value, { R: "Ω", L: "H", C: "F" }[item.kind as "R"]);
    return { t: "el", name: String(count), kind: item.kind as "R", item, label: text };
  };
  const join = (t: "ser" | "par", list: Net[]): Net => (list.length === 1 ? list[0] : { t, list: list.flatMap((x) => (x.t === t ? x.list : [x])) });
  const par = (): Net => { const list = [atom()]; while (s.startsWith("||", i)) { i += 2; list.push(atom()); } return join("par", list); };
  const sum = (): Net => { const list = [par()]; while (s[i] === "+") { i++; list.push(par()); } return join("ser", list); };
  const out = sum();
  if (i < s.length) throw fail();
  if (count > 9) throw new Error("עד תשעה רכיבים במעגל");
  return out;
}
export const elements = (n: Net): Extract<Net, { t: "el" }>[] => (n.t === "el" ? [n] : n.list.flatMap(elements));
const nameOf = (n: Net): string => elements(n).map((e) => e.name).join("");

/** The branches of the network between "A" and the ground, to solve it a second time in another way. */
function toBranches(n: Net, from: string, to: string, out: Branch[], next: { k: number }) {
  if (n.t === "el") out.push({ from, to, items: [n.item] });
  else if (n.t === "par") n.list.forEach((c) => toBranches(c, from, to, out, next));
  else n.list.forEach((c, i) => { const [a, b] = [i ? `N${next.k}` : from, i === n.list.length - 1 ? to : `N${next.k + 1}`]; if (i < n.list.length - 1) next.k++; toBranches(c, a, b, out, next); });
}

export interface NetResult { value: Cx; I: Cx[]; V: Cx[] }
/** Impedances: the parts are combined, and then the currents and the voltages are found from the outside in. */
function solveNet(n: Notes, net: Net, z: (e: Extract<Net, { t: "el" }>) => Cx, L: "R" | "Z", src: { V: Cx; r: number } | null): NetResult {
  const u = "Ω";
  const val = new Map<Net, Cx>();
  const name = (x: Net) => `${L}_{${nameOf(x)}}`;
  const show = (v: Cx) => (L === "R" ? isPre(v.re, u) : eq(v, u));
  const reduce = (x: Net): Cx => {
    if (x.t === "el") { const v = z(x); val.set(x, v); return v; }
    const parts = x.list.map(reduce);
    let v: Cx;
    if (x.t === "ser") {
      v = add(...parts);
      n.say(`בטור`, `${name(x)}=${x.list.map(name).join("+")}=${parts.map((p, i) => (i && (p.re < 0 || p.im) ? paren(p) : rect(p))).join("+")}${show(v)}`);
    } else {
      const y = add(...parts.map(inv));
      if (abs(clean(y, Math.max(...parts.map((p) => 1 / abs(p))))) === 0) throw new Error("תהודה מקבילה מושלמת: העכבה אינסופית, ולכן אין זרם במקור");
      v = inv(y);
      if (parts.length === 2) n.say("במקביל", `${name(x)}=\\frac{${name(x.list[0])}${name(x.list[1])}}{${name(x.list[0])}+${name(x.list[1])}}=\\frac{${paren(parts[0])}\\cdot ${paren(parts[1])}}{${rect(parts[0])}+${paren(parts[1])}}${show(v)}`);
      else n.say("במקביל", `\\frac{1}{${name(x)}}=${parts.map((p) => `\\frac{1}{${rect(p)}}`).join("+")}\\ \\Rightarrow\\ ${name(x)}${show(v)}`);
    }
    val.set(x, clean(v));
    return clean(v);
  };
  const value = reduce(net);
  const els = elements(net);
  const [I, V]: [Cx[], Cx[]] = [els.map(() => cx(0)), els.map(() => cx(0))];
  if (src) {
    const all = add(value, cx(src.r));
    if (abs(clean(all, src.r + Math.max(...els.map((e) => abs(z(e)))))) === 0) throw new Error("ההתנגדות הכוללת אפס: תהודה בלי נגד, והזרם לא חסום");
    const main = clean(div(src.V, all));
    n.say("הזרם במקור", `I=\\frac{${L === "R" ? "\\varepsilon" : "V"}}{${name(net)}${src.r ? "+r" : ""}}=\\frac{${rect(src.V)}}{${rect(value)}${src.r ? `+${amount(src.r)}` : ""}}${eq(main, "A")}`);
    const U = clean(mul(main, value));
    if (src.r) n.say("מתח ההדקים", `V=\\varepsilon-Ir=${amount(src.V.re)}-${amount(main.re)}\\cdot ${amount(src.r)}${isPre(U.re, "V")}`);
    // from the outside in
    const down = (x: Net, cur: Cx, volt: Cx, top: boolean) => {
      if (x.t === "el") { const k = els.indexOf(x); I[k] = cur; V[k] = volt; return; }
      const sameI = x.t === "ser";
      const list = x.list.map((c) => { const zc = val.get(c)!; return sameI ? { c, i: cur, v: clean(mul(cur, zc), abs(volt)) } : { c, i: clean(div(volt, zc), abs(cur)), v: volt }; });
      const it = top ? "I" : `I_{${nameOf(x)}}`;
      const vt = top ? "V" : `V_{${nameOf(x)}}`;
      if (sameI) list.forEach(({ c, v }, i) => n.say(i ? "" : `${top ? "" : `הזרם ב-$${name(x)}$ עובר בכל החלקים שלו. `}בטור אותו זרם`, `V_{${nameOf(c)}}=${it}${name(c)}=${paren(cur)}\\cdot ${paren(val.get(c)!)}${eq(v, "V")}`));
      else list.forEach(({ c, i: k }, i) => n.say(i ? "" : "במקביל אותו מתח", `I_{${nameOf(c)}}=\\frac{${vt}}{${name(c)}}=\\frac{${rect(volt)}}{${rect(val.get(c)!)}}${eq(k, "A")}`));
      list.forEach(({ c, i: k, v }) => down(c, k, v, false));
    };
    down(net, main, U, true);
  }
  return { value, I, V };
}
/** The same network by nodal analysis. */
function agrees(net: Net, w: number, src: { V: Cx; r: number } | null, got: NetResult): boolean {
  const out: Branch[] = [];
  toBranches(net, "A", "0", out, { k: 0 });
  const E: Item = { kind: "V", value: 1 };
  const all = [...out, { from: "A", to: "0", items: [E, ...(src?.r ? [{ kind: "R" as const, value: src.r }] : [])] }];
  const list = wires(all, w);
  list[list.length - 1].E = src?.V ?? cx(1);
  const s = solveWires(list);
  if (!s) return false;
  if (!src) return near(div(cx(1), s.I[s.I.length - 1]), cx(-got.value.re, -got.value.im));
  return out.every((_, i) => near(s.I[i], got.I[i], abs(src.V) / abs(got.value)) && near(mul(s.I[i], impedance(out[i].items[0], w)), got.V[i], abs(src.V)));
}

export function resistors(expr: string, emf: number | null, r: number): Answer & NetResult {
  if (emf !== null && emf <= 0) throw new Error("הכא״מ צריך להיות חיובי");
  const net = readNet(expr, "R");
  const els = elements(net);
  const n = new Notes();
  n.tell(`**הנתונים:** ${els.map((e) => `$R_{${e.name}}=${pre(e.item.value, "Ω")}$`).join(", ")}. מצמצמים מבפנים החוצה.`);
  const src = emf === null ? null : { V: cx(emf), r };
  const got = solveNet(n, net, (e) => cx(e.item.value), "R", src);
  if (src) {
    const P = els.map((e, i) => got.I[i].re ** 2 * e.item.value);
    P.forEach((p, i) => n.say(i ? "" : "ההספק בכל נגד", `P_{${els[i].name}}=I_{${els[i].name}}^2R_{${els[i].name}}${isPre(p, "W")}`));
    const I = emf! / (got.value.re + r);
    n.say(`בדיקה: ההספק של המקור${r ? ", כולל החום בתוכו" : ""}`, `\\varepsilon I${isPre(emf! * I, "W")},\\qquad\\sum P${r ? "+I^2r" : ""}${isPre(P.reduce((s, p) => s + p, 0) + I * I * r, "W")}`);
    if (r) n.say("הנצילות", `\\eta=\\frac{V}{\\varepsilon}${is((100 * got.value.re) / (got.value.re + r))}\\%`);
  } else n.tell(`**תשובה:** $R=${pre(got.value.re, "Ω")}$.`);
  return {
    question: `${els.map((e) => `$R_{${e.name}}=${pre(e.item.value, "Ω")}$`).join(", ")}. ${words(net, "R")}${src ? ` המעגל מחובר למקור שהכא"מ שלו $\\varepsilon=${pre(emf!, "V")}$${r ? ` והתנגדותו הפנימית $r=${pre(r, "Ω")}$` : ", בלי התנגדות פנימית"}. מצא את ההתנגדות השקולה, ואת הזרם, המתח וההספק בכל נגד.` : " מצא את ההתנגדות השקולה."}`,
    steps: n.steps, verified: agrees(net, 0, src, got), open: true, figure: treePicture(net, src ? { name: label(emf!, "V"), r: r ? `r = ${label(r, "Ω")}` : undefined } : undefined), ...got,
  };
}
/** "R_1 בטור עם (R_2 במקביל ל-R_3)." */
function words(net: Net, L: string): string {
  const go = (x: Net, inside: boolean): string => {
    if (x.t === "el") return `$${L}_{${x.name}}$`;
    const s = x.list.map((c) => go(c, true)).join(x.t === "ser" ? " בטור עם " : " במקביל ל-");
    return inside ? `(${s})` : s;
  };
  return net.t === "el" ? "" : `החיבור: ${go(net, false)}.`;
}

export interface CapResult { C: number; Q: number[]; V: number[]; U: number }
export function capacitors(expr: string, V: number | null): Answer & CapResult {
  if (V !== null && V <= 0) throw new Error("המתח צריך להיות חיובי");
  const net = readNet(expr, "C");
  const els = elements(net);
  // one unit for all of them, so that the fractions stay simple
  const top = Math.max(...els.map((e) => e.item.value));
  const [m, u] = scaled(top, "F");
  const k = m / top;
  const n = new Notes();
  n.tell(`**הנתונים:** ${els.map((e) => `$C_{${e.name}}=${pre(e.item.value, "F")}$`).join(", ")}. במקביל מחברים, ובטור מחברים הופכיים.`);
  const name = (x: Net) => `C_{${nameOf(x)}}`;
  const val = new Map<Net, number>();
  const reduce = (x: Net): number => {
    if (x.t === "el") { val.set(x, x.item.value); return x.item.value; }
    const parts = x.list.map(reduce);
    const c = x.t === "par" ? parts.reduce((s, p) => s + p, 0) : 1 / parts.reduce((s, p) => s + 1 / p, 0);
    const a = parts.map((p) => amount(p * k));
    if (x.t === "par") n.say("במקביל", `${name(x)}=${x.list.map(name).join("+")}=${a.join("+")}${is(c * k, u)}`);
    else if (parts.length === 2) n.say("בטור", `${name(x)}=\\frac{${name(x.list[0])}${name(x.list[1])}}{${name(x.list[0])}+${name(x.list[1])}}=\\frac{${a.join("\\cdot ")}}{${a.join("+")}}${is(c * k, u)}`);
    else n.say("בטור", `\\frac{1}{${name(x)}}=${a.map((p) => `\\frac{1}{${p}}`).join("+")}\\ \\Rightarrow\\ ${name(x)}${is(c * k, u)}`);
    val.set(x, c);
    return c;
  };
  const C = reduce(net);
  const [Q, U]: [number[], number[]] = [els.map(() => 0), els.map(() => 0)];
  let ok = true;
  if (V !== null) {
    n.say("המטען הכולל", `Q=${name(net)}V${isPre(C * V, "C")}`);
    const down = (x: Net, q: number, v: number, first: boolean) => {
      if (x.t === "el") { const i = els.indexOf(x); Q[i] = q; U[i] = v; return; }
      const qt = first ? "Q" : `Q_{${nameOf(x)}}`;
      const vt = first ? "V" : `V_{${nameOf(x)}}`;
      if (x.t === "ser") x.list.forEach((c, i) => n.say(i ? "" : "בטור לכולם אותו מטען", `V_{${nameOf(c)}}=\\frac{${qt}}{${name(c)}}${isPre(q / val.get(c)!, "V")}`));
      else x.list.forEach((c, i) => n.say(i ? "" : "במקביל לכולם אותו מתח", `Q_{${nameOf(c)}}=${name(c)}${vt}${isPre(val.get(c)! * v, "C")}`));
      x.list.forEach((c) => (x.t === "ser" ? down(c, q, q / val.get(c)!, false) : down(c, val.get(c)! * v, v, false)));
    };
    down(net, C * V, V, true);
    n.say("האנרגיה הכוללת", `U=\\tfrac12${name(net)}V^2${isPre((C * V * V) / 2, "J")}`);
    els.forEach((e, i) => n.say(i ? "" : "האנרגיה בכל קבל", `U_{${e.name}}=\\frac{Q_{${e.name}}^2}{2C_{${e.name}}}${isPre(Q[i] ** 2 / (2 * e.item.value), "J")}`));
    ok = Math.abs(els.reduce((s, e, i) => s + (e.item.value * U[i] ** 2) / 2, 0) - (C * V * V) / 2) < 1e-9 * C * V * V;
  } else n.tell(`**תשובה:** $C=${pre(C, "F")}$.`);
  // a capacitor behaves in an alternating current of ω = 1 like a conductance C
  const out: Branch[] = [];
  toBranches(net, "A", "0", out, { k: 0 });
  const s = solveWires(wires([...out, { from: "A", to: "0", items: [{ kind: "V", value: V ?? 1 }] }], 1));
  ok = ok && !!s && Math.abs(abs(s.I[s.I.length - 1]) / (V ?? 1) - C) < 1e-7 * C && (V === null || out.every((_, i) => Math.abs(abs(s.I[i]) - Q[i]) < 1e-7 * C * V));
  return {
    question: `${els.map((e) => `$C_{${e.name}}=${pre(e.item.value, "F")}$`).join(", ")}. ${words(net, "C")}${V === null ? " מצא את הקיבול השקול." : ` הקבלים היו לא טעונים, וחיברו אותם למקור של $${pre(V, "V")}$. מצא את הקיבול השקול, ואת המטען, המתח והאנרגיה של כל קבל.`}`,
    steps: n.steps, verified: ok, open: true, figure: treePicture(net, V === null ? undefined : { name: label(V, "V") }), C, Q, V: U, U: V === null ? 0 : (C * V * V) / 2,
  };
}

/** The same with impedances. The source is an effective value, so that the powers are averages. */
export function impedances(expr: string, V: number | null, w: number): Answer & NetResult {
  const net = readNet(expr, "Z");
  const els = elements(net);
  const needs = els.some((e) => e.kind === "L" || e.kind === "C");
  if (needs && w <= 0) throw new Error("כשיש סליל או קבל צריך תדירות חיובית");
  const n = new Notes();
  n.tell(`**עוברים לעכבות**${needs ? ` ב-$\\omega=${amount(w)}\\,\\mathrm{rad/s}$` : ""}.`);
  const zOf = (e: Extract<Net, { t: "el" }>) => impedance(e.item, w);
  for (const e of els) n.say("", `Z_{${e.name}}=${e.kind === "L" ? "j\\omega L=" : e.kind === "C" ? "\\frac{1}{j\\omega C}=" : ""}${rect(zOf(e))}${unit("Ω")}`);
  const src = V === null ? null : { V: cx(V), r: 0 };
  const got = solveNet(n, net, zOf, "Z", src);
  if (src) {
    const I = div(src.V, got.value);
    const S = clean(mul(src.V, conj(I)));
    const phi = arg(got.value);
    n.say("המופע: זווית העכבה", `\\varphi=${amount(phi)}^{\\circ},\\qquad\\cos\\varphi${is(Math.cos((phi * Math.PI) / 180))}`);
    n.tell(Math.abs(phi) < 1e-9 ? "המתח והזרם באותו מופע." : phi > 0 ? "העכבה השראותית: הזרם **מפגר** אחרי המתח." : "העכבה קיבולית: הזרם **מקדים** את המתח.");
    n.say("ההספק המרוכב", `\\mathbf S=\\mathbf V\\mathbf I^{*}=P+jQ,\\qquad P${isPre(S.re, "W")},\\qquad Q${isPre(S.im, "VAR")}`);
  } else n.tell(`**תשובה:** $Z=${rect(got.value)}${unit("Ω")}${got.value.im ? `\\approx ${phasor(got.value, "Ω")}` : ""}$.`);
  // powers that are taken only by the resistors
  const heat = els.reduce((s, _, i) => s + mul(got.V[i], conj(got.I[i])).re, 0);
  const given = src ? mul(src.V, conj(div(src.V, got.value))).re : 0;
  return {
    question: `${els.map((e) => `$${e.kind === "Z" ? "Z" : e.kind}_{${e.name}}=${e.kind === "Z" ? `${rect(e.item.z!)}${unit("Ω")}` : pre(e.item.value, { R: "Ω", L: "H", C: "F" }[e.kind])}$`).join(", ")}. ${words(net, "Z")}${needs ? ` התדירות הזוויתית $\\omega=${amount(w)}\\,\\mathrm{rad/s}$.` : ""}${src ? ` המקור הוא מתח חילופין שערכו האפקטיבי $${pre(V!, "V")}$. מצא את העכבה, את הזרם והמתח בכל רכיב, ואת ההספק.` : " מצא את העכבה השקולה."}`,
    steps: n.steps, verified: agrees(net, w, src, got) && Math.abs(heat - given) < 1e-7 * (1 + Math.abs(given)), open: true, figure: treePicture(net, src ? { name: label(V!, "V"), ac: true } : undefined), ...got,
  };
}
