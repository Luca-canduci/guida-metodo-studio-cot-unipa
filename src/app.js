/**
 * Entry-point applicativo della Guida al Metodo di Studio COT UniPa.
 * Gestisce routing ad hash, preferenze di accessibilità persistenti,
 * ricerca istantanea (Ctrl+K) e popover contestuale del glossario.
 */

import { storageAdapter } from "./services/storageAdapter.js?v=4";
import { escapeHtml, loadAppData, runGlobalSearch } from "./utils/dataService.js?v=4";
import {
  bindGuideInteractions,
  renderChapterReader,
  renderGlossaryView,
  renderGuideHome,
  renderResourcesView,
} from "./views/guideView.js?v=4";
import { bindDashboardInteractions, renderDashboardView } from "./views/dashboardView.js?v=4";
import {
  bindCheckupInteractions,
  bindTrainerInteractions,
  prepareTrainerSession,
  renderCheckupView,
  renderTrainerModuleView,
} from "./views/trainerView.js?v=4";
import {
  bindToolsInteractions,
  cleanupToolsTimers,
  renderToolsView,
  syncToolsRoute,
} from "./views/toolsView.js?v=4";

let appData = null;
let lastPopoverTrigger = null;
let lastSearchTrigger = null;

function applyPreferencesToDocument(prefs) {
  const root = document.documentElement;
  root.setAttribute("data-font-size", prefs.fontSize || "normal");
  root.setAttribute("data-theme", prefs.darkMode ? "dark" : "light");
  root.setAttribute("data-dsa", prefs.highReadabilityDsa ? "true" : "false");

  document.querySelectorAll("[data-pref-font]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.getAttribute("data-pref-font") === prefs.fontSize));
  });
  const dsaBtn = document.querySelector("#pref-dsa-toggle");
  if (dsaBtn) dsaBtn.setAttribute("aria-pressed", String(Boolean(prefs.highReadabilityDsa)));
  const darkBtn = document.querySelector("#pref-dark-toggle");
  if (darkBtn) darkBtn.setAttribute("aria-pressed", String(Boolean(prefs.darkMode)));
}

function parseRoute() {
  const raw = window.location.hash || "#/guida";
  const [pathPart, queryPart] = raw.replace(/^#/, "").split("?");
  const segments = pathPart.split("/").filter(Boolean);
  const params = new URLSearchParams(queryPart || "");
  return { segments, params };
}

function updateActiveNavLink(segments) {
  const first = segments[0] || "guida";
  const second = segments[1] || "";

  document.querySelectorAll("[data-nav-key]").forEach((el) => {
    const key = el.getAttribute("data-nav-key");
    let active = false;
    if (first === "guida" && second === "glossario" && key === "glossario") active = true;
    else if (first === "guida" && second === "risorse" && key === "risorse") active = true;
    else if (first === "guida" && second !== "glossario" && second !== "risorse" && key === "guida")
      active = true;
    else if (first === "dashboard" && key === "dashboard") active = true;
    else if (first === "palestra" && key === "palestra") active = true;
    else if (first === "strumenti" && key === "strumenti") active = true;
    el.classList.toggle("is-active", active);
    if (active) el.setAttribute("aria-current", "page");
    else el.removeAttribute("aria-current");
  });
}

function closeGlossaryPopover() {
  const pop = document.querySelector("#glossary-popover");
  if (!pop || pop.hidden) return;
  pop.hidden = true;
  if (lastPopoverTrigger && document.contains(lastPopoverTrigger)) {
    lastPopoverTrigger.focus();
  }
  lastPopoverTrigger = null;
}

function openGlossaryPopover(termId, triggerEl) {
  if (!appData) return;
  const term = appData.termById.get(termId);
  const pop = document.querySelector("#glossary-popover");
  if (!term || !pop) return;

  lastPopoverTrigger = triggerEl;
  const sec = appData.sectionById.get(term.sectionId);
  pop.querySelector("#popover-term-title").textContent = term.term;
  pop.querySelector("#popover-term-body").textContent = term.shortDef;
  const secLink = pop.querySelector("#popover-term-section");
  secLink.href = `#/guida/sezione/${term.sectionId}`;
  secLink.textContent = `Approfondisci (§ ${sec?.code || ""})`;
  pop.querySelector("#popover-term-glossary").href = `#/guida/glossario?term=${encodeURIComponent(
    term.termId
  )}`;

  pop.hidden = false;
  const rect = triggerEl.getBoundingClientRect();
  const top = Math.min(window.innerHeight - 210, Math.max(76, rect.bottom + 8));
  const left = Math.min(window.innerWidth - 376, Math.max(14, rect.left));
  pop.style.top = `${top}px`;
  pop.style.left = `${left}px`;
  pop.querySelector("#popover-close-btn")?.focus();
}

function openSearchModal() {
  const backdrop = document.querySelector("#search-modal-backdrop");
  const input = document.querySelector("#global-search-input");
  if (!backdrop || !input) return;
  lastSearchTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  backdrop.hidden = false;
  input.focus();
  input.select();
}

function closeSearchModal() {
  const backdrop = document.querySelector("#search-modal-backdrop");
  if (!backdrop || backdrop.hidden) return;
  backdrop.hidden = true;
  if (lastSearchTrigger && document.contains(lastSearchTrigger)) {
    lastSearchTrigger.focus();
  }
  lastSearchTrigger = null;
}

function renderSearchResults(query) {
  const box = document.querySelector("#global-search-results");
  if (!box || !appData) return;
  if (query.trim().length < 2) {
    box.innerHTML = `<p class="muted" style="padding:8px 4px; margin:0;">Digita almeno 2 caratteri (es. <em>Cornell, Mappa, P-E-C, Orale, Pomodoro, Ebbinghaus</em>).</p>`;
    return;
  }
  const matches = runGlobalSearch(appData.searchItems, query);
  if (!matches.length) {
    box.innerHTML = `<p class="muted" style="padding:8px 4px; margin:0;">Nessun risultato trovato per "<strong>${escapeHtml(
      query
    )}</strong>".</p>`;
    return;
  }
  box.innerHTML = matches
    .map(
      (m) => `
      <button type="button" class="search-result-item" data-search-route="${escapeHtml(m.route)}">
        <span class="search-result-meta">${escapeHtml(m.kind)} · ${escapeHtml(m.meta)}</span>
        <strong>${escapeHtml(m.title)}</strong>
        <span class="search-result-snippet">${escapeHtml(m.snippet)}</span>
      </button>`
    )
    .join("");

  box.querySelectorAll("[data-search-route]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-search-route");
      closeSearchModal();
      window.location.hash = target;
    });
  });
}

function renderCurrentRoute({ isInPlaceUpdate = false, submittedCheckupProfile = null } = {}) {
  if (!appData) return;
  closeGlossaryPopover();

  const main = document.querySelector("#main-content");
  const state = storageAdapter.getState();
  const { segments, params } = parseRoute();
  updateActiveNavLink(segments);

  const rootSeg = segments[0] || "guida";
  const subSeg = segments[1] || "";

  if (rootSeg !== "strumenti") {
    cleanupToolsTimers();
  }

  let html = "";
  let scrollTargetId = null;

  if (rootSeg === "guida") {
    if (!subSeg || subSeg === "home") {
      html = renderGuideHome(appData, state);
    } else if (subSeg === "glossario") {
      const termParam = params.get("term");
      html = renderGlossaryView(appData, termParam);
      if (termParam) scrollTargetId = `glossary-${termParam}`;
    } else if (subSeg === "risorse") {
      html = renderResourcesView(appData);
    } else if (subSeg.startsWith("modulo-")) {
      const modId = Number(subSeg.replace("modulo-", ""));
      html = renderChapterReader(appData, state, Number.isNaN(modId) ? 0 : modId, null);
    } else if (subSeg === "sezione" && segments[2]) {
      const entry = appData.sectionById.get(segments[2]);
      if (entry) {
        storageAdapter.setLastVisitedSection(entry.sectionId);
        html = renderChapterReader(appData, state, entry.moduleId, entry.sectionId);
        scrollTargetId = `sec-${entry.sectionId}`;
      } else {
        html = renderGuideHome(appData, state);
      }
    } else {
      html = renderGuideHome(appData, state);
    }

    main.innerHTML = html;
    bindGuideInteractions({
      container: main,
      storage: storageAdapter,
      onOpenGlossaryPopover: openGlossaryPopover,
      onNavigate: (hash) => {
        window.location.hash = hash;
      },
    });
  } else if (rootSeg === "dashboard") {
    main.innerHTML = renderDashboardView(appData, state);
    bindDashboardInteractions({
      container: main,
      storage: storageAdapter,
      onRerender: () => renderCurrentRoute({ isInPlaceUpdate: true }),
    });
  } else if (rootSeg === "palestra") {
    if (subSeg === "checkup") {
      main.innerHTML = renderCheckupView(appData, state, submittedCheckupProfile);
      bindCheckupInteractions({
        container: main,
        data: appData,
        storage: storageAdapter,
        onSubmitted: (profileId) => {
          renderCurrentRoute({ isInPlaceUpdate: false, submittedCheckupProfile: profileId });
        },
      });
    } else {
      const modNum = Number((subSeg || "modulo-1").replace("modulo-", "")) || 1;
      if (!isInPlaceUpdate) {
        prepareTrainerSession({ data: appData, state, moduleId: modNum, queryParams: params });
      }
      main.innerHTML = renderTrainerModuleView(appData, storageAdapter.getState());
      bindTrainerInteractions({
        container: main,
        data: appData,
        storage: storageAdapter,
        onRerender: () => renderCurrentRoute({ isInPlaceUpdate: true }),
      });
    }
  } else if (rootSeg === "strumenti") {
    if (!isInPlaceUpdate) {
      syncToolsRoute(subSeg || "focus", params);
    }
    main.innerHTML = renderToolsView(appData, storageAdapter.getState());
    bindToolsInteractions({
      container: main,
      storage: storageAdapter,
      onRerender: () => renderCurrentRoute({ isInPlaceUpdate: true }),
    });
  } else {
    main.innerHTML = renderGuideHome(appData, state);
    bindGuideInteractions({
      container: main,
      storage: storageAdapter,
      onOpenGlossaryPopover: openGlossaryPopover,
      onNavigate: (hash) => {
        window.location.hash = hash;
      },
    });
  }

  if (scrollTargetId) {
    requestAnimationFrame(() => {
      const target = document.getElementById(scrollTargetId);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      }
    });
  } else if (!isInPlaceUpdate) {
    window.scrollTo({ top: 0, behavior: "auto" });
  }
}

function setupShellListeners() {
  // Pannello Accessibilità
  const a11yToggle = document.querySelector("#toggle-a11y-bar");
  const a11yBar = document.querySelector("#a11y-bar");
  if (a11yToggle && a11yBar) {
    a11yToggle.addEventListener("click", () => {
      const isHidden = a11yBar.hidden;
      a11yBar.hidden = !isHidden;
      a11yToggle.setAttribute("aria-expanded", String(isHidden));
    });
  }

  document.querySelectorAll("[data-pref-font]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const size = btn.getAttribute("data-pref-font");
      const next = storageAdapter.updatePreferences({ fontSize: size });
      applyPreferencesToDocument(next);
    });
  });

  document.querySelector("#pref-dsa-toggle")?.addEventListener("click", () => {
    const cur = storageAdapter.getState().preferences.highReadabilityDsa;
    const next = storageAdapter.updatePreferences({ highReadabilityDsa: !cur });
    applyPreferencesToDocument(next);
  });

  document.querySelector("#pref-dark-toggle")?.addEventListener("click", () => {
    const cur = storageAdapter.getState().preferences.darkMode;
    const next = storageAdapter.updatePreferences({ darkMode: !cur });
    applyPreferencesToDocument(next);
  });

  // Ricerca istantanea
  document.querySelector("#open-search-btn")?.addEventListener("click", openSearchModal);
  document.querySelector("#close-search-btn")?.addEventListener("click", closeSearchModal);
  document.querySelector("#search-modal-backdrop")?.addEventListener("click", (e) => {
    if (e.target.id === "search-modal-backdrop") closeSearchModal();
  });
  document.querySelector("#global-search-input")?.addEventListener("input", (e) => {
    renderSearchResults(e.target.value);
  });

  // Popover glossario
  document.querySelector("#popover-close-btn")?.addEventListener("click", closeGlossaryPopover);
  document.addEventListener("click", (e) => {
    const pop = document.querySelector("#glossary-popover");
    if (!pop || pop.hidden) return;
    if (!pop.contains(e.target) && !e.target.closest("[data-glossary-term]")) {
      closeGlossaryPopover();
    }
  });

  // Scorciatoie tastiera (Ctrl+K e Escape)
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openSearchModal();
    } else if (e.key === "Escape") {
      closeSearchModal();
      closeGlossaryPopover();
    }
  });

  window.addEventListener("hashchange", () => renderCurrentRoute());
}

async function init() {
  applyPreferencesToDocument(storageAdapter.getState().preferences);
  setupShellListeners();

  try {
    appData = await loadAppData();
    renderSearchResults("");
    renderCurrentRoute();
  } catch (err) {
    const main = document.querySelector("#main-content");
    if (main) {
      main.innerHTML = `
        <div class="milestone-teaser" role="alert">
          <h1 class="section-heading">Impossibile caricare i contenuti didattici</h1>
          <p>${escapeHtml(err.message)}</p>
          <p class="muted">Assicurati di aprire l'applicazione tramite un server web locale (es. <code>python -m http.server</code>) e non direttamente via <code>file://</code>.</p>
        </div>`;
    }
  }
}

init();
