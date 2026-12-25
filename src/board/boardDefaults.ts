import { FONT_FAMILY } from "@excalidraw/excalidraw";
import type { AppState } from "@excalidraw/excalidraw/types";

/** Clean, "math notebook" defaults instead of Excalidraw's hand-drawn look. */
export const DEFAULT_APP_STATE: Partial<AppState> = {
  viewBackgroundColor: "#ffffff",
  currentItemRoughness: 0,
  currentItemFontFamily: FONT_FAMILY.Nunito,
  currentItemStrokeWidth: 2,
  currentItemArrowType: "sharp",
  currentItemRoundness: "sharp",
  currentItemTextAlign: "right",
  gridModeEnabled: true,
  gridSize: 20,
  gridStep: 5,
};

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
  "gridModeEnabled",
  "objectsSnapModeEnabled",
] as const satisfies readonly (keyof AppState)[];

export const HIGHLIGHTER = { currentItemStrokeColor: "#fab005", currentItemStrokeWidth: 4, currentItemOpacity: 40 };
