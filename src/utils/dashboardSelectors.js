/**
 * Selettori puri per la Dashboard Studente in 5 Blocchi + 3 Stati Limite.
 * Progressione rigorosamente verticale per singolo modulo.
 */

import { addDaysISO, diffDaysISO, getLocalTodayISO } from "./sm2.js?v=4";

const MODULE_IDS = [1, 2, 3, 4];
const SECONDS_PER_CARD = 25;

/**
 * Stima rassicurante del tempo in minuti (~25 secondi per carta).
 * @param {number} cardCount
 * @returns {number}
 */
export function estimateSessionMinutes(cardCount) {
  if (!cardCount || cardCount <= 0) return 0;
  return Math.max(1, Math.round((cardCount * SECONDS_PER_CARD) / 60));
}

/**
 * Formatta una data futura rispetto a todayISO in linguaggio naturale.
 * @param {string|null} dateISO
 * @param {string} todayISO
 * @returns {string}
 */
export function formatRelativeDueDate(dateISO, todayISO) {
  if (!dateISO) return "nessuno programmato";
  const diff = diffDaysISO(todayISO, dateISO);
  if (diff <= 0) return "oggi";
  if (diff === 1) return "domani";
  if (diff <= 7) return `tra ${diff} giorni`;
  const [y, m, d] = dateISO.split("-");
  return `${d}/${m}/${y}`;
}

/**
 * Costruisce la coda consigliata di carte per UNA sessione di un singolo modulo.
 * @param {Array<object>} cards
 * @param {object} srsMap
 * @param {string} todayISO
 * @param {number} limit
 * @param {'recommended'|'tough'|'all'} [mode]
 * @returns {Array<object>}
 */
export function buildModuleStudyQueue(cards, srsMap, todayISO, limit = 15, mode = "recommended") {
  const enriched = cards.map((card) => ({
    card,
    progress: srsMap[card.cardId] || null,
  }));

  if (mode === "tough") {
    return enriched
      .filter((x) => x.progress && x.progress.toughOpen)
      .slice(0, limit)
      .map((x) => x.card);
  }

  if (mode === "all") {
    return cards.slice(0, limit);
  }

  // Modalità verticale consigliata: prima scadute/in apprendimento, poi nuove del modulo
  const dueOrLearning = enriched.filter((x) => {
    if (!x.progress || x.progress.status === "new") return false;
    return !x.progress.dueDateISO || x.progress.dueDateISO <= todayISO;
  });

  // Ordina dando priorità a carte ostiche/scadute prima
  dueOrLearning.sort((a, b) => {
    const aTough = a.progress.toughOpen ? 0 : 1;
    const bTough = b.progress.toughOpen ? 0 : 1;
    if (aTough !== bTough) return aTough - bTough;
    return (a.progress.dueDateISO || "").localeCompare(b.progress.dueDateISO || "");
  });

  if (dueOrLearning.length >= limit) {
    return dueOrLearning.slice(0, limit).map((x) => x.card);
  }

  const remainingSlots = limit - dueOrLearning.length;
  const freshCards = enriched
    .filter((x) => !x.progress || x.progress.status === "new")
    .slice(0, remainingSlots);

  return [...dueOrLearning, ...freshCards].map((x) => x.card);
}

/**
 * Calcola tutti i dati della Dashboard Studente in 5 Blocchi + 3 Stati Limite.
 * @param {object} data Dataset completo caricato da dataService
 * @param {object} state Stato studente corrente
 * @param {string} [todayISO]
 * @returns {object}
 */
export function selectDashboardViewModel(data, state, todayISO = getLocalTodayISO()) {
  const srsCards = state?.srsCards || {};
  const sessionLimit = state?.preferences?.sessionCardLimit || 15;
  const feynmanDoneMap = state?.feynmanCompleted || {};

  const moduleCards = [];
  const toughConceptsByModule = [];

  let totalDueToday = 0;
  let totalStarted = 0;
  let totalMastered = 0;
  let globalNextDueISO = null;

  for (const modId of MODULE_IDS) {
    const modMeta = data.moduleById.get(modId);
    const cards = data.cardsByModule.get(modId) || [];
    const quiz = data.quizByModule.get(modId) || [];
    const feynmanPrompts = data.feynmanByModule.get(modId) || [];

    let mastered = 0;
    let review = 0;
    let learning = 0;
    let fresh = 0;
    let dueToday = 0;
    let modNextDueISO = null;
    const modToughItems = [];

    for (const card of cards) {
      const p = srsCards[card.cardId];
      if (!p || p.status === "new") {
        fresh += 1;
        continue;
      }

      totalStarted += 1;
      if (p.status === "mastered") {
        mastered += 1;
        totalMastered += 1;
      } else if (p.status === "review") {
        review += 1;
      } else {
        learning += 1;
      }

      if (!p.dueDateISO || p.dueDateISO <= todayISO) {
        dueToday += 1;
        totalDueToday += 1;
      } else {
        if (!modNextDueISO || p.dueDateISO < modNextDueISO) modNextDueISO = p.dueDateISO;
        if (!globalNextDueISO || p.dueDateISO < globalNextDueISO) globalNextDueISO = p.dueDateISO;
      }

      if (p.toughOpen) {
        const secEntry = data.sectionById.get(card.sectionId);
        modToughItems.push({
          cardId: card.cardId,
          moduleId: modId,
          sectionId: card.sectionId,
          sectionCode: secEntry?.code || "",
          topic: card.topic,
          front: card.front,
          lapses: p.lapses || 0,
          illusionCount: p.illusionCount || 0,
          reasonLabel:
            (p.illusionCount || 0) > 0
              ? "Sicuro al 100%, ma risposta errata"
              : `${p.lapses} tentativi da consolidare`,
        });
      }
    }

    const total = cards.length;
    // Formula trasparente da SPEC.md § 5.1
    const masteryPct = total > 0 ? Math.round(((mastered + 0.5 * review) / total) * 100) : 0;
    const reviewOrMasteredPct = total > 0 ? ((mastered + review) / total) * 100 : 0;
    const toughOpenCount = modToughItems.length;

    let statusBadge = "Da iniziare";
    let statusTone = "neutral";
    let primaryActionLabel = `Inizia Capitolo ${modId}`;

    if (reviewOrMasteredPct >= 80 && toughOpenCount === 0 && total > 0) {
      statusBadge = "Consolidato";
      statusTone = "success";
      primaryActionLabel = dueToday > 0 ? `Ripassa (${dueToday})` : `Rivedi Capitolo ${modId}`;
    } else if (dueToday > 0) {
      statusBadge = "Da ripassare oggi";
      statusTone = "warning";
      primaryActionLabel = `Ripassa oggi (${dueToday})`;
    } else if (learning + review + mastered > 0) {
      statusBadge = "In corso";
      statusTone = "info";
      primaryActionLabel = fresh > 0 ? `Continua (${fresh} nuove)` : `Allena Capitolo ${modId}`;
    }

    const feynmanDoneCount = feynmanPrompts.filter((fp) => {
      const rec = feynmanDoneMap[fp.promptId];
      return rec && Array.isArray(rec.checkedPoints) && rec.checkedPoints.length > 0;
    }).length;

    moduleCards.push({
      moduleId: modId,
      title: modMeta?.title || `Modulo ${modId}`,
      shortTitle: (modMeta?.title || `Modulo ${modId}`).split(":")[0],
      accentHex: modMeta?.accentHex || "#1E4E79",
      counts: { total, mastered, review, learning, new: fresh },
      masteryPct,
      dueToday,
      toughOpenCount,
      nextDueISO: modNextDueISO,
      nextDueLabel: formatRelativeDueDate(modNextDueISO, todayISO),
      statusBadge,
      statusTone,
      primaryActionLabel,
      quizCount: quiz.length,
      feynmanTotal: feynmanPrompts.length,
      feynmanDoneCount,
    });

    if (modToughItems.length > 0) {
      toughConceptsByModule.push({
        moduleId: modId,
        moduleTitle: (modMeta?.title || `Modulo ${modId}`).split(":")[0],
        items: modToughItems,
      });
    }
  }

  // Blocco 1: Hero Card "La tua prossima mossa" (rigorosamente su UN SOLO modulo)
  let nextMove = null;
  const active = state?.activeSession;
  if (active && MODULE_IDS.includes(active.moduleId) && Array.isArray(active.queueIds) && (active.currentIndex || 0) < active.queueIds.length) {
    const rem = active.queueIds.length - (active.currentIndex || 0);
    const modCard = moduleCards.find((m) => m.moduleId === active.moduleId);
    nextMove = {
      kind: "resume",
      moduleId: active.moduleId,
      moduleTitle: modCard?.shortTitle || `Modulo ${active.moduleId}`,
      cardCount: rem,
      estimatedMinutes: estimateSessionMinutes(rem),
      headline: `Riprendi il Capitolo ${active.moduleId} (mancano ${rem} carte)`,
      subline: `Stai completando "${modCard?.shortTitle}". Bastano circa ${estimateSessionMinutes(rem)} minuti per chiudere questo blocco.`,
      ctaLabel: `Riprendi Capitolo ${active.moduleId}`,
      ctaHash: `#/palestra/modulo-${active.moduleId}`,
    };
  } else {
    const firstDueMod = moduleCards.find((m) => m.dueToday > 0);
    if (firstDueMod) {
      const batch = Math.min(firstDueMod.dueToday, sessionLimit);
      const mins = estimateSessionMinutes(batch);
      nextMove = {
        kind: "review_due",
        moduleId: firstDueMod.moduleId,
        moduleTitle: firstDueMod.shortTitle,
        cardCount: batch,
        estimatedMinutes: mins,
        headline: `Capitolo ${firstDueMod.moduleId}: ${batch} ${
          batch === 1 ? "concetto pronto" : "concetti pronti"
        } per oggi (~${mins} min)`,
        subline:
          firstDueMod.dueToday > sessionLimit
            ? `Hai ${firstDueMod.dueToday} carte pronte per il Capitolo ${firstDueMod.moduleId}: procediamo con calma da un blocco leggero di ${batch} carte.`
            : `Ripasso mirato su "${firstDueMod.shortTitle}" per fissare i concetti nella memoria a lungo termine.`,
        ctaLabel: `Ripassa ora (~${mins} min)`,
        ctaHash: `#/palestra/modulo-${firstDueMod.moduleId}`,
      };
    } else {
      const nextLearnMod = moduleCards.find(
        (m) => m.statusBadge !== "Consolidato" && m.counts.new > 0
      );
      if (nextLearnMod) {
        const batch = Math.min(nextLearnMod.counts.new, sessionLimit);
        const mins = estimateSessionMinutes(batch);
        nextMove = {
          kind: "learn_new",
          moduleId: nextLearnMod.moduleId,
          moduleTitle: nextLearnMod.shortTitle,
          cardCount: batch,
          estimatedMinutes: mins,
          headline:
            totalStarted === 0
              ? `Inizia dal Capitolo ${nextLearnMod.moduleId}: ${batch} concetti essenziali (~${mins} min)`
              : `Continua con il Capitolo ${nextLearnMod.moduleId}: ${batch} nuovi concetti (~${mins} min)`,
          subline: `Nessun ripasso in attesa oggi. Esplora "${nextLearnMod.shortTitle}" passo dopo passo.`,
          ctaLabel: `Allena il Capitolo ${nextLearnMod.moduleId}`,
          ctaHash: `#/palestra/modulo-${nextLearnMod.moduleId}`,
        };
      } else {
        const nextStr = formatRelativeDueDate(globalNextDueISO, todayISO);
        nextMove = {
          kind: "all_consolidated",
          moduleId: 1,
          moduleTitle: "Tutti i 4 Capitoli",
          cardCount: 0,
          estimatedMinutes: 0,
          headline: "Tutti e 4 i capitoli sono ormai ben consolidati!",
          subline: `Sei completamente in pari con i ripassi. Prossimo appuntamento: ${nextStr}. Puoi comunque ripassare i quiz o mettere alla prova il Metodo Feynman.`,
          ctaLabel: "Rivedi dal Capitolo 1",
          ctaHash: "#/palestra/modulo-1",
        };
      }
    }
  }

  // Blocco 3: SRS Forecast 7 giorni + Ritmo settimanale non punitivo
  const forecast7Days = [];
  const dayLabels = ["Oggi", "Dom", "+2g", "+3g", "+4g", "+5g", "+6g"];
  for (let offset = 0; offset < 7; offset += 1) {
    const iso = addDaysISO(todayISO, offset);
    let count = 0;
    for (const p of Object.values(srsCards)) {
      if (!p || p.status === "new" || !p.dueDateISO) continue;
      if (offset === 0) {
        if (p.dueDateISO <= todayISO) count += 1;
      } else if (p.dueDateISO === iso) {
        count += 1;
      }
    }
    forecast7Days.push({ offset, iso, label: dayLabels[offset], count });
  }

  const weekStartISO = addDaysISO(todayISO, -6);
  const activeDaysLast7 = (state?.activityDays || []).filter(
    (d) => typeof d === "string" && d >= weekStartISO && d <= todayISO
  ).length;

  // Gestione esplicita dei 3 Stati Limite
  const hasAnyFeynman = Object.keys(feynmanDoneMap).length > 0;
  let boundaryState = "active_due";
  if (totalStarted === 0 && !state?.onboarding?.completedCheckup && !hasAnyFeynman) {
    boundaryState = "first_access";
  } else if (totalDueToday === 0 && nextMove.kind !== "resume") {
    boundaryState = "all_caught_up";
  } else if (totalDueToday >= 20 || (nextMove.kind === "review_due" && moduleCards.some((m) => m.dueToday > sessionLimit))) {
    boundaryState = "catch_up_backlog";
  }

  return {
    todayISO,
    sessionLimit,
    boundaryState,
    nextReviewLabel: formatRelativeDueDate(globalNextDueISO, todayISO),
    nextMove,
    moduleCards,
    forecast7Days,
    rhythm: {
      activeDaysLast7,
      totalMastered,
      totalStarted,
      totalCards: moduleCards.reduce((acc, m) => acc + m.counts.total, 0),
    },
    toughConceptsByModule,
  };
}
