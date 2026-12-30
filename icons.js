/* Tally product icons.
   One line drawing per kind of thing, on a 24×24 grid, stroked not filled.
   Inline SVG: no image requests, scales to any size, works offline.
   To add a product type: add a key here and set "icon" on the item in catalog.json.
   To use photographs instead, give an item an "image" field — the grid prefers it
   and falls back to the drawing when it is absent. */

export const ICONS = {
  /* sleep */
  mattress:"M2 11h20v6H2zM2 17v3M22 17v3M6 11V9h12v2",
  bed:"M2 8v12M22 13v7M2 13h20M2 17h20M5 13v-3h6v3",
  pillow:"M3 8h18a4 4 0 010 8H3a4 4 0 010-8z",
  duvet:"M3 6h18v13H3zM3 10h18M8 6v13",
  sheets:"M4 6h16v5H4zM4 11h16v6H4zM9 6v11",

  /* kitchen */
  pan:"M4 12h11v3a5 5 0 01-5 5H9a5 5 0 01-5-5zM15 13l6-2",
  lid:"M3 16a9 9 0 0118 0zM12 7V4",
  kettle:"M5 9h11v9a2 2 0 01-2 2H7a2 2 0 01-2-2zM16 11h3l1 3-1 3h-3M8 9V7h5v2M4 20h13",
  pot:"M4 9h14v8a3 3 0 01-3 3H7a3 3 0 01-3-3zM2 11h2M18 11h2M6 9V7h10v2",
  knife:"M4 17L17 4l3 3L9 20zM9 20l-5 1 1-4",
  board:"M4 4h12v16H4zM16 7h3a2 2 0 010 4h-3",
  plate:"M12 3a9 9 0 100 18 9 9 0 000-18zM12 7a5 5 0 100 10 5 5 0 000-10",
  cutlery:"M6 3v8a2 2 0 004 0V3M8 11v10M16 3c-1 1-2 3-2 5s1 3 2 3h1V3zM17 11v10",
  mug:"M4 6h12v12a3 3 0 01-3 3H7a3 3 0 01-3-3zM16 9h3a3 3 0 010 6h-3",
  utensil:"M5 3v7M8 3v7M6.5 10v11M15 3c-1 1-2 3-2 5s1 3 2 3h2V3zM16 11v10",
  hob:"M3 6h18v13H3zM8 12m-3 0a3 3 0 106 0 3 3 0 10-6 0M16 12m-3 0a3 3 0 106 0 3 3 0 10-6 0",
  cylinder:"M8 7h8v12a2 2 0 01-2 2h-4a2 2 0 01-2-2zM10 7V5h4v2M11 5V3h2v2",
  microwave:"M2 5h20v14H2zM15 5v14M5 9h7M5 12h7M18 9v4",
  blender:"M8 3h8l-1 8H9zM9 11h6v6a2 2 0 01-2 2h-2a2 2 0 01-2-2zM7 19h10",

  /* cleaning */
  bottle:"M10 3h4v3l2 3v11a1 1 0 01-1 1H9a1 1 0 01-1-1V9l2-3zM8 13h8",
  spray:"M9 7h6v13H9zM9 7V4h5v3M15 5h3M15 8h3M15 11h3",
  mop:"M12 3v11M7 14h10l-1 7H8zM10 14l-1 7M14 14l1 7",
  broom:"M12 3v10M7 13h10l2 8H5zM12 13v8",
  sponge:"M3 10h18v8a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 10a4 4 0 014-4h10a4 4 0 014 4",
  bin:"M5 7h14l-1 13H6zM3 7h18M9 7V4h6v3M10 11v5M14 11v5",
  rack:"M4 7v13M20 7v13M4 9h16M4 13h16M4 17h16",
  iron:"M4 16h16l-2-7a5 5 0 00-5-4H9zM4 16v3h16v-3",

  /* storage */
  shelf:"M4 4h16v16H4zM4 9h16M4 14h16",
  wardrobe:"M4 3h16v18H4zM12 3v18M10 11v2M14 11v2",
  box:"M3 8h18v12H3zM3 8l2-4h14l2 4M12 8v12",
  hanger:"M12 6a2 2 0 112 2c0 1-2 1-2 3M3 17l9-6 9 6zM3 17h18",
  drawer:"M4 4h16v16H4zM4 9h16M4 14h16M10 6.5h4M10 11.5h4M10 16.5h4",
  shoerack:"M4 6v14M20 6v14M4 10h16M4 15h16M4 20h16",
  suitcase:"M3 8h18v12H3zM8 8V5h8v3M3 14h18M7 20v1M17 20v1",
  basket:"M3 8h18l-2 12H5zM8 8l2-5M16 8l-2-5M9 12v5M15 12v5",

  /* lighting & power */
  bulb:"M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5V16h8v-2.5A6 6 0 0012 3z",
  lamp:"M7 11l3-7h4l3 7zM12 11v8M8 21h8",
  floorlamp:"M8 7l2-4h4l2 4zM12 7v12M8 21h8M10 21v-2h4v2",
  plug:"M7 4v5M17 4v5M4 9h16v3a8 8 0 01-16 0zM12 20v2",
  fan:"M12 12m-2 0a2 2 0 104 0 2 2 0 10-4 0M12 10c0-4 6-5 6-1s-4 3-6 3M12 14c0 4-6 5-6 1s4-3 6-3M10 12c-4 0-5-6-1-6s3 4 3 6M12 19v2M9 21h6",
  torch:"M8 4h8v4l-2 2v11h-4V10L8 8zM10 4V2h4v2",
  battery:"M3 8h16v8H3zM19 11h2v2h-2M7 11v2M11 11v2M15 11v2",
  cartridge:"M6 5h12v10H6zM6 15l2 5h8l2-5M9 8h6",

  /* tech */
  earbud:"M9 5a4 4 0 00-4 4v3a2 2 0 104 0V9M15 5a4 4 0 014 4v3a2 2 0 11-4 0V9M9 14v5M15 14v5",
  headphone:"M4 14v-2a8 8 0 0116 0v2M4 13h3v6H5a1 1 0 01-1-1zM20 13h-3v6h2a1 1 0 001-1z",
  speaker:"M5 3h14v18H5zM12 14m-4 0a4 4 0 108 0 4 4 0 10-8 0M12 7m-1.5 0a1.5 1.5 0 103 0 1.5 1.5 0 10-3 0",
  powerbank:"M6 3h12v18H6zM12 7l-2 5h4l-2 5M9 3V2h6v1",
  printer:"M7 8V3h10v5M5 8h14v8H5zM7 14h10v7H7zM16 11h1",
  mouse:"M12 3a5 5 0 015 5v8a5 5 0 01-10 0V8a5 5 0 015-5zM12 7v4",
  keyboard:"M2 7h20v10H2zM5 10h2M9 10h2M13 10h2M17 10h2M7 13h10",
  laptop:"M5 5h14v10H5zM2 15h20l-2 4H4z",
  router:"M3 13h18v6H3zM6 16h2M17 16h1M12 10V6M9 8a4 4 0 016 0",

  /* personal care */
  razor:"M7 3h10v5H7zM12 8v7M9 15h6v6H9zM9 5h6",
  trimmer:"M8 3h8v5H8zM9 8h6v13H9zM11 11v6M13 11v6",
  toothbrush:"M8 3h8v4H8zM11 7v14M9 21h4M9 4v2M11 4v2M13 4v2M15 4v2",
  toothpaste:"M8 6h8v14H8zM10 6V4h4v2M11 2h2v2h-2",
  soap:"M4 11h16v7a2 2 0 01-2 2H6a2 2 0 01-2-2zM4 11a4 4 0 014-4h8a4 4 0 014 4M9 15h6",
  towel:"M5 3h14v18H5zM9 3v18M5 7h4M5 11h4M5 15h4",
  mirror:"M12 2a7 9 0 000 18 7 9 0 000-18zM10 20h4M9 22h6",

  /* clothing */
  shirt:"M8 3l4 2 4-2 5 4-2 3-2-1v12H7V9L5 10 3 7z",
  trouser:"M7 3h10l1 18h-5l-1-9-1 9H6z",
  sock:"M8 3h6v9l4 4a3 3 0 01-4 4l-6-5V3z",
  shoe:"M3 11h6l3 3h7a3 3 0 013 3v2H3zM3 16h18",
  sandal:"M5 10h12a3 3 0 010 7H5a3 3 0 010-7zM8 10l3-4M15 10l-3-4",
  jacket:"M9 3l3 3 3-3 5 3v15H4V6zM12 6v15M7 9v3M17 9v3",
  cap:"M3 15a9 7 0 0118 0zM3 15h18v3H3zM21 16h2",

  /* study & office */
  notebook:"M5 3h14v18H5zM9 3v18M12 8h4M12 12h4",
  pen:"M5 19l2-6L18 2l3 3L10 16zM16 4l3 3",
  paper:"M5 3h14v18H5zM8 8h8M8 12h8M8 16h5",
  folder:"M3 7h7l2 2h9v11H3zM3 7V5h7",
  calculator:"M5 3h14v18H5zM8 7h8M8 11h2M12 11h2M16 11h2M8 15h2M12 15h2M16 15h2",
  backpack:"M5 8h14v13H5zM9 8V5a3 3 0 016 0v3M9 13h6v4H9z",
  desk:"M2 9h20v2H2zM4 11v10M20 11v10M14 11v6h6",
  chair:"M7 3h10v9H7zM7 12h10v3H7zM8 15v6M16 15v6",

  /* sports & outdoors */
  mat:"M6 6h14v12H6zM6 6a3 3 0 000 12M10 6v12",
  dumbbell:"M3 9h2v6H3zM5 7h3v10H5zM16 7h3v10h-3zM19 9h2v6h-2zM8 12h8",
  rope:"M3 8c4-4 6 4 9 0s5-4 9 0M3 16c4-4 6 4 9 0s5-4 9 0",
  ball:"M12 3a9 9 0 100 18 9 9 0 000-18zM12 7l4 3-1.5 5h-5L8 10zM12 3v4M20 9l-4 1M4 9l4 1M8.5 20l1.5-5M15.5 20L14 15",
  waterbottle:"M9 3h6v3l1 3v11a1 1 0 01-1 1H9a1 1 0 01-1-1V9l1-3zM8 13h8M10 3V2h4v1",
  bike:"M6 18m-3 0a3 3 0 106 0 3 3 0 10-6 0M18 18m-3 0a3 3 0 106 0 3 3 0 10-6 0M6 18l4-9h5M9 9h5l4 9M14 9V6h2",
  lock:"M6 11h12v9H6zM9 11V7a3 3 0 016 0v4M12 15v2",
  helmet:"M4 15a8 8 0 0116 0v2H4zM4 17h16v3H6a2 2 0 01-2-2zM8 8l2 3M16 8l-2 3"
};

/** Draw one product icon. Falls back to a neutral square when the key is unknown. */
export function icon(key, size = 24, colour = "#b0a89c", width = 1.4) {
  const d = ICONS[key] || "M5 5h14v14H5z";
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true"
    stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
}
