/**
 * Motore puro Spaced Repetition SM-2 con Calibrazione della Sicurezza
 * (Confidence-Based Learning) per il Servizio di Metodologia COT UniPa.
 *
 * Tutte le funzioni sono pure e prive di dipendenze dal DOM o localStorage.
 */

export const CONFIDENCE_OPTIONS = [
  { id: "guess", label: "Tiro a indovinare" },
  { id: "unsure", label: "Abbastanza sicuro" },
  { id: "sure", label: "Sicuro al 100%" },
];

export const RATING_OPTIONS = [
  { id: "again", quality: 1, label: "Ripeti", hint: "Non ricordata" },
  { id: "hard", quality: 3, label: "Difficile", hint: "Richiamo faticoso" },
  { id: "good", quality: 4, label: "Bene", hint: "Ricordata" },
  { id: "easy", quality: 5, label: "Facile", hint: "Subito fluida" },
];

/**
 * Restituisce la data locale odierna nel formato YYYY-MM-DD.
 * @param {Date} [now]
 * @returns {string}
 */
export function getLocalTodayISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Somma N giorni a una data YYYY-MM-DD senza deriva di fuso orario.
 * @param {string} dateISO
 * @param {number} days
 * @returns {string}
 */
export function addDaysISO(dateISO, days) {
  const [y, m, d] = String(dateISO).split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + Number(days || 0));
  return dt.toISOString().slice(0, 10);
}

/**
 * Calcola i giorni trascorsi tra due date YYYY-MM-DD (b - a).
 * @param {string} fromISO
 * @param {string} toISO
 * @returns {number}
 */
export function diffDaysISO(fromISO, toISO) {
  const [y1, m1, d1] = String(fromISO).split("-").map(Number);
  const [y2, m2, d2] = String(toISO).split("-").map(Number);
  const t1 = Date.UTC(y1, (m1 || 1) - 1, d1 || 1);
  const t2 = Date.UTC(y2, (m2 || 1) - 1, d2 || 1);
  return Math.round((t2 - t1) / 86400000);
}

/**
 * Stato iniziale predefinito per una flashcard mai vista.
 * @returns {object}
 */
export function createInitialCardState() {
  return {
    status: "new",
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    dueDateISO: null,
    lapses: 0,
    illusionCount: 0,
    toughOpen: false,
    lastConfidence: null,
    lastReviewedISO: null,
  };
}

/**
 * Applica una valutazione SM-2 incrociata con il livello di sicurezza dichiarato.
 *
 * Regole didattiche COT UniPa:
 * - Illusione di competenza (confidence === 'sure' e quality < 3):
 *   incrementa lapses + illusionCount, imposta toughOpen = true, azzera ripetizioni,
 *   riporta la carta in 'learning' con ripasso immediato (0 giorni).
 * - Conoscenza fragile (confidence === 'guess' e quality >= 4):
 *   declassa la qualità effettiva a 3 (Difficile) programmando un consolidamento ravvicinato.
 * - Sblocco concetto ostico: una risposta almeno 'Bene' (quality >= 4) con sicurezza
 *   reale ('unsure' o 'sure') chiude il flag toughOpen.
 *
 * @param {object|null} current
 * @param {{ ratingId: 'again'|'hard'|'good'|'easy', confidence?: 'guess'|'unsure'|'sure', todayISO?: string }} params
 * @returns {{ nextState: object, diagnostics: object }}
 */
export function applySm2Review(current, { ratingId, confidence = "unsure", todayISO = getLocalTodayISO() }) {
  const base = { ...createInitialCardState(), ...(current || {}) };
  const ratingEntry = RATING_OPTIONS.find((r) => r.id === ratingId) || RATING_OPTIONS[2];
  const rawQuality = ratingEntry.quality;

  let effectiveQuality = rawQuality;
  let illusionTriggered = false;
  let fragileSuccess = false;

  if (rawQuality < 3 && confidence === "sure") {
    illusionTriggered = true;
  } else if (rawQuality >= 4 && confidence === "guess") {
    effectiveQuality = 3;
    fragileSuccess = true;
  }

  let { easeFactor, intervalDays, repetitions, lapses, illusionCount, toughOpen } = base;

  if (effectiveQuality < 3) {
    repetitions = 0;
    intervalDays = 0;
    lapses += 1;
    if (illusionTriggered) {
      illusionCount += 1;
      easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
    } else {
      easeFactor = Math.max(1.3, Number((easeFactor - 0.14).toFixed(2)));
    }
    if (lapses >= 3 || illusionTriggered) {
      toughOpen = true;
    }
  } else {
    // Formula SM-2 classica per EF
    const delta = 0.1 - (5 - effectiveQuality) * (0.08 + (5 - effectiveQuality) * 0.02);
    easeFactor = Math.max(1.3, Number((easeFactor + delta).toFixed(2)));

    if (repetitions === 0) {
      intervalDays = effectiveQuality === 5 ? 3 : 1;
    } else if (repetitions === 1) {
      intervalDays = effectiveQuality === 3 ? 3 : 6;
    } else if (effectiveQuality === 3) {
      intervalDays = Math.max(intervalDays + 1, Math.round(intervalDays * 1.2));
    } else if (effectiveQuality === 5) {
      intervalDays = Math.max(intervalDays + 2, Math.round(intervalDays * easeFactor * 1.15));
    } else {
      intervalDays = Math.max(intervalDays + 1, Math.round(intervalDays * easeFactor));
    }

    repetitions += 1;
    if (rawQuality >= 4 && confidence !== "guess") {
      toughOpen = false;
    }
  }

  let status = "learning";
  if (effectiveQuality >= 3) {
    if (repetitions >= 3 && intervalDays >= 14 && !toughOpen) {
      status = "mastered";
    } else {
      status = "review";
    }
  }

  const dueDateISO = addDaysISO(todayISO, intervalDays);

  return {
    nextState: {
      status,
      easeFactor,
      intervalDays,
      repetitions,
      dueDateISO,
      lapses,
      illusionCount,
      toughOpen,
      lastConfidence: confidence,
      lastReviewedISO: todayISO,
    },
    diagnostics: {
      rawQuality,
      effectiveQuality,
      illusionTriggered,
      fragileSuccess,
      resolvedTough: Boolean(base.toughOpen && !toughOpen),
    },
  };
}

/**
 * Calcola in anteprima gli intervalli mostrati sui 4 pulsanti di valutazione.
 * @param {object|null} current
 * @param {string} confidence
 * @param {string} todayISO
 * @returns {Record<'again'|'hard'|'good'|'easy', number>}
 */
export function previewIntervalDays(current, confidence = "unsure", todayISO = getLocalTodayISO()) {
  const out = {};
  for (const r of RATING_OPTIONS) {
    out[r.id] = applySm2Review(current, { ratingId: r.id, confidence, todayISO }).nextState.intervalDays;
  }
  return out;
}

/**
 * Formatta un numero di giorni in etichetta leggibile in italiano.
 * @param {number} days
 * @returns {string}
 */
export function formatIntervalLabel(days) {
  if (!days || days <= 0) return "Oggi";
  if (days === 1) return "1 giorno";
  if (days < 30) return `${days} giorni`;
  const months = Math.round(days / 30);
  return months === 1 ? "1 mese" : `${months} mesi`;
}
