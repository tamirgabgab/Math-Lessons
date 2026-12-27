import { describe, expect, it } from "vitest";
import { changeOf, describe as say, dressFor, sizeOf, type Look, withChange } from "./look";

const equation: Look = { from: "math", color: "#e03131", size: 36, frame: "box" };
const line = { strokeWidth: 4, strokeStyle: "dashed" as const, roughness: 0, opacity: 100, backgroundColor: "transparent", fillStyle: "solid" };
const shape: Look = { from: "shape", color: "#1971c2", line };

describe("copying a style", () => {
  it("an equation gives its size, colour and frame to an equation", () => {
    expect(dressFor("math", equation)).toEqual({ color: "#e03131", size: 36, frame: "box" });
    // no frame is a style too
    expect(dressFor("math", { from: "math", color: "#1e1e1e", size: 28 })).toEqual({ color: "#1e1e1e", size: 28, frame: null });
  });
  it("a text takes the size and the colour, and a drawing only the colour", () => {
    for (const kind of ["para", "brace", "text"] as const) expect(dressFor(kind, equation)).toEqual({ color: "#e03131", size: 36 });
    expect(dressFor("shape", equation)).toEqual({ color: "#e03131" });
  });
  it("a paragraph doesn't touch the frame of an equation", () => {
    expect(dressFor("math", { from: "para", color: "#1e1e1e", size: 22 })).toEqual({ color: "#1e1e1e", size: 22 });
  });
  it("a drawing gives its line to a drawing, and only its colour to an equation", () => {
    expect(dressFor("shape", shape)).toEqual({ color: "#1971c2", line });
    expect(dressFor("math", shape)).toEqual({ color: "#1971c2" });
  });
  it("the size is the one that is seen", () => {
    expect(sizeOf(28, 1.5)).toBe(42);
    expect(sizeOf(28, 0.01)).toBe(6);
  });
  it("says what was copied", () => {
    expect(say(equation)).toBe("גודל 36, מסגרת");
    expect(say({ from: "math", color: "#1e1e1e", size: 28 })).toBe("גודל 28, בלי מסגרת");
    expect(say({ from: "para", color: "#1e1e1e", size: 22 })).toBe("גודל 22");
    expect(say(shape)).toBe("קו בעובי 4");
  });
});

describe("what changed in the style of an item", () => {
  const look: Look = { from: "math", color: "#000", size: 24 };
  it("only what changed goes on to another item", () => {
    const change = changeOf(look, { ...look, frame: "box" })!;
    expect(withChange({ ...look, color: "#f00", size: 40 }, change)).toMatchObject({ color: "#f00", size: 40, frame: "box" });
    expect(changeOf(look, { ...look })).toBeNull();
  });
});
