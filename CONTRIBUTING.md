# Contributing

Thanks for your interest. This is an independent portfolio demo with fictional sample data, not affiliated with SAP.

## Ground rules

- Keep all sample data fictional. Never add real client, company, system or personal data, credentials or secrets.
- Keep the app dependency-free: plain HTML, CSS and JavaScript, no CDN or external assets.
- Put pure calculations in `assets/logic.js` and cover them with tests in `tests/logic.test.mjs`.
- Keep both themes readable and controls keyboard accessible with visible focus.

## Workflow

1. Fork the repository and create a branch.
2. Make your change and run `npm test`.
3. Open a pull request describing what changed and how you tested it, including the widths you checked.

Maintainers review every changed line before merging. Please do not include generated files or local environment files.
