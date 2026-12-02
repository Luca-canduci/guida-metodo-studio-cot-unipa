/**
 * Dashboard Studente in 5 Blocchi + 3 Stati Limite (Milestone 3A).
 * Alimentata dai selettori puri di `dashboardSelectors.js`.
 * Ogni azione primaria opera su UN SOLO modulo alla volta (approfondimento verticale).
 */

import { escapeHtml } from "../utils/dataService.js?v=4";
import { selectDashboardViewModel } from "../utils/dashboardSelectors.js?v=4";
import { getLocalTodayISO } from "../utils/sm2.js?v=4";

function renderForecastSvg(forecast7Days) {
  const maxVal = Math.max(4, ...forecast7Days.map((d) => d.count));
  const chartW = 560;
  const chartH = 165;
  const barW = 46;
  const gap = 24;
  const startX = 38;
  const baseLineY = 128;
  const maxBarH = 88;

  const barsSvg = forecast7Days
    .map((day, idx) => {
      const x = startX + idx * (barW + gap);
      const h = day.count > 0 ? Math.max(10, Math.round((day.count / maxVal) * maxBarH)) : 4;
      const y = baseLineY - h;
      const fill =
        idx === 0 && day.count > 0
          ? "var(--phase-3)"
          : day.count > 0
          ? "var(--cot-navy)"
          : "var(--svg-grid)";

      return `
        <g>
          <rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="6" fill="${fill}" />
          <text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--svg-ink)">${
        day.count
      }</text>
          <text x="${x + barW / 2}" y="${baseLineY + 18}" text-anchor="middle" font-size="11" font-weight="${
        idx === 0 ? "800" : "600"
      }" fill="${idx === 0 ? "var(--cot-navy)" : "var(--svg-muted)"}">${escapeHtml(day.label)}</text>
        </g>`;
    })
    .join("");

  return `
    <figure class="diagram-figure" style="margin:0;">
      <svg viewBox="0 0 ${chartW} ${chartH}" role="img" aria-labelledby="svg-forecast-title">
        <title id="svg-forecast-title">Ripassi previsti nei prossimi 7 giorni</title>
        <line x1="24" y1="${baseLineY}" x2="${chartW - 24}" y2="${baseLineY}" stroke="var(--svg-grid)" stroke-width="2" />
        ${barsSvg}
      </svg>
      <figcaption class="diagram-caption">Pochi concetti mirati ogni giorno invece di lunghe maratone prima dell'esame.</figcaption>
    </figure>
  `;
}

function renderBoundaryBanner(vm) {
  if (vm.boundaryState === "first_access") {
    return `
      <div class="callout-box callout-reflection" role="status">
        <h2 class="callout-title">Benvenuto nel tuo spazio di allenamento</h2>
        <p style="margin:0;">Qui non ci sono voti né classifiche: puoi fare il breve <strong>Check-up "Come studi ora?"</strong> oppure partire subito dal <strong>Capitolo 1</strong>.</p>
      </div>`;
  }
  if (vm.boundaryState === "all_caught_up") {
    return `
      <div class="callout-box callout-example" role="status">
        <h2 class="callout-title">Hai completato tutti i ripassi di oggi!</h2>
        <p style="margin:0;">Ottimo ritmo. Il prossimo ripasso è previsto <strong>${escapeHtml(
          vm.nextReviewLabel
        )}</strong>. Se vuoi continuare con calma, puoi esplorare i concetti del capitolo successivo o provare una traccia Feynman.</p>
      </div>`;
  }
  if (vm.boundaryState === "catch_up_backlog") {
    return `
      <div class="callout-box callout-tip" role="status">
        <h2 class="callout-title">Bentornato/a! Ripartiamo con calma</h2>
        <p style="margin:0;">Hai diverse carte in attesa, ma non serve farle tutte in una volta: cominciamo da un blocco leggero di <strong>${
          vm.sessionLimit
        } carte</strong> sul <strong>Capitolo ${vm.nextMove.moduleId}</strong>.</p>
      </div>`;
  }
  return "";
}

function renderOnboardingStrip(data, state) {
  const onboarding = state.onboarding || {};
  if (!onboarding.completedCheckup) {
    return `
      <div class="dash-onboarding-bar">
        <div>
          <strong>Come studi ora? – Piccolo check-up iniziale</strong>
          <div class="muted" style="font-size:0.86rem;">7 rapide domande per capire il tuo punto di partenza e da quale capitolo iniziare.</div>
        </div>
        <a href="#/palestra/checkup" class="btn btn-secondary btn-sm">Fai il check-up (2 min)</a>
      </div>`;
  }

  const profile = (data.autovalutazione?.profiles || []).find(
    (p) => p.id === onboarding.dominantProfile
  );
  if (!profile) return "";

  return `
    <div class="dash-onboarding-bar is-done">
      <div>
        <span class="phase-chip" style="margin-bottom:4px;">Il tuo check-up · ${escapeHtml(profile.badge)}</span>
        <div><strong>Profilo attuale: ${escapeHtml(profile.name)}</strong></div>
        <div class="muted" style="font-size:0.84rem;">${escapeHtml(profile.growthMindsetTip)}</div>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <a href="#/guida/sezione/${escapeHtml(profile.recommendedSectionId)}" class="btn btn-secondary btn-sm">Apri § consigliato</a>
        <a href="#/palestra/checkup" class="btn btn-secondary btn-sm">Rifai Check-up</a>
      </div>
    </div>`;
}

export function renderDashboardView(data, state) {
  const todayISO = getLocalTodayISO();
  const vm = selectDashboardViewModel(data, state, todayISO);
  const { nextMove, moduleCards, forecast7Days, rhythm, toughConceptsByModule } = vm;

  const moduleCardsHtml = moduleCards
    .map((m) => {
      const total = Math.max(1, m.counts.total);
      const pctM = (m.counts.mastered / total) * 100;
      const pctR = (m.counts.review / total) * 100;
      const pctL = (m.counts.learning / total) * 100;
      const pctN = Math.max(0, 100 - pctM - pctR - pctL);

      return `
        <article class="mastery-card" style="--phase-accent:${escapeHtml(m.accentHex)};">
          <div class="mastery-head">
            <div>
              <span class="muted" style="font-size:0.76rem; font-weight:700; text-transform:uppercase;">Capitolo ${
                m.moduleId
              }</span>
              <h3>${escapeHtml(m.shortTitle)}</h3>
            </div>
            <span class="status-pill status-${m.statusTone}">${escapeHtml(m.statusBadge)}</span>
          </div>

          <div class="mastery-bar-wrap">
            <div class="mastery-bar-top">
              <span>Quanto lo padroneggi</span>
              <strong>${m.masteryPct}%</strong>
            </div>
            <div class="srs-segmented-bar" role="img" aria-label="Capitolo ${m.moduleId}: ${
        m.counts.mastered
      } padroneggiate, ${m.counts.review} in ripasso, ${m.counts.learning} in apprendimento, ${
        m.counts.new
      } nuove">
              ${pctM > 0 ? `<span class="seg-mastered" style="width:${pctM.toFixed(1)}%"></span>` : ""}
              ${pctR > 0 ? `<span class="seg-review" style="width:${pctR.toFixed(1)}%"></span>` : ""}
              ${pctL > 0 ? `<span class="seg-learning" style="width:${pctL.toFixed(1)}%"></span>` : ""}
              ${pctN > 0 ? `<span class="seg-new" style="width:${pctN.toFixed(1)}%"></span>` : ""}
            </div>
            <div class="srs-legend-mini">
              <span><i class="dot-mastered"></i>${m.counts.mastered} padroneggiate</span>
              <span><i class="dot-review"></i>${m.counts.review} in ripasso</span>
              <span><i class="dot-learning"></i>${m.counts.learning} in corso</span>
              <span><i class="dot-new"></i>${m.counts.new} nuove</span>
            </div>
          </div>

          <p class="mastery-summary">
            <strong>${m.dueToday}</strong> da ripassare oggi · Prossimo ripasso: <strong>${escapeHtml(
        m.nextDueLabel
      )}</strong> · Feynman ${m.feynmanDoneCount}/${m.feynmanTotal}
          </p>

          <div class="mastery-actions">
            <a href="#/palestra/modulo-${m.moduleId}" class="btn btn-primary btn-sm">${escapeHtml(
        m.primaryActionLabel
      )}</a>
            <a href="#/guida/modulo-${m.moduleId}" class="btn btn-secondary btn-sm" aria-label="Apri Capitolo ${
        m.moduleId
      } nella Guida">
              Cap. ${m.moduleId}
            </a>
          </div>
        </article>`;
    })
    .join("");

  // Blocco 4 condizionale: Concetti da rivedere con calma
  const toughBlockHtml =
    toughConceptsByModule.length > 0
      ? `
      <section class="tough-panel" aria-labelledby="tough-heading">
        <div class="tough-panel-head">
          <div>
            <h2 id="tough-heading" class="section-heading">Concetti da rivedere con calma</h2>
            <p class="muted" style="margin:4px 0 0;">Argomenti che ti hanno tratto in inganno o hanno richiesto più tentativi: rileggili un attimo e fissali bene.</p>
          </div>
        </div>
        <div class="tough-groups">
          ${toughConceptsByModule
            .map(
              (group) => `
            <div class="tough-group-card">
              <div class="tough-group-head">
                <strong>Capitolo ${group.moduleId} · ${escapeHtml(group.moduleTitle)} (${group.items.length})</strong>
                <a href="#/palestra/modulo-${group.moduleId}?mode=tough" class="btn btn-primary btn-sm">Ripassa solo questi (${group.items.length})</a>
              </div>
              <ul class="tough-item-list">
                ${group.items
                  .map(
                    (it) => `
                  <li class="tough-item-row">
                    <div>
                      <strong>${escapeHtml(it.topic)}</strong>
                      <span class="tough-reason">${escapeHtml(it.reasonLabel)}</span>
                      <div class="muted" style="font-size:0.84rem;">${escapeHtml(it.front)}</div>
                    </div>
                    <a href="#/guida/sezione/${escapeHtml(it.sectionId)}" class="btn btn-secondary btn-sm">Rileggi § ${escapeHtml(
                      it.sectionCode
                    )}</a>
                  </li>`
                  )
                  .join("")}
              </ul>
            </div>`
            )
            .join("")}
        </div>
      </section>`
      : "";

  return `
    <section aria-labelledby="dash-page-title">
      <div class="dash-page-header">
        <div>
          <h1 id="dash-page-title" class="section-heading">La tua Dashboard di Studio</h1>
          <p class="section-lead" style="margin-bottom:0;">Organizza i ripassi capitolo per capitolo, metti alla prova ciò che ricordi e chiarisci i dubbi più difficili.</p>
        </div>
        <a href="#/guida" class="btn btn-secondary btn-sm">← Torna alla Guida</a>
      </div>

      ${renderOnboardingStrip(data, state)}
      ${renderBoundaryBanner(vm)}

      <!-- Blocco 1: Hero Card Da dove partire oggi -->
      <section class="dash-hero-card" aria-labelledby="next-move-title">
        <div class="dash-hero-body">
          <span class="hero-badge">Da dove partire oggi · Capitolo ${nextMove.moduleId}</span>
          <h2 id="next-move-title">${escapeHtml(nextMove.headline)}</h2>
          <p>${escapeHtml(nextMove.subline)}</p>
          <div class="dash-hero-actions">
            <a href="${escapeHtml(nextMove.ctaHash)}" class="btn hero-cta-primary">${escapeHtml(
    nextMove.ctaLabel
  )}</a>
            <a href="#/guida/modulo-${nextMove.moduleId}" class="btn hero-cta-ghost">Apri il Capitolo ${
    nextMove.moduleId
  }</a>
            ${
              nextMove.kind === "resume"
                ? `<button type="button" id="dash-discard-session" class="btn hero-cta-ghost btn-sm">Annulla sessione in sospeso</button>`
                : ""
            }
          </div>
        </div>
      </section>

      <!-- Blocco 2: Griglia dei 4 Capitoli -->
      <section class="section-block" aria-labelledby="mastery-grid-heading">
        <h2 id="mastery-grid-heading" class="section-heading">I tuoi progressi per capitolo</h2>
        <div class="mastery-grid">${moduleCardsHtml}</div>
      </section>

      <!-- Blocco 3: Prossimi 7 Giorni + Ritmo di Studio -->
      <section class="section-block dash-analytics-grid" aria-labelledby="forecast-heading">
        <div>
          <h2 id="forecast-heading" class="section-heading">I tuoi prossimi 7 giorni</h2>
          ${renderForecastSvg(forecast7Days)}
        </div>
        <div class="rhythm-card">
          <h2 class="section-heading" style="font-size:1.15rem;">Il tuo ritmo settimanale</h2>
          <p class="rhythm-big">${rhythm.activeDaysLast7} <span>${
    rhythm.activeDaysLast7 === 1 ? "giorno attivo" : "giorni attivi"
  } su 7 questa settimana</span></p>
          <p class="muted" style="font-size:0.88rem; margin:0 0 12px;">
            Nessun contatore che si azzera se salti un giorno: conta riprendere con continuità nel tempo.
          </p>
          <div class="rhythm-metrics">
            <div>
              <strong>${rhythm.totalMastered}</strong>
              <span>Concetti consolidati</span>
            </div>
            <div>
              <strong>${rhythm.totalStarted}/${rhythm.totalCards}</strong>
              <span>Concetti già visti</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Blocco 4: Condizionale Concetti da rivedere -->
      ${toughBlockHtml}

      <!-- Blocco 5: Impostazioni e salvataggio progressi -->
      <section class="controls-bar-card" aria-labelledby="controls-heading">
        <h2 id="controls-heading" class="section-heading" style="font-size:1.1rem; margin-bottom:12px;">Impostazioni e salvataggio progressi</h2>
        <div class="controls-flex-row">
          <div class="control-group">
            <span class="a11y-label">Carte per sessione:</span>
            <div class="filter-pills" role="group" aria-label="Numero di carte per sessione">
              ${[10, 15, 20]
                .map(
                  (n) => `
                <button type="button" class="btn-pill" data-session-limit="${n}" aria-pressed="${
                    vm.sessionLimit === n ? "true" : "false"
                  }">${n} carte</button>`
                )
                .join("")}
            </div>
          </div>

          <div class="control-group">
            <button type="button" id="dash-export-json" class="btn btn-secondary btn-sm">Salva progressi su file</button>
            <label for="dash-import-file" class="btn btn-secondary btn-sm" style="cursor:pointer;">
              Ripristina da file
            </label>
            <input id="dash-import-file" type="file" accept="application/json,.json" class="sr-only" />
            <button type="button" id="dash-install-app" class="btn btn-secondary btn-sm">Installa su PC / Mobile</button>
            <button type="button" id="dash-open-a11y" class="btn btn-secondary btn-sm">Aspetto e leggibilità</button>
          </div>
        </div>
        <p id="dash-backup-feedback" class="muted" role="status" aria-live="polite" style="margin:10px 0 0; font-size:0.84rem;"></p>
      </section>
    </section>
  `;
}

export function bindDashboardInteractions({ container, storage, onRerender }) {
  container.querySelector("#dash-discard-session")?.addEventListener("click", () => {
    storage.clearActiveSession();
    onRerender();
  });

  container.querySelectorAll("[data-session-limit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const limit = Number(btn.getAttribute("data-session-limit"));
      storage.updatePreferences({ sessionCardLimit: limit });
      onRerender();
    });
  });

  container.querySelector("#dash-export-json")?.addEventListener("click", () => {
    const jsonText = storage.exportBackupJson();
    const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cot-unipa-studio-backup-${getLocalTodayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    const fb = container.querySelector("#dash-backup-feedback");
    if (fb) fb.textContent = "Backup JSON esportato sul tuo dispositivo.";
  });

  const fileInput = container.querySelector("#dash-import-file");
  fileInput?.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    const fb = container.querySelector("#dash-backup-feedback");
    if (!file) return;
    try {
      const text = await file.text();
      storage.importBackupJson(text);
      if (fb) fb.textContent = "Backup importato e validato correttamente!";
      onRerender();
    } catch (err) {
      if (fb) fb.textContent = `Errore importazione: ${err.message}`;
    } finally {
      fileInput.value = "";
    }
  });

  container.querySelector("#dash-install-app")?.addEventListener("click", () => {
    document.querySelector("#install-app-btn")?.click();
  });

  container.querySelector("#dash-open-a11y")?.addEventListener("click", () => {
    const toggle = document.querySelector("#toggle-a11y-bar");
    const bar = document.querySelector("#a11y-bar");
    if (toggle && bar && bar.hidden) {
      toggle.click();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}
