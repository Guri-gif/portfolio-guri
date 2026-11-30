// Pixel-art helpers shared by server and client components (no hooks, no "use client").

/** Pixel art: one string per row, one char per pixel ("." = empty), coloured through the palette. */
export type Art = { rows: string[]; palette: Record<string, string> };

/** Renders pixel art as crisp SVG squares. `outline` adds a 1px border around every filled shape. */
export function Sprite({ art, outline, className }: { art: Art; outline?: string; className?: string }) {
  const { rows, palette } = art;
  const filled = (x: number, y: number) => (rows[y]?.[x] ?? ".") !== ".";
  const paths: Record<string, string> = {};
  rows.forEach((r, y) =>
    [...r].forEach((c, x) => {
      const key = c !== "." ? c : outline && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) ? "_" : "";
      if (key) paths[key] = (paths[key] ?? "") + `M${x} ${y}h1v1h-1z`;
    }),
  );
  return (
    <svg viewBox={`0 0 ${rows[0].length} ${rows.length}`} shapeRendering="crispEdges" aria-hidden className={className}>
      {Object.entries(paths).map(([k, d]) => (
        <path key={k} d={d} fill={k === "_" ? outline : palette[k]} />
      ))}
    </svg>
  );
}

const CORNERS = ["top-2 left-2 border-t-4 border-l-4", "top-2 right-2 border-t-4 border-r-4", "bottom-2 left-2 border-b-4 border-l-4", "right-2 bottom-2 border-r-4 border-b-4"];

/** Character-select cursor: four pixel corner brackets that snap in while the parent `group` is hovered. */
export function Reticle() {
  return (
    <>
      {CORNERS.map((c) => (
        <span
          key={c}
          aria-hidden
          className={`pointer-events-none absolute z-[3] size-5 scale-125 border-current opacity-0 transition-[opacity,scale] duration-200 group-hover:scale-100 group-hover:opacity-100 ${c}`}
        />
      ))}
    </>
  );
}

// 16×16 grab hands for the pull switch cursor: open on hover, fist while pulling (X outline, o fill)
const HAND = { X: "#0a0a0a", o: "#fff" };
export const OPEN: Art = {
  palette: HAND,
  rows: [
    ".......XX.......",
    "...XX.XooXXX....",
    "..XooXXooXooX...",
    "..XooXXooXooX.X.",
    "...XooXooXooXXoX",
    "...XooXooXooXooX",
    ".XX.XoooooooXooX",
    "XooXXooooooooooX",
    "XoooXoooooooooX.",
    ".XooooooooooooX.",
    "..XoooooooooooX.",
    "..XooooooooooX..",
    "...XoooooooooX..",
    "....XoooooooX...",
    ".....XooooooX...",
    ".....XooooooX...",
  ],
};
export const FIST: Art = {
  palette: HAND,
  rows: [
    "................",
    "................",
    "................",
    "....XX.XX.XX....",
    "...XooXooXooXX..",
    "...XooooooooXoX.",
    "....XoooooooooX.",
    "...XXoooooooooX.",
    "..XoooooooooooX.",
    "..XooooooooooX..",
    "...XoooooooooX..",
    "....XoooooooX...",
    ".....XooooooX...",
    ".....XooooooX...",
    "................",
    "................",
  ],
};

// Experience items (drawn with an `outline`): starter sword, 1UP heart, trophy
export const SWORD: Art = {
  palette: { W: "#eef2f7", S: "#9aa3ad", Y: "#f2c230", B: "#8a4b1f", P: "#e5483b" },
  rows: [
    "............",
    "..........W.",
    ".........WS.",
    "........WS..",
    "...Y...WS...",
    "....Y.WS....",
    ".....YY.....",
    ".....BY.....",
    "....B..Y....",
    "..PP........",
    "..PP........",
    "............",
  ],
};
export const HEART: Art = {
  palette: { R: "#e5483b", W: "#ffffff" },
  rows: [
    ".........",
    "..RR.RR..",
    ".RWRRRRR.",
    ".RRRRRRR.",
    "..RRRRR..",
    "...RRR...",
    "....R....",
    ".........",
  ],
};
export const TROPHY: Art = {
  palette: { Y: "#f2c230", W: "#fff7c2", D: "#c98f00" },
  rows: [
    "............",
    "..YYYYYYYY..",
    ".Y.YWYYYD.Y.",
    ".Y.YWYYYD.Y.",
    "..YYWYYYDY..",
    "...YYYYYD...",
    "....YYYD....",
    ".....YD.....",
    ".....YD.....",
    "....YYYD....",
    "...YYYYYD...",
    "............",
  ],
};
