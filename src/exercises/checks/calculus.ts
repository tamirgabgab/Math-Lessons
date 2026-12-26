import { d, extreme, integral, near, root, roots, type Checks } from "./num";

type F = (x: number) => number;
/** A point of the graph with a zero derivative, and what it is there: 1 for a maximum. */
const turning = (f: F, x: number, y: number, kind: 1 | -1) => near(f(x), y) && Math.abs(d(f, x)) < 1e-4 && extreme(f, x) === kind;
/** The largest value on a grid is where it's said to be. */
const best = (f: F, x: number, a: number, b: number, kind: 1 | -1 = 1) => { for (let i = 1; i < 5000; i++) if (kind * f(a + ((b - a) * i) / 5000) > kind * f(x) + 1e-9) return false; return true; };
const volume = (f: F, a: number, b: number) => Math.PI * integral((x) => f(x) ** 2, a, b);

export default {
  "calc.derivative/polynomial": () => { const f: F = (x) => 2 * x ** 4 - 5 * x * x + 3 * x - 7; return { "f'(x)=8x^3-10x+3": (x) => d(f, x), "f'(1)=8-10+3=1": d(f, 1) }; },
  "calc.derivative/product": () => ({ "f'(x)=6x^2+2x-6": (x) => d((t) => (t * t - 3) * (2 * t + 1), x) }),
  "calc.derivative/quotient": () => { const f: F = (x) => (x * x + 3) / (x - 1); return { "=\\frac{x^2-2x-3}{(x-1)^2}": (x) => d(f, x), "ב-$x=3$ וב-$x=-1$": Math.abs(d(f, 3)) + Math.abs(d(f, -1)) < 1e-6 }; },
  "calc.derivative/tangent": () => { const f: F = (x) => Math.sqrt(2 * x + 1); return { "y=\\frac13x+\\frac53": (x) => f(4) + d(f, 4) * (x - 4) }; },
  "calc.derivative/tangent-parameter": () => { const f: F = (x) => x ** 3 - 7 * x; return { "a=7": near(d(f, 2), 5, 1e-5), "y=5x-16": (x) => f(2) + d(f, 2) * (x - 2) }; },
  "calc.derivative/from-outside": () => ({ "y=2x-1": (x) => 1 + d((t) => t * t, 1) * (x - 1), "$t=1$ או $t=5$": [1, 5].every((t) => near(t * t + 2 * t * (3 - t), 5)), "y=10x-25": near(10 * 3 - 25, 5) }),
  "calc.derivative/trig": () => ({ "f'(x)=-\\sin2x": (x) => d((t) => Math.sin(t) ** 2 + Math.cos(2 * t), x) }),
  "calc.investigation/cubic": () => { const f: F = (x) => x ** 3 - 3 * x * x - 9 * x + 5; return { "מקסימום $(-1,10)$, מינימום $(3,-22)$": turning(f, -1, 10, 1) && turning(f, 3, -22, -1) }; },
  "calc.investigation/asymptotes": () => { const f: F = (x) => (2 * x - 1) / (x + 3); return { "$x=-3$ ו-$y=2$": Math.abs(f(1e9) - 2) < 1e-6 && Math.abs(f(-3 + 1e-9)) > 1e6 }; },
  "calc.investigation/rational": () => { const f: F = (x) => (x * x) / (x - 2); return { "מקסימום $(0,0)$, מינימום $(4,8)$": turning(f, 0, 0, 1) && turning(f, 4, 8, -1), "=\\frac{x(x-4)}{(x-2)^2}": (x) => d(f, x) }; },
  "calc.investigation/root": () => { const f: F = (x) => x * Math.sqrt(12 - x); return { "(8,16)": turning(f, 8, 16, 1), "=\\frac{24-3x}{2\\sqrt{12-x}}": (x) => d(f, x) }; },
  "calc.investigation/find-parameters": () => { const f: F = (x) => x ** 3 - 6 * x * x + 9 * x; return { "$a=-6$, $b=9$": turning(f, 1, 4, 1), "וב-$(3,0)$ מינימום": turning(f, 3, 0, -1) }; },
  "calc.investigation/how-many-solutions": () => { const f: F = (x) => x ** 4 - 8 * x * x + 3; const n = (k: number) => roots((x) => f(x) - k, -5.01, 5.02).length; return { "-13<k<3": n(-12.9) === 4 && n(2.9) === 4 && n(3.1) === 2 && n(-13.1) === 0, "$(0,3)$, מינימום $(\\pm2,-13)$": turning(f, 0, 3, 1) && turning(f, 2, -13, -1) && turning(f, -2, -13, -1) }; },
  "calc.related/shift": () => { const f: F = (x) => 5 - (x - 2) ** 2; return { "מקסימום $(2,8)$, מקסימום $(6,5)$, מינימום $(2,-5)$": turning((x) => f(x) + 3, 2, 8, 1) && turning((x) => f(x - 4), 6, 5, 1) && turning((x) => -f(x), 2, -5, -1) }; },
  "calc.related/from-derivative": () => { const f: F = (x) => x ** 3 / 3 - 3 * x * x + 5 * x; return { "מקסימום ב-$x=1$, מינימום ב-$x=5$": near(d(f, 2), (2 - 1) * (2 - 5), 1e-6) && extreme(f, 1) === 1 && extreme(f, 5) === -1 }; },
  "calc.related/reciprocal": () => ({ "\\left(2,\\frac14\\right)": turning((x) => 1 / (x * x - 4 * x + 8), 2, 0.25, 1) }),
  "calc.related/absolute": () => { const g: F = (x) => Math.abs(x * x - 6 * x + 5); return { "מקסימום $(3,4)$, מינימום $(1,0)$ ו-$(5,0)$": turning(g, 3, 4, 1) && g(1) === 0 && g(5) === 0 && extreme(g, 1) === -1 && extreme(g, 5) === -1 }; },
  "calc.related/square": () => { const f: F = (x) => 0.75 * (x + 1) * (x - 3); const g: F = (x) => f(x) ** 2; return { "מינימום $(-1,0)$ ו-$(3,0)$, מקסימום $(1,9)$": turning(f, 1, -3, -1) && turning(g, 1, 9, 1) && turning(g, -1, 0, -1) && turning(g, 3, 0, -1) }; },
  "calc.related/inside": () => { const g: F = (x) => 2 * ((x + 1) ** 3 - 12 * (x + 1)) - 5; return { "מקסימום $(-3,27)$, מינימום $(1,-37)$": turning(g, -3, 27, 1) && turning(g, 1, -37, -1) }; },
  "calc.optimization/fence": () => ({ "ושטחו $100$": best((x) => x * (20 - x), 10, 0, 20) }),
  "calc.optimization/numbers": () => ({ "המכפלה $256$": best((x) => x * x * (12 - x), 8, 0, 12) && 8 * 8 * 4 === 256 }),
  "calc.optimization/box": () => ({ "V=3\\cdot12^2=432": 3 * (18 - 6) ** 2, "x=3": best((x) => x * (18 - 2 * x) ** 2, 3, 0, 9) }),
  "calc.optimization/under-parabola": () => ({ "S(2)=48-16=32": 2 * 2 * (12 - 4), "$S'(x)=0$ ב-$x=2$": best((x) => 2 * x * (12 - x * x), 2, 0, Math.sqrt(12)) }),
  "calc.optimization/distance": () => ({ "(4,2)": best((x) => Math.hypot(x - 4.5, Math.sqrt(x)), 4, 0, 12, -1), "\\approx2.06": Math.hypot(0.5, 2) }),
  "calc.optimization/can": () => ({ "S(4)=16+32=48": 16 + 4 * 4 * 2, "x=4": best((x) => x * x + (4 * x * 32) / (x * x), 4, 0, 20, -1), "h=\\frac{32}{16}=2": 32 / 16 }),
  "calc.integral/definite": () => ({ "**תשובה:** $12$": near(integral((x) => 3 * x * x - 4 * x + 1, 1, 3), 12) }),
  "calc.integral/find-function": () => ({ "f(x)=2x^3-2x+5": (x) => 5 + integral((t) => 6 * t * t - 2, 1, x) }),
  "calc.integral/area-parabola": () => ({ "\\frac{32}{3}": integral((x) => Math.abs(x * x - 4 * x), 0, 4) }),
  "calc.integral/between": () => ({ "S=\\frac92": integral((x) => x + 2 - x * x, -1, 2) }),
  "calc.integral/rational": () => { const S: F = (a) => integral((x) => 12 / (2 * x + 1) ** 2, 0, a); return { "$S=6-\\frac6{2a+1}$": near(S(1.7), 6 - 6 / 4.4), "a=2.5": root((a) => S(a) - 5, 0.1, 9) }; },
  "calc.integral/tangent-area": () => ({ "(-2,-8)": 3 * -2 - 2 === -8, "S=\\frac{27}{4}": integral((x) => x ** 3 - 3 * x + 2, -2, 1) }),
  "calc.integral/trig": () => ({ "2+2=4": integral((x) => Math.abs(Math.sin(x)), 0, 2 * Math.PI) }),
  "calc.volume/line": () => ({ "V=36\\pi": volume((x) => 2 * x, 0, 3) }),
  "calc.volume/root": () => ({ "=8\\pi": volume(Math.sqrt, 0, 4) }),
  "calc.volume/parabola": () => ({ "V=\\frac{16\\pi}{15}": volume((x) => 2 * x - x * x, 0, 2) }),
  "calc.volume/between": () => ({ "=\\frac{2\\pi}{15}": volume((x) => x, 0, 1) - volume((x) => x * x, 0, 1) }),
  "calc.volume/find-a": () => ({ "a=6": root((a) => volume((x) => a / x, 1, 4) - 27 * Math.PI, 0.1, 50) }),
  "calc.volume/trig": () => ({ "V=\\frac{\\pi^2}{2}": volume(Math.sin, 0, Math.PI) }),
} satisfies Checks as Checks;
