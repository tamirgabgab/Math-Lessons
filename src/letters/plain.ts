import type { Expr } from "../investigate/expr";

const UP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };

/** A short expression as plain text, for a label in a drawing: −2a³, √(b/3), (a+b)/2. */
export function plainText(e: Expr): string {
  const sum = (x: Expr) => x.t === "neg" || (x.t === "bin" && (x.op === "+" || x.op === "-")) || (x.t === "num" && x.v < 0);
  const box = (x: Expr) => (sum(x) ? `(${plainText(x)})` : plainText(x));
  switch (e.t) {
    case "num": return String(Number(e.v.toFixed(3))).replace("-", "−");
    case "const": return e.name === "pi" ? "π" : "e";
    case "var": return e.name;
    case "neg": return `−${box(e.a)}`;
    case "call": {
      const x = plainText(e.args[0]);
      if (e.fn === "sqrt") return /^[a-z0-9]+$/i.test(x) ? `√${x}` : `√(${x})`;
      if (e.fn === "abs") return `|${x}|`;
      return `${e.fn} ${/^[a-z0-9]+$/i.test(x) ? x : `(${x})`}`;
    }
    case "bin": {
      if (e.op === "^") {
        const p = plainText(e.b);
        const base = e.a.t === "bin" || sum(e.a) || e.a.t === "call" ? `(${plainText(e.a)})` : plainText(e.a);
        return /^−?\d+$/.test(p) ? base + [...p.replace("−", "-")].map((c) => UP[c]).join("") : `${base}^(${p})`;
      }
      if (e.op === "*") return `${box(e.a)}${/\d$/.test(plainText(e.a)) && /^\d/.test(plainText(e.b)) ? "·" : /[a-z]$/i.test(plainText(e.a)) && /^[a-z]{2}/i.test(plainText(e.b)) ? " " : ""}${box(e.b)}`;
      if (e.op === "/") { const low = plainText(e.b); return `${box(e.a)}/${/^[a-z0-9]$|^\d+$/i.test(low) ? low : `(${low})`}`; }
      return `${plainText(e.a)}${e.op === "-" ? "−" : "+"}${e.op === "-" ? box(e.b) : plainText(e.b)}`;
    }
  }
}
