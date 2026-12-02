/**
 * Palestra Didattica per Singolo Modulo & Check-up Iniziale (Milestone 3A).
 * - Check-up Iniziale "Come studi ora?" (Cap. 1.1)
 * - Flashcard SM-2 con Calibrazione della Sicurezza e recupero concetti ostici
 * - Quiz Ragionati per Capitolo con Calibrazione della Sicurezza
 * - Metodo Feynman Guidato ("Spiegalo con parole tue") con Checklist COT
 */

import { bindTablistKeyboard, escapeHtml } from "../utils/dataService.js?v=4";
import { buildModuleStudyQueue } from "../utils/dashboardSelectors.js?v=4";
import {
  applySm2Review,
  CONFIDENCE_OPTIONS,
  formatIntervalLabel,
  getLocalTodayISO,
  previewIntervalDays,
  RATING_OPTIONS,
} from "../utils/sm2.js?v=4";

const trainerState = {
  moduleId: 1,
  tab: "flashcards", // 'flashcards' | 'quiz' | 'feynman'
  queueMode: "recommended", // 'recommended' | 'tough' | 'all'
  queueIds: [],
  currentIndex: 0,
  showHint: false,
  selectedConfidence: null, // 'guess' | 'unsure' | 'sure'
  revealedBack: false,
  lastFeedback: null,
  sessionStats: { reviewed: 0, illusions: 0, fragile: 0, resolvedTough: 0 },
  sessionDone: false,

  // Quiz session UI state
  quizIdx: 0,
  quizSelectedOption: null,
  quizConfidence: null,
  quizSubmitted: false,
  quizLastDiag: null,
};

function resetFlashcardUiStep() {
  trainerState.showHint = false;
  trainerState.selectedConfidence = null;
  trainerState.revealedBack = false;
}

/**
 * Inizializza/sincronizza la sessione verticale della Palestra su un singolo modulo.
 */
export function prepareTrainerSession({ data, state, moduleId, queryParams }) {
  const safeMod = [1, 2, 3, 4].includes(moduleId) ? moduleId : 1;
  const tabParam = queryParams.get("tab");
  const modeParam = queryParams.get("mode");

  const validTab = ["flashcards", "quiz", "feynman"].includes(tabParam)
    ? tabParam
    : trainerState.moduleId === safeMod
    ? trainerState.tab
    : "flashcards";

  trainerState.moduleId = safeMod;
  trainerState.tab = validTab;

  const cards = data.cardsByModule.get(safeMod) || [];
  const limit = state.preferences?.sessionCardLimit || 15;
  const todayISO = getLocalTodayISO();
  const cardById = new Map(cards.map((c) => [c.cardId, c]));

  if (modeParam === "tough" || modeParam === "all" || modeParam === "recommended") {
    trainerState.queueMode = modeParam;
    const queue = buildModuleStudyQueue(cards, state.srsCards, todayISO, limit, modeParam);
    trainerState.queueIds = queue.map((c) => c.cardId);
    trainerState.currentIndex = 0;
    trainerState.sessionStats = { reviewed: 0, illusions: 0, fragile: 0, resolvedTough: 0 };
    trainerState.sessionDone = false;
    trainerState.lastFeedback = null;
    resetFlashcardUiStep();
  } else if (
    state.activeSession &&
    state.activeSession.moduleId === safeMod &&
    Array.isArray(state.activeSession.queueIds) &&
    (state.activeSession.currentIndex || 0) < state.activeSession.queueIds.length
  ) {
    // Riprende la sessione interrotta dello stesso modulo
    trainerState.queueMode = state.activeSession.mode || "recommended";
    trainerState.queueIds = state.activeSession.queueIds.filter((id) => cardById.has(id));
    trainerState.currentIndex = Math.min(state.activeSession.currentIndex || 0, Math.max(0, trainerState.queueIds.length - 1));
    trainerState.sessionStats = state.activeSession.stats || { reviewed: 0, illusions: 0, fragile: 0, resolvedTough: 0 };
    trainerState.sessionDone = trainerState.queueIds.length === 0;
    trainerState.lastFeedback = null;
    resetFlashcardUiStep();
  } else {
    trainerState.queueMode = "recommended";
    const queue = buildModuleStudyQueue(cards, state.srsCards, todayISO, limit, "recommended");
    trainerState.queueIds = queue.map((c) => c.cardId);
    trainerState.currentIndex = 0;
    trainerState.sessionStats = { reviewed: 0, illusions: 0, fragile: 0, resolvedTough: 0 };
    trainerState.sessionDone = false;
    trainerState.lastFeedback = null;
    resetFlashcardUiStep();
  }

  // Reset quiz UI pointer su cambio modulo
  trainerState.quizIdx = 0;
  trainerState.quizSelectedOption = null;
  trainerState.quizConfidence = null;
  trainerState.quizSubmitted = false;
  trainerState.quizLastDiag = null;
}

/**
 * Vista Check-up Iniziale "Come studi ora?" (Cap. 1.1)
 */
export function renderCheckupView(data, state, submittedProfile = null) {
  const auto = data.autovalutazione;
  const activeProfileId =
    submittedProfile ||
    (state.onboarding?.completedCheckup ? state.onboarding.dominantProfile : null);
  const profileObj = activeProfileId
    ? (auto.profiles || []).find((p) => p.id === activeProfileId)
    : null;

  const questionsHtml = (auto.questions || [])
    .map(
      (q, idx) => `
      <fieldset class="checkup-question-card">
        <legend><strong>${idx + 1}. ${escapeHtml(q.prompt)}</strong></legend>
        <p class="muted" style="margin:4px 0 12px; font-size:0.84rem;">${escapeHtml(q.helperText)}</p>
        <div class="likert-grid">
          ${(auto.scaleOptions || [])
            .map(
              (opt) => `
            <label class="likert-option">
              <input type="radio" name="cq-${escapeHtml(q.id)}" value="${opt.value}" ${
                opt.value === 1 ? "checked" : ""
              } required />
              <span>${escapeHtml(opt.label)}</span>
            </label>`
            )
            .join("")}
        </div>
      </fieldset>`
    )
    .join("");

  const resultHtml = profileObj
    ? `
      <section class="callout-box callout-example" aria-live="polite" style="margin-bottom:24px;">
        <span class="phase-chip" style="margin-bottom:8px;">Il tuo profilo di partenza · ${escapeHtml(
          profileObj.badge
        )}</span>
        <h2 class="section-heading" style="margin-bottom:6px;">${escapeHtml(profileObj.name)}</h2>
        <p>${escapeHtml(profileObj.summary)}</p>
        <p><strong>Consiglio Growth Mindset COT:</strong> ${escapeHtml(profileObj.growthMindsetTip)}</p>
        <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:14px;">
          <a href="#/guida/sezione/${escapeHtml(
            profileObj.recommendedSectionId
          )}" class="btn btn-primary btn-sm">${escapeHtml(profileObj.ctaLabel)}</a>
          <a href="#/palestra/modulo-${profileObj.recommendedModuleId}" class="btn btn-secondary btn-sm">Allenati sul Modulo ${
        profileObj.recommendedModuleId
      }</a>
          <a href="#/dashboard" class="btn btn-secondary btn-sm">Vai alla Dashboard</a>
        </div>
      </section>`
    : "";

  return `
    <section aria-labelledby="checkup-title" style="max-width:860px; margin:0 auto;">
      <div class="dash-page-header">
        <div>
          <h1 id="checkup-title" class="section-heading">${escapeHtml(auto.title)}</h1>
          <p class="section-lead" style="margin-bottom:0;">${escapeHtml(auto.subtitle)}</p>
        </div>
        <a href="#/dashboard" class="btn btn-secondary btn-sm">← Dashboard</a>
      </div>

      ${resultHtml}

      <form id="checkup-form" class="checkup-form">
        ${questionsHtml}
        <div style="display:flex; gap:12px; flex-wrap:wrap; align-items:center;">
          <button type="submit" class="btn btn-primary">Calcola il mio profilo di partenza</button>
          <a href="#/guida/sezione/${escapeHtml(auto.sourceSectionId)}" class="btn btn-secondary btn-sm">Leggi § 1.1 nella Guida</a>
        </div>
      </form>
    </section>
  `;
}

function renderFlashcardsTab(data, state, modId) {
  const allCards = data.cardsByModule.get(modId) || [];
  const cardById = new Map(allCards.map((c) => [c.cardId, c]));
  const toughCount = allCards.filter((c) => state.srsCards?.[c.cardId]?.toughOpen).length;
  const todayISO = getLocalTodayISO();

  const modeBarHtml = `
    <div class="trainer-mode-bar">
      <div class="filter-pills" role="group" aria-label="Scegli quali flashcard ripassare nel Capitolo ${modId}">
        <button type="button" class="btn-pill" data-queue-mode="recommended" aria-pressed="${
          trainerState.queueMode === "recommended" ? "true" : "false"
        }">Da ripassare oggi</button>
        ${
          toughCount > 0
            ? `<button type="button" class="btn-pill" data-queue-mode="tough" aria-pressed="${
                trainerState.queueMode === "tough" ? "true" : "false"
              }">Da chiarire (${toughCount})</button>`
            : ""
        }
        <button type="button" class="btn-pill" data-queue-mode="all" aria-pressed="${
          trainerState.queueMode === "all" ? "true" : "false"
        }">Tutte (${allCards.length})</button>
      </div>
      <span class="muted" style="font-size:0.82rem;">Allenamento mirato sul Capitolo ${modId}</span>
    </div>`;

  if (trainerState.sessionDone || trainerState.queueIds.length === 0) {
    const s = trainerState.sessionStats;
    const isEmptyTough = trainerState.queueMode === "tough" && toughCount === 0;
    return `
      ${modeBarHtml}
      <article class="trainer-stage-card">
        <span class="phase-chip" style="margin-bottom:10px;">Ottimo lavoro · Capitolo ${modId}</span>
        <h2>${
          isEmptyTough
            ? "Non hai concetti critici aperti in questo capitolo!"
            : `Hai completato questa sessione sul Capitolo ${modId}`
        }</h2>
        <p class="muted">
          Carte riviste: <strong>${s.reviewed}</strong>
          ${s.illusions > 0 ? ` · Risposte sicure ma da rivedere: <strong>${s.illusions}</strong>` : ""}
          ${s.fragile > 0 ? ` · Risposte incerte fissate: <strong>${s.fragile}</strong>` : ""}
          ${s.resolvedTough > 0 ? ` · Dubbi chiariti: <strong>${s.resolvedTough}</strong>` : ""}
        </p>
        <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:16px;">
          <button type="button" class="btn btn-primary" data-switch-tab="quiz">Passa ai Quiz del Capitolo ${modId} →</button>
          <button type="button" class="btn btn-secondary" data-queue-mode="all">Rivedi tutte le carte (${allCards.length})</button>
          <a href="#/dashboard" class="btn btn-secondary">Torna alla Dashboard</a>
        </div>
      </article>`;
  }

  const cardId = trainerState.queueIds[trainerState.currentIndex];
  const card = cardById.get(cardId);
  if (!card) return `<p>Carta non trovata.</p>`;

  const curProg = state.srsCards?.[card.cardId] || null;
  const secEntry = data.sectionById.get(card.sectionId);
  const statusLabels = {
    new: "Nuova",
    learning: "In apprendimento",
    review: "In ripasso",
    mastered: "Padroneggiata",
  };
  const statusLabel = statusLabels[curProg?.status || "new"];

  const feedbackHtml = trainerState.lastFeedback
    ? `<div class="callout-box ${
        trainerState.lastFeedback.illusionTriggered
          ? "callout-tip"
          : trainerState.lastFeedback.fragileSuccess
          ? "callout-reflection"
          : "callout-example"
      }" role="status" style="margin-bottom:16px;">
        <strong>${escapeHtml(trainerState.lastFeedback.title)}</strong>
        <p style="margin:6px 0 0; font-size:0.88rem;">${escapeHtml(trainerState.lastFeedback.text)}</p>
        ${
          trainerState.lastFeedback.sectionId
            ? `<div style="margin-top:8px;"><a href="#/guida/sezione/${escapeHtml(
                trainerState.lastFeedback.sectionId
              )}" class="btn btn-secondary btn-sm">Rileggi § ${escapeHtml(
                trainerState.lastFeedback.sectionCode
              )} nella Guida</a></div>`
            : ""
        }
      </div>`
    : "";

  const confidenceHtml = `
    <div class="confidence-box">
      <p class="confidence-label">1. Prima di girare la carta: quanto ti senti sicuro?</p>
      <div class="confidence-pills" role="group" aria-label="Quanto sei sicuro della tua risposta">
        ${CONFIDENCE_OPTIONS.map(
          (opt) => `
          <button type="button" class="btn-pill confidence-pill" data-fc-confidence="${opt.id}" aria-pressed="${
            trainerState.selectedConfidence === opt.id ? "true" : "false"
          }" ${trainerState.revealedBack ? "disabled" : ""}>${escapeHtml(opt.label)}</button>`
        ).join("")}
      </div>
    </div>`;

  let ratingOrRevealHtml = "";
  if (!trainerState.revealedBack) {
    ratingOrRevealHtml = `
      <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center; margin-top:16px;">
        <button type="button" id="fc-reveal-btn" class="btn btn-primary" ${
          trainerState.selectedConfidence ? "" : "disabled"
        }>
          Gira la carta e verifica
        </button>
        ${
          !trainerState.selectedConfidence
            ? `<span class="muted" style="font-size:0.82rem;">Scegli prima quanto sei sicuro, poi gira la carta per metterti alla prova.</span>`
            : ""
        }
      </div>`;
  } else {
    const previews = previewIntervalDays(curProg, trainerState.selectedConfidence || "unsure", todayISO);
    ratingOrRevealHtml = `
      <div class="fc-answer-panel">
        <span class="phase-chip" style="margin-bottom:6px;">Risposta della Guida</span>
        <p class="fc-back-text">${escapeHtml(card.back)}</p>
        <div class="rating-section">
          <p class="confidence-label">2. Come è andata?</p>
          <div class="rating-grid">
            ${RATING_OPTIONS.map(
              (r) => `
              <button type="button" class="rating-btn rating-${r.id}" data-fc-rate="${r.id}">
                <strong>${escapeHtml(r.label)}</strong>
                <span>${escapeHtml(r.hint)} · ${escapeHtml(formatIntervalLabel(previews[r.id]))}</span>
              </button>`
            ).join("")}
          </div>
        </div>
      </div>`;
  }

  return `
    ${modeBarHtml}
    ${feedbackHtml}
    <article class="trainer-stage-card">
      <div class="trainer-card-meta">
        <span>Carta <strong>${trainerState.currentIndex + 1}</strong> di <strong>${
    trainerState.queueIds.length
  }</strong> · ${escapeHtml(card.topic)}</span>
        <div style="display:flex; gap:8px; align-items:center;">
          <span class="status-pill status-info">${escapeHtml(statusLabel)}</span>
          <a href="#/guida/sezione/${escapeHtml(card.sectionId)}" class="muted" style="font-size:0.78rem;">§ ${escapeHtml(
    secEntry?.code || ""
  )}</a>
        </div>
      </div>

      <h2 class="fc-front-question">${escapeHtml(card.front)}</h2>

      ${
        card.keyHint
          ? `<div style="margin-bottom:14px;">
              <button type="button" id="fc-toggle-hint" class="btn btn-secondary btn-sm">
                ${trainerState.showHint ? "Nascondi indizio" : "Mostra indizio chiave"}
              </button>
              ${
                trainerState.showHint
                  ? `<p class="callout-box callout-reflection" style="margin-top:10px; padding:10px 14px; font-size:0.88rem;"><strong>Indizio:</strong> ${escapeHtml(
                      card.keyHint
                    )}</p>`
                  : ""
              }
            </div>`
          : ""
      }

      ${confidenceHtml}
      ${ratingOrRevealHtml}
    </article>
  `;
}

function renderQuizTab(data, state, modId) {
  const questions = data.quizByModule.get(modId) || [];
  if (!questions.length) return `<p>Nessun quiz disponibile per questo modulo.</p>`;

  const idx = Math.max(0, Math.min(trainerState.quizIdx, questions.length - 1));
  const q = questions[idx];
  const secEntry = data.sectionById.get(q.sectionId);
  const typeLabel =
    q.type === "true_false" ? "Vero o Falso" : q.type === "scenario" ? "Scenario pratico" : "Scelta multipla";

  const answeredCount = questions.filter((item) => state.quizResults?.[item.questionId]).length;
  const correctCount = questions.filter((item) => state.quizResults?.[item.questionId]?.isCorrect).length;

  const dotsHtml = questions
    .map((item, i) => {
      const res = state.quizResults?.[item.questionId];
      const cls =
        i === idx ? "is-current" : res ? (res.isCorrect ? "is-ok" : "is-wrong") : "";
      return `<button type="button" class="quiz-dot ${cls}" data-quiz-jump="${i}" aria-label="Domanda ${i + 1}">${
        i + 1
      }</button>`;
    })
    .join("");

  const optionsHtml = (q.options || [])
    .map((opt, i) => {
      const selected = trainerState.quizSelectedOption === i;
      let stateCls = selected ? "is-selected" : "";
      if (trainerState.quizSubmitted) {
        if (i === q.correctIndex) stateCls = "is-correct";
        else if (selected && i !== q.correctIndex) stateCls = "is-incorrect";
      }
      return `
        <button type="button" class="quiz-option-btn ${stateCls}" data-quiz-opt="${i}" ${
        trainerState.quizSubmitted ? "disabled" : ""
      }>
          <span class="quiz-opt-letter">${String.fromCharCode(65 + i)}</span>
          <span>${escapeHtml(opt)}</span>
        </button>`;
    })
    .join("");

  let actionOrExplanationHtml = "";
  if (!trainerState.quizSubmitted) {
    const canSubmit = trainerState.quizSelectedOption !== null && trainerState.quizConfidence !== null;
    actionOrExplanationHtml = `
      <div style="margin-top:16px; display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
        <button type="button" id="quiz-submit-btn" class="btn btn-primary" ${canSubmit ? "" : "disabled"}>
          Verifica risposta
        </button>
        ${
          !canSubmit
            ? `<span class="muted" style="font-size:0.82rem;">Scegli una risposta e indica quanto sei sicuro per verificare.</span>`
            : ""
        }
      </div>`;
  } else {
    const diag = trainerState.quizLastDiag;
    const calBanner = diag.illusionTriggered
      ? `<p><strong>Attenzione alla trappola della familiarità:</strong> eri sicuro al 100%, ma la risposta era sbagliata (Cap. 2.1). Vale la pena rileggere un attimo il paragrafo nella Guida.</p>`
      : diag.fragileSuccess
      ? `<p><strong>Risposta corretta, ma ancora incerta:</strong> avevi indicato "Tiro a indovinare", quindi conviene rivedere brevemente il concetto.</p>`
      : "";

    actionOrExplanationHtml = `
      <div class="callout-box ${diag.isCorrect ? "callout-example" : "callout-tip"}" role="status" style="margin-top:18px;">
        <h3 class="callout-title">${diag.isCorrect ? "✓ Risposta corretta!" : "✕ Risposta da rivedere"}</h3>
        ${calBanner}
        <p style="margin:0 0 12px;">${escapeHtml(q.explanation)}</p>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <a href="#/guida/sezione/${escapeHtml(q.sectionId)}" class="btn btn-secondary btn-sm">Rileggi § ${escapeHtml(
      secEntry?.code || ""
    )} nella Guida</a>
          ${
            idx < questions.length - 1
              ? `<button type="button" id="quiz-next-btn" class="btn btn-primary btn-sm">Prossima domanda →</button>`
              : `<button type="button" data-switch-tab="feynman" class="btn btn-primary btn-sm">Completa con il Metodo Feynman →</button>`
          }
        </div>
      </div>`;
  }

  return `
    <div class="quiz-progress-strip">
      <div class="quiz-dots">${dotsHtml}</div>
      <span class="muted" style="font-size:0.82rem;">Completate nel Modulo ${modId}: <strong>${answeredCount}/${
    questions.length
  }</strong> (corrette: ${correctCount})</span>
    </div>

    <article class="trainer-stage-card">
      <div class="trainer-card-meta">
        <span>Domanda <strong>${idx + 1}</strong> di <strong>${questions.length}</strong> · ${escapeHtml(typeLabel)}</span>
        <a href="#/guida/sezione/${escapeHtml(q.sectionId)}" class="muted" style="font-size:0.78rem;">§ ${escapeHtml(
    secEntry?.code || ""
  )}</a>
      </div>

      <h2 class="fc-front-question">${escapeHtml(q.prompt)}</h2>
      <div class="quiz-options-list">${optionsHtml}</div>

      <div class="confidence-box" style="margin-top:18px;">
        <p class="confidence-label">Quanto sei sicuro della tua risposta?</p>
        <div class="confidence-pills" role="group" aria-label="Sicurezza sulla risposta del quiz">
          ${CONFIDENCE_OPTIONS.map(
            (opt) => `
            <button type="button" class="btn-pill confidence-pill" data-quiz-confidence="${opt.id}" aria-pressed="${
              trainerState.quizConfidence === opt.id ? "true" : "false"
            }" ${trainerState.quizSubmitted ? "disabled" : ""}>${escapeHtml(opt.label)}</button>`
          ).join("")}
        </div>
      </div>

      ${actionOrExplanationHtml}
    </article>
  `;
}

function renderFeynmanTab(data, state, modId) {
  const prompts = data.feynmanByModule.get(modId) || [];
  if (!prompts.length) return `<p>Nessuna scheda Feynman disponibile per questo modulo.</p>`;

  const cardsHtml = prompts
    .map((fp, i) => {
      const saved = state.feynmanCompleted?.[fp.promptId] || { notesText: "", checkedPoints: [] };
      const checkedSet = new Set(saved.checkedPoints || []);
      const secEntry = data.sectionById.get(fp.sectionId);
      const isRevealed = checkedSet.size > 0 || saved.notesText?.length > 0;
      const doneCount = checkedSet.size;
      const totalPts = (fp.checklist || []).length;

      return `
        <article class="trainer-stage-card feynman-card" data-fey-card="${escapeHtml(fp.promptId)}">
          <div class="trainer-card-meta">
            <span>Traccia Feynman ${i + 1}/${prompts.length} · ${escapeHtml(fp.title)}</span>
            <span class="status-pill ${doneCount === totalPts && totalPts > 0 ? "status-success" : "status-info"}">
              ${doneCount}/${totalPts} punti verificati
            </span>
          </div>

          <h2 class="fc-front-question" style="font-size:1.12rem;">${escapeHtml(fp.question)}</h2>
          <p class="muted" style="font-size:0.86rem; margin-top:-6px;">
            <strong>Suggerimento guida (§ ${escapeHtml(secEntry?.code || "")}):</strong> ${escapeHtml(fp.contextHint)}
          </p>

          <label for="fey-notes-${escapeHtml(fp.promptId)}" class="confidence-label" style="display:block; margin-top:12px;">
            La tua spiegazione semplice (scrivi una traccia sintetica oppure esponi ad alta voce a libro chiuso):
          </label>
          <textarea id="fey-notes-${escapeHtml(fp.promptId)}" class="feynman-textarea" rows="4" data-fey-notes="${escapeHtml(
        fp.promptId
      )}" placeholder="Prova a spiegare come a una matricola al primo giorno, usando un esempio pratico...">${escapeHtml(
        saved.notesText || ""
      )}</textarea>

          <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:12px;">
            <button type="button" class="btn btn-primary btn-sm" data-fey-toggle-check="${escapeHtml(fp.promptId)}">
              Verifica i punti chiave (${totalPts})
            </button>
            <a href="#/guida/sezione/${escapeHtml(fp.sectionId)}" class="btn btn-secondary btn-sm">
              Rileggi § ${escapeHtml(secEntry?.code || "")} nella Guida
            </a>
          </div>

          <div class="feynman-checklist-box" data-fey-checklist="${escapeHtml(fp.promptId)}" ${
        isRevealed ? "" : "hidden"
      }>
            <p class="confidence-label" style="margin-bottom:8px;">Confronta la tua spiegazione: quali punti hai toccato?</p>
            <div class="feynman-checklist-items">
              ${(fp.checklist || [])
                .map(
                  (pt, ptIdx) => `
                <label class="feynman-check-row">
                  <input type="checkbox" data-fey-point="${escapeHtml(fp.promptId)}" data-point-idx="${ptIdx}" ${
                    checkedSet.has(ptIdx) ? "checked" : ""
                  } />
                  <span>${escapeHtml(pt)}</span>
                </label>`
                )
                .join("")}
            </div>
          </div>
        </article>`;
    })
    .join("");

  return `
    <div class="callout-box callout-reflection" style="margin-top:0;">
      <h2 class="callout-title">Metodo Feynman Guidato – Modulo ${modId}</h2>
      <p style="margin:0;">Spiega i concetti chiave con parole semplici a libro chiuso, poi confrontati con la checklist estratta dalle fonti ufficiali COT UniPa per individuare eventuali passaggi ancora opachi.</p>
    </div>
    <div style="display:grid; gap:18px;">${cardsHtml}</div>
  `;
}

export function renderTrainerModuleView(data, state) {
  const modId = trainerState.moduleId;
  const mod = data.moduleById.get(modId);
  const cardsCount = (data.cardsByModule.get(modId) || []).length;
  const quizCount = (data.quizByModule.get(modId) || []).length;
  const feyCount = (data.feynmanByModule.get(modId) || []).length;

  let bodyHtml = "";
  if (trainerState.tab === "flashcards") bodyHtml = renderFlashcardsTab(data, state, modId);
  else if (trainerState.tab === "quiz") bodyHtml = renderQuizTab(data, state, modId);
  else bodyHtml = renderFeynmanTab(data, state, modId);

  return `
    <section aria-labelledby="trainer-title">
      <div class="trainer-top-switchers">
        <div class="filter-pills" role="navigation" aria-label="Scegli il capitolo su cui allenarti">
          ${[1, 2, 3, 4]
            .map(
              (m) => `
            <a href="#/palestra/modulo-${m}" class="btn-pill ${
                modId === m ? "is-active" : ""
              }" style="text-decoration:none; display:inline-flex; align-items:center;">Capitolo ${m}</a>`
            )
            .join("")}
          <a href="#/palestra/checkup" class="btn-pill" style="text-decoration:none; display:inline-flex; align-items:center;">Check-up iniziale</a>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <a href="#/guida/modulo-${modId}" class="btn btn-secondary btn-sm">Apri il Capitolo ${modId}</a>
          <a href="#/dashboard" class="btn btn-secondary btn-sm">← Dashboard</a>
        </div>
      </div>

      <header class="chapter-hero" style="padding:22px 26px; margin-bottom:20px;">
        <div class="chapter-top-meta">
          <span class="chapter-badge">Palestra di Studio · Capitolo ${modId}</span>
        </div>
        <h1 id="trainer-title">${escapeHtml(mod?.title || `Capitolo ${modId}`)}</h1>
        <p class="chapter-subtitle">${escapeHtml(mod?.subtitle || "")}</p>
      </header>

      <div class="trainer-tabs" role="tablist" aria-label="Esercizi del Capitolo ${modId}">
        <button type="button" role="tab" class="trainer-tab-btn" data-switch-tab="flashcards" aria-selected="${
          trainerState.tab === "flashcards" ? "true" : "false"
        }">Flashcard (${cardsCount})</button>
        <button type="button" role="tab" class="trainer-tab-btn" data-switch-tab="quiz" aria-selected="${
          trainerState.tab === "quiz" ? "true" : "false"
        }">Quiz ragionati (${quizCount})</button>
        <button type="button" role="tab" class="trainer-tab-btn" data-switch-tab="feynman" aria-selected="${
          trainerState.tab === "feynman" ? "true" : "false"
        }">Metodo Feynman (${feyCount})</button>
      </div>

      <div id="trainer-stage">${bodyHtml}</div>
    </section>
  `;
}

export function bindCheckupInteractions({ container, data, storage, onSubmitted }) {
  const form = container.querySelector("#checkup-form");
  if (!form) return;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const formData = new FormData(form);
    const scores = {};
    for (const q of data.autovalutazione.questions || []) {
      const rawVal = Number(formData.get(`cq-${q.id}`) ?? 1);
      scores[q.dimension] = q.invertScore ? 3 - rawVal : rawVal;
    }

    const coreDims = ["rilettore", "evidenziatore", "maratoneta", "copista"];
    const maxTrap = Math.max(...coreDims.map((d) => scores[d] || 0));

    let chosenProfile = "strategico";
    if (!(maxTrap <= 1 && (scores.active_deficit || 0) <= 1 && (scores.recall_deficit || 0) <= 1)) {
      chosenProfile = coreDims.reduce((best, cur) =>
        (scores[cur] || 0) > (scores[best] || 0) ? cur : best
      , coreDims[0]);
    }

    storage.saveOnboardingCheckup(chosenProfile);
    onSubmitted(chosenProfile);
  });
}

export function bindTrainerInteractions({ container, data, storage, onRerender }) {
  const modId = trainerState.moduleId;
  const todayISO = getLocalTodayISO();
  bindTablistKeyboard(container);

  // Cambio tab interno
  container.querySelectorAll("[data-switch-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      trainerState.tab = btn.getAttribute("data-switch-tab");
      onRerender();
    });
  });

  // Cambio modalità coda flashcard
  container.querySelectorAll("[data-queue-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.getAttribute("data-queue-mode");
      const cards = data.cardsByModule.get(modId) || [];
      const limit = storage.getState().preferences?.sessionCardLimit || 15;
      const queue = buildModuleStudyQueue(cards, storage.getState().srsCards, todayISO, limit, mode);
      trainerState.queueMode = mode;
      trainerState.queueIds = queue.map((c) => c.cardId);
      trainerState.currentIndex = 0;
      trainerState.sessionStats = { reviewed: 0, illusions: 0, fragile: 0, resolvedTough: 0 };
      trainerState.sessionDone = trainerState.queueIds.length === 0;
      trainerState.lastFeedback = null;
      resetFlashcardUiStep();
      storage.saveActiveSession(
        trainerState.queueIds.length > 0
          ? {
              moduleId: modId,
              mode,
              queueIds: trainerState.queueIds,
              currentIndex: 0,
              stats: trainerState.sessionStats,
            }
          : null
      );
      onRerender();
    });
  });

  // Toggle hint flashcard
  container.querySelector("#fc-toggle-hint")?.addEventListener("click", () => {
    trainerState.showHint = !trainerState.showHint;
    onRerender();
  });

  // Calibrazione sicurezza flashcard
  container.querySelectorAll("[data-fc-confidence]").forEach((btn) => {
    btn.addEventListener("click", () => {
      trainerState.selectedConfidence = btn.getAttribute("data-fc-confidence");
      onRerender();
    });
  });

  // Gira flashcard
  container.querySelector("#fc-reveal-btn")?.addEventListener("click", () => {
    if (!trainerState.selectedConfidence) return;
    trainerState.revealedBack = true;
    onRerender();
  });

  // Valuta flashcard (SM-2 + Calibrazione)
  container.querySelectorAll("[data-fc-rate]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ratingId = btn.getAttribute("data-fc-rate");
      const cardId = trainerState.queueIds[trainerState.currentIndex];
      const allCards = data.cardsByModule.get(modId) || [];
      const card = allCards.find((c) => c.cardId === cardId);
      if (!card) return;

      const curProg = storage.getState().srsCards?.[cardId] || null;
      const { nextState, diagnostics } = applySm2Review(curProg, {
        ratingId,
        confidence: trainerState.selectedConfidence || "unsure",
        todayISO,
      });

      storage.saveCardReview(cardId, nextState, todayISO);
      trainerState.sessionStats.reviewed += 1;
      const secEntry = data.sectionById.get(card.sectionId);

      if (diagnostics.illusionTriggered) {
        trainerState.sessionStats.illusions += 1;
        trainerState.lastFeedback = {
          illusionTriggered: true,
          fragileSuccess: false,
          title: "Attenzione alla trappola della familiarità",
          text: `Eri sicuro al 100% su "${card.topic}", ma in questo momento la risposta ti è sfuggita. La ritrovi nella Dashboard tra i concetti da rivedere con calma.`,
          sectionId: card.sectionId,
          sectionCode: secEntry?.code || "",
        };
      } else if (diagnostics.fragileSuccess) {
        trainerState.sessionStats.fragile += 1;
        trainerState.lastFeedback = {
          illusionTriggered: false,
          fragileSuccess: true,
          title: "Risposta corretta, ma ancora incerta",
          text: `Hai risposto bene su "${card.topic}" pur tirando a indovinare: la rivedrai tra ${formatIntervalLabel(
            nextState.intervalDays
          )} per fissarla bene.`,
          sectionId: null,
          sectionCode: "",
        };
      } else if (diagnostics.resolvedTough) {
        trainerState.sessionStats.resolvedTough += 1;
        trainerState.lastFeedback = {
          illusionTriggered: false,
          fragileSuccess: false,
          title: `Dubbio chiarito su "${card.topic}"!`,
          text: `Ottimo richiamo: prossimo ripasso tra ${formatIntervalLabel(nextState.intervalDays)}.`,
          sectionId: null,
          sectionCode: "",
        };
      } else {
        trainerState.lastFeedback = {
          illusionTriggered: false,
          fragileSuccess: false,
          title: `Ottimo! "${card.topic}"`,
          text: `La rivedrai tra: ${formatIntervalLabel(nextState.intervalDays)}.`,
          sectionId: null,
          sectionCode: "",
        };
      }

      trainerState.currentIndex += 1;
      resetFlashcardUiStep();

      if (trainerState.currentIndex >= trainerState.queueIds.length) {
        trainerState.sessionDone = true;
        storage.clearActiveSession();
      } else {
        storage.saveActiveSession({
          moduleId: modId,
          mode: trainerState.queueMode,
          queueIds: trainerState.queueIds,
          currentIndex: trainerState.currentIndex,
          stats: trainerState.sessionStats,
        });
      }

      onRerender();
    });
  });

  // Quiz interactions
  container.querySelectorAll("[data-quiz-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      trainerState.quizIdx = Number(btn.getAttribute("data-quiz-jump"));
      trainerState.quizSelectedOption = null;
      trainerState.quizConfidence = null;
      trainerState.quizSubmitted = false;
      trainerState.quizLastDiag = null;
      onRerender();
    });
  });

  container.querySelectorAll("[data-quiz-opt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (trainerState.quizSubmitted) return;
      trainerState.quizSelectedOption = Number(btn.getAttribute("data-quiz-opt"));
      onRerender();
    });
  });

  container.querySelectorAll("[data-quiz-confidence]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (trainerState.quizSubmitted) return;
      trainerState.quizConfidence = btn.getAttribute("data-quiz-confidence");
      onRerender();
    });
  });

  container.querySelector("#quiz-submit-btn")?.addEventListener("click", () => {
    const questions = data.quizByModule.get(modId) || [];
    const q = questions[trainerState.quizIdx];
    if (!q || trainerState.quizSelectedOption === null || !trainerState.quizConfidence) return;

    const isCorrect = trainerState.quizSelectedOption === q.correctIndex;
    const illusionTriggered = !isCorrect && trainerState.quizConfidence === "sure";
    const fragileSuccess = isCorrect && trainerState.quizConfidence === "guess";

    storage.saveQuizAttempt(
      q.questionId,
      {
        selectedIndex: trainerState.quizSelectedOption,
        confidence: trainerState.quizConfidence,
        isCorrect,
        illusionTriggered,
        fragileSuccess,
      },
      todayISO
    );

    trainerState.quizSubmitted = true;
    trainerState.quizLastDiag = { isCorrect, illusionTriggered, fragileSuccess };
    onRerender();
  });

  container.querySelector("#quiz-next-btn")?.addEventListener("click", () => {
    const questions = data.quizByModule.get(modId) || [];
    if (trainerState.quizIdx < questions.length - 1) {
      trainerState.quizIdx += 1;
      trainerState.quizSelectedOption = null;
      trainerState.quizConfidence = null;
      trainerState.quizSubmitted = false;
      trainerState.quizLastDiag = null;
      onRerender();
    }
  });

  // Feynman interactions
  container.querySelectorAll("[data-fey-toggle-check]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pid = btn.getAttribute("data-fey-toggle-check");
      const box = container.querySelector(`[data-fey-checklist="${pid}"]`);
      if (box) {
        box.hidden = !box.hidden;
      }
    });
  });

  container.querySelectorAll("[data-fey-notes]").forEach((area) => {
    area.addEventListener("input", () => {
      const pid = area.getAttribute("data-fey-notes");
      const cur = storage.getState().feynmanCompleted?.[pid] || { checkedPoints: [] };
      storage.saveFeynmanAttempt(
        pid,
        { notesText: area.value, checkedPoints: cur.checkedPoints || [] },
        todayISO
      );
    });
  });

  container.querySelectorAll("[data-fey-point]").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      const pid = checkbox.getAttribute("data-fey-point");
      const cardEl = container.querySelector(`[data-fey-card="${pid}"]`);
      const checkedPoints = [...cardEl.querySelectorAll(`[data-fey-point="${pid}"]:checked`)].map((c) =>
        Number(c.getAttribute("data-point-idx"))
      );
      const area = cardEl.querySelector(`[data-fey-notes="${pid}"]`);
      storage.saveFeynmanAttempt(
        pid,
        { notesText: area?.value || "", checkedPoints },
        todayISO
      );
      const totalPts = cardEl.querySelectorAll(`[data-fey-point="${pid}"]`).length;
      const pill = cardEl.querySelector(".status-pill");
      if (pill) {
        pill.textContent = `${checkedPoints.length}/${totalPts} punti verificati`;
        pill.className = `status-pill ${
          checkedPoints.length === totalPts && totalPts > 0 ? "status-success" : "status-info"
        }`;
      }
    });
  });
}
