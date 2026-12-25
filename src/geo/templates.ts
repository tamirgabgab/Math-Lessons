import type { Obj } from "./model";

type Bare<T> = T extends unknown ? Omit<T, "id"> : never;
type New = Bare<Obj>;

/** Collects the objects of one figure and gives them ids. Every method returns the id of what it added. */
class Figure {
  doc: Obj[] = [];
  constructor(private names: string[]) {}
  add(o: New): string {
    const id = `o${this.doc.length + 1}`;
    this.doc.push({ id, ...o } as Obj);
    return id;
  }
  /** The next letter of the figure. */
  name = () => this.names.shift();
  free = (x: number, y: number, named = true) => this.add({ k: "free", x, y, ...(named ? { n: this.name() } : {}) });
  on = (on: string, t: number, named = true) => this.add({ k: "on", on, t, ...(named ? { n: this.name() } : {}) });
  /** A named point that depends on others. */
  point = (o: New) => this.add({ ...o, n: this.name() } as New);
  seg = (a: string, b: string, aux = false) => this.add({ k: "seg", a, b, ...(aux ? { aux } : {}) });
  hidden = (o: New) => this.add({ ...o, hide: true } as New);
  polygon = (...ps: string[]) => ps.map((p, i) => this.seg(p, ps[(i + 1) % ps.length]));
  right = (a: string, b: string, c: string) => this.add({ k: "right", a, b, c });
  equal = (i: number, ...pairs: [string, string][]) => pairs.forEach(([a, b]) => this.add({ k: "eq", a, b, i }));
  angle = (a: string, b: string, c: string) => this.add({ k: "angle", a, b, c });
  len = (a: string, b: string) => this.add({ k: "len", a, b });
  area = (a: string, b: string, c: string) => this.add({ k: "area", a, b, c });
  ratio = (a: string, b: string, c: string, d: string) => this.add({ k: "ratio", a, b, c, d });
  mul = (a: string, b: string, c: string, d: string) => this.add({ k: "mul", a, b, c, d });
  sum = (a: string, b: string, c?: string) => this.add({ k: "add", a, b, ...(c ? { c } : {}) });
  triangle(): [string, string, string] {
    const ps: [string, string, string] = [this.free(260, 50), this.free(120, 320), this.free(520, 320)];
    this.polygon(...ps);
    return ps;
  }
  /** A circle with its centre, and a point that sets its radius. */
  circle(named = true, deg = 105): { o: string; a: string; c: string } {
    const o = this.free(320, 192, false);
    const [x, y] = [320 + 145 * Math.cos((deg * Math.PI) / 180), 192 - 145 * Math.sin((deg * Math.PI) / 180)].map(Math.round);
    const a = this.free(x, y, named);
    return { o, a, c: this.add({ k: "circle", o, a }) };
  }
  call(id: string) {
    const o = this.doc.find((x) => x.id === id)!;
    o.n = this.name();
  }
}

export interface DynamicTemplate {
  id: string;
  title: string;
  /** What to try with it. */
  about: string;
  group: "triangles" | "quads" | "circles";
  letters: string;
  build: (f: Figure) => void;
}

export const GROUPS = { triangles: "משולשים", quads: "מרובעים", circles: "מעגלים" } as const;

/** Ids that also exist in draw/geometry.ts are the same figure, so a fixed drawing can be turned into a live one. */
export const DYNAMIC: DynamicTemplate[] = [
  {
    id: "triangle", title: "משולש", group: "triangles", letters: "A B C", about: "גוררים קדקוד, וסכום הזוויות נשאר 180°",
    build(f) {
      const [a, b, c] = f.triangle();
      f.sum(f.angle(b, a, c), f.angle(a, b, c), f.angle(a, c, b));
    },
  },
  {
    id: "exterior", title: "זווית חיצונית", group: "triangles", letters: "A B C D", about: "הזווית החיצונית שווה לסכום שתי הפנימיות שאינן צמודות לה",
    build(f) {
      const [a, b, c] = [f.free(230, 60), f.free(90, 310), f.free(400, 310)];
      f.polygon(a, b, c);
      const d = f.on(f.add({ k: "ray", a: b, b: c, aux: true }), 1.5);
      f.angle(a, c, d);
      f.sum(f.angle(b, a, c), f.angle(a, b, c));
    },
  },
  {
    id: "isosceles", title: "שווה שוקיים", group: "triangles", letters: "A B C D", about: "הנקודה A נעה על האנך האמצעי, ולכן השוקיים שוות תמיד",
    build(f) {
      const a0 = f.name(), [b, c] = [f.free(150, 320), f.free(490, 320)];
      const a = f.add({ k: "on", on: f.hidden({ k: "mediator", a: b, b: c }), t: -0.75, n: a0 });
      const d = f.point({ k: "mid", a: b, b: c });
      f.polygon(a, b, c);
      f.seg(a, d, true);
      f.equal(1, [a, b], [a, c]);
      f.angle(a, b, c); f.angle(a, c, b); f.angle(b, a, d); f.angle(d, a, c); f.angle(a, d, c);
    },
  },
  {
    id: "right", title: "ישר זווית וגובה ליתר", group: "triangles", letters: "A B C D", about: "הגובה ליתר בריבוע שווה למכפלת ההיטלים",
    build(f) {
      const a0 = f.name(), [b, c] = [f.free(110, 310), f.free(530, 310)];
      const circle = f.hidden({ k: "circle", o: f.hidden({ k: "mid", a: b, b: c }), a: b });
      const a = f.add({ k: "on", on: circle, t: 118, n: a0 });
      const [, bc] = f.polygon(a, b, c);
      const d = f.point({ k: "foot", p: a, l: bc });
      f.seg(a, d);
      f.right(b, a, c); f.right(a, d, c);
      f.mul(a, d, a, d); f.mul(b, d, d, c); f.mul(a, b, a, b); f.mul(b, d, b, c);
    },
  },
  {
    id: "hypotenuse", title: "תיכון ליתר", group: "triangles", letters: "A B C M", about: "התיכון ליתר שווה לחצי היתר, בכל משולש ישר זווית",
    build(f) {
      const a0 = f.name(), [b, c] = [f.free(110, 310), f.free(530, 310)];
      const m = f.point({ k: "mid", a: b, b: c });
      const a = f.add({ k: "on", on: f.add({ k: "circle", o: m, a: b, aux: true }), t: 65, n: a0 });
      f.polygon(a, b, c);
      f.seg(a, m);
      f.right(b, a, c);
      f.len(a, m); f.len(b, m); f.len(b, c);
    },
  },
  {
    id: "median", title: "תיכון", group: "triangles", letters: "A B C D", about: "התיכון מחלק את המשולש לשני משולשים שווי שטח",
    build(f) {
      const [a, b, c] = f.triangle();
      const d = f.point({ k: "mid", a: b, b: c });
      f.seg(a, d);
      f.equal(1, [b, d], [d, c]);
      f.area(a, b, d); f.area(a, d, c);
    },
  },
  {
    id: "medians", title: "מפגש התיכונים", group: "triangles", letters: "A B C D E F G", about: "המפגש מחלק כל תיכון ביחס 2:1",
    build(f) {
      const [a, b, c] = f.triangle();
      const [d, e, g] = [f.point({ k: "mid", a: b, b: c }), f.point({ k: "mid", a, b: c }), f.point({ k: "mid", a, b })];
      const [ad, be] = [f.seg(a, d), f.seg(b, e)];
      f.seg(c, g);
      const m = f.point({ k: "meet", l: ad, m: be, i: 0 });
      f.ratio(a, m, m, d); f.ratio(b, m, m, e); f.ratio(c, m, m, g);
      f.area(m, b, c); f.area(a, b, c);
    },
  },
  {
    id: "altitudes", title: "מפגש הגבהים", group: "triangles", letters: "A B C D E F H", about: "במשולש קהה זווית המפגש יוצא מחוץ למשולש",
    build(f) {
      const [a, b, c] = f.triangle();
      const heights = ([[a, b, c], [b, a, c], [c, a, b]] as const).map(([p, x, y]) => {
        const foot = f.point({ k: "foot", p, l: f.doc.find((o) => o.k === "seg" && [o.a, o.b].includes(x) && [o.a, o.b].includes(y))!.id });
        f.right(p, foot, x);
        return f.add({ k: "line", a: p, b: foot, aux: true });
      });
      f.point({ k: "meet", l: heights[0], m: heights[1], i: 0 });
      f.angle(b, a, c); f.angle(a, b, c); f.angle(a, c, b);
    },
  },
  {
    id: "bisector", title: "חוצה זווית", group: "triangles", letters: "A B C D", about: "חוצה הזווית מחלק את הצלע שמולו ביחס הצלעות",
    build(f) {
      const [a, b, c] = [f.free(230, 50), f.free(120, 320), f.free(540, 320)];
      const [, bc] = f.polygon(a, b, c);
      const d = f.point({ k: "meet", l: f.hidden({ k: "bis", a: b, b: a, c }), m: bc, i: 0 });
      f.seg(a, d);
      f.angle(b, a, d); f.angle(d, a, c);
      f.ratio(a, b, a, c); f.ratio(b, d, d, c);
    },
  },
  {
    id: "circumcircle", title: "אנכים אמצעיים ומעגל חוסם", group: "triangles", letters: "A B C O", about: "המפגש של האנכים האמצעיים נמצא במרחק שווה מהקדקודים",
    build(f) {
      const [a, b, c] = [f.free(270, 70), f.free(190, 290), f.free(470, 270)];
      f.polygon(a, b, c);
      f.add({ k: "mediator", a, b, aux: true }); f.add({ k: "mediator", a: b, b: c, aux: true }); f.add({ k: "mediator", a, b: c, aux: true });
      const o = f.point({ k: "center", a, b, c });
      f.add({ k: "circum", a, b, c });
      f.len(o, a); f.len(o, b); f.len(o, c);
    },
  },
  {
    id: "incircle", title: "חוצי זוויות ומעגל חסום", group: "triangles", letters: "A B C O D", about: "המפגש של חוצי הזוויות נמצא במרחק שווה מהצלעות",
    build(f) {
      const [a, b, c] = f.triangle();
      const o = f.point({ k: "incenter", a, b, c });
      f.add({ k: "incircle", a, b, c });
      [a, b, c].forEach((p) => f.seg(p, o, true));
      const d = f.point({ k: "foot", p: o, l: f.doc.find((x) => x.k === "seg" && x.a === b && x.b === c)!.id });
      f.seg(o, d);
      f.right(o, d, c);
      f.angle(b, a, o); f.angle(o, a, c); f.len(o, d); f.area(a, b, c);
    },
  },
  {
    id: "midline", title: "קטע אמצעים", group: "triangles", letters: "A B C D E", about: "קטע האמצעים מקביל לצלע השלישית ושווה לחציה",
    build(f) {
      const [a, b, c] = f.triangle();
      const [d, e] = [f.point({ k: "mid", a, b }), f.point({ k: "mid", a, b: c })];
      f.seg(d, e);
      f.equal(1, [a, d], [d, b]); f.equal(2, [a, e], [e, c]);
      f.len(d, e); f.len(b, c); f.angle(a, d, e); f.angle(a, b, c);
    },
  },
  {
    id: "thales", title: "תאלס ודמיון", group: "triangles", letters: "A B C D E", about: "גוררים את D: הישר נשאר מקביל, והיחסים נשארים שווים",
    build(f) {
      const [a, b, c] = f.triangle();
      const [ab, bc, ca] = f.doc.filter((o) => o.k === "seg").map((o) => o.id);
      const d = f.on(ab, 0.45);
      const e = f.point({ k: "meet", l: f.hidden({ k: "par", p: d, l: bc }), m: ca, i: 0 });
      f.seg(d, e);
      f.ratio(a, d, d, b); f.ratio(a, e, e, c); f.ratio(a, d, a, b); f.ratio(d, e, b, c);
    },
  },
  {
    id: "euler", title: "ישר אוילר", group: "triangles", letters: "A B C O G H", about: "מרכז המעגל החוסם, מפגש התיכונים ומפגש הגבהים על ישר אחד",
    build(f) {
      const [a, b, c] = f.triangle();
      const [ab, bc] = f.doc.filter((o) => o.k === "seg").map((o) => o.id);
      const o = f.point({ k: "center", a, b, c });
      const medians = [f.hidden({ k: "seg", a, b: f.hidden({ k: "mid", a: b, b: c }) }), f.hidden({ k: "seg", a: c, b: f.hidden({ k: "mid", a, b }) })];
      const g = f.point({ k: "meet", l: medians[0], m: medians[1], i: 0 });
      const h = f.point({ k: "meet", l: f.hidden({ k: "perp", p: a, l: bc }), m: f.hidden({ k: "perp", p: c, l: ab }), i: 0 });
      f.add({ k: "line", a: o, b: h, aux: true });
      f.ratio(g, h, o, g); f.len(o, g); f.len(g, h);
    },
  },
  {
    id: "parallelogram", title: "מקבילית", group: "quads", letters: "A B C D O", about: "האלכסונים חוצים זה את זה, וזוויות נגדיות שוות",
    build(f) {
      const [a, b, c] = [f.free(230, 70), f.free(110, 310), f.free(420, 310)];
      const d = f.point({ k: "sum", a, b, c });
      f.polygon(a, b, c, d);
      f.seg(a, c); f.seg(b, d);
      const o = f.point({ k: "mid", a, b: c });
      f.equal(1, [a, o], [o, c]); f.equal(2, [b, o], [o, d]);
      f.angle(b, a, d); f.angle(b, c, d); f.angle(a, b, c); f.len(a, b); f.len(c, d);
    },
  },
  {
    id: "rhombus", title: "מעוין", group: "quads", letters: "A C B D O", about: "האלכסונים מאונכים וחוצים את הזוויות",
    build(f) {
      const [a, c] = [f.free(130, 190), f.free(510, 190)];
      const ac = f.seg(a, c);
      const b = f.on(f.hidden({ k: "mediator", a, b: c }), 0.35);
      const d = f.point({ k: "mirror", p: b, l: ac });
      f.polygon(a, b, c, d);
      f.seg(b, d);
      const o = f.point({ k: "mid", a, b: c });
      f.equal(1, [a, b], [b, c], [c, d], [d, a]);
      f.angle(a, o, b); f.angle(b, a, c); f.angle(c, a, d);
    },
  },
  {
    id: "kite", title: "דלתון", group: "quads", letters: "A C B D O", about: "האלכסון הראשי חוצה את המשני ומאונך לו",
    build(f) {
      const [a, c] = [f.free(320, 40), f.free(320, 350)];
      const ac = f.seg(a, c);
      const b = f.free(190, 140);
      const d = f.point({ k: "mirror", p: b, l: ac });
      const bd = f.seg(b, d);
      f.polygon(a, b, c, d);
      const o = f.point({ k: "meet", l: ac, m: bd, i: 0 });
      f.equal(1, [a, b], [a, d]); f.equal(2, [c, b], [c, d]);
      f.angle(a, o, b); f.len(b, o); f.len(o, d); f.angle(a, b, c); f.angle(a, d, c);
    },
  },
  {
    id: "trapezoid", title: "טרפז ואלכסונים", group: "quads", letters: "A B C D O", about: "המשולשים שליד הבסיסים דומים, והאלכסונים מתחלקים ביחס הבסיסים",
    build(f) {
      const [a, b, c] = [f.free(230, 70), f.free(100, 310), f.free(540, 310)];
      const d = f.on(f.hidden({ k: "ray", a, b: f.hidden({ k: "sum", a, b, c }) }), 0.45);
      f.polygon(a, b, c, d);
      const o = f.point({ k: "meet", l: f.seg(a, c), m: f.seg(b, d), i: 0 });
      f.ratio(a, d, b, c); f.ratio(a, o, o, c); f.ratio(d, o, o, b); f.area(a, o, b); f.area(d, o, c);
    },
  },
  {
    id: "trapezoid-midline", title: "קטע אמצעים בטרפז", group: "quads", letters: "A B C D E F", about: "קטע האמצעים שווה לחצי סכום הבסיסים",
    build(f) {
      const [a, b, c] = [f.free(230, 70), f.free(100, 310), f.free(540, 310)];
      const d = f.on(f.hidden({ k: "ray", a, b: f.hidden({ k: "sum", a, b, c }) }), 0.45);
      f.polygon(a, b, c, d);
      const [e, g] = [f.point({ k: "mid", a, b }), f.point({ k: "mid", a: c, b: d })];
      f.seg(e, g);
      f.equal(1, [a, e], [e, b]); f.equal(2, [d, g], [g, c]);
      f.len(e, g); f.sum(f.len(a, d), f.len(b, c));
    },
  },
  {
    id: "varignon", title: "אמצעי הצלעות במרובע", group: "quads", letters: "A B C D E F G H", about: "אמצעי הצלעות של כל מרובע יוצרים מקבילית",
    build(f) {
      const ps = [f.free(210, 50), f.free(90, 300), f.free(470, 340), f.free(560, 110)];
      f.polygon(...ps);
      const ms = ps.map((p, i) => f.point({ k: "mid", a: p, b: ps[(i + 1) % 4] }));
      f.polygon(...ms);
      f.len(ms[0], ms[1]); f.len(ms[2], ms[3]); f.len(ms[1], ms[2]); f.len(ms[3], ms[0]);
    },
  },
  {
    id: "inscribed", title: "משולש חסום במעגל", group: "circles", letters: "A B C O", about: "שתי זוויות על אותו מיתר: מרכזית והיקפית",
    build(f) {
      const { o, a, c } = f.circle();
      const [p, q] = [f.on(c, 205), f.on(c, 335)];
      f.call(o);
      f.polygon(a, p, q);
      f.angle(p, a, q); f.angle(a, p, q); f.angle(a, q, p);
    },
  },
  {
    id: "central", title: "זווית מרכזית והיקפית", group: "circles", letters: "A B C O", about: "המרכזית כפולה מההיקפית, גם כשהקשת גדולה מחצי מעגל",
    build(f) {
      const { o, a, c } = f.circle();
      const [p, q] = [f.on(c, 215), f.on(c, 325)];
      f.call(o);
      [[a, p], [a, q], [o, p], [o, q]].forEach(([x, y]) => f.seg(x, y));
      f.angle(p, a, q);
      f.add({ k: "arc", o, a: p, b: a, c: q });
    },
  },
  {
    id: "diameter", title: "זווית היקפית על קוטר", group: "circles", letters: "B C A O", about: "גוררים את A: הזווית נשארת ישרה",
    build(f) {
      const { o, a: b, c: circle } = f.circle(true, 180);
      const c = f.point({ k: "sum", a: o, b, c: o });
      const a = f.on(circle, 65);
      f.call(o);
      f.polygon(a, b, c);
      f.angle(b, a, c); f.sum(f.angle(a, b, c), f.angle(a, c, b));
    },
  },
  {
    id: "quadrilateral", title: "מרובע חסום במעגל", group: "circles", letters: "A B C D", about: "סכום זוויות נגדיות הוא 180°",
    build(f) {
      const { a, c } = f.circle(true, 115);
      const [b, d, e] = [f.on(c, 200), f.on(c, 320), f.on(c, 40)];
      f.polygon(a, b, d, e);
      f.sum(f.angle(b, a, e), f.angle(b, d, e));
      f.sum(f.angle(a, b, d), f.angle(a, e, d));
    },
  },
  {
    id: "tangents", title: "שני משיקים מנקודה", group: "circles", letters: "P A B O", about: "המשיקים שווים, ו-PO חוצה את הזווית ביניהם",
    build(f) {
      const o = f.free(220, 190, false);
      const c = f.add({ k: "circle", o, a: f.free(90, 190, false) });
      const p = f.free(560, 170);
      const [a, b] = [f.point({ k: "touch", p, c, i: 0 }), f.point({ k: "touch", p, c, i: 1 })];
      f.call(o);
      [[p, a], [p, b], [o, a], [o, b]].forEach(([x, y]) => f.seg(x, y));
      f.seg(o, p, true);
      f.right(o, a, p); f.right(o, b, p);
      f.len(p, a); f.len(p, b); f.angle(a, p, o); f.angle(o, p, b);
    },
  },
  {
    id: "tangent-chord", title: "זווית בין משיק למיתר", group: "circles", letters: "A B C D O", about: "הזווית שווה להיקפית שנשענת על המיתר מהצד השני",
    build(f) {
      const { o, a, c } = f.circle(true, 270);
      const [b, q] = [f.on(c, 30), f.on(c, 140)];
      const l = f.add({ k: "tan", p: a, c });
      const d = f.point({ k: "away", p: a, l, a, b, c: q });
      f.call(o);
      f.polygon(a, b, q);
      f.angle(d, a, b); f.angle(a, q, b);
    },
  },
  {
    id: "chords", title: "מיתרים נחתכים", group: "circles", letters: "A B C D E", about: "מכפלת חלקי המיתר האחד שווה למכפלת חלקי השני",
    build(f) {
      const { a, c } = f.circle(true, 150);
      const [b, p, q] = [f.on(c, 345), f.on(c, 60), f.on(c, 235)];
      const e = f.point({ k: "meet", l: f.seg(a, b), m: f.seg(p, q), i: 0 });
      f.mul(a, e, e, b); f.mul(p, e, e, q); f.len(a, e); f.len(e, b); f.len(p, e); f.len(e, q);
    },
  },
  {
    id: "secants", title: "שני חותכים מנקודה", group: "circles", letters: "P B D A C", about: "המכפלה קבועה לכל חותך שיוצא מ-P",
    build(f) {
      const o = f.free(230, 190, false);
      const c = f.add({ k: "circle", o, a: f.free(230, 325, false) });
      const p = f.free(580, 210);
      const [b, d] = [f.on(c, 150), f.on(c, 215)];
      const [a, e] = [f.point({ k: "second", a: b, b: p, c }), f.point({ k: "second", a: d, b: p, c })];
      [[p, b], [p, a], [p, d], [p, e]].forEach(([x, y]) => f.seg(x, y));
      f.mul(p, a, p, b); f.mul(p, e, p, d);
    },
  },
  {
    id: "tangent-secant", title: "משיק וחותך מנקודה", group: "circles", letters: "P B A T", about: "המשיק בריבוע שווה לחותך כפול חלקו החיצוני",
    build(f) {
      const o = f.free(230, 190, false);
      const c = f.add({ k: "circle", o, a: f.free(230, 325, false) });
      const p = f.free(580, 210);
      const b = f.on(c, 200);
      const a = f.point({ k: "second", a: b, b: p, c });
      const t = f.point({ k: "touch", p, c, i: 0 });
      f.seg(p, b); f.seg(p, a); f.seg(p, t); f.seg(o, t, true);
      f.right(o, t, p);
      f.mul(p, t, p, t); f.mul(p, a, p, b);
    },
  },
  {
    id: "two-circles", title: "שני מעגלים וקטע המרכזים", group: "circles", letters: "O M A B E", about: "קטע המרכזים מאונך למיתר המשותף וחוצה אותו",
    build(f) {
      const [o, m] = [f.free(240, 190), f.free(420, 190)];
      const [c, d] = [f.add({ k: "circle", o, a: f.free(110, 190, false) }), f.add({ k: "circle", o: m, a: f.free(530, 190, false) })];
      const [a, b] = [f.point({ k: "meet", l: c, m: d, i: 0 }), f.point({ k: "meet", l: c, m: d, i: 1 })];
      const e = f.point({ k: "meet", l: f.seg(o, m), m: f.seg(a, b), i: 0 });
      f.angle(o, e, a);
      f.ratio(a, e, e, b);
    },
  },
];

export const dynamicById = (id: string) => DYNAMIC.find((t) => t.id === id);

/** The objects of a ready figure. `names` replaces its letters, in the order of `order` (the fixed drawing may list them differently). */
export function buildDynamic(id: string, names = "", order?: string): Obj[] {
  const t = dynamicById(id);
  if (!t) return [];
  const typed = names.trim().split(/[\s,]+/).filter(Boolean);
  const renamed = new Map((order ?? t.letters).split(" ").map((l, i) => [l, typed[i] ?? l]));
  const f = new Figure(t.letters.split(" ").map((l) => renamed.get(l) ?? l));
  t.build(f);
  return f.doc;
}
