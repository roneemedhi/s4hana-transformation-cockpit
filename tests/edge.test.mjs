import test from "node:test";
import assert from "node:assert/strict";
import {
  clamp, parseScoreInput, areaReadiness, overallReadiness, benefitScore,
  wavePlan, exposure, boardSummary, defaultState,
  normalizeOrbit, clampZoom, stationPosition, ROADMAP_STATIONS,
} from "../assets/logic.js";

test("clamp handles 0, 1,000,000, negatives and infinities", () => {
  assert.equal(clamp(0), 0);
  assert.equal(clamp(1_000_000), 100);
  assert.equal(clamp(-1_000_000), 0);
  assert.equal(clamp(Infinity), 100);
  assert.equal(clamp(-Infinity), 0);
  assert.equal(clamp(NaN), 0);
  assert.equal(clamp(""), 0);
});

test("typed scores are clamped and explained, blank keeps previous", () => {
  assert.deepEqual(parseScoreInput("1000000", 74).value, 100);
  assert.match(parseScoreInput("1000000", 74).note, /clamped to 100/);
  assert.equal(parseScoreInput("1,000,000", 74).value, 100);
  assert.equal(parseScoreInput("-500", 74).value, 0);
  assert.match(parseScoreInput("-500", 74).note, /clamped to 0/);
  assert.equal(parseScoreInput("", 74).value, 74);
  assert.match(parseScoreInput("", 74).note, /Blank entry ignored, kept 74/);
  assert.equal(parseScoreInput("banana", 74).value, 74);
  assert.equal(parseScoreInput("0", 74).value, 0);
  assert.equal(parseScoreInput("0", 74).clamped, false);
  assert.equal(parseScoreInput("100", 74).clamped, false);
  assert.equal(parseScoreInput("55.6", 74).value, 56);
  assert.match(parseScoreInput("55.6", 74).note, /rounded/);
});

test("extreme inputs never produce NaN/Infinity in any output", () => {
  const s = defaultState();
  s.areas = s.areas.map((a) => ({ ...a, processFit: 1e6, dataQuality: -1e6,
    customCode: Infinity, changeReadiness: NaN, integrationComplexity: 1e6 }));
  s.benefits = { automation: 1e6, closeSpeed: -5, inventory: Infinity, reporting: NaN };
  for (const a of s.areas) assert.ok(Number.isFinite(areaReadiness(a)));
  assert.ok(Number.isFinite(overallReadiness(s)));
  assert.ok(Number.isFinite(benefitScore(s.benefits)));
  const plan = wavePlan(s);
  assert.ok(plan.phases.every((p) => Number.isFinite(p.weeks) && p.weeks >= 2));
  assert.doesNotMatch(boardSummary(s), /NaN|Infinity/);
  assert.equal(exposure(1e6, 1e6).score, 25);
  assert.equal(exposure(-1e6, 0).score, 1);
  assert.equal(exposure(NaN, undefined).score, 1);
});

test("all-zero and all-max programmes stay in range", () => {
  const zero = defaultState();
  zero.areas = zero.areas.map((a) => ({ ...a, processFit: 0, dataQuality: 0,
    customCode: 0, changeReadiness: 0, integrationComplexity: 0 }));
  assert.equal(overallReadiness(zero), 15); // only inverted complexity scores
  const max = defaultState();
  max.areas = max.areas.map((a) => ({ ...a, processFit: 100, dataQuality: 100,
    customCode: 100, changeReadiness: 100, integrationComplexity: 100 }));
  assert.equal(overallReadiness(max), 85);
  assert.ok(wavePlan(zero).totalWeeks > 0 && wavePlan(max).totalWeeks > 0);
});

test("roadmap orbit and zoom are bounded at extremes", () => {
  assert.equal(ROADMAP_STATIONS.length, 5);
  assert.equal(normalizeOrbit(0), 0);
  assert.equal(normalizeOrbit(360), 0);
  assert.equal(normalizeOrbit(1_000_000), normalizeOrbit(1_000_000 % 360));
  assert.ok(Math.abs(normalizeOrbit(-999_999)) <= 180);
  assert.equal(normalizeOrbit(NaN), 0);
  assert.equal(clampZoom(1e6), 1.6);
  assert.equal(clampZoom(-5), 0.7);
  assert.equal(clampZoom(0), 0.7);
  assert.equal(clampZoom(NaN), 1);
  for (let i = 0; i < 5; i++) {
    for (const orbit of [-180, -90, 0, 90, 180, 720]) {
      const pos = stationPosition(i, 5, orbit);
      assert.ok(pos.x >= 0 && pos.x <= 100 && pos.y >= 0 && pos.y <= 100);
      assert.ok(pos.scale >= 0.8 && pos.scale <= 1.15);
    }
  }
});
