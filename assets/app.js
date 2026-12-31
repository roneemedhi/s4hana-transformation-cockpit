import {
  DIMENSIONS, BENEFITS, defaultState, sanitiseState, areaReadiness, weakestDimension,
  riskBand, overallReadiness, benefitScore, recommendPath, wavePlan, exposure,
  validateRisk, sortedRisks, heatmapCsv, boardSummary, parseScoreInput,
} from "./logic.js";

const STORAGE_KEY = "s4cockpit:v1";
const $ = (id) => document.getElementById(id);
const els = {
  themeToggle: $("themeToggle"), resetBtn: $("resetBtn"), overallScore: $("overallScore"),
  overallBand: $("overallBand"), recommendedPath: $("recommendedPath"), rationale: $("rationale"),
  historyNeed: $("historyNeed"), processChange: $("processChange"), timeline: $("timeline"),
  heatmap: $("heatmap"), areaControls: $("areaControls"), csvBtn: $("csvBtn"), copyBtn: $("copyBtn"),
  actionStatus: $("actionStatus"), waveBtn: $("waveBtn"), waveTotal: $("waveTotal"), waveList: $("waveList"),
  benefitScore: $("benefitScore"), benefitControls: $("benefitControls"), riskList: $("riskList"),
  riskForm: $("riskForm"), riskTitle: $("riskTitle"), riskLikelihood: $("riskLikelihood"),
  riskImpact: $("riskImpact"), riskStatus: $("riskStatus"), summaryPreview: $("summaryPreview"),
  clampNote: $("clampNote"),
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return sanitiseState(JSON.parse(raw));
  } catch { /* fall through to defaults */ }
  const fresh = defaultState();
  // theme.js already resolved saved choice / system preference pre-paint.
  if (document.documentElement.dataset.theme === "dark") fresh.theme = "dark";
  return fresh;
}
let state = loadState();

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* storage unavailable */ }
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
function buildControls() {
  els.areaControls.innerHTML = state.areas.map((area) => `
    <article class="area-card" aria-labelledby="area-${slug(area.name)}">
      <div class="area-card-head">
        <h3 id="area-${slug(area.name)}">${esc(area.name)}</h3>
        <span class="area-score" data-area-score="${esc(area.name)}"></span>
      </div>
      ${DIMENSIONS.map((d) => `
        <div class="slider-row">
          <label for="${slug(area.name)}-${d.key}">${d.label}
            <output id="${slug(area.name)}-${d.key}-out" for="${slug(area.name)}-${d.key}">${area[d.key]}</output>
          </label>
          <div class="slider-controls">
            <input type="range" min="0" max="100" step="1" value="${area[d.key]}"
                   id="${slug(area.name)}-${d.key}" data-area="${esc(area.name)}" data-key="${d.key}"
                   aria-label="${esc(area.name)} ${d.label} slider">
            <input type="number" inputmode="numeric" value="${area[d.key]}"
                   id="${slug(area.name)}-${d.key}-num" data-area-num="${esc(area.name)}" data-key="${d.key}"
                   aria-label="${esc(area.name)} ${d.label}, type a score from 0 to 100">
          </div>
        </div>`).join("")}
    </article>`).join("");

  els.benefitControls.innerHTML = BENEFITS.map((b) => `
    <div class="slider-row">
      <label for="benefit-${b.key}">${b.label}
        <output id="benefit-${b.key}-out" for="benefit-${b.key}">${state.benefits[b.key]}</output>
      </label>
      <div class="slider-controls">
        <input type="range" min="0" max="100" step="1" value="${state.benefits[b.key]}"
               id="benefit-${b.key}" data-benefit="${b.key}" aria-label="${b.label} slider">
        <input type="number" inputmode="numeric" value="${state.benefits[b.key]}"
               id="benefit-${b.key}-num" data-benefit-num="${b.key}"
               aria-label="${b.label}, type a score from 0 to 100">
      </div>
    </div>`).join("");

  const syncScore = (baseId, value) => {
    const slider = $(baseId), num = $(`${baseId}-num`), out = $(`${baseId}-out`);
    if (slider) slider.value = value;
    if (num && document.activeElement !== num) num.value = value;
    if (out) out.textContent = value;
  };
  els.areaControls.querySelectorAll("input[data-area]").forEach((input) => {
    input.addEventListener("input", () => {
      const area = state.areas.find((a) => a.name === input.dataset.area);
      area[input.dataset.key] = Number(input.value);
      syncScore(input.id, input.value);
      save(); render();
    });
  });
  els.areaControls.querySelectorAll("input[data-area-num]").forEach((input) => {
    input.addEventListener("change", () => {
      const area = state.areas.find((a) => a.name === input.dataset.areaNum);
      const parsed = parseScoreInput(input.value, area[input.dataset.key]);
      area[input.dataset.key] = parsed.value;
      input.value = parsed.value;
      els.clampNote.textContent = parsed.note
        ? `${area.name}: ${parsed.note}` : "";
      syncScore(input.id.replace(/-num$/, ""), parsed.value);
      save(); render();
    });
  });
  els.benefitControls.querySelectorAll("input[data-benefit]").forEach((input) => {
    input.addEventListener("input", () => {
      state.benefits[input.dataset.benefit] = Number(input.value);
      syncScore(input.id, input.value);
      save(); render();
    });
  });
  els.benefitControls.querySelectorAll("input[data-benefit-num]").forEach((input) => {
    input.addEventListener("change", () => {
      const key = input.dataset.benefitNum;
      const parsed = parseScoreInput(input.value, state.benefits[key]);
      state.benefits[key] = parsed.value;
      input.value = parsed.value;
      els.clampNote.textContent = parsed.note || "";
      syncScore(input.id.replace(/-num$/, ""), parsed.value);
      save(); render();
    });
  });
}

function renderWave() {
  const plan = wavePlan(state);
  els.waveTotal.textContent = `${plan.totalWeeks} weeks`;
  const max = Math.max(...plan.phases.map((p) => p.weeks));
  els.waveList.innerHTML = plan.phases.map((p) => `
    <li>
      <div class="wave-head"><span>${esc(p.phase)}</span><span class="wave-weeks">${p.weeks} wks</span></div>
      <div class="wave-bar" aria-hidden="true"><span style="width:${Math.round((p.weeks / max) * 100)}%"></span></div>
      <p>${esc(p.focus)}</p>
      <p><strong>Exit:</strong> ${esc(p.exit)}</p>
    </li>`).join("");
}

function renderRisks() {
  const risks = sortedRisks(state.risks);
  els.riskList.innerHTML = risks.length ? risks.map((r) => {
    const e = exposure(r.likelihood, r.impact);
    return `<div class="risk-row">
      <p>${esc(r.title)}</p>
      <span class="risk-meta">L ${e.likelihood} × I ${e.impact}</span>
      <span class="exposure exp-${e.band.toLowerCase()}">Exposure ${e.score} · ${e.band}</span>
      <button type="button" data-remove-risk="${esc(r.id)}" aria-label="Remove risk: ${esc(r.title)}">Remove</button>
    </div>`;
  }).join("") : `<p class="muted">No risks recorded. Add one below.</p>`;
  els.riskList.querySelectorAll("[data-remove-risk]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.risks = state.risks.filter((r) => r.id !== btn.dataset.removeRisk);
      save(); render();
      els.riskStatus.textContent = "Risk removed.";
    });
  });
}

function render() {
  document.documentElement.dataset.theme = state.theme;
  const dark = state.theme === "dark";
  els.themeToggle.setAttribute("aria-pressed", String(dark));
  els.themeToggle.textContent = dark ? "Light theme" : "Dark theme";

  const overall = overallReadiness(state);
  const band = riskBand(overall);
  els.overallScore.textContent = overall;
  els.overallBand.textContent = band.label;
  els.overallBand.className = `band-pill band-${band.level}`;

  const rec = recommendPath(state);
  els.recommendedPath.textContent = rec.path;
  els.rationale.innerHTML = rec.rationale.map((r) => `<li>${esc(r)}</li>`).join("");
  els.historyNeed.value = state.programme.historyNeed;
  els.processChange.value = state.programme.processChange;
  els.timeline.value = state.programme.timeline;

  els.heatmap.innerHTML = state.areas.map((area) => {
    const score = areaReadiness(area);
    const b = riskBand(score);
    const weak = weakestDimension(area);
    return `<article class="tile tile-${b.level}">
      <h3>${esc(area.name)}</h3>
      <p class="tile-score">${score}</p>
      <p><strong>${b.label}</strong></p>
      <p class="tile-meta">Weakest: ${esc(weak.label)} (${weak.raw}/100)</p>
    </article>`;
  }).join("");

  document.querySelectorAll("[data-area-score]").forEach((node) => {
    const area = state.areas.find((a) => a.name === node.dataset.areaScore);
    const score = areaReadiness(area);
    node.textContent = `${score} · ${riskBand(score).label}`;
  });

  els.benefitScore.textContent = benefitScore(state.benefits);
  document.dispatchEvent(new CustomEvent("cockpit:state", { detail: state }));
  renderWave();
  renderRisks();
  els.summaryPreview.textContent = boardSummary(state);
}

els.themeToggle.addEventListener("click", () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  save(); render();
});
els.resetBtn.addEventListener("click", () => {
  const theme = state.theme;
  state = defaultState();
  state.theme = theme;
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  save(); buildControls(); render();
  els.actionStatus.textContent = "Sample data reset to the fictional starting position.";
  els.riskStatus.textContent = "";
});
for (const [el, key] of [[els.historyNeed, "historyNeed"], [els.processChange, "processChange"], [els.timeline, "timeline"]]) {
  el.addEventListener("change", () => { state.programme[key] = el.value; save(); render(); });
}
els.waveBtn.addEventListener("click", () => {
  renderWave();
  const plan = wavePlan(state);
  els.actionStatus.textContent = `Wave plan generated: ${plan.totalWeeks} weeks across ${plan.phases.length} waves.`;
});
els.csvBtn.addEventListener("click", () => {
  const blob = new Blob([heatmapCsv(state)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "s4cockpit-heatmap.csv";
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
  els.actionStatus.textContent = "Heatmap CSV downloaded.";
});
els.copyBtn.addEventListener("click", async () => {
  const text = boardSummary(state);
  try {
    await navigator.clipboard.writeText(text);
    els.actionStatus.textContent = "Board summary copied to clipboard.";
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", "");
    ta.style.position = "absolute"; ta.style.left = "-9999px";
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    ta.remove();
    els.actionStatus.textContent = ok
      ? "Board summary copied to clipboard."
      : "Copy was blocked by the browser. Select the preview below and copy it manually.";
  }
});

function setError(id, message) { $(id).textContent = message || ""; }
els.riskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const result = validateRisk(
    { title: els.riskTitle.value, likelihood: els.riskLikelihood.value, impact: els.riskImpact.value },
    state.risks,
  );
  setError("riskTitleError", result.errors.title);
  setError("riskLikelihoodError", result.errors.likelihood);
  setError("riskImpactError", result.errors.impact);
  els.riskTitle.setAttribute("aria-invalid", String(Boolean(result.errors.title)));
  if (!result.ok) {
    els.riskStatus.textContent = "Please fix the highlighted fields.";
    if (result.errors.title) els.riskTitle.focus();
    return;
  }
  state.risks.push({ id: `r${Date.now()}`, ...result.value });
  save(); render();
  els.riskTitle.value = "";
  els.riskStatus.textContent = `Risk added with exposure ${exposure(result.value.likelihood, result.value.impact).score}.`;
  els.riskTitle.focus();
});
els.riskTitle.addEventListener("input", () => {
  setError("riskTitleError", "");
  els.riskTitle.removeAttribute("aria-invalid");
});

buildControls();
render();
