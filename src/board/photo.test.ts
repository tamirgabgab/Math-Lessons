import { describe, expect, it } from "vitest";
import { unwrapRaster, wrapRaster } from "./photo";

describe("photo wrapping", () => {
  const png = "data:image/png;base64,iVBORw0KGgo+/A==";
  it("round-trips the original picture", () => {
    expect(unwrapRaster(wrapRaster(png, 300, 200))).toEqual({ dataURL: png, mimeType: "image/png" });
  });
  it("ignores anything that isn't a wrapped picture", () => {
    expect(unwrapRaster(png)).toBeNull();
    expect(unwrapRaster("data:image/svg+xml;utf8," + encodeURIComponent("<svg><path/></svg>"))).toBeNull();
  });
});
