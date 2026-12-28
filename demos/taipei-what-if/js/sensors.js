/* EPA smart-city air-quality micro sensors (PM2.5, temperature, humidity), via the Civil IoT Taiwan
   OGC SensorThings API. This is the live source behind the data.taipei datasets
   "臺北市空氣品質微型感測資料" (db8b7f27-…) and "臺北市空氣品質微型感測器屬性資料" (ca73fa24-…),
   which only describe the feed.

   The service has been unreliable: try each host in turn, give up quietly after a timeout, and let
   the page fall back to the model fields. */
(function () {
  const HOSTS = [
    "https://sta.ci.taiwan.gov.tw/STA_AirQuality_EPAIoT/v1.0",
    "https://sta.colife.org.tw/STA_AirQuality_EPAIoT/v1.0"
  ];
  const [W, S, E, N] = CFG.bbox;
  const polygon = `POLYGON((${W} ${S},${E} ${S},${E} ${N},${W} ${N},${W} ${S}))`;
  const query =
    "/Things?$top=1000" +
    `&$filter=${encodeURIComponent(`st_within(Locations/location,geography'${polygon}')`)}` +
    "&$expand=" + encodeURIComponent(
      "Locations($select=location)," +
      "Datastreams($select=name,unitOfMeasurement;$expand=Observations($orderby=phenomenonTime desc;$top=1;$select=result,phenomenonTime))");

  const KIND = [
    ["pm25", /pm\s*2\.?5/i],
    ["temp", /temp|溫度/i],
    ["rh", /humid|濕度/i]
  ];

  async function get(url, ms) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(url, { signal: ctl.signal });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } finally { clearTimeout(timer); }
  }

  /** Returns { sensors: [{ name, pos, pm25, temp, rh, time }], host } or throws. */
  async function load() {
    let lastErr;
    for (const host of HOSTS) {
      try {
        const out = [];
        let url = host + query;
        for (let page = 0; url && page < 10; page++) {
          const d = await get(url, 12000);
          for (const t of d.value || []) {
            const loc = t.Locations && t.Locations[0] && t.Locations[0].location;
            const c = loc && (loc.coordinates || (loc.geometry && loc.geometry.coordinates));
            if (!c) continue;
            const s = { name: t.name, pos: [+c[0], +c[1]], time: null };
            for (const ds of t.Datastreams || []) {
              const k = KIND.find(([, re]) => re.test(ds.name || ""));
              const ob = ds.Observations && ds.Observations[0];
              if (!k || !ob || typeof ob.result !== "number") continue;
              s[k[0]] = ob.result;
              if (!s.time || ob.phenomenonTime > s.time) s.time = ob.phenomenonTime;
            }
            if (s.pm25 != null || s.temp != null || s.rh != null) out.push(s);
          }
          url = d["@iot.nextLink"];
        }
        if (out.length) return { sensors: out, host: new URL(host).host };
        throw new Error("no sensors in area");
      } catch (e) { lastErr = e; }
    }
    throw lastErr;
  }

  window.SENSORS = { load };
})();
