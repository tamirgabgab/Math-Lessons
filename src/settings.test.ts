import { beforeEach, describe, expect, it, vi } from "vitest";
import { GROUPS, HIDDEN, keysOfGroup } from "./home/settings/rows";
import { DEFAULTS, isDefault, LIMITS, loadSetting, resetSettings, saveSetting, type Settings } from "./settings";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
beforeEach(() => store.clear());

describe("settings", () => {
  it("everything is as it was before there were settings", () => {
    expect(DEFAULTS).toMatchObject({
      equationSize: 28, equationColor: "#1e1e1e", paragraphSize: 22, paragraphColor: "#1e1e1e", paragraphWidth: 640,
      penColors: ["#1e1e1e", "#1971c2", "#e03131", "#2f9e44"], penWidth: 2, penWidths: [0, 0, 0, 0], penLines: ["solid", "solid", "solid", "solid"], markerColor: "#fab005", markerWidth: 4, markerOpacity: 40, studentColor: "#7048e8", studentWidth: 2,
      stickInk: true, magnet: true, measures: true, partColor: false, joinSimplify: false, closeGaps: true, selectLasso: false, eraserPart: false, pageBackground: "squares", gridSize: 20, snapGrid: true, snapItems: false, lineGap: 18, itemGap: 30, tidyLine: 20, tidyPart: 30,
      rulerUnit: 100, rulerLength: 300, protractorSize: 150, recentCount: 5, shortcuts: {}, graphScale: 1,
      graphColors: ["#2d70b3", "#c74440", "#388c46", "#6042a6", "#fa7e19", "#000000"],
      pdfMargin: 12, pdfHeader: true, pdfNumbers: true, pdfBackground: false, saveDelay: 1, trashDays: 30, backupKeep: 14, backupReminder: 7,
    });
  });
  it("every setting is in one group, or is known to be hidden", () => {
    const shown = GROUPS.flatMap(keysOfGroup);
    expect(new Set(shown).size).toBe(shown.length);
    expect([...shown, ...HIDDEN].sort()).toEqual(Object.keys(DEFAULTS).sort());
  });
  it("the defaults are inside the limits, on a step", () => {
    for (const [key, { min, max, step }] of Object.entries(LIMITS)) {
      const value = DEFAULTS[key as keyof typeof LIMITS];
      expect(value, key).toBeGreaterThanOrEqual(min);
      expect(value, key).toBeLessThanOrEqual(max);
      expect(Math.abs((value - min) / step - Math.round((value - min) / step)), key).toBeLessThan(1e-9);
    }
  });
  it("a value is kept, and one that makes no sense is ignored", () => {
    saveSetting("equationSize", 40);
    expect(loadSetting("equationSize")).toBe(40);
    expect(isDefault("equationSize")).toBe(false);
    const bad: [keyof Settings, unknown][] = [["equationSize", 9999], ["equationSize", "big"], ["equationColor", "red"], ["penColors", ["#000000"]], ["penWidths", [1, 2, 3, 99]], ["penLines", ["solid", "dotted", "solid", "solid"]], ["pageBackground", "stars"], ["frameStyle", 3], ["snapGrid", "yes"], ["shortcuts", null], ["toolWindow", { x: 1, y: 2, width: "wide", height: 3 }], ["trashDays", null]];
    for (const [key, value] of bad) {
      store.set(`math-lessons:${key}`, JSON.stringify(value));
      expect(loadSetting(key), `${key}=${JSON.stringify(value)}`).toEqual(DEFAULTS[key]);
    }
    store.set("math-lessons:gridSize", "{broken");
    expect(loadSetting("gridSize")).toBe(20);
  });
  it("goes back to the default", () => {
    saveSetting("penWidth", 5);
    saveSetting("markerWidth", 9);
    resetSettings(["penWidth"]);
    expect([loadSetting("penWidth"), loadSetting("markerWidth")]).toEqual([2, 9]);
  });
});
