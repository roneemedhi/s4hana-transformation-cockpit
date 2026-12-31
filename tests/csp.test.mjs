import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

// Regression: factory CSP is script-src 'self' with no 'unsafe-inline'.
// Any inline <script> body or inline event handler is silently blocked
// live, even though it runs in local file:// / no-CSP test harnesses.
test("no inline scripts or handlers (CSP script-src 'self')", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length >= 3, "theme, app and roadmap scripts are external");
  for (const m of scripts) {
    assert.match(m[1], /\bsrc=/, "script tag must load an external file");
    assert.equal(m[2].trim(), "", "inline script body would be blocked by CSP");
  }
  assert.doesNotMatch(html, /\son(?:click|input|change|submit|load)=/i);
  for (const f of ["assets/theme.js", "assets/app.js", "assets/roadmap.js", "assets/logic.js"]) {
    assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), `${f} exists`);
    assert.match(html + readFileSync(new URL("../assets/app.js", import.meta.url), "utf8"),
      new RegExp(f.split("/").pop().replace(".", "\\.")), `${f} is referenced`);
  }
  // Theme bootstrap must be in <head>, before the stylesheet paints.
  assert.ok(html.indexOf("assets/theme.js") < html.indexOf("assets/styles.css"),
    "theme.js loads pre-paint in head");
});
