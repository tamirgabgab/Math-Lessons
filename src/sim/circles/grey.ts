import { writeGrey } from "./trace";

const SIZE = 120;
/** A picture (a file or a data URL) as grey levels in a small grid. What is transparent counts as white. */
export async function greyOf(source: Blob | string): Promise<string> {
  const url = typeof source === "string" ? source : URL.createObjectURL(source);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = SIZE / Math.max(img.naturalWidth, img.naturalHeight);
    const [w, h] = [img.naturalWidth, img.naturalHeight].map((v) => Math.max(1, Math.round(v * k)));
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [w, h];
    const pen = canvas.getContext("2d")!;
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, w, h);
    pen.imageSmoothingQuality = "high";
    pen.drawImage(img, 0, 0, w, h);
    const { data } = pen.getImageData(0, 0, w, h);
    return writeGrey(w, h, Array.from({ length: w * h }, (_, i) => (0.299 * data[4 * i] + 0.587 * data[4 * i + 1] + 0.114 * data[4 * i + 2]) / 255));
  } catch {
    throw new Error("הדפדפן לא הצליח לקרוא את התמונה. מתאימים קבצים של PNG, JPG, WebP ו-SVG");
  } finally {
    if (typeof source !== "string") URL.revokeObjectURL(url);
  }
}
