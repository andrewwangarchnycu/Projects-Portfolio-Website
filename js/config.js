/* Site-wide configuration.
   CARTO basemap key: public by design (it is sent with every tile request).
   Protect it with "website restrictions" in the CARTO Basemaps dashboard:
   allow only your GitHub Pages host (and localhost while developing). */
window.SITE_CONFIG = {
  cartoKey: "cb1_5nhe_1_73253b0839aa520f4df483ff"
};
