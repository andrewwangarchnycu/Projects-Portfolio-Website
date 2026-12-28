/* Settings, endpoints and colour ramps. */
window.CFG = {
  // Basemap: CARTO Dark Matter (no labels), free, no key needed.
  basemap: "https://basemaps.cartocdn.com/gl/dark-matter-nolabels-gl-style/style.json",

  // Initial camera over the Taipei basin.
  view: { center: [121.545, 25.055], zoom: 11.3, pitch: 52, bearing: -18 },

  // Area sampled for the live weather / air fields: [west, south, east, north].
  bbox: [121.44, 24.95, 121.67, 25.22],
  grid: { nx: 10, ny: 12 },

  live: {
    youbike: "https://tcgbusfs.blob.core.windows.net/dotapp/youbike/v2/youbike_immediate.json",
    weather: "https://api.open-meteo.com/v1/forecast",
    air: "https://air-quality-api.open-meteo.com/v1/air-quality",
    // Live Taipei Metro trains: URL of your Cloudflare Worker (see worker/README.md), no trailing slash.
    // Leave empty to hide live trains.
    metro: "https://taipei-metro-live.cheng-an-wang.workers.dev",
    youbikeEvery: 60_000,        // ms
    metroEvery: 20_000,
    weatherEvery: 15 * 60_000
  },

  // Colour ramps (same family as the portfolio home field).
  ramps: {
    thermal: [[0, "#2c58a0"], [.28, "#82b6de"], [.5, "#ece9e1"], [.74, "#f4a860"], [1, "#d64634"]],
    wind:    [[0, "#2d5aa6"], [.25, "#4f9fd4"], [.45, "#7fd0cf"], [.62, "#bfe3a0"], [.78, "#f1df7d"], [.9, "#f3a35d"], [1, "#d8503c"]],
    green:   [[0, "#1d3b36"], [.3, "#256b5f"], [.55, "#37a08e"], [.78, "#8fcaa3"], [1, "#d4e2b8"]],
    heat:    [[0, "#3a1d14"], [.35, "#9c3a26"], [.6, "#d64634"], [.8, "#f4a860"], [1, "#f6e7c8"]],
    water:   [[0, "#0f2a4a"], [.4, "#2c58a0"], [.7, "#4f9fd4"], [1, "#bfe7f2"]]
  }
};
