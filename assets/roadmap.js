// Transformation roadmap: an orbitable 3D ring of the five wave stations.
// Procedural DOM/CSS only (no CDN, library or assets), so it runs under the
// live CSP (script-src 'self'). Every action is also a real button, the
// station list below the stage is the text equivalent, and reduced-motion
// (or save-data) turns off auto-tour and transitions.
import {
  ROADMAP_STATIONS, normalizeOrbit, clampZoom, stationPosition,
  wavePlan, sanitiseState, defaultState,
} from "./logic.js";

const $ = (id) => document.getElementById(id);
const section = $("roadmap");
if (section) initRoadmap();

function initRoadmap() {
  const stage = $("roadmapStage");
  const ring = $("roadmapRing");
  const controls = $("roadmapControls");
  const modeNote = $("roadmapMode");
  const title = $("stationTitle");
  const meta = $("stationMeta");
  const body = $("stationBody");
  const exit = $("stationExit");
  const progress = $("tourProgress");
  const orbitOut = $("orbitOut");
  const zoomOut = $("zoomOut");
  const playBtn = $("tourPlay");

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const still = reduced || saveData;
  if (still) {
    section.classList.add("roadmap-still");
    modeNote.textContent = reduced
      ? "Reduced-motion mode: no auto-tour or animation. Use the station buttons, Previous and Next, or arrow keys on the stage."
      : "Save-data mode: no auto-tour. Use the station buttons, Previous and Next, or arrow keys on the stage.";
    playBtn.hidden = true;
  } else {
    modeNote.textContent = "Drag the stage to orbit, use the zoom controls, tap a station hotspot, or press Play for a guided tour. The station list below is the same content in text.";
  }

  let orbit = 0;
  let zoom = 1;
  let active = 0;
  let timer = 0;
  let plan = currentPlan();

  function currentPlan() {
    try {
      const raw = localStorage.getItem("s4cockpit:v1");
      return wavePlan(raw ? sanitiseState(JSON.parse(raw)) : defaultState());
    } catch { return wavePlan(defaultState()); }
  }

  const hotspots = ROADMAP_STATIONS.map((station, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "hotspot";
    btn.dataset.station = String(i);
    btn.setAttribute("aria-label", `Station ${i + 1}: ${station.phase}`);
    const num = document.createElement("span");
    num.className = "hotspot-num";
    num.textContent = String(i);
    const label = document.createElement("span");
    label.textContent = station.short;
    btn.append(num, label);
    btn.addEventListener("click", () => select(i, true));
    ring.appendChild(btn);
    return btn;
  });

  function render() {
    ring.style.transform = `scale(${zoom})`;
    hotspots.forEach((btn, i) => {
      const pos = stationPosition(i, hotspots.length, orbit);
      btn.style.left = `${pos.x}%`;
      btn.style.top = `${pos.y}%`;
      btn.style.zIndex = String(pos.z);
      btn.style.transform = `translate(-50%, -50%) scale(${pos.scale})`;
      btn.classList.toggle("is-active", i === active);
      btn.classList.toggle("is-back", !pos.front);
      btn.setAttribute("aria-pressed", String(i === active));
    });
    const phase = plan.phases[active];
    title.textContent = phase.phase;
    meta.textContent = `Station ${active + 1} of ${plan.phases.length} · ${phase.weeks} weeks · indicative total ${plan.totalWeeks} weeks`;
    body.textContent = phase.focus;
    exit.textContent = `Exit gate: ${phase.exit}`;
    progress.textContent = `Tour step ${active + 1} of ${plan.phases.length}: ${ROADMAP_STATIONS[active].short}`;
    orbitOut.textContent = `${normalizeOrbit(orbit)}°`;
    zoomOut.textContent = `${Math.round(zoom * 100)}%`;
  }

  function select(i, focusDetail) {
    active = ((i % hotspots.length) + hotspots.length) % hotspots.length;
    render();
    if (focusDetail) title.focus({ preventScroll: true });
  }
  function stopTour() {
    if (timer) { clearInterval(timer); timer = 0; playBtn.textContent = "Play tour"; playBtn.setAttribute("aria-pressed", "false"); }
  }

  $("tourPrev").addEventListener("click", () => { stopTour(); select(active - 1, false); });
  $("tourNext").addEventListener("click", () => { stopTour(); select(active + 1, false); });
  playBtn.addEventListener("click", () => {
    if (timer) { stopTour(); return; }
    playBtn.textContent = "Pause tour";
    playBtn.setAttribute("aria-pressed", "true");
    timer = setInterval(() => select(active + 1, false), 2600);
  });
  $("orbitLeft").addEventListener("click", () => { orbit = normalizeOrbit(orbit - 24); render(); });
  $("orbitRight").addEventListener("click", () => { orbit = normalizeOrbit(orbit + 24); render(); });
  $("zoomIn").addEventListener("click", () => { zoom = clampZoom(zoom + 0.1); render(); });
  $("zoomOutBtn").addEventListener("click", () => { zoom = clampZoom(zoom - 0.1); render(); });
  $("roadmapReset").addEventListener("click", () => { stopTour(); orbit = 0; zoom = 1; select(0, false); });

  // Drag to orbit (pointer), arrow keys when the stage has focus.
  let dragX = null;
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".hotspot")) return;
    dragX = e.clientX;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener("pointermove", (e) => {
    if (dragX === null) return;
    orbit = normalizeOrbit(orbit + (e.clientX - dragX) * 0.5);
    dragX = e.clientX;
    render();
  });
  const endDrag = () => { dragX = null; };
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);
  stage.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { orbit = normalizeOrbit(orbit - 12); render(); e.preventDefault(); }
    if (e.key === "ArrowRight") { orbit = normalizeOrbit(orbit + 12); render(); e.preventDefault(); }
    if (e.key === "+" || e.key === "=") { zoom = clampZoom(zoom + 0.1); render(); e.preventDefault(); }
    if (e.key === "-") { zoom = clampZoom(zoom - 0.1); render(); e.preventDefault(); }
  });

  // Stay in sync when cockpit sliders change the wave plan.
  document.addEventListener("cockpit:state", (e) => {
    if (e.detail) plan = wavePlan(e.detail);
    render();
  });

  // Reveal interactive controls only now that JS can drive them. Without
  // JS the static station list below remains and nothing is dead.
  stage.hidden = false;
  controls.hidden = false;
  section.dataset.ready = "true";
  render();
}
