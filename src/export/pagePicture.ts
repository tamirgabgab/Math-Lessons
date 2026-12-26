import { exportToCanvas, getCommonBounds } from "@excalidraw/excalidraw";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { BinaryFiles } from "@excalidraw/excalidraw/types";
import { useEffect, useState } from "react";
import type { Box } from "../board/placement";
import type { Page } from "../storage/db";
import { replaceGraphsWithSnapshots } from "./snapshots";

/** A page as a picture that is big enough to read, and the part of the board that it shows. */
export interface PagePicture { url: string; box: Box }

const PADDING = 16;
const kept = new WeakMap<readonly ExcalidrawElement[], Map<number, Promise<PagePicture | null>>>();

export function pagePicture(elements: readonly ExcalidrawElement[], files: BinaryFiles, size: number): Promise<PagePicture | null> {
  const sizes = kept.get(elements) ?? new Map<number, Promise<PagePicture | null>>();
  kept.set(elements, sizes);
  let found = sizes.get(size);
  if (!found) sizes.set(size, (found = draw(elements, files, size)));
  return found;
}

async function draw(elements: readonly ExcalidrawElement[], files: BinaryFiles, size: number): Promise<PagePicture | null> {
  const scene = replaceGraphsWithSnapshots(elements.filter((el) => !el.isDeleted), files);
  if (!scene.elements.length) return null;
  try {
    const canvas = await exportToCanvas({ elements: scene.elements, files: scene.files, appState: { exportBackground: true, viewBackgroundColor: "#ffffff" }, maxWidthOrHeight: size, exportPadding: PADDING });
    const [x1, y1, x2, y2] = getCommonBounds(scene.elements);
    return { url: canvas.toDataURL("image/jpeg", 0.85), box: { x: x1 - PADDING, y: y1 - PADDING, width: x2 - x1 + 2 * PADDING, height: y2 - y1 + 2 * PADDING } };
  } catch (e) {
    console.error(e);
    return null;
  }
}

/** The small picture first, and the big one when it's ready. The pages are drawn one after the other, so the window opens at once. */
let queue: Promise<unknown> = Promise.resolve();
export function usePagePicture(page: Page, files: BinaryFiles, size: number): PagePicture | { url?: string; box?: undefined } {
  const [picture, setPicture] = useState<{ of: readonly ExcalidrawElement[]; picture: PagePicture | null } | null>(null);
  useEffect(() => {
    let here = true;
    queue = queue.then(async () => {
      if (!here) return;
      const next = await pagePicture(page.elements, files, size);
      if (here) setPicture({ of: page.elements, picture: next });
    });
    return () => {
      here = false;
    };
  }, [page.elements, files, size]);
  return (picture?.of === page.elements && picture.picture) || { url: page.elements.length ? page.thumbnail : undefined };
}
