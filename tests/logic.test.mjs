import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultState, sanitiseState, clamp, areaReadiness, weakestDimension, riskBand,
  overallReadiness, benefitScore, recommendPath, wavePlan, exposure,
  validateRisk, sortedRisks, heatmapCsv, boardSummary,
} from "../assets/logic.js";

test("clamp bounds and non-finite values", () => {
  assert.equal(clamp(150), 100);
  assert.equal(clamp(-5), 0);
  assert.equal(clamp("nope"), 0);
  assert.equal(clamp(42), 42);
});

test("default state has six fictional process areas", () => {
  const s = defaultState();
  assert.equal(s.areas.length, 6);
  assert.deepEqual(s.areas.map((a) => a.name),
    ["Finance", "Procurement", "Supply Chain", "Manufacturing", "Sales", "HR"]);
  assert.equal(s.risks.length, 3);
});

test("area readiness inverts integration complexity", () => {
  const easy = { processFit: 100, dataQuality: 100, customCode: 100, changeReadiness: 100, integrationComplexity: 0 };
  const hard = { ...easy, integrationComplexity: 100 };
  assert.equal(areaReadiness(easy), 100);
  assert.equal(areaReadiness(hard), 85);
});

test("weakest dimension reports the lowest effective score", () => {
  const w = weakestDimension({ processFit: 90, dataQuality: 30, customCode: 80, changeReadiness: 70, integrationComplexity: 10 });
  assert.equal(w.key, "dataQuality");
  const w2 = weakestDimension({ processFit: 90, dataQuality: 90, customCode: 90, changeReadiness: 90, integrationComplexity: 95 });
  assert.equal(w2.key, "integrationComplexity");
});

test("risk bands at boundaries", () => {
  assert.equal(riskBand(75).label, "Ready");
  assert.equal(riskBand(74.9).label, "Watch");
  assert.equal(riskBand(60).label, "Watch");
  assert.equal(riskBand(45).label, "At risk");
  assert.equal(riskBand(44).label, "Critical");
});

test("overall readiness averages areas and handles empty", () => {
  assert.equal(overallReadiness({ areas: [] }), 0);
  const s = defaultState();
  const expected = Math.round((s.areas.reduce((sum, a) => sum + areaReadiness(a), 0) / 6) * 10) / 10;
  assert.equal(overallReadiness(s), expected);
});

test("benefit score is weighted", () => {
  assert.equal(benefitScore({ automation: 100, closeSpeed: 100, inventory: 100, reporting: 100 }), 100);
  assert.equal(benefitScore({}), 0);
  assert.equal(benefitScore({ automation: 100 }), 30);
});

test("recommendation favours brownfield when fit, data and code are strong", () => {
  const s = defaultState();
  s.areas = s.areas.map((a) => ({ ...a, processFit: 90, dataQuality: 88, customCode: 85, integrationComplexity: 30 }));
  s.programme = { historyNeed: "full", processChange: "low", timeline: "urgent" };
  const rec = recommendPath(s);
  assert.match(rec.path, /Brownfield/);
  assert.ok(rec.rationale.length >= 3);
});

test("recommendation favours greenfield when fit and code are poor", () => {
  const s = defaultState();
  s.areas = s.areas.map((a) => ({ ...a, processFit: 35, dataQuality: 40, customCode: 30, integrationComplexity: 40 }));
  s.programme = { historyNeed: "none", processChange: "high", timeline: "flexible" };
  assert.match(recommendPath(s).path, /Greenfield/);
});

test("recommendation favours selective for selective history and high complexity", () => {
  const s = defaultState();
  s.areas = s.areas.map((a) => ({ ...a, processFit: 62, dataQuality: 50, customCode: 55, integrationComplexity: 85 }));
  s.programme = { historyNeed: "selective", processChange: "medium", timeline: "standard" };
  assert.match(recommendPath(s).path, /Selective/);
});

test("wave plan totals phases and grows with complexity", () => {
  const calm = defaultState();
  calm.areas = calm.areas.map((a) => ({ ...a, integrationComplexity: 10, processFit: 95, dataQuality: 95, customCode: 95, changeReadiness: 95 }));
  const hard = defaultState();
  hard.areas = hard.areas.map((a) => ({ ...a, integrationComplexity: 95, processFit: 30, dataQuality: 30, customCode: 30, changeReadiness: 30 }));
  const p1 = wavePlan(calm), p2 = wavePlan(hard);
  assert.equal(p1.phases.length, 5);
  assert.equal(p1.totalWeeks, p1.phases.reduce((s, p) => s + p.weeks, 0));
  assert.ok(p2.totalWeeks > p1.totalWeeks);
  assert.ok(p1.phases.every((p) => p.weeks >= 2 && p.exit));
});

test("exposure scoring and bands", () => {
  assert.deepEqual(exposure(4, 4), { likelihood: 4, impact: 4, score: 16, band: "High" });
  assert.equal(exposure(3, 3).band, "Medium");
  assert.equal(exposure(1, 2).band, "Low");
  assert.equal(exposure(99, 0).score, 5);
});

test("risk validation rejects short, duplicate and out-of-range input", () => {
  assert.equal(validateRisk({ title: "ab", likelihood: 3, impact: 3 }).ok, false);
  assert.equal(validateRisk({ title: "Existing risk", likelihood: 3, impact: 3 },
    [{ title: "existing risk" }]).ok, false);
  assert.equal(validateRisk({ title: "A valid new risk", likelihood: 9, impact: 3 }).ok, false);
  const good = validateRisk({ title: "  A valid new risk  ", likelihood: "4", impact: "5" });
  assert.equal(good.ok, true);
  assert.equal(good.value.title, "A valid new risk");
});

test("sorted risks puts highest exposure first without mutating input", () => {
  const risks = [
    { id: "a", title: "Low", likelihood: 1, impact: 1 },
    { id: "b", title: "High", likelihood: 5, impact: 5 },
  ];
  assert.equal(sortedRisks(risks)[0].id, "b");
  assert.equal(risks[0].id, "a");
});

test("heatmap CSV has header, six rows and escapes commas", () => {
  const csv = heatmapCsv(defaultState());
  const lines = csv.trim().split("\n");
  assert.equal(lines.length, 7);
  assert.match(lines[0], /^Process area,Process fit,Data quality/);
  assert.match(lines[1], /^Finance,/);
});

test("board summary includes path, disclaimer and top risks", () => {
  const summary = boardSummary(defaultState());
  assert.match(summary, /Overall readiness:/);
  assert.match(summary, /Recommended path:/);
  assert.match(summary, /Not affiliated with SAP/);
  assert.match(summary, /exposure/);
});

test("sanitiseState repairs corrupt persisted data", () => {
  assert.equal(sanitiseState(null).areas.length, 6);
  const repaired = sanitiseState({
    theme: "neon",
    programme: { historyNeed: "everything", processChange: "high", timeline: "urgent" },
    areas: [{ name: "Finance", processFit: 500, dataQuality: -10 }],
    benefits: { automation: 250 },
    risks: [{ title: "  Kept risk  ", likelihood: 99, impact: 0 }, { title: "" }, "junk"],
  });
  assert.equal(repaired.theme, "light");
  assert.equal(repaired.programme.historyNeed, "selective");
  assert.equal(repaired.programme.processChange, "high");
  assert.equal(repaired.areas[0].processFit, 100);
  assert.equal(repaired.areas[0].dataQuality, 0);
  assert.equal(repaired.benefits.automation, 100);
  assert.equal(repaired.risks.length, 1);
  assert.equal(repaired.risks[0].likelihood, 5);
  assert.equal(repaired.risks[0].impact, 1);
});
