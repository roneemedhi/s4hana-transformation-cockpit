# Changelog

## 1.1.1 — 2026-12-31

- Overlap fix: removed the 3D transformation roadmap tour section entirely and restored the previous page structure, retaining the Batch 2 alignment, AA theme, CSP external-script and clamp-and-explain fixes. A sequential wave roadmap does not need 3D exploration, and the orbit projection overlapped wave text at every width. `assets/roadmap.js` is now an inert stub, no longer referenced.

## 1.1.0 — 2026-12-31

- Batch 2 revamp: centred max-width alignment, 48px controls, equal-height cards, WCAG AA contrast fixes in both themes, system-preference theme with no flash, typed score boxes with clamp-and-explain edge-case handling (1000000, -500, blank), and an orbitable 3D transformation roadmap tour with hotspots, zoom, guided tour, reduced-motion mode and a text fallback. All scripts external for strict CSP, with `tests/csp.test.mjs` and `tests/edge.test.mjs` regression tests.

## 1.0.0 — 2026-12-30

- Initial release: readiness heatmap for six fictional process areas, weighted overall score, greenfield, brownfield and selective data transition recommendation with rationale, wave plan generator, risk register with exposure scoring, benefit sliders, board summary copy, CSV export, reset, localStorage persistence and light and dark themes.
