"use client";

/** OpenFreeMap serves OpenStreetMap vector tiles with no API key and no
 * usage limits — the only keyless option that welcomes app traffic. */
export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

/**
 * Pinned to MapLibre 5: version 6 loads its worker as a separate ES module
 * file, which Turbopack doesn't resolve — the worker starts, dies silently,
 * and the map renders as an empty background with no tiles. Version 5
 * inlines the worker, so it survives bundling. Re-test the maps on the vote
 * page and in the place picker before taking a 6.x upgrade.
 */
let loading: Promise<typeof import("maplibre-gl")> | null = null;

/**
 * Loads MapLibre (~250 KB gzipped) and its stylesheet on demand, once per
 * page. Every map in the app goes through here so the library never lands
 * in a page bundle — only in the chunk fetched when a map is opened.
 */
export function loadMapLibre(): Promise<typeof import("maplibre-gl")> {
  loading ??= Promise.all([import("maplibre-gl"), import("maplibre-gl/dist/maplibre-gl.css")]).then(
    ([lib]) => lib,
  );
  return loading;
}
