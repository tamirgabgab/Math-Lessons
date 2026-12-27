import { describe, expect, it } from "vitest";
import { latexToSvg } from "../math/latexToSvg";
import { convert, quantityIn, unitsFor } from "./convert";
import { parseUnit } from "./units";

const r = String.raw;
const flat = (s: string) => s.replace(/\s|\\,/g, "").replace(/\\mathrm\{([^{}]*)\}/g, "$1");
const to = (latex: string, unit: string) => {
  const line = convert(quantityIn(latex)!, unit);
  latexToSvg(line, { fontSize: 20, color: "#000", pixelScale: 1 });
  return flat(line);
};

describe("converting units", () => {
  it.each([
    [r`72\,\mathrm{\frac{km}{h}}`, "m/s", r`72\frac{\cancel{km}}{\cancel{h}}\cdot\frac{1000m}{1\cancel{km}}\cdot\frac{1\cancel{h}}{3600s}=20\frac{m}{s}`],
    ["v=72km/h", "m/s", r`v=72\frac{\cancel{km}}{\cancel{h}}\cdot\frac{1000m}{1\cancel{km}}\cdot\frac{1\cancel{h}}{3600s}=20\frac{m}{s}`],
    [r`v=20\frac{m}{s}`, "km/h", r`v=20\frac{\cancel{m}}{\cancel{s}}\cdot\frac{1km}{1000\cancel{m}}\cdot\frac{3600\cancel{s}}{1h}=72\frac{km}{h}`],
    [r`100\,\mathrm{km/h}`, "m/s", r`100\frac{\cancel{km}}{\cancel{h}}\cdot\frac{1000m}{1\cancel{km}}\cdot\frac{1\cancel{h}}{3600s}\approx27.78\frac{m}{s}`],
    [r`A=5\,\mathrm{cm^2}`, "m^2", r`A=5\cancel{cm^{2}}\cdot\left(\frac{1m}{100\cancel{cm}}\right)^{2}=0.0005m^{2}`],
    [r`\rho=2.7\,\mathrm{\frac{g}{cm^{3}}}`, "kg/m^3", r`\rho=2.7\frac{\cancel{g}}{\cancel{cm^{3}}}\cdot\frac{1kg}{1000\cancel{g}}\cdot\left(\frac{100\cancel{cm}}{1m}\right)^{3}=2700\frac{kg}{m^{3}}`],
    [r`60\,\mathrm{m/min}`, "m/s", r`60\frac{m}{\cancel{min}}\cdot\frac{1\cancel{min}}{60s}=1\frac{m}{s}`],
    [r`3\,\mathrm{kWh}`, "J", r`3\cancel{kWh}\cdot\frac{3.6\cdot10^{6}J}{1\cancel{kWh}}=1.08\cdot10^{7}J`],
    [r`2\,\mathrm{L}`, "cm^3", r`2\cancel{L}\cdot\frac{1000cm^{3}}{1\cancel{L}}=2000cm^{3}`],
    [r`2\,\mathrm{eV}`, "J", r`2\cancel{eV}\cdot\frac{1.602\cdot10^{-19}J}{1\cancel{eV}}=3.204\cdot10^{-19}J`],
    [r`C=47\,\mathrm{\mu F}`, "F", r`C=47\cancel{\muF}\cdot\frac{1F}{10^{6}\cancel{\muF}}=4.7\cdot10^{-5}F`],
    [r`5\,\mathrm{N}`, "kg*m/s^2", r`5\cancel{N}\cdot\frac{1\frac{kg\cdotm}{s^{2}}}{1\cancel{N}}=5\frac{kg\cdotm}{s^{2}}`],
    [r`v=\frac{s}{t}=36\,\mathrm{km/h}`, "m/s", r`v=36\frac{\cancel{km}}{\cancel{h}}\cdot\frac{1000m}{1\cancel{km}}\cdot\frac{1\cancel{h}}{3600s}=10\frac{m}{s}`],
  ])("%s to %s", (latex, unit, out) => expect(to(latex, unit)).toBe(out));

  it("says what can't be converted", () => {
    const q = quantityIn(r`72\,\mathrm{km/h}`)!;
    expect(() => convert(q, "kg")).toThrow("לא מודדים");
    expect(() => convert(quantityIn(r`10\,\mathrm{rad/s}`)!, "Hz")).toThrow("לא מודדים");
    expect(unitsFor(quantityIn(r`10\,\mathrm{rad/s}`)!)).toEqual([]);
    expect(() => convert(q, "banana")).toThrow("לא מכיר");
    expect(() => convert(q, "km/h")).toThrow("כבר כתובה");
  });

  it("knows a number with a unit from an expression", () => {
    for (const s of ["x=2", "x=2a", "3x+5", "2x=4", "v=km/h", "72>5m", r`t=2\,\mathrm{s},\ v=3\,\mathrm{m/s}`, r`\pm 3m`, r`T=25^{\circ}\mathrm{C}`, r`t=2\,\mathrm{s}\quad v=3\,\mathrm{m/s}`]) expect([s, quantityIn(s)]).toEqual([s, null]);
    expect(quantityIn("5m", false)).toBeNull();
    expect(quantityIn("5km", false)).not.toBeNull();
    expect(quantityIn(r`5\,\mathrm{m}`, false)).not.toBeNull();
    expect(quantityIn(r`3\cdot10^{8}\,\mathrm{\frac{m}{s}}`)!.value).toBe(3e8);
  });

  it("offers units that measure the same, the basic one first", () => {
    expect(unitsFor(quantityIn("72km/h")!)).toEqual(["m/s"]);
    expect(unitsFor(quantityIn("20m/s")!)).toEqual(["km/h"]);
    expect(unitsFor(quantityIn("3L")!)[0]).toBe("m^3");
    expect(unitsFor(quantityIn("250g")!)).toEqual(["kg", "ton"]);
    for (const u of ["kWh", "cm", "uF", "kPa"]) for (const x of unitsFor(quantityIn(`2\\mathrm{${u}}`)!)) expect(() => to(`2\\mathrm{${u}}`, x)).not.toThrow();
  });

  it("the unit check reads prefixes too", () => {
    expect(parseUnit("mT")).toEqual(parseUnit("T"));
    expect(parseUnit(r`\mathrm{\frac{km}{h}}`)).toEqual(parseUnit("m/s"));
  });
});
