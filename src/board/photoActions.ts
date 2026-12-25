import { CaptureUpdateAction, convertToExcalidrawElements, newElementWith } from "@excalidraw/excalidraw";
import type { BinaryFileData, BinaryFiles, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement, FileId } from "@excalidraw/excalidraw/element/types";
import { ensureVisible, placeNewItem } from "./sceneUtils";
import { unwrapRaster, wrapRaster, type PhotoData } from "./photo";

export function getPhotoData(el: ExcalidrawElement | null | undefined): PhotoData | null {
  const data = el?.customData as PhotoData | undefined;
  return el?.type === "image" && data?.kind === "photo" ? data : null;
}

const naturalSize = (src: string) =>
  new Promise<{ width: number; height: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("התמונה לא נטענה"));
    img.src = src;
  });

/** Switches a picture between following the board's colours and its own. */
export async function setPhotoColors(api: ExcalidrawImperativeAPI, el: ExcalidrawImageElement, colors: PhotoData["colors"]) {
  const file = el.fileId && api.getFiles()[el.fileId];
  if (!file) return;
  let next: Pick<BinaryFileData, "dataURL" | "mimeType"> | null = null;
  if (colors === "board" && file.mimeType !== "image/svg+xml") {
    const size = await naturalSize(file.dataURL);
    next = { dataURL: wrapRaster(file.dataURL, size.width, size.height) as BinaryFileData["dataURL"], mimeType: "image/svg+xml" };
  } else if (colors === "original") {
    const raw = unwrapRaster(file.dataURL);
    if (raw) next = raw as Pick<BinaryFileData, "dataURL" | "mimeType">;
  }
  const id = next ? (crypto.randomUUID() as FileId) : el.fileId!;
  if (next) api.addFiles([{ ...next, id, created: Date.now() }]);
  api.updateScene({
    elements: api
      .getSceneElementsIncludingDeleted()
      .map((e) =>
        e.id === el.id && e.type === "image"
          ? newElementWith(e, { fileId: id, status: "saved", customData: { ...(e.customData as PhotoData | undefined), kind: "photo", colors } satisfies PhotoData })
          : e,
      ),
    captureUpdate: CaptureUpdateAction.NEVER,
  });
}

/** Adds a picture as if it was pasted, so it also gets the board's colours (see newPhotos). */
export function insertPicture(api: ExcalidrawImperativeAPI, picture: { dataURL: string; width: number; height: number }) {
  const id = crypto.randomUUID() as FileId;
  api.addFiles([{ id, dataURL: picture.dataURL as BinaryFileData["dataURL"], mimeType: /^data:([^;]+)/.exec(picture.dataURL)![1] as BinaryFileData["mimeType"], created: Date.now() }]);
  const pos = placeNewItem(api, picture.width, picture.height, { align: "right" });
  const [el] = convertToExcalidrawElements([{ type: "image", fileId: id, ...pos, width: picture.width, height: picture.height, status: "saved" }]);
  api.updateScene({
    elements: [...api.getSceneElementsIncludingDeleted(), el],
    appState: { selectedElementIds: { [el.id]: true } },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  ensureVisible(api, [el]);
}

/** Pictures that were just pasted and don't have a colour mode yet. */
export function newPhotos(elements: readonly ExcalidrawElement[], files: BinaryFiles): ExcalidrawImageElement[] {
  return elements.filter((el): el is ExcalidrawImageElement => {
    if (el.type !== "image" || el.isDeleted || el.customData || !el.fileId || el.status === "error") return false;
    const file = files[el.fileId];
    return Boolean(file && file.mimeType !== "image/svg+xml");
  });
}
