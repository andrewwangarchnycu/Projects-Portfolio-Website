# Projects Portfolio Website

**Live site: <https://andrewwangarchnycu.github.io/Projects-Portfolio-Website/>**

Portfolio of Cheng-An Wang: machine learning for architectural design, architectural text–image models, interactive GIS, urban data visualization and urban issue solutions.

A static site in plain HTML, CSS and JavaScript. No build step; it is published with GitHub Pages.

## Structure

```
index.html          Home: name and three frosted-glass buttons (Work / About / Contact)
                    over a background that cycles thermal → wind speed (CFD) → green coverage,
                    responds to cursor / touch, with film grain
work.html           Project index (the first featured project is shown as a wide banner)
about.html          Profile, education and experience, code and publications, skills
contact.html        Email, LinkedIn, portfolio and CV PDFs
project.html        Project detail page (reads ?id= from js/projects.js)
css/style.css       Base styles
css/home.css        Home page styles
css/editorial.css   Inner page styles (black and white; images grayscale, colour on hover / tap)
js/projects.js      Project content: edit this file to add or change projects
js/demo-data.js     Illustrative map and chart data (replace with real data)
js/home.js          Home background fields and grain
js/work.js          Project index
js/tone.js          Touch screens: first tap shows colour, second tap opens
js/vt.js            Page transitions: home ↔ inner pages hand over name and title while colour
                    drains to white; inner pages use a soft-focus dissolve
js/project.js       Detail page (maps, charts, Hugging Face Space, video, gallery)
assets/img/         Images (placeholders for now)
assets/video/       Videos
.nojekyll           Serve files as-is on GitHub Pages
```

## Local preview

Most pages open directly from disk. The 3D YouBike map reads files from `data/`, so use a local server:

```bash
python -m http.server 8000
# open http://localhost:8000
```

Page transitions use cross-document View Transitions: Chrome, Edge and Safari 18.2+ animate; other browsers change page instantly. Reduced-motion settings turn the animations off.

## Taichung YouBike 3D hexagon map (demos/youbike-hex/)

- Loads Taichung City's live open-data API on page load; falls back to `data/youbike-taichung-snapshot.json` if that fails.
- Grid: EPSG:3826, flat-top hexagons with a 250 m inscribed radius, covering the Taichung City boundary (10,779 cells).
- Rebuild the grid / refresh the snapshot (requires `pip install shapely pyproj`):

  ```bash
  python scripts/build_taichung_hex.py
  ```

## CARTO basemap API key

`cartoKey` in `js/config.js` is sent with every tile request, so it is public. In the CARTO Basemaps dashboard, set **website restrictions** to allow only `andrewwangarchnycu.github.io` and `localhost`.

## Adding or editing projects

Edit the `PROJECTS` array in `js/projects.js`; copy an existing object and change its fields.

- `sample: true` shows a "Sample" badge. Remove it once the content is real.
- `featured: true` puts the project first.
- `category` must be a key of `CATEGORIES`: `ml`, `text-image`, `gis`, `urban-viz`, `urban-solutions`.
- Put images in `assets/img/` and reference them in `cover` or `gallery.images[].src`. About 1600 px wide, WebP or JPG, under 500 KB each.
- Video: small MP4 files in `assets/video/`; for large files, upload to YouTube and use the link (GitHub's per-file limit is 100 MB).

## Showing an ML model (Hugging Face Spaces)

GitHub Pages serves static files only and cannot run Python models. Instead:

1. Create a Space at <https://huggingface.co/new-space> using **Gradio** (or Docker with FastAPI).
2. Upload `app.py`, `requirements.txt` and the model weights (use Git LFS for large files).
3. Once running, the Space is at `https://<user>-<space-name>.hf.space`.
4. Put that URL in the `src` of the project's `hf-space` block in `js/projects.js`.

Free CPU Spaces sleep when idle and take about a minute to wake. If GNN inference needs a GPU, consider showing precomputed results instead.

## Publishing

The site is published from the `main` branch with GitHub Pages: **Settings → Pages → Deploy from a branch → `main` / `(root)`**. Every push to `main` updates the site within a minute or two.

Branches:

- `main`: the published site (monochrome editorial theme).
- `theme/mono-editorial`: working branch for the same theme.
- `theme/thermal-glass`: earlier glass theme with a graph-network background.
- `theme/original`: the first white version.

## To do

- [ ] `about.html`: profile, education and experience; `contact.html`: LinkedIn
- [ ] `assets/cv.pdf`: CV
- [ ] `assets/portfolio.pdf`: portfolio PDF (ideally under 20 MB)
- [ ] `js/projects.js`: replace sample projects (`sample: true`) with real work
- [ ] `assets/img/`: replace placeholders with project images (for PI-ST-GNN: predicted vs simulated UTCI, training curves, Pareto front, pedestrian routes)
- [ ] `js/demo-data.js`: replace illustrative map / chart data with real GeoJSON
