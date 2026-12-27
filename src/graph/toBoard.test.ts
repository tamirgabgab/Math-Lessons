import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { READY, readyList } from "./ready";
import { boardRows } from "./toBoard";

const r = String.raw;
const rows = (...latex: string[]) => boardRows(latex.map((l, i) => ({ type: "expression", id: String(i), latex: l })));
const one = (...latex: string[]) => rows(...latex)[0];

describe("from the graph to the board", () => {
  it("writes the functions as they are in the graph", () => {
    expect(rows(r`y=x^{2}-4`, r`f\left(x\right)=\sin\left(x\right)`, r`x^{2}+y^{2}\le9`).map((x) => x.letters)).toEqual([r`y=x^{2}-4`, r`f(x)=\sin(x)`, r`x^{2}+y^{2}\le 9`]);
    expect(one(r`y=\frac{1}{x}`)).toEqual({ id: "0", letters: r`y=\frac{1}{x}` });
    expect(one(r`y=\left(\frac{x}{2}\right)^{2}`).letters).toBe(r`y=\left(\frac{x}{2}\right)^{2}`);
  });

  it("puts the values of the sliders", () => {
    expect(rows("y=ax^{2}+bx+c", "a=2", "b=-3", "c=0")).toEqual([{ id: "0", letters: "y=ax^{2}+bx+c", values: "y=2 x^{2}-3 x" }]);
    expect(one(r`y=a\left(x-p\right)^{2}+k`, "a=1", "p=-2", "k=2.5").values).toBe("y=(x+2)^{2}+2.5");
    expect(one("y=ax", "a=-1").values).toBe("y=-x");
    expect(one(r`y=-a\sin\left(bx\right)`, "a=-2", "b=3").values).toBe(r`y=2 \sin(3 x)`);
    expect(one("x^{2}+y^{2}=r^{2}", "r=3").values).toBe("x^{2}+y^{2}=9");
    expect(one(r`y=a_{1}x`, "a_{1}=4").values).toBe("y=4 x");
    // the other rows stay as they are
    expect(rows("y=ax", "y=x+1", "a=2")[1]).toEqual({ id: "1", letters: "y=x+1" });
    expect(one(r`y=f\left(ax\right)+a`, "a=2").values).toBe("y=f(2 x)+2");
    expect(one(r`y=af\left(b\left(x-p\right)\right)+f'\left(x\right)`, "a=1", "b=-2", "p=3").values).toBe("y=f(-2 (x-3))+f'(x)".replace("f(-2 (x-3))", r`f\left(-2 (x-3)\right)`));
    expect(one(r`r=a\cos\left(n\theta\right)`, "a=4", "n=3").values).toBe(r`r=4 \cos(3 \theta )`);
    expect(one(r`y=\sqrt{a}x`, "a=16").values).toBe("y=4 x");
  });

  it("writes cases, a part of a graph and points", () => {
    expect(one(r`y=\left\{x<0:-x,x\ge0:x^{2}\right\}`).letters).toBe(r`y=\begin{cases}-x & x<0\\ x^{2} & x\ge 0\end{cases}`);
    expect(one(r`y=\left\{x<a:ax,1\right\}`, "a=2").values).toBe(r`y=\begin{cases}2 x & x<2\\ 1 & \text{אחרת}\end{cases}`);
    expect(one(r`y=x^{2}\left\{0<x<2\right\}`).letters).toBe(r`y=x^{2},\quad 0<x<2`);
    expect(boardRows([{ id: "p", latex: r`\left(1,a\right)`, label: "A" }, { id: "a", latex: "a=5" }])).toEqual([{ id: "p", letters: "A(1, a)", values: "A(1, 5)" }]);
  });

  it("leaves out what only Desmos understands", () => {
    expect(rows(r`y_{1}\sim mx_{1}+b`, r`\left[1,2,3\right]`, r`a\to a+1`, "a=1", r`\operatorname{polygon}\left(\left(0,0\right),\left(1,1\right)\right)`, "")).toEqual([]);
  });

  it("every ready graph can be drawn both ways", () => {
    let n = 0;
    for (const g of READY) {
      const { rows: list, sliders } = readyList(g);
      const found = boardRows([...list, ...sliders.map((s) => ({ id: s.name, latex: `${s.name}=${s.value}` }))].map((e) => ({ type: "expression", id: e.id, latex: e.latex })));
      expect(found.length, g.id).toBe(g.rows.length);
      for (const row of found) {
        n++;
        for (const latex of [row.letters, row.values]) if (latex) expect(() => latexToSvg(latex, { fontSize: 20, color: "#000" }), latex).not.toThrow();
      }
    }
    expect(n).toBeGreaterThan(10);
  });
});
