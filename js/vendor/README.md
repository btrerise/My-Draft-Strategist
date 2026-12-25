# Libraries served from the site

The site's own copies of the libraries the pages use, unchanged from their publishers (improvements Q2e). They're in
`PRECACHE_ASSETS`, so rankings uploads and image exports work offline.

| File | Library | From | License |
|---|---|---|---|
| `papaparse.min.js` | PapaParse 5.4.1 (reads CSV) | npm `papaparse@5.4.1`, `papaparse.min.js` | MIT |
| `html2canvas.min.js` | html2canvas 1.4.1 (draws the image exports) | npm `html2canvas@1.4.1`, `dist/html2canvas.min.js` | MIT |
| `xlsx.full.min.js` | SheetJS 0.20.3 (reads Excel files) | https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js | Apache-2.0 |

- Don't edit them. To upgrade one: replace the file, this table's version and its hash in `tests/unit/vendorLibraries.test.mjs`
  (and `tests/package.json` for the two that come from npm), then raise `CACHE_NAME`.
- SheetJS stopped publishing to npm at 0.18.5, which has two known security problems (CVE-2023-30533, fixed in 0.19.3;
  CVE-2024-22363, fixed in 0.20.2). Take it from their own site.
- MathJax (T-Score's one equation) stays on jsDelivr, at one exact version checked by its hash (`js/tscore/main.js`).
