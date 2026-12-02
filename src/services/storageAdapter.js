/**
 * Local-First StorageAdapter (chiave produzione `cot_unipa_studio_v1`,
 * automaticamente isolata su `cot_unipa_studio_sandbox_v1` in ambiente sandbox).
 * Isola la persistenza in localStorage dietro un'interfaccia sincrona/reattiva
 * predisposta per backup/ripristino JSON e futura estensione remota opzionale.
 */

import { getActiveStorageKey, PROD_STORAGE_KEY } from "../utils/sandboxMode.js?v=4";

export const STORAGE_KEY = PROD_STORAGE_KEY;
export const ACTIVE_STORAGE_KEY = getActiveStorageKey();
export const STATE_SCHEMA_VERSION = 1;

const VALID_FONT_SIZES = new Set(["normal", "large", "xlarge"]);
const VALID_SESSION_LIMITS = new Set([10, 15, 20]);

export const DEFAULT_COLOR_LEGEND = [
  { id: "c1", name: "Giallo", hex: "#fde047", meaning: "Concetti chiave e tesi centrali" },
  { id: "c2", name: "Verde", hex: "#86efac", meaning: "Nomi, date e dati essenziali" },
  { id: "c3", name: "Azzurro", hex: "#93c5fd", meaning: "Definizioni ed esempi pratici" },
];

function normalizeEnergyLevel(val) {
  const num = Number(val);
  if (num >= 1 && num <= 5) return Math.round(num);
  const str = String(val || "").toLowerCase();
  if (str.includes("alta")) return 5;
  if (str.includes("bassa")) return 2;
  return 3;
}

/**
 * Crea uno stato vuoto predefinito e coerente con lo schema v1.
 * @returns {object}
 */
export function createDefaultState() {
  return {
    schemaVersion: STATE_SCHEMA_VERSION,
    preferences: {
      fontSize: "normal",
      highReadabilityDsa: false,
      darkMode: false,
      sessionCardLimit: 15,
    },
    onboarding: {
      completedCheckup: false,
      dominantProfile: null,
      completedAt: null,
    },
    readingProgress: {
      readSections: [],
      completedHomework: [],
      lastVisitedSectionId: null,
    },
    srsCards: {},
    quizResults: {},
    activeSession: null,
    activityDays: [],
    feynmanCompleted: {},
    tools: {
      cornellNotes: [],
      mindMaps: [],
      colorCoding: {
        legend: DEFAULT_COLOR_LEGEND.map((item) => ({ ...item })),
        notes: [],
      },
      pecResponses: [],
      errorJournal: [],
      smartGoals: [],
      eisenhowerTasks: [],
      weeklyDiary: { entries: [] },
      mindsetReframes: [],
      customDecks: [],
    },
  };
}

/**
 * Valida e normalizza uno stato importato o letto da localStorage.
 * @param {unknown} raw
 * @returns {object}
 */
export function validateAndNormalizeState(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Formato backup non valido: oggetto JSON atteso.");
  }
  if (raw.schemaVersion !== undefined && raw.schemaVersion !== STATE_SCHEMA_VERSION) {
    throw new Error(`Versione schema non supportata: ${String(raw.schemaVersion)}.`);
  }

  const base = createDefaultState();
  const prefs = raw.preferences && typeof raw.preferences === "object" ? raw.preferences : {};
  const onboarding = raw.onboarding && typeof raw.onboarding === "object" ? raw.onboarding : {};
  const reading = raw.readingProgress && typeof raw.readingProgress === "object" ? raw.readingProgress : {};
  const tools = raw.tools && typeof raw.tools === "object" ? raw.tools : {};

  const limitNum = Number(prefs.sessionCardLimit);
  base.preferences = {
    fontSize: VALID_FONT_SIZES.has(prefs.fontSize) ? prefs.fontSize : "normal",
    highReadabilityDsa: Boolean(prefs.highReadabilityDsa),
    darkMode: Boolean(prefs.darkMode),
    sessionCardLimit: VALID_SESSION_LIMITS.has(limitNum) ? limitNum : 15,
  };

  base.onboarding = {
    completedCheckup: Boolean(onboarding.completedCheckup),
    dominantProfile: typeof onboarding.dominantProfile === "string" ? onboarding.dominantProfile : null,
    completedAt: typeof onboarding.completedAt === "string" ? onboarding.completedAt : null,
  };

  base.readingProgress = {
    readSections: Array.isArray(reading.readSections)
      ? [...new Set(reading.readSections.filter((s) => typeof s === "string"))]
      : [],
    completedHomework: Array.isArray(reading.completedHomework)
      ? [...new Set(reading.completedHomework.filter((s) => typeof s === "string"))]
      : [],
    lastVisitedSectionId:
      typeof reading.lastVisitedSectionId === "string" ? reading.lastVisitedSectionId : null,
  };

  if (raw.srsCards && typeof raw.srsCards === "object" && !Array.isArray(raw.srsCards)) {
    for (const [k, v] of Object.entries(raw.srsCards)) {
      if (v && typeof v === "object" && !Array.isArray(v)) {
        base.srsCards[k] = { ...v };
      }
    }
  }

  if (raw.quizResults && typeof raw.quizResults === "object" && !Array.isArray(raw.quizResults)) {
    for (const [k, v] of Object.entries(raw.quizResults)) {
      if (v && typeof v === "object" && !Array.isArray(v)) {
        base.quizResults[k] = { ...v };
      }
    }
  }

  if (
    raw.activeSession &&
    typeof raw.activeSession === "object" &&
    !Array.isArray(raw.activeSession) &&
    [1, 2, 3, 4].includes(Number(raw.activeSession.moduleId)) &&
    Array.isArray(raw.activeSession.queueIds)
  ) {
    base.activeSession = {
      ...raw.activeSession,
      moduleId: Number(raw.activeSession.moduleId),
    };
  }

  if (Array.isArray(raw.activityDays)) {
    base.activityDays = [...new Set(raw.activityDays.filter((d) => typeof d === "string"))];
  }

  if (raw.feynmanCompleted && typeof raw.feynmanCompleted === "object" && !Array.isArray(raw.feynmanCompleted)) {
    base.feynmanCompleted = { ...raw.feynmanCompleted };
  }

  const rawEntries =
    tools.weeklyDiary && typeof tools.weeklyDiary === "object" && Array.isArray(tools.weeklyDiary.entries)
      ? tools.weeklyDiary.entries
      : [];

  base.tools = {
    cornellNotes: Array.isArray(tools.cornellNotes) ? tools.cornellNotes : [],
    mindMaps: Array.isArray(tools.mindMaps) ? tools.mindMaps : [],
    colorCoding:
      tools.colorCoding && typeof tools.colorCoding === "object"
        ? {
            legend:
              Array.isArray(tools.colorCoding.legend) && tools.colorCoding.legend.length === 3
                ? tools.colorCoding.legend
                : DEFAULT_COLOR_LEGEND.map((item) => ({ ...item })),
            notes: Array.isArray(tools.colorCoding.notes) ? tools.colorCoding.notes : [],
          }
        : { legend: DEFAULT_COLOR_LEGEND.map((item) => ({ ...item })), notes: [] },
    pecResponses: Array.isArray(tools.pecResponses) ? tools.pecResponses : [],
    errorJournal: Array.isArray(tools.errorJournal) ? tools.errorJournal : [],
    smartGoals: Array.isArray(tools.smartGoals) ? tools.smartGoals : [],
    eisenhowerTasks: Array.isArray(tools.eisenhowerTasks) ? tools.eisenhowerTasks : [],
    weeklyDiary: {
      entries: rawEntries.map((e) => ({
        ...e,
        energy: normalizeEnergyLevel(e?.energy),
      })),
    },
    mindsetReframes: Array.isArray(tools.mindsetReframes) ? tools.mindsetReframes : [],
    customDecks: Array.isArray(tools.customDecks) ? tools.customDecks : [],
  };

  return base;
}

class StorageAdapter {
  constructor() {
    this.listeners = new Set();
    this.memoryFallback = null;
    this.persistRequested = false;
    this.state = this.loadInitialState();
  }

  loadInitialState() {
    try {
      const rawText = window.localStorage.getItem(ACTIVE_STORAGE_KEY);
      if (!rawText) return createDefaultState();
      return validateAndNormalizeState(JSON.parse(rawText));
    } catch {
      return createDefaultState();
    }
  }

  saveState(nextState) {
    this.state = nextState;
    try {
      window.localStorage.setItem(ACTIVE_STORAGE_KEY, JSON.stringify(nextState));
      if (!this.persistRequested && navigator.storage && typeof navigator.storage.persist === "function") {
        this.persistRequested = true;
        navigator.storage.persist().catch(() => {});
      }
    } catch {
      this.memoryFallback = nextState;
    }
    this.notify();
  }

  resetToDefault() {
    const fresh = createDefaultState();
    this.saveState(fresh);
    return fresh;
  }

  getState() {
    return this.state;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
    for (const fn of this.listeners) {
      fn(this.state);
    }
  }

  updatePreferences(partial) {
    const next = structuredClone(this.state);
    Object.assign(next.preferences, partial);
    const normalized = validateAndNormalizeState(next);
    this.saveState(normalized);
    return normalized.preferences;
  }

  setLastVisitedSection(sectionId) {
    if (!sectionId || this.state.readingProgress.lastVisitedSectionId === sectionId) return;
    const next = structuredClone(this.state);
    next.readingProgress.lastVisitedSectionId = sectionId;
    this.saveState(next);
  }

  toggleReadSection(sectionId, forceState = null) {
    const next = structuredClone(this.state);
    const list = new Set(next.readingProgress.readSections);
    const shouldAdd = forceState === null ? !list.has(sectionId) : Boolean(forceState);
    if (shouldAdd) {
      list.add(sectionId);
    } else {
      list.delete(sectionId);
    }
    next.readingProgress.readSections = [...list];
    this.saveState(next);
    return shouldAdd;
  }

  toggleHomework(taskId, forceState = null) {
    const next = structuredClone(this.state);
    const list = new Set(next.readingProgress.completedHomework);
    const shouldAdd = forceState === null ? !list.has(taskId) : Boolean(forceState);
    if (shouldAdd) {
      list.add(taskId);
    } else {
      list.delete(taskId);
    }
    next.readingProgress.completedHomework = [...list];
    this.saveState(next);
    return shouldAdd;
  }

  saveOnboardingCheckup(dominantProfile) {
    const next = structuredClone(this.state);
    next.onboarding = {
      completedCheckup: true,
      dominantProfile,
      completedAt: new Date().toISOString(),
    };
    this.saveState(next);
    return next.onboarding;
  }

  saveCardReview(cardId, nextCardState, dateISO) {
    const next = structuredClone(this.state);
    next.srsCards[cardId] = nextCardState;
    if (dateISO && !next.activityDays.includes(dateISO)) {
      next.activityDays.push(dateISO);
    }
    this.saveState(next);
    return next.srsCards[cardId];
  }

  saveActiveSession(sessionObj) {
    const next = structuredClone(this.state);
    next.activeSession = sessionObj
      ? { ...sessionObj, updatedAtISO: new Date().toISOString() }
      : null;
    this.saveState(next);
    return next.activeSession;
  }

  clearActiveSession() {
    if (!this.state.activeSession) return;
    const next = structuredClone(this.state);
    next.activeSession = null;
    this.saveState(next);
  }

  saveQuizAttempt(questionId, attemptObj, dateISO) {
    const next = structuredClone(this.state);
    next.quizResults[questionId] = {
      ...attemptObj,
      lastAttemptISO: dateISO || new Date().toISOString().slice(0, 10),
    };
    if (dateISO && !next.activityDays.includes(dateISO)) {
      next.activityDays.push(dateISO);
    }
    this.saveState(next);
    return next.quizResults[questionId];
  }

  saveFeynmanAttempt(promptId, { notesText, checkedPoints }, dateISO) {
    const next = structuredClone(this.state);
    next.feynmanCompleted[promptId] = {
      notesText: String(notesText || ""),
      checkedPoints: Array.isArray(checkedPoints) ? [...checkedPoints] : [],
      lastAttemptISO: dateISO || new Date().toISOString().slice(0, 10),
    };
    if (dateISO && !next.activityDays.includes(dateISO)) {
      next.activityDays.push(dateISO);
    }
    this.saveState(next);
    return next.feynmanCompleted[promptId];
  }

  updateTools(updaterFn, recordTodayISO = null) {
    const next = structuredClone(this.state);
    updaterFn(next.tools);
    if (recordTodayISO && !next.activityDays.includes(recordTodayISO)) {
      next.activityDays.push(recordTodayISO);
    }
    const normalized = validateAndNormalizeState(next);
    this.saveState(normalized);
    return normalized.tools;
  }

  exportBackupJson() {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        app: "COT-UniPa-Metodo-Studio",
        ...this.state,
      },
      null,
      2
    );
  }

  importBackupJson(rawText) {
    const parsed = JSON.parse(rawText);
    const normalized = validateAndNormalizeState(parsed);
    this.saveState(normalized);
    return normalized;
  }
}

export const storageAdapter = new StorageAdapter();
