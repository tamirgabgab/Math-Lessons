/**
 * How much bigger an element is because of the setting `uiSize` (CSS zoom). What the browser says about the mouse and about
 * getBoundingClientRect is in pixels of the screen, and offsetWidth and the lengths of a style are in those of the element.
 */
export const zoomOf = (el: Element) => el.currentCSSZoom ?? 1;
