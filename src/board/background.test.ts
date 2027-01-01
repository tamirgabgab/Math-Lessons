import { describe, expect, it } from "vitest";
import { canvasLook, PAPERS, WHITE } from "./background";

describe("the colour of a page", () => {
  const colour = PAPERS[1].color;
  it("is white without a choice, and is painted by the canvas itself when nothing else is behind it", () => {
    expect(canvasLook({}).viewBackgroundColor).toBe(WHITE);
    expect(canvasLook({ color: colour }).viewBackgroundColor).toBe(colour);
    expect(canvasLook({ background: "plain", color: colour }).viewBackgroundColor).toBe(colour);
  });
  it("lets lines and dots, which are drawn behind the canvas, be seen", () => {
    expect(canvasLook({ background: "lines", color: colour }).viewBackgroundColor).toBe("transparent");
    expect(canvasLook({ background: "dots", color: colour }).viewBackgroundColor).toBe("transparent");
  });
});
