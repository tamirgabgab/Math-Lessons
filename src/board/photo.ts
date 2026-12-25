/**
 * Pasted pictures (exam scans, screenshots) in the dark theme.
 * Excalidraw inverts vector images together with the board but keeps PNG/JPEG as they are, so a white
 * scan glares. Wrapping the picture in an SVG makes it follow the board; unwrapping restores it.
 */

export interface PhotoData {
  kind: "photo";
  /** "board" follows the theme, "original" keeps the picture's own colours. */
  colors: "board" | "original";
}

// Excalidraw decodes SVG files with atob, so the data URL has to be base64 (the content is ASCII only)
const PREFIX = "data:image/svg+xml;base64,";

export function wrapRaster(dataURL: string, width: number, height: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><image href="${dataURL}" width="${width}" height="${height}"/></svg>`;
  return PREFIX + btoa(svg);
}

export function unwrapRaster(dataURL: string): { dataURL: string; mimeType: string } | null {
  if (!dataURL.startsWith(PREFIX)) return null;
  const m = /<image href="(data:(image\/[\w+.-]+);[^"]+)"/.exec(atob(dataURL.slice(PREFIX.length)));
  return m ? { dataURL: m[1], mimeType: m[2] } : null;
}
