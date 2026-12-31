# S/4HANA Transformation Cockpit

A migration readiness cockpit for a fictional ECC-to-S/4HANA-style programme, with a live heatmap, path recommendation, wave plan and risk register.

**Live Interactive Demo: [Launch App](https://s4cockpit.productbyronee.me)**

**Full Executive Portfolio: [productbyronee.me](https://productbyronee.me)**

## Preview

![Desktop preview](docs/preview-desktop.png)

![Phone preview](docs/preview-phone.png)

## Overview

This is an independent portfolio demo with fictional sample data. It is not affiliated with SAP, and it uses no real SAP system, data or credentials. Nothing here is a migration assessment, a benefits forecast or a certification claim. It shows how a programme leader might structure a readiness conversation across Finance, Procurement, Supply Chain, Manufacturing, Sales and HR before committing to a transformation route.

Move the sliders for process fit, data quality, custom code cleanliness, change readiness and integration complexity, and the cockpit recomputes overall readiness, recolours the heatmap, revises the recommended path with written rationale, rescales the wave plan and updates a board-ready summary you can copy.

## Audience

Programme and product leaders, transformation consultants and interview panels who want a concrete, interactive way to discuss migration readiness trade-offs without touching a real enterprise system.

## Key Capabilities

- Readiness heatmap for six process areas, coloured Ready, Watch, At risk or Critical, with each area's weakest dimension named
- Weighted overall readiness score that counts integration complexity against readiness
- Recommended path, greenfield, brownfield system conversion or selective data transition, with rationale generated from your inputs, including history need, appetite for process change and timeline pressure
- Wave plan generator with five phases, exit criteria and durations scaled by complexity, readiness, data quality and change readiness
- Transformation roadmap tour: orbitable 3D ring of the five wave stations with zoom, hotspot buttons, a guided Previous/Next/Play tour, keyboard orbit, reduced-motion still mode and a text station list that works without JavaScript
- Typed score boxes beside every slider: out-of-range entries such as 1000000, -500 or a blank box are clamped to 0–100 and explained in plain language, never rendered as NaN or Infinity
- Risk register with sample risks, add and remove controls, inline validation and likelihood × impact exposure scoring
- Benefit potential sliders for automation, faster close, inventory visibility and reporting quality
- Copy board summary, CSV export of the heatmap, reset to sample data and localStorage persistence
- Light blueprint and dark navy themes, both WCAG AA, following the system preference on first visit with the choice persisted and no flash of the wrong theme
- Responsive layout with accessible labels, focus states and live status messages

## Tech Stack

- Plain HTML, CSS and JavaScript, no frameworks, fonts, CDN or external assets; all scripts are external files so the app runs under a strict `script-src 'self'` content security policy
- Pure logic in `assets/logic.js` as an ES module, imported by `assets/app.js` and `assets/roadmap.js`; `assets/theme.js` resolves the theme before first paint
- Node's built-in test runner for unit tests
- Static hosting friendly, with a `health.json` status file

## Quickstart

```bash
npm test
python3 -m http.server 8000
```

Then open `http://localhost:8000` in a browser. Serving over HTTP is recommended because the app uses ES modules.

## Examples

- Set Manufacturing integration complexity to 95 and data quality to 30, then watch its tile turn Critical and the wave plan lengthen.
- Choose full transactional history, low appetite for process change and raise process fit above 70 everywhere to see the recommendation move to brownfield, with the reasons listed.
- Add a risk with likelihood 5 and impact 5 to see it sort to the top of the register with exposure 25, then copy the board summary.

## Contributing

Issues and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md) first, keep sample data fictional, and run `npm test` before opening a pull request.

## Licence

MIT. See [LICENSE](LICENSE).
