import { FONT_FAMILY } from "@excalidraw/excalidraw";
import type { AppState } from "@excalidraw/excalidraw/types";
import { loadSetting } from "../settings";
import type { Page } from "../storage/db";
import { canvasLook } from "./background";
import { widthOf } from "./pens";

/** Clean, "math notebook" defaults instead of Excalidraw's hand-drawn look. */
export const defaultAppState = (page: Pick<Page, "background" | "color">): Partial<AppState> => ({
  currentItemRoughness: 0,
  currentItemFontFamily: FONT_FAMILY.Nunito,
  currentItemStrokeWidth: widthOf("#1e1e1e", 0) as AppState["currentItemStrokeWidth"],
  currentItemArrowType: "sharp",
  currentItemRoundness: "sharp",
  currentItemTextAlign: "right",
  objectsSnapModeEnabled: loadSetting("snapItems"),
  ...canvasLook(page),
});

/** Tool settings carried over when switching pages. */
export const CARRIED_KEYS = [
  "currentItemStrokeColor",
  "currentItemBackgroundColor",
  "currentItemStrokeWidth",
  "currentItemStrokeStyle",
  "currentItemFillStyle",
  "currentItemFontSize",
  "currentItemFontFamily",
  "currentItemTextAlign",
  "currentItemOpacity",
  "currentItemRoughness",
  "currentItemArrowType",
  "currentItemRoundness",
  "objectsSnapModeEnabled",
] as const satisfies readonly (keyof AppState)[];

export const marker = () => ({ currentItemStrokeColor: loadSetting("markerColor"), currentItemStrokeWidth: loadSetting("markerWidth"), currentItemOpacity: loadSetting("markerOpacity") });
