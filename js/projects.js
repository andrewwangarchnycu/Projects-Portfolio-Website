/* =========================================================
   PORTFOLIO CONTENT
   Edit this file to add / change projects. No HTML edits needed.

   Project fields
   --------------
   id        unique, URL-safe (used in project.html?id=...)
   sample    true = placeholder content: not listed while the filter at the end of PROJECTS is on.
   featured  true = listed first
   category  one of the keys in CATEGORIES
   cover     card + hero image path
   sections  [{ heading, body, at?, before? }]  body may contain HTML
             at: a chapter of the results ("#graph", or "hero" for their intro) to move the
             section into once they load; before: an element in it to place the text ahead of
   demos     list of blocks shown after the text. Types:
             { type: "stats",    title, items: [{ value, label }], into? }  into: "key" = the results' key figures
             { type: "process",  title, steps: [{ title, text }] }
             { type: "hf-space", title, src: "https://<user>-<space>.hf.space", height }
             { type: "video",    title, src: "assets/video/x.mp4" or YouTube URL, caption }
             { type: "gallery",  title, images: [{ src, alt, caption }] }
             { type: "map",      title, dataset: "districts", caption }
             { type: "chart",    title, dataset: "greenspace", caption }
   links     [{ label, url }]
   subtitle      optional line under the title
   publications  [{ venue, title, url }]  shown instead of role
   instructors   [{ name, title, url }]   shown instead of team; team "Individual" is never shown
   coverAlt      text alternative for the cover
   ========================================================= */

const CATEGORIES = {
  "ml": {
    label: "ML for Architectural Design",
    short: "Machine learning models as design and performance tools"
  },
  "text-image": {
    label: "Architectural Text–Image Models",
    short: "Generative and vision-language models for architecture"
  },
  "gis": {
    label: "Interactive GIS Web",
    short: "Web maps for exploring spatial data"
  },
  "urban-viz": {
    label: "Urban Data Visualization",
    short: "Making city data legible"
  },
  "urban-solutions": {
    label: "Urban Issue Solutions",
    short: "Data-driven responses to urban problems"
  }
};

const PROJECTS = [
  /* ------------------------------------------------------------------ */
  {
    id: "pi-st-gnn",
    featured: true,
    theme: "dark",        // black project page (css/results-theme.css)
    category: "ml",
    title: "ShadeGraph",
    subtitle: "Physics-Informed Spatio-Temporal GNN for Urban Thermal Comfort",
    year: "2026",
    role: "Researcher — Master's thesis",
    team: "Individual",
    publications: [
      { venue: "Master's thesis, NYCU, 2026",
        title: "Optimization of Open Space Pedestrian Routes and Building Morphology Shading Design Considering Urban Pedestrian Thermal Comfort",
        url: "https://hdl.handle.net/20.500.14371/90982" },
      { venue: "eCAADe 2026 conference paper",
        title: "Building Morphology and Urban Open Space Optimization: A Physics-Informed Graph Neural Network Approach",
        url: "https://doi.org/10.52842/conf.ecaade.2026.1.201" }
    ],
    instructors: [{ name: "Dr. Jun-Hao Hou", title: "Director of GIA AIL", url: "https://giaail.github.io/en/people/" }],
    tools: ["PyTorch", "PyTorch Geometric", "Ladybug Tools", "Radiance", "EnergyPlus", "NLSC 3D buildings", "OpenStreetMap", "FastAPI", "Grasshopper", "NSGA-II"],
    cover: "assets/img/pi-st-gnn-atlas.jpg",   // static: Work page; the project page swaps in the live map (results.opener)
    coverAlt: "Axonometric map of north-west Taiwan. Grey columns show building density, coloured columns the 332 real sites, taller and brighter where the simulated 14:00 heat index is higher.",
    summary:
      "A graph neural network surrogate that predicts full-field, hourly UTCI heat stress from building morphology in near real time — replacing slow microclimate simulation and driving multi-objective optimization of building layouts and thermally comfortable walkways.",
    sections: [
      {
        heading: "Problem", at: "hero",
        body:
          "<p>Taiwan's cities sit in a hot-humid subtropical climate where summer humidity suppresses evaporative cooling and keeps outdoor pedestrian heat stress persistently high. High-fidelity tools such as CFD and Ladybug Tools are too slow for early-stage design, so microclimate is usually checked <em>after</em> the design is fixed.</p>" +
          "<p>Three gaps motivated this work:</p>" +
          "<ul>" +
          "<li><strong>Latency</strong> — simulation confines thermal assessment to post-hoc verification instead of design iteration.</li>" +
          "<li><strong>Averaging</strong> — morphology optimization usually targets a site-wide average and ignores pedestrians' dynamic exposure along their routes.</li>" +
          "<li><strong>External validity</strong> — surrogate models are often trained on procedural geometry and typical-year weather only.</li>" +
          "</ul>"
      },
      {
        heading: "Approach", at: "#graph",
        body:
          "<p>Buildings and air-evaluation points are encoded as distinct node types in a <strong>heterogeneous graph</strong>. A Relational Graph Convolutional Network learns spatial relations (semantic, contiguity, shadow, vegetation evapotranspiration, convective edges), and an <strong>LSTM</strong> encoder captures the hourly evolution of heat stress. Physics-informed soft constraints — radiative shading consistency, temporal smoothness and wind-obstruction regularization — keep predictions physically plausible, e.g. shaded areas never come out hotter than sunlit ones.</p>"
      },
      {
        heading: "Real-world training data", at: "#graph",
        body:
          "<p>The current model (V6) was trained on 210 real sites in Hsinchu and 96 design variants. Building footprints and heights come from the national 3D building data (NLSC), tree shading from ETH global canopy heights, and hourly weather from MOENV IoT sensors and CWB stations matched to each site. Every scene was simulated with the official Radiance / EnergyPlus engines, and <strong>77 further real sites</strong> were held back for testing.</p>"
      },
      {
        heading: "Design application", at: "#design",
        body:
          "<p>The predicted UTCI field drives a thermal-exposure-weighted walkway evaluation and an <strong>NSGA-II</strong> multi-objective search, jointly producing optimized building configurations and comfortable walking paths. The model is served through FastAPI and connected to Grasshopper, so designers can see heat-stress feedback while editing massing.</p>"
      },
      {
        heading: "Ablation insight", at: "#validation", before: "details",
        body:
          "<p>In the ablation study of the previous model (V5), a plain MLP baseline scored best on aggregate metrics (R² 0.9926) but can output physically contradictory fields such as shaded areas hotter than sunlit ones. Adding each physics loss slightly raised RMSE while enforcing a specific thermodynamic consistency — a deliberate trade of numeric accuracy for predictions an architect can trust.</p>"
      }
    ],
    demos: [
      {
        type: "stats",
        into: "key",           // shown as the key figures of the interactive results
        title: "Results on unseen real test scenes",
        note: "V6 model · 77 unseen real sites, 256,641 test samples · Radiance / EnergyPlus ground truth",
        items: [
          { value: "0.996", label: "R² (coefficient of determination)" },
          { value: "0.25 °C", label: "RMSE, with simulated radiant temperature" },
          { value: "0.64 °C", label: "RMSE, with radiant temperature estimated as in the design tool" },
          { value: "97.5%", label: "Heat-stress class accuracy" }
        ]
      },
      {
        type: "results",
        title: "",            // no heading: the results open straight under the project text
        src: "demos/urban-heat-graph/",
        opener: true,          // its live map replaces the cover at the top of the page
        caption: "Precomputed V6 results. Drag the 3D views, scrub the hours, compare design variants."
      },
      {
        type: "process",
        title: "Pipeline",
        steps: [
          { title: "Real scenes", text: "NLSC and OSM buildings, ETH canopy, IoT + CWB weather; 332 real sites and 96 design variants." },
          { title: "Simulation", text: "Radiance / EnergyPlus UTCI fields per scene, hourly 08:00–18:00." },
          { title: "Heterogeneous graph", text: "Building + air nodes; semantic, contiguity, shadow, vegetation and convective edges." },
          { title: "Graph model", text: "R-GCN + LSTM with physics-informed losses." },
          { title: "Deployment", text: "FastAPI service + Grasshopper component for live feedback." },
          { title: "Optimization", text: "NSGA-II search over morphology and thermally comfortable walkways." }
        ]
      },
      {
        type: "hf-space",
        title: "Try the model",
        src: "",
        caption: "Interactive demo hosted on Hugging Face Spaces."
      },
      {
        type: "gallery",
        title: "Figures",
        images: [
          { src: "assets/img/pi-st-gnn-urban-graph.jpg", alt: "Exploded view of one site as graph layers above its buildings", caption: "One site as a graph: buildings and trees on top, open-ground points below, joined by typed edges." },
          { src: "assets/img/pi-st-gnn-feature-stack.jpg", alt: "Nine feature layers and the predicted heat index stacked above a site", caption: "Nine input features per ground point, with the predicted heat index on top." },
          { src: "assets/img/pi-st-gnn-message-passing.jpg", alt: "Columns around one target point showing influence", caption: "Message passing: how strongly each neighbour moved the prediction at one spot at 14:00." },
          { src: "assets/img/pi-st-gnn-space-time.jpg", alt: "Hourly voxels of predicted heat above a site", caption: "Space-time volume: height is time, 08:00 to 18:00; only the hottest hours and places are shown." },
          { src: "assets/img/pi-st-gnn-validation.jpg", alt: "Predicted against simulated UTCI, with error by hour and by site", caption: "Validation on 77 unseen sites against Radiance / EnergyPlus simulation, with RMSE by hour and by site." },
          { src: "assets/img/pi-st-gnn-design-variant.jpg", alt: "Courtyard massing with trees and its predicted heat field", caption: "Design feedback: a six-storey court with 24 trees, 0.9 °C cooler on day-mean UTCI than two-storey slabs without trees (hypothetical site)." }
        ]
      }
    ],
    links: [
      { label: "Code on GitHub", url: "https://github.com/andrewwangarchnycu/Physics-Informed-ST-GNN" }
    ]
  },

  /* ------------------------------------------------------------------ */
  {
    id: "taipei-what-if",
    category: "urban-viz",
    title: "Taipei What-If",
    subtitle: "A Big Data Based Design Studio",
    year: "2023",
    instructors: [
      { name: "Roy Yu-Ta Lin", title: "Head of Urban Informatics, City Science Lab @ Taipei Tech" },
      { name: "Dr. Jun-Hao Hou", title: "Director of GIA AIL", url: "https://giaail.github.io/en/people/" }
    ],
    tools: ["MapLibre GL", "deck.gl", "CARTO Basemaps", "Python", "Cloudflare Workers", "TDX API", "Open-Meteo", "Taipei Open Data"],
    cover: "assets/img/taipei-what-if-metro.jpg",
    summary:
      "A live urban dashboard of Taipei built from open government data: bike share, weather and air, population, flood and liquefaction risk, and metro ridership with trains placed in real time.",
    sections: [
      {
        heading: "Question",
        body:
          "<p>Before asking what Taipei could become, a studio needs to see how the city behaves now. The dashboard puts mobility, climate, people, risk and transit on one map, so each design question can start from the same evidence.</p>"
      },
      {
        heading: "Five themes",
        body:
          "<ul>" +
          "<li><strong>Mobility</strong> — every YouBike station as a column, height for bikes available, colour for how empty the dock is; refreshed each minute.</li>" +
          "<li><strong>Environment</strong> — heat, wind, PM2.5 and humidity fields over the basin from a weather model, with wind streaks and parks.</li>" +
          "<li><strong>Population</strong> — 456 villages extruded by density, with shares of residents aged 65+ and under 15.</li>" +
          "<li><strong>Urban risk</strong> — ponding depth in a 130 mm/h storm, soil liquefaction potential and evacuation shelter capacity.</li>" +
          "<li><strong>Metro</strong> — hourly entries and exits per station on an average weekday or weekend, the busiest trips as arcs, and trains running now.</li>" +
          "</ul>"
      },
      {
        heading: "Live data",
        body:
          "<p>Bike, weather and air data are read straight from public APIs in the browser. Live trains come from the national transport data platform (TDX) through a small Cloudflare Worker that keeps the access key off the page. TDX publishes arrival times for each platform, not train positions, so each train is placed by working back from its next arrival along the scheduled run times.</p>"
      }
    ],
    demos: [
      {
        type: "embed",
        title: "Live dashboard",
        src: "demos/taipei-what-if/index.html",
        height: 760,
        caption: "Keys 1–5 switch themes. Drag to orbit; the camera turns slowly when idle."
      },
      {
        type: "gallery",
        title: "Figures",
        images: [
          { src: "assets/img/taipei-what-if-metro.jpg", alt: "Metro lines with station ridership columns, busiest trips as arcs and live trains", caption: "Metro: riders entering and leaving each station this hour, the busiest trips, and trains running now." },
          { src: "assets/img/taipei-what-if-mobility.jpg", alt: "YouBike stations as columns over Taipei", caption: "Mobility: live YouBike stations; height is bikes available, colour is how empty the dock is." },
          { src: "assets/img/taipei-what-if-environment.jpg", alt: "Apparent temperature field with wind streaks over the Taipei basin", caption: "Environment: apparent temperature from a weather model, with wind streaks and parks." },
          { src: "assets/img/taipei-what-if-population.jpg", alt: "Villages extruded by population density", caption: "Population: villages raised by residents per km²." },
          { src: "assets/img/taipei-what-if-risk.jpg", alt: "Rainfall ponding depth map", caption: "Urban risk: ponding depth in a 130 mm/h design storm." }
        ]
      }
    ]
  },

  /* ------------------------------------------------------------------ */
  {
    id: "osm-urban-analytics",
    featured: true,
    theme: "dark",
    category: "urban-viz",
    title: "OSM Urban Analytics",
    subtitle: "A Grasshopper Python Toolkit · CDRF 2026 / DigitalFUTURES Workshop 18",
    year: "2026",
    role: "Workshop Tutor and Toolkit development",
    tools: ["Python", "Grasshopper", "Rhino", "OpenStreetMap", "Overpass API", "NumPy", "Matplotlib"],
    cover: "assets/img/cdrf26-cover.jpg",
    coverAlt: "Axonometric of Xinyi District, Taipei: 1,286 OpenStreetMap buildings extruded and coloured by land use over a road network shaded by integration.",
    summary:
      "Four Grasshopper Python components that pull a site from OpenStreetMap into Rhino, classify it by land use, score its street network and points of interest, and push the result back into form — denser around transit, or as one of five vacant-parcel typologies.",
    sections: [
      {
        heading: "From open map data to urban form",
        body:
          "<p>Draw a boundary in Rhino and the toolkit queries the OpenStreetMap Overpass API for buildings, roads, points of interest and land-use areas inside it. Every step is grounded in an established reading of the city, so the numbers a student sees can be traced to a theory rather than to a black box.</p>" +
          "<ul>" +
          "<li><strong>osm-gh.py</strong> — fetches the site, extrudes buildings to height, classifies them into APA LBCS land-use classes and streams them as a Grasshopper DataTree, one branch per use.</li>" +
          "<li><strong>gh_landuse_filter.py</strong> — splits that tree so each use can feed its own downstream component.</li>" +
          "<li><strong>gh_dev_intensity.py</strong> — rescales building heights to a target FAR, along Calthorpe's three-ring TOD gradient, or up to the Taiwanese zoning limit.</li>" +
          "<li><strong>gh_vacant_sim.py</strong> — tests a vacant parcel against five canonical typologies and reports the FAR and coverage each achieves.</li>" +
          "</ul>"
      },
      {
        heading: "Theory behind each measure",
        body:
          "<p>Land use follows Lynch (1960) and the APA Land-Based Classification Standards; coverage and floor-area ratio follow Moudon (1997) and Conzen (1960). Road segments carry a local integration proxy after Hillier &amp; Hanson's space syntax (1984), and points of interest a Hansen (1959) gravity accessibility score. Stakeholders are weighted by land use after Freeman (1984), and every simulated scheme is checked against Jacobs' (1961) four conditions for diversity.</p>"
      },
      {
        heading: "Two sites",
        body:
          "<p>The same pipeline was run on Xinyi District around Taipei 101 and on Siping Road by Tongji University in Shanghai, each 2.4 km². Xinyi reads as a dense commercial core (FAR 3.86, 1,373 points of interest); Siping Road as a low, campus-dominated fabric (FAR 0.72, 116 points of interest). The plates below were generated straight from the toolkit's outputs.</p>"
      }
    ],
    demos: [
      {
        type: "stats",
        title: "Xinyi District, Taipei",
        note: "One 2.4 km² site · data © OpenStreetMap contributors (ODbL)",
        items: [
          { value: "1,286", label: "Buildings classified by land use" },
          { value: "1,515", label: "Road segments scored for integration" },
          { value: "3.86", label: "Floor-area ratio" },
          { value: "30.4%", label: "Building coverage" }
        ]
      },
      {
        type: "gallery",
        title: "Taipei — Xinyi District",
        images: [
          { src: "assets/img/cdrf26-taipei-0.jpg", alt: "Key visual: axonometric of Xinyi District coloured by land use, with site figures and legend", caption: "Key visual: 1,286 buildings, 1,515 road segments, 1,373 points of interest, FAR 3.86." },
          { src: "assets/img/cdrf26-taipei-1.jpg", alt: "Plate 01: land-use map, figure-ground and building heights of Xinyi District with land-use mix and stakeholder charts", caption: "01 Land use and morphology: 1,286 buildings in APA LBCS classes, figure-ground and building height." },
          { src: "assets/img/cdrf26-taipei-2.jpg", alt: "Plate 02: road network glowing by integration, points of interest and an accessibility heat surface", caption: "02 Network and accessibility: space-syntax integration by road class and a Hansen accessibility surface." },
          { src: "assets/img/cdrf26-taipei-3.jpg", alt: "Plate 03: residential buildings raised around MRT Taipei City Hall in three TOD rings, with five vacant-parcel typologies below", caption: "03 Development simulation: residential stock raised along a TOD gradient around MRT Taipei City Hall, and five vacant-parcel typologies." }
        ]
      },
      {
        type: "gallery",
        title: "Shanghai — Siping Road, Tongji University",
        images: [
          { src: "assets/img/cdrf26-shanghai-0.jpg", alt: "Key visual: axonometric of the Siping Road site in Shanghai coloured by land use", caption: "Key visual: 739 buildings, 560 road segments, FAR 0.72." },
          { src: "assets/img/cdrf26-shanghai-1.jpg", alt: "Plate 01 for Shanghai: land-use map, figure-ground and building heights", caption: "01 Land use and morphology." },
          { src: "assets/img/cdrf26-shanghai-2.jpg", alt: "Plate 02 for Shanghai: road integration, points of interest and accessibility", caption: "02 Network and accessibility." },
          { src: "assets/img/cdrf26-shanghai-3.jpg", alt: "Plate 03 for Shanghai: TOD height gradient around MRT Tongji University and five typologies", caption: "03 Development simulation around MRT Tongji University." }
        ]
      }
    ],
    links: [
      { label: "Code on GitHub", url: "https://github.com/andrewwangarchnycu/CDRF26-OSM-GH-Analysis" }
    ]
  },

  /* ------------------------------------------------------------------ */
  {
    id: "taichung-youbike-hex",
    featured: true,
    category: "urban-viz",
    title: "Taichung YouBike 2.0 in 3D: Live Hexagon Map of Bike Availability",
    year: "2026",
    role: "Data visualization & web GIS",
    team: "Individual",
    tools: ["deck.gl", "MapLibre GL", "CARTO Basemaps", "proj4js", "Python", "Shapely", "Open Data API"],
    cover: "assets/img/cover-urban-viz.svg",
    summary:
      "A city-wide 3D map that bins every YouBike 2.0 station in Taichung into a 250 m hexagon grid and shows, live, where bikes are available and where docks are running empty or full.",
    sections: [
      {
        heading: "Question",
        body:
          "<p>Bike-share works only when a bike is there when you need one and a free dock is there when you arrive. Station-by-station lists hide this pattern. Aggregating stations into equal-area cells reveals which neighbourhoods are well supplied, which run dry, and which fill up.</p>"
      },
      {
        heading: "Method",
        body:
          "<ul>" +
          "<li><strong>Grid</strong> — a flat-top hexagon grid with a <strong>250 m inscribed radius</strong> (288.7 m circumradius, cell area ≈ 0.22 km²) built in TWD97 / TM2 (EPSG:3826) so every cell has the same true area. 10,779 cells cover the city boundary.</li>" +
          "<li><strong>Data</strong> — the Taichung City Government YouBike 2.0 open data API (updated every 10 minutes) is fetched directly in the browser; a stored snapshot is used if the API is unreachable.</li>" +
          "<li><strong>Binning</strong> — each active station is projected to EPSG:3826 and assigned to its hexagon with cube-coordinate rounding; bikes and docks are summed per cell.</li>" +
          "<li><strong>Metrics</strong> — <em>available bikes</em> (sequential scale) and <em>bikes ÷ docks</em> (diverging scale: red = nearly empty, grey = balanced, blue = nearly full). Height and colour encode the selected metric.</li>" +
          "</ul>"
      },
      {
        heading: "Reading the map",
        body:
          "<p>Switch metrics in the panel. Tall dark columns show cells with many bikes ready to rent. In the ratio view, red cells are where riders are likely to find no bike, and blue cells are where returning a bike may be difficult — candidates for rebalancing trucks or extra docks.</p>"
      }
    ],
    demos: [
      {
        type: "embed",
        title: "Live 3D map",
        src: "demos/youbike-hex/index.html",
        height: 680,
        caption: "Data refreshes on load. Right-drag or Ctrl + drag to tilt and rotate."
      }
    ],
    links: [
      { label: "Data source — Taichung Open Data", url: "https://opendata.taichung.gov.tw/search/6e38eb56-0e9a-4b9e-806d-23cd35d44d6b" },
      { label: "Grid build script", url: "scripts/build_taichung_hex.py" }
    ]
  },

  /* ------------------------------------------------------------------ */
  {
    id: "daylight-surrogate",
    sample: true,
    category: "ml",
    title: "Daylight Performance Surrogate Model",
    year: "2025",
    role: "Designer & ML developer",
    team: "Individual",
    tools: ["Python", "PyTorch", "Rhino / Grasshopper", "Ladybug Tools"],
    cover: "assets/img/cover-ml.svg",
    summary:
      "A convolutional model that predicts spatial daylight autonomy from early massing and facade parameters in milliseconds, so daylight can guide form-finding instead of checking it afterwards.",
    sections: [
      { heading: "Context", body: "<p>Replace with your project context: what design question, which building type, why speed matters.</p>" },
      { heading: "Method", body: "<p>Describe the dataset (number of simulated cases, parameters sampled), the model architecture and how it was validated.</p>" },
      { heading: "Outcome", body: "<p>Summarize accuracy, speed-up versus simulation, and how it changed the design process.</p>" }
    ],
    demos: [
      { type: "hf-space", title: "Try the model", src: "" },
      {
        type: "gallery",
        title: "Results",
        images: [
          { src: "assets/img/cover-ml.svg", alt: "Input massing", caption: "Input massing and facade parameters." },
          { src: "assets/img/cover-ml.svg", alt: "Predicted daylight map", caption: "Predicted vs. simulated daylight map." }
        ]
      }
    ],
    links: [{ label: "GitHub repository", url: "#" }]
  },

  /* ------------------------------------------------------------------ */
  {
    id: "text-to-facade",
    sample: true,
    category: "text-image",
    title: "Text-to-Facade: Fine-Tuned Diffusion for Architectural Imagery",
    year: "2025",
    role: "Researcher",
    team: "Individual",
    tools: ["Stable Diffusion", "LoRA", "ControlNet", "Python", "Gradio"],
    cover: "assets/img/cover-text-image.svg",
    summary:
      "A diffusion model fine-tuned on a curated facade dataset that turns design briefs and line drawings into consistent architectural renderings.",
    sections: [
      { heading: "Context", body: "<p>Why general image models fall short on architectural vocabulary, proportion and material.</p>" },
      { heading: "Dataset & training", body: "<p>Image–caption pairs collected, captioning strategy, LoRA settings, ControlNet conditioning on elevation drawings.</p>" },
      { heading: "Evaluation", body: "<p>Prompt adherence, expert ratings, comparison with the base model.</p>" }
    ],
    demos: [
      { type: "hf-space", title: "Generate a facade", src: "" },
      { type: "video", title: "Workflow demo", src: "", caption: "Screen recording of the drawing-to-render workflow." },
      {
        type: "gallery",
        title: "Prompt → output",
        images: [
          { src: "assets/img/cover-text-image.svg", alt: "Prompt and generated facade", caption: "\"Brick facade, deep window reveals, subtropical shading\"" },
          { src: "assets/img/cover-text-image.svg", alt: "Line drawing and generated rendering", caption: "Elevation drawing → rendering via ControlNet." }
        ]
      }
    ],
    links: [{ label: "Model card", url: "#" }]
  },

  /* ------------------------------------------------------------------ */
  {
    id: "drawing-vlm",
    sample: true,
    category: "text-image",
    title: "Reading Architectural Drawings with Vision-Language Models",
    year: "2024",
    role: "Researcher",
    team: "2 people",
    tools: ["Vision-language models", "Python", "OCR", "Prompt engineering"],
    cover: "assets/img/cover-text-image.svg",
    summary:
      "A pipeline that extracts rooms, areas and code-relevant information from floor plans and answers questions about them in natural language.",
    sections: [
      { heading: "Context", body: "<p>Describe the drawing-understanding task and who benefits.</p>" },
      { heading: "Method", body: "<p>Model choice, prompting / fine-tuning, structured output format.</p>" },
      { heading: "Findings", body: "<p>Where it works, where it fails, error analysis.</p>" }
    ],
    demos: [
      {
        type: "gallery",
        title: "Examples",
        images: [
          { src: "assets/img/cover-text-image.svg", alt: "Floor plan with extracted room labels", caption: "Detected rooms and areas." },
          { src: "assets/img/cover-text-image.svg", alt: "Question-answer example", caption: "Q&A over a plan." }
        ]
      }
    ],
    links: []
  },

  /* ------------------------------------------------------------------ */
  {
    id: "walkable-city-map",
    sample: true,
    category: "gis",
    title: "Walkable City Explorer — Interactive Web Map",
    year: "2025",
    role: "GIS analyst & web developer",
    team: "Individual",
    tools: ["QGIS", "Leaflet", "GeoJSON", "JavaScript"],
    cover: "assets/img/cover-gis.svg",
    summary:
      "A browser-based map that lets residents compare walkability, green space and amenities across neighbourhoods. Hover a zone to read its values.",
    sections: [
      { heading: "Context", body: "<p>Who uses the map and what question it answers.</p>" },
      { heading: "Data & processing", body: "<p>Sources, spatial joins, indicators computed in QGIS / Python, export to GeoJSON.</p>" },
      { heading: "Interface design", body: "<p>Layer choices, colour scale, interactions and mobile behaviour.</p>" }
    ],
    demos: [
      { type: "map", title: "Live map", dataset: "districts", caption: "Green space per resident by zone. Toggle the park layer at top right." }
    ],
    links: [{ label: "Open full-screen map", url: "#" }]
  },

  /* ------------------------------------------------------------------ */
  {
    id: "green-equity-dashboard",
    sample: true,
    category: "urban-viz",
    title: "Green Space Equity Dashboard",
    year: "2024",
    role: "Data visualization designer",
    team: "Individual",
    tools: ["Python", "pandas", "SVG / JavaScript", "Leaflet"],
    cover: "assets/img/cover-urban-viz.svg",
    summary:
      "A visual comparison of how much public green space each zone offers per resident, and which zones fall below a target.",
    sections: [
      { heading: "Question", body: "<p>Is public green space shared fairly across the city?</p>" },
      { heading: "Design choices", body: "<p>Sorted bars for ranking, a reference line for the target, a map for spatial pattern, and a data table for accessibility.</p>" }
    ],
    demos: [
      { type: "chart", title: "Chart", dataset: "greenspace" },
      { type: "map", title: "Spatial pattern", dataset: "districts" }
    ],
    links: []
  },

  /* ------------------------------------------------------------------ */
  {
    id: "heat-island-toolkit",
    sample: true,
    category: "urban-solutions",
    title: "Cooling Streets: Urban Heat Island Response Toolkit",
    year: "2025",
    role: "Urban designer & researcher",
    team: "3 people",
    tools: ["Remote sensing", "QGIS", "Ladybug Tools", "Community workshops"],
    cover: "assets/img/cover-urban-solutions.svg",
    summary:
      "From land-surface temperature mapping to street-scale interventions — shade trees, cool pavements and pocket parks prioritized where vulnerable residents face the most heat.",
    sections: [
      { heading: "Issue", body: "<p>Describe the urban problem, who is affected and the evidence.</p>" },
      { heading: "Analysis", body: "<p>Data layers combined (heat, population vulnerability, tree canopy) and the prioritization logic.</p>" },
      { heading: "Proposal", body: "<p>Intervention catalogue, pilot site design, expected impact and implementation path.</p>" }
    ],
    demos: [
      { type: "video", title: "Project video", src: "", caption: "Two-minute project summary." },
      {
        type: "gallery",
        title: "Proposal",
        images: [
          { src: "assets/img/cover-urban-solutions.svg", alt: "Heat vulnerability map", caption: "Heat × vulnerability priority map." },
          { src: "assets/img/cover-urban-solutions.svg", alt: "Street section before and after", caption: "Street section before / after." }
        ]
      }
    ],
    links: []
  }
].filter(p => !p.sample);   // sample placeholders stay in this file but are not listed for now
