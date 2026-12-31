// Pure logic for S/4HANA Transformation Cockpit. No DOM, no storage.
export const AREAS = ["Finance", "Procurement", "Supply Chain", "Manufacturing", "Sales", "HR"];
export const DIMENSIONS = [
  { key: "processFit", label: "Process fit", weight: 0.25, invert: false },
  { key: "dataQuality", label: "Data quality", weight: 0.25, invert: false },
  { key: "customCode", label: "Custom code cleanliness", weight: 0.2, invert: false },
  { key: "changeReadiness", label: "Change readiness", weight: 0.15, invert: false },
  { key: "integrationComplexity", label: "Integration complexity", weight: 0.15, invert: true },
];
export const BENEFITS = [
  { key: "automation", label: "Process automation", weight: 0.3 },
  { key: "closeSpeed", label: "Faster financial close", weight: 0.25 },
  { key: "inventory", label: "Inventory visibility", weight: 0.2 },
  { key: "reporting", label: "Reporting quality", weight: 0.25 },
];

export function clamp(value, min = 0, max = 100) {
  const n = Number(value);
  if (Number.isNaN(n)) return min;
  if (n === Infinity) return max;
  if (n === -Infinity) return min;
  return Math.min(max, Math.max(min, n));
}

/**
 * Parse a typed score (0-100) with an explanation when it had to be fixed.
 * Extremes are clamped, never propagated: 1,000,000 -> 100, -500 -> 0,
 * Infinity -> 100, blank/non-numeric -> previous value kept.
 */
export function parseScoreInput(raw, previous = 0) {
  const prev = Math.round(clamp(previous));
  const text = String(raw ?? "").trim();
  if (text === "") {
    return { value: prev, clamped: true, note: `Blank entry ignored, kept ${prev}. Scores run from 0 to 100.` };
  }
  const n = Number(text.replace(/,/g, ""));
  if (Number.isNaN(n)) {
    return { value: prev, clamped: true, note: `"${text}" is not a number, so ${prev} was kept. Scores run from 0 to 100.` };
  }
  const value = Math.round(clamp(n));
  if (n > 100) {
    return { value, clamped: true, note: `${text} is above the 0 to 100 scale, so it was clamped to 100.` };
  }
  if (n < 0) {
    return { value, clamped: true, note: `${text} is below the 0 to 100 scale, so it was clamped to 0.` };
  }
  if (!Number.isInteger(n)) {
    return { value, clamped: true, note: `${text} was rounded to the nearest whole score, ${value}.` };
  }
  return { value, clamped: false, note: "" };
}

/* Roadmap orbit helpers (pure, so the 3D tour maths is unit-testable). */
export const ROADMAP_STATIONS = [
  { id: "discover", short: "Discover", phase: "Wave 0 — Discover & fit" },
  { id: "design", short: "Design", phase: "Wave 1 — Design & data foundations" },
  { id: "build", short: "Build", phase: "Wave 2 — Build & migrate (pilot scope)" },
  { id: "rollout", short: "Roll out", phase: "Wave 3 — Roll out remaining areas" },
  { id: "cutover", short: "Cutover", phase: "Wave 4 — Cutover & hypercare" },
];
export function normalizeOrbit(degrees) {
  const n = Number(degrees);
  if (!Number.isFinite(n)) return 0;
  return ((Math.round(n) + 180) % 360 + 360) % 360 - 180;
}
export function clampZoom(zoom) {
  const n = Number(zoom);
  if (!Number.isFinite(n)) return 1;
  return Math.min(1.6, Math.max(0.7, Math.round(n * 10) / 10));
}
/** Ellipse position (percent of stage) + depth scale for station i under orbit. */
export function stationPosition(index, count, orbitDegrees) {
  const angle = ((index / Math.max(1, count)) * 360 + normalizeOrbit(orbitDegrees) - 90) * (Math.PI / 180);
  const depth = Math.sin(angle); // -1 back, +1 front
  return {
    x: 50 + Math.cos(angle) * 38,
    y: 50 + depth * 30,
    scale: Math.round((0.86 + (depth + 1) * 0.13) * 100) / 100,
    z: Math.round(depth * 10) + 20,
    front: depth >= 0,
  };
}
export function round1(n) { return Math.round(clamp(n, -1e9, 1e9) * 10) / 10; }

export function defaultState() {
  return {
    theme: "light",
    programme: { historyNeed: "selective", processChange: "medium", timeline: "standard" },
    areas: [
      { name: "Finance", processFit: 74, dataQuality: 68, customCode: 58, changeReadiness: 66, integrationComplexity: 62 },
      { name: "Procurement", processFit: 70, dataQuality: 61, customCode: 64, changeReadiness: 58, integrationComplexity: 55 },
      { name: "Supply Chain", processFit: 58, dataQuality: 52, customCode: 49, changeReadiness: 54, integrationComplexity: 78 },
      { name: "Manufacturing", processFit: 52, dataQuality: 57, customCode: 42, changeReadiness: 48, integrationComplexity: 84 },
      { name: "Sales", processFit: 76, dataQuality: 71, customCode: 69, changeReadiness: 72, integrationComplexity: 48 },
      { name: "HR", processFit: 81, dataQuality: 77, customCode: 83, changeReadiness: 69, integrationComplexity: 38 },
    ],
    benefits: { automation: 62, closeSpeed: 58, inventory: 54, reporting: 68 },
    risks: [
      { id: "r1", title: "Master data defects surface late in migration rehearsals", likelihood: 4, impact: 4 },
      { id: "r2", title: "Plant downtime window too short for cutover", likelihood: 3, impact: 5 },
      { id: "r3", title: "Key users unavailable during design workshops", likelihood: 3, impact: 3 },
    ],
  };
}

export function areaReadiness(area) {
  if (!area) return 0;
  let total = 0;
  for (const d of DIMENSIONS) {
    const raw = clamp(area[d.key]);
    total += (d.invert ? 100 - raw : raw) * d.weight;
  }
  return round1(total);
}

export function weakestDimension(area) {
  let weakest = null;
  for (const d of DIMENSIONS) {
    const raw = clamp(area?.[d.key]);
    const effective = d.invert ? 100 - raw : raw;
    if (!weakest || effective < weakest.effective) weakest = { key: d.key, label: d.label, raw, effective };
  }
  return weakest;
}

export function riskBand(score) {
  const s = clamp(score);
  if (s >= 75) return { label: "Ready", level: "ready" };
  if (s >= 60) return { label: "Watch", level: "watch" };
  if (s >= 45) return { label: "At risk", level: "risk" };
  return { label: "Critical", level: "critical" };
}

export function overallReadiness(state) {
  const areas = state?.areas ?? [];
  if (!areas.length) return 0;
  return round1(areas.reduce((sum, a) => sum + areaReadiness(a), 0) / areas.length);
}

export function averageDimension(state, key) {
  const areas = state?.areas ?? [];
  if (!areas.length) return 0;
  return round1(areas.reduce((sum, a) => sum + clamp(a[key]), 0) / areas.length);
}

export function benefitScore(benefits = {}) {
  return round1(BENEFITS.reduce((sum, b) => sum + clamp(benefits[b.key]) * b.weight, 0));
}

export function recommendPath(state) {
  const fit = averageDimension(state, "processFit");
  const data = averageDimension(state, "dataQuality");
  const custom = averageDimension(state, "customCode");
  const complexity = averageDimension(state, "integrationComplexity");
  const overall = overallReadiness(state);
  const prog = state?.programme ?? {};
  const rationale = [];
  let path;
  // Scoring favours each route transparently; highest wins.
  let greenfield = 0, brownfield = 0, selective = 0;
  if (fit < 55) { greenfield += 3; rationale.push(`Average process fit is ${fit}/100, so redesigning to standard processes may beat converting today's design.`); }
  if (fit >= 70) { brownfield += 3; rationale.push(`Average process fit is ${fit}/100, so today's processes are worth largely keeping.`); }
  if (custom < 50) { greenfield += 2; selective += 1; rationale.push(`Custom code cleanliness averages ${custom}/100, which raises conversion remediation effort.`); }
  if (custom >= 65) { brownfield += 2; rationale.push(`Custom code cleanliness averages ${custom}/100, making system conversion more tractable.`); }
  if (data < 55) { greenfield += 1; selective += 2; rationale.push(`Data quality averages ${data}/100, so migrating everything as-is would carry defects forward.`); }
  if (data >= 70) { brownfield += 2; rationale.push(`Data quality averages ${data}/100, supporting a fuller history migration.`); }
  if (complexity >= 70) { selective += 2; rationale.push(`Integration complexity averages ${complexity}/100, favouring phased waves over a single big bang.`); }
  if (prog.historyNeed === "full") { brownfield += 3; selective += 1; rationale.push("You selected a need for full transactional history in the new system."); }
  if (prog.historyNeed === "none") { greenfield += 3; rationale.push("You selected no need to carry transactional history into the new system."); }
  if (prog.historyNeed === "selective") { selective += 3; rationale.push("You selected selective history, which maps directly to a selective data transition."); }
  if (prog.processChange === "high") { greenfield += 2; rationale.push("Appetite for process change is high, so a clean redesign is organisationally viable."); }
  if (prog.processChange === "low") { brownfield += 2; rationale.push("Appetite for process change is low, so preserving current processes reduces adoption risk."); }
  if (prog.timeline === "urgent") { brownfield += 1; selective += 1; rationale.push("Timeline pressure is urgent, so routes reusing more of today score higher."); }
  if (prog.timeline === "flexible") { greenfield += 1; rationale.push("A flexible timeline leaves room for a fuller redesign."); }
  const scores = { greenfield, brownfield, selective };
  const best = Math.max(greenfield, brownfield, selective);
  if (best === selective && selective >= greenfield && selective >= brownfield) path = "Selective data transition";
  else if (best === greenfield && greenfield > brownfield) path = "Greenfield (new implementation)";
  else path = "Brownfield (system conversion)";
  if (!rationale.length) rationale.push("Inputs are balanced, so the middle route is recommended pending deeper discovery.");
  rationale.push(`Overall readiness is ${overall}/100 across ${state?.areas?.length ?? 0} process areas.`);
  return { path, scores, rationale, overall };
}

export function wavePlan(state) {
  const complexity = averageDimension(state, "integrationComplexity");
  const readiness = overallReadiness(state);
  const data = averageDimension(state, "dataQuality");
  const change = averageDimension(state, "changeReadiness");
  const scale = 1 + (complexity - 50) / 100 + (60 - readiness) / 200;
  const weeks = (base) => Math.max(2, Math.round(base * scale));
  const phases = [
    { phase: "Wave 0 — Discover & fit", weeks: weeks(6), focus: "Fit-to-standard workshops, scope and value case", exit: "Signed scope and process inventory" },
    { phase: "Wave 1 — Design & data foundations", weeks: weeks(10) + (data < 55 ? 3 : 0), focus: "Solution design, master-data cleansing, integration design", exit: "Design sign-off and data quality gate" },
    { phase: "Wave 2 — Build & migrate (pilot scope)", weeks: weeks(12), focus: "Configuration, extensions, first migration rehearsal", exit: "Pilot processes pass end-to-end tests" },
    { phase: "Wave 3 — Roll out remaining areas", weeks: weeks(14), focus: "Remaining process areas in readiness order, training", exit: "User acceptance sign-off per area" },
    { phase: "Wave 4 — Cutover & hypercare", weeks: weeks(5) + (change < 55 ? 2 : 0), focus: "Cutover rehearsal, go-live, hypercare and benefits tracking", exit: "Stable operations and benefits baseline" },
  ];
  return { phases, totalWeeks: phases.reduce((s, p) => s + p.weeks, 0), complexity, readiness };
}

export function exposure(likelihood, impact) {
  const l = Math.min(5, Math.max(1, Math.round(Number(likelihood) || 1)));
  const i = Math.min(5, Math.max(1, Math.round(Number(impact) || 1)));
  const score = l * i;
  const band = score >= 15 ? "High" : score >= 8 ? "Medium" : "Low";
  return { likelihood: l, impact: i, score, band };
}

export function validateRisk(input, existing = []) {
  const title = String(input?.title ?? "").trim();
  const errors = {};
  if (title.length < 4) errors.title = "Give the risk a title of at least 4 characters.";
  else if (title.length > 140) errors.title = "Keep the title to 140 characters or fewer.";
  else if (existing.some((r) => String(r.title).trim().toLowerCase() === title.toLowerCase())) {
    errors.title = "That risk is already in the register.";
  }
  const l = Number(input?.likelihood), i = Number(input?.impact);
  if (!Number.isInteger(l) || l < 1 || l > 5) errors.likelihood = "Choose likelihood from 1 to 5.";
  if (!Number.isInteger(i) || i < 1 || i > 5) errors.impact = "Choose impact from 1 to 5.";
  return { ok: Object.keys(errors).length === 0, errors, value: { title, likelihood: l, impact: i } };
}

export function sortedRisks(risks = []) {
  return [...risks].sort((a, b) => exposure(b.likelihood, b.impact).score - exposure(a.likelihood, a.impact).score);
}

function csvCell(value) {
  const s = String(value ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function heatmapCsv(state) {
  const header = ["Process area", ...DIMENSIONS.map((d) => d.label), "Readiness", "Band", "Weakest dimension"];
  const rows = (state?.areas ?? []).map((a) => {
    const score = areaReadiness(a);
    return [a.name, ...DIMENSIONS.map((d) => clamp(a[d.key])), score, riskBand(score).label, weakestDimension(a).label];
  });
  return [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\n") + "\n";
}

export function boardSummary(state) {
  const rec = recommendPath(state);
  const plan = wavePlan(state);
  const benefits = benefitScore(state?.benefits);
  const areas = (state?.areas ?? []).map((a) => {
    const s = areaReadiness(a);
    return `- ${a.name}: ${s}/100 (${riskBand(s).label}), weakest: ${weakestDimension(a).label}`;
  });
  const topRisks = sortedRisks(state?.risks).slice(0, 3).map((r) => {
    const e = exposure(r.likelihood, r.impact);
    return `- ${r.title} (exposure ${e.score}, ${e.band})`;
  });
  return [
    "S/4HANA Transformation Cockpit — board summary (fictional sample data)",
    `Overall readiness: ${rec.overall}/100`,
    `Recommended path: ${rec.path}`,
    `Benefit potential: ${benefits}/100`,
    `Indicative wave plan: ${plan.totalWeeks} weeks across ${plan.phases.length} waves`,
    "",
    "Process areas:",
    ...areas,
    "",
    "Why this path:",
    ...rec.rationale.map((r) => `- ${r}`),
    "",
    "Top risks:",
    ...(topRisks.length ? topRisks : ["- None recorded"]),
    "",
    "Independent portfolio demo. Not affiliated with SAP. No real SAP system, data or credentials.",
  ].join("\n");
}

export function sanitiseState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== "object") return base;
  const areas = base.areas.map((fallback) => {
    const found = Array.isArray(raw.areas) ? raw.areas.find((a) => a?.name === fallback.name) : null;
    if (!found) return fallback;
    const area = { name: fallback.name };
    for (const d of DIMENSIONS) area[d.key] = clamp(found[d.key] ?? fallback[d.key]);
    return area;
  });
  const benefits = {};
  for (const b of BENEFITS) benefits[b.key] = clamp(raw.benefits?.[b.key] ?? base.benefits[b.key]);
  const programme = { ...base.programme };
  if (["full", "selective", "none"].includes(raw.programme?.historyNeed)) programme.historyNeed = raw.programme.historyNeed;
  if (["high", "medium", "low"].includes(raw.programme?.processChange)) programme.processChange = raw.programme.processChange;
  if (["urgent", "standard", "flexible"].includes(raw.programme?.timeline)) programme.timeline = raw.programme.timeline;
  const risks = Array.isArray(raw.risks)
    ? raw.risks.filter((r) => r && typeof r.title === "string" && r.title.trim())
        .slice(0, 50)
        .map((r, idx) => ({ id: String(r.id || `r${idx + 1}`), title: r.title.trim().slice(0, 140),
          likelihood: exposure(r.likelihood, 1).likelihood, impact: exposure(1, r.impact).impact }))
    : base.risks;
  return { theme: raw.theme === "dark" ? "dark" : "light", programme, areas, benefits, risks };
}
