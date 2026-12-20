/* =========================================================
   DEMO DATA — illustrative values only, not real measurements.
   Replace with your own GeoJSON / tables.
   ========================================================= */

const DEMO_DATA = (() => {
  // 3 x 3 grid of zones around a generic city centre.
  const origin = [24.795, 120.985];      // [lat, lng] of south-west corner
  const step = 0.012;                    // ~1.3 km
  const greenPerResident = [3.1, 5.4, 11.2, 7.8, 2.4, 9.6, 14.3, 6.1, 4.7]; // m² / person
  const population = [18200, 24500, 9800, 15100, 31200, 12400, 7600, 20300, 26900];

  const features = [];
  let i = 0;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const lat0 = origin[0] + r * step;
      const lng0 = origin[1] + c * step;
      features.push({
        type: "Feature",
        properties: {
          name: "Zone " + String.fromCharCode(65 + i),
          green: greenPerResident[i],
          population: population[i]
        },
        geometry: {
          type: "Polygon",
          coordinates: [[
            [lng0, lat0],
            [lng0 + step, lat0],
            [lng0 + step, lat0 + step],
            [lng0, lat0 + step],
            [lng0, lat0]
          ]]
        }
      });
      i++;
    }
  }

  const parks = [
    [24.8020, 121.0050, "Riverside Park"],
    [24.8140, 121.0110, "Hilltop Green"],
    [24.8250, 120.9920, "Central Square"],
    [24.8190, 120.9980, "Canal Walk"],
    [24.7990, 120.9900, "School Garden"],
    [24.8260, 121.0160, "Wetland Edge"]
  ].map(([lat, lng, name]) => ({ lat, lng, name }));

  return {
    districts: { type: "FeatureCollection", features },
    parks,
    greenspace: {
      unit: "m² per resident",
      target: 9,
      rows: features.map(f => ({ label: f.properties.name, value: f.properties.green }))
    }
  };
})();
