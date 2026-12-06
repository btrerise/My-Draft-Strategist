// Moved verbatim from js/utils.js in refactor chunk 1A. An ES module: the code that uses it imports it.

// --- TAB DEEP LINKS ---
// Every tab switch writes its tab to the URL hash (#tracker, #lineup, #top50Tab...), so a reload
// or a shared link should land on that tab. Returns the hash's tab id only when this page really
// has that tab, so a stale, mistyped or unrelated hash falls back to the page's default tab
// instead of blanking every tab. toElementId maps the hash to the tab's element id: MDS/MLS
// store the bare name ("tracker" -> #trackerTab); T-Score stores the full id, so it passes an
// identity function.
export const getTabFromHash = function(toElementId = id => id + 'Tab') {
  let id = '';
  try { id = decodeURIComponent((window.location.hash || '').slice(1)); } catch (e) { return null; }
  if (!id) return null;
  // The Guide's sections (#guide-trade-analyzer, improvements G1) are the Guide tab, scrolled to the section.
  if (id.startsWith('guide-') && document.getElementById('guideTab')) return 'guide';
  const el = document.getElementById(toElementId(id));
  return el && el.classList.contains('tab-content') ? id : null;
};
