/**
 * Full address of a file from public/. The build uses relative paths (`base: "./"`), and MathLive and the
 * PDF worker would resolve a relative path from their own folder instead of from the page.
 */
export const assetUrl = (path: string) => new URL(import.meta.env.BASE_URL + path, document.baseURI).href;
