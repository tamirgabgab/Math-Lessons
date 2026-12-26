/** One set of line icons for the whole app (24×24 grid, drawn with the text colour). */
const PATHS = {
  back: "M5 12h14M13 6l6 6-6 6",
  forward: "M19 12H5M11 6l-6 6 6 6",
  text: "M19 6H5M19 11H5M19 16h-9",
  graph: "M4 4v16h16M7 15c3 0 3-8 6-8s3 5 6 5",
  cube: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.500M12 12v9M12 12L4 7.500",
  tools: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM16.500 13.500v6M13.500 16.500h6",
  shapes: "M4 20L10 8l6 12zM15 5a4 4 0 1 0 5 5",
  tree: "M20 12h-5M15 12L8 6M15 12l-7 6M8 6H4M8 18H4",
  cursor: "M6 4l12 7-5 1.500L10 18z",
  pen: "M4 20l1-4L16 5l3 3L8 19z",
  marker: "M9 14l7-9 4 3-7 9zM9 14l4 3-3 3H5z",
  laser: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M12 3v3M12 18v3M3 12h3M18 12h3",
  eraser: "M8 20h12M5 14l8-9 6 5-8 10H9z",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  present: "M4 5h16v11H4zM9 20h6M12 16v4",
  search: "M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12M20 20l-4.500-4.500",
  book: "M12 6c-2-1.500-5-2-8-2v14c3 0 6 .5 8 2 2-1.500 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14",
  plus: "M12 5v14M5 12h14",
  undo: "M9 5L4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3",
  up: "M6 15l6-6 6 6",
  down: "M6 9l6 6 6-6",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  close: "M6 6l12 12M18 6L6 18",
  edit: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  star: "M12 4l2.500 5.200 5.500.8-4 4 1 5.700-5-2.700-5 2.700 1-5.700-4-4 5.500-.8z",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  upload: "M12 16V5M7 9l5-5 5 5M5 20h14",
  settings: "M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4",
  keyboard: "M3 7h18v10H3zM7 11h.01M11 11h.01M15 11h.01M8 14h8",
  user: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M5 20c0-4 3-6 7-6s7 2 7 6",
  image: "M4 5h16v14H4zM8 9h.01M4 16l5-4 4 3 3-2 4 3",
  nextLine: "M19 5v7H6M10 8l-4 4 4 4",
  check: "M5 13l4 4L19 7",
  expand: "M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5",
  eye: "M2.500 12S6 6 12 6s9.500 6 9.500 6-3.500 6-9.500 6-9.500-6-9.500-6zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5",
  pin: "M9 4h6l-1 6 3 3H7l3-3zM12 13v7",
  solve: "M5 9h14M5 15h14",
  both: "M4 12h4M6 10v4M16 12h4M18 10v4M11 9h2M11 15h2",
  hash: "M9 4c-3 4-3 12 0 16M15 4c3 4 3 12 0 16M10.500 10l2-1.500V16",
  matrix: "M7 4H4v16h3M17 4h3v16h-3M9 9h.01M15 9h.01M9 15h.01M15 15h.01",
  window: "M3 5h12v9H3zM15 9h6v10H9v-5",
  function: "M4 18c4 0 3-12 8-12M6 11h7M14 11l6 7M20 11l-6 7",
  circle: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 12l5-6M12 12h8",
  list: "M9 6h11M9 12h11M9 18h11M5 6h.01M5 12h.01M5 18h.01",
  table: "M4 5h16v14H4zM4 10h16M4 14.500h16M10 5v14",
  bars: "M5 20V11M10 20V6M15 20v-7M20 20v-4M3 20h19",
  map: "M4 4h6v5H4zM14 4h6v5h-6zM9 15h6v5H9zM7 9v3h10V9M12 12v3",
  file: "M6 3h8l4 4v14H6zM14 3v4h4",
  play: "M8 5l11 7-11 7z",
  columns: "M4 5h16v14H4zM12 5v14",
  pause: "M8 5v14M16 5v14",
  again: "M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5",
  lock: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3",
  unlock: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 7.500-2",
  axes: "M12 3v18M3 12h18M9 6l3-3 3 3M18 9l3 3-3 3",
  versus: "M3 5h7v14H3zM14 5h7v14h-7z",
  ruler: "M3 9h18v7H3zM6 9v3M9 9v4M12 9v3M15 9v4M18 9v3",
  compass: "M12 3v3M12 6L6 20M12 6l6 14M8.500 14h7",
  protractor: "M3 17a9 9 0 0 1 18 0zM12 17l4-6M12 8v2",
  tidy: "M20 5H8M20 10H4M20 15H10M20 20H6",
  calculator: "M6 3h12v18H6zM9 7h6M9 11h.01M12 11h.01M15 11h.01M9 14h.01M12 14h.01M15 14h.01M9 17h.01M12 17h.01M15 17h.01",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export const SigmaIcon = () => <span className="sigma" aria-hidden="true">∑</span>;
