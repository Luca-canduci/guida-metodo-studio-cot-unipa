/**
 * Cassetta degli Attrezzi Operativa COT UniPa (Milestone 3B).
 * 4 ambienti pratici per applicare subito il metodo ai propri esami:
 *  - focus: Timer Pomodoro, Respirazione a Scatola 4-4-4-4 e Pausa Mindfulness
 *  - cornell: Foglio Cornell, Codifica a 3 Colori, Mappe Mentali/Concettuali, P-E-C ed Errori
 *  - pianificatore: Obiettivi S.M.A.R.T. e Matrice di Eisenhower
 *  - diario: Planner Settimanale (Energia 1-5), Mindset e Mazzi Flashcard Personali (SM-2)
 */

import { DEFAULT_COLOR_LEGEND } from "../services/storageAdapter.js?v=4";
import { bindTablistKeyboard, escapeHtml } from "../utils/dataService.js?v=4";
import {
  applySm2Review,
  CONFIDENCE_OPTIONS,
  formatIntervalLabel,
  getLocalTodayISO,
  previewIntervalDays,
  RATING_OPTIONS,
} from "../utils/sm2.js?v=4";

const TOOL_CATALOG = [
  { id: "focus", label: "Focus e Respiro", defaultTab: "pomodoro" },
  { id: "cornell", label: "Appunti, Colori, Mappe e P-E-C", defaultTab: "cornell" },
  { id: "pianificatore", label: "Obiettivi ed Eisenhower", defaultTab: "smart" },
  { id: "diario", label: "Planner, Mindset e Mazzi", defaultTab: "diary" },
];

const ERROR_GUIDANCE = {
  conoscenza: "Azione consigliata: ristudia questo punto a libro chiuso con SQ3R o spiegandolo a voce alta.",
  richiamo: "Azione consigliata: trasforma il concetto in una domanda flashcard e ripassalo a intervalli crescenti.",
  applicazione: "Azione consigliata: svolgi più esercizi o simula casi pratici ('cosa cambia se...').",
  distrazione: "Azione consigliata: rallenta nella lettura della traccia scritta o fai 3-5 secondi di pausa prima di rispondere all'orale.",
};

const MINDSET_SUGGESTIONS = [
  "Non sono portato per questa materia.",
  "Se prendo un voto basso significa che non valgo abbastanza.",
  "Se il docente mi interrompe all'orale ho già sbagliato tutto.",
  "Ho studiato tanto, quindi dovrei ricordare tutto al primo colpo.",
];

const WEEK_DAYS = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];

const ENERGY_DESCRIPTIONS = {
  1: "1 · Molto bassa (pausa o micro-riordino)",
  2: "2 · Bassa (ripasso leggero o schede)",
  3: "3 · Media (lettura attiva e appunti)",
  4: "4 · Alta (studio intenso e sintesi)",
  5: "5 · Massima (Deep Work o simulazione)",
};

const MAP_BRANCH_COLORS = [
  { id: "#1E4E79", label: "Blu Navy" },
  { id: "#15803D", label: "Verde" },
  { id: "#C2410C", label: "Arancione" },
  { id: "#6D28D9", label: "Viola" },
  { id: "#0369A1", label: "Azzurro" },
];

const CONCEPT_LINK_SUGGESTIONS = [
  "è composto da",
  "richiede",
  "determina",
  "causa",
  "si distingue da",
  "porta a",
];

const COLOR_CODING_SAMPLES = [
  {
    id: "carico",
    label: "Testo 1: Carico Cognitivo (Metodologia)",
    title: "I tre tipi di carico cognitivo nello studio",
    text: "La Teoria del Carico Cognitivo, formulata da John Sweller nel 1988, descrive i limiti della memoria di lavoro. Si definisce Carico Intrinseco la difficoltà naturale e inevitabile legata alla complessità dell'argomento. Il Carico Estraneo nasce invece da spiegazioni confuse, distrazioni ambientali o notifiche che sprecano attenzione. Il Carico Pertinente è infine lo sforzo mentale utile investito nel collegare i concetti in schemi duraturi. Sottolineare solo dopo la prima lettura libera risorse preziose per il Carico Pertinente.",
  },
  {
    id: "contratto",
    label: "Testo 2: Il Contratto (Diritto Privato)",
    title: "Nozione e requisiti essenziali del contratto",
    text: "Il contratto è l'accordo di due o più parti per costituire, regolare o estinguere tra loro un rapporto giuridico patrimoniale. Secondo l'articolo 1325 del Codice Civile i quattro requisiti essenziali sono accordo, causa, oggetto e forma quando prescritta a pena di nullità. L'oggetto del contratto deve essere sempre possibile, lecito e determinato o determinabile. Se manca uno dei requisiti essenziali il contratto è nullo e non produce effetti giuridici. Al contrario, un vizio del consenso come errore, violenza o dolo rende il contratto annullabile entro cinque anni.",
  },
];

function parseSlotStartMinutes(slotStr) {
  const m = String(slotStr || "").match(/(\d{1,2})(?:[:.](\d{2}))?/);
  if (!m) return 9999;
  const hh = Math.min(23, Math.max(0, Number(m[1]) || 0));
  const mm = Math.min(59, Math.max(0, Number(m[2]) || 0));
  return hh * 60 + mm;
}

function normalizeEnergyInt(val) {
  const n = Math.round(Number(val));
  if (Number.isFinite(n) && n >= 1 && n <= 5) return n;
  const raw = String(val || "").toLowerCase();
  if (raw.includes("alta")) return 5;
  if (raw.includes("bassa")) return 2;
  return 3;
}

function splitPassageToSegments(text) {
  const raw = String(text || "").trim();
  if (!raw) return [];
  const parts = raw.match(/[^.!?\n]+(?:[.!?]+|$)/g) || [raw];
  return parts
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((clause) => ({ text: clause, colorId: null }));
}

function createEmptyMapDraft(mapType = "mind") {
  return {
    id: "",
    mapType: mapType === "concept" ? "concept" : "mind",
    title: "",
    rootNode: "",
    branches: [],
    propositions: [],
  };
}

function createGuidedMapExample(mode) {
  if (mode === "concept") {
    return {
      id: "",
      mapType: "concept",
      title: "Il Contratto: struttura e patologie",
      rootNode: "Contratto",
      branches: [],
      propositions: [
        { id: "gp-1", from: "Contratto", linkWord: "è un", to: "Accordo patrimoniale", isCrossLink: false },
        { id: "gp-2", from: "Contratto", linkWord: "richiede", to: "4 Requisiti essenziali", isCrossLink: false },
        { id: "gp-3", from: "4 Requisiti essenziali", linkWord: "se mancanti causano", to: "Nullità", isCrossLink: false },
        { id: "gp-4", from: "Vizio del consenso", linkWord: "causa", to: "Annullabilità", isCrossLink: false },
        { id: "gp-5", from: "Nullità", linkWord: "si distingue da", to: "Annullabilità", isCrossLink: true },
        { id: "gp-6", from: "Inadempimento", linkWord: "porta a", to: "Risoluzione", isCrossLink: true },
      ],
    };
  }
  return {
    id: "",
    mapType: "mind",
    title: "Il Contratto (Diritto Privato)",
    rootNode: "CONTRATTO",
    branches: [
      { id: "gb-1", label: "REQUISITI", color: "#1E4E79", subitems: ["Accordo", "Causa", "Oggetto", "Forma"] },
      { id: "gb-2", label: "EFFETTI", color: "#15803D", subitems: ["Vincolo", "Trasferimento", "Obblighi"] },
      { id: "gb-3", label: "PATOLOGIE", color: "#C2410C", subitems: ["Nullità !", "Annullabilità", "Risoluzione"] },
      { id: "gb-4", label: "ESEMPI", color: "#6D28D9", subitems: ["Vendita", "Locazione", "Mutuo"] },
    ],
    propositions: [],
  };
}

// Stato effimero di sessione per timer, foglio selezionato e mazzo personale attivo
const ui = {
  toolId: "focus",
  tabId: "pomodoro",

  // Timer Pomodoro
  pomoFocusMin: 25,
  pomoBreakMin: 5,
  pomoPhase: "focus", // 'focus' | 'break'
  pomoSecondsLeft: 25 * 60,
  pomoRunning: false,
  pomoCycle: 1,
  pomoGoal: "",
  pomoParking: "",
  pomoTimerId: null,

  // Box Breathing
  breathTotalSec: 120,
  breathElapsed: 0,
  breathRunning: false,
  breathContext: "orale",
  breathTimerId: null,

  // Mindfulness
  mindMin: 3,
  mindSecondsLeft: 180,
  mindRunning: false,
  mindTimerId: null,

  // Cornell, Colori, Mappe, P-E-C & Errori
  activeCornellId: null,
  cornellCoverNotes: false,
  activeColorNoteId: "",
  colorStep: "read", // 'read' | 'highlight'
  selectedColorId: "c1",
  colorDraftTitle: COLOR_CODING_SAMPLES[0].title,
  colorDraftSegments: splitPassageToSegments(COLOR_CODING_SAMPLES[0].text),
  colorSaveMsg: "",
  activeMapId: "",
  mapDraft: createGuidedMapExample("mind"),
  mapSaveMsg: "",
  pecMode: "orale",
  pecTimerSec: 0,
  pecTimerRunning: false,
  pecTimerId: null,
  errorFilter: "all",

  // Planner Settimanale & Energia 1..5
  diaryDayFilter: "all",
  diaryPresetDay: "Lunedì",
  diaryEnergy: 3,

  // Mazzi personali (SM-2)
  activeDeckId: null,
  deckStudyQueue: [],
  deckStudyIdx: 0,
  deckStudyActive: false,
  deckConfidence: null,
  deckRevealed: false,
  deckFeedback: null,
};

function clearFocusInterval(kind) {
  if (kind === "pomo" && ui.pomoTimerId) {
    window.clearInterval(ui.pomoTimerId);
    ui.pomoTimerId = null;
  }
  if (kind === "breath" && ui.breathTimerId) {
    window.clearInterval(ui.breathTimerId);
    ui.breathTimerId = null;
  }
  if (kind === "mind" && ui.mindTimerId) {
    window.clearInterval(ui.mindTimerId);
    ui.mindTimerId = null;
  }
  if (kind === "pec" && ui.pecTimerId) {
    window.clearInterval(ui.pecTimerId);
    ui.pecTimerId = null;
  }
}

export function cleanupToolsTimers() {
  clearFocusInterval("pomo");
  clearFocusInterval("breath");
  clearFocusInterval("mind");
  clearFocusInterval("pec");
  ui.pomoRunning = false;
  ui.breathRunning = false;
  ui.mindRunning = false;
  ui.pecTimerRunning = false;
}

function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(528, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.65);
  } catch {
    // Audio opzionale: ignora silenziosamente se bloccato dal browser
  }
}

function formatMMSS(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export function syncToolsRoute(toolId, queryParams) {
  const validTool = TOOL_CATALOG.find((t) => t.id === toolId) || TOOL_CATALOG[0];
  const requestedTab = queryParams.get("tab");

  if (ui.toolId !== validTool.id) {
    cleanupToolsTimers();
    ui.toolId = validTool.id;
    ui.tabId = requestedTab || validTool.defaultTab;
  } else if (requestedTab) {
    ui.tabId = requestedTab;
  }

  const allowedTabs = {
    focus: ["pomodoro", "breathing", "mindfulness"],
    cornell: ["cornell", "colors", "maps", "pec", "errors"],
    pianificatore: ["smart", "eisenhower"],
    diario: ["diary", "mindset", "decks"],
  };
  if (!allowedTabs[ui.toolId].includes(ui.tabId)) {
    ui.tabId = validTool.defaultTab;
  }
}

function renderSubTabs(tabs) {
  return `
    <div class="trainer-tabs no-print" role="tablist">
      ${tabs
        .map(
          (t) => `
        <button type="button" role="tab" class="trainer-tab-btn" data-tool-subtab="${escapeHtml(
          t.id
        )}" aria-selected="${ui.tabId === t.id ? "true" : "false"}">${escapeHtml(t.label)}</button>`
        )
        .join("")}
    </div>`;
}

// ============================================================================
// 1. FOCUS STUDIO (Pomodoro + Box Breathing + Mindfulness)
// ============================================================================
function renderFocusTool() {
  const tabsHtml = renderSubTabs([
    { id: "pomodoro", label: "Timer Pomodoro" },
    { id: "breathing", label: "Respirazione a Scatola (4-4-4-4)" },
    { id: "mindfulness", label: "Pausa Mindfulness" },
  ]);

  if (ui.tabId === "pomodoro") {
    const cyclesHtml = [1, 2, 3, 4]
      .map(
        (n) =>
          `<span class="cycle-pip ${n < ui.pomoCycle ? "is-done" : n === ui.pomoCycle ? "is-now" : ""}" title="Ciclo ${n}">${n}</span>`
      )
      .join("");

    return `
      ${tabsHtml}
      <div class="tool-split-grid">
        <section class="trainer-stage-card" aria-labelledby="pomo-heading">
          <div class="trainer-card-meta">
            <span id="pomo-heading"><strong>${
              ui.pomoPhase === "focus" ? "Sessione di studio" : "Pausa attiva senza schermo"
            }</strong></span>
            <div class="cycle-row" aria-label="Ciclo Pomodoro corrente">${cyclesHtml}</div>
          </div>

          <div class="filter-pills" style="margin-bottom:14px;" role="group" aria-label="Scegli ritmo Pomodoro">
            ${[
              [25, 5, "Standard 25 / 5"],
              [40, 10, "Intensivo 40 / 10"],
              [50, 15, "Studio profondo 50 / 15"],
            ]
              .map(
                ([f, b, lbl]) => `
              <button type="button" class="btn-pill" data-pomo-preset="${f}-${b}" aria-pressed="${
                  ui.pomoFocusMin === f && ui.pomoBreakMin === b ? "true" : "false"
                }">${lbl}</button>`
              )
              .join("")}
          </div>

          <div class="timer-display-box ${ui.pomoPhase === "break" ? "is-break" : ""}">
            <div id="pomo-clock" class="timer-clock">${formatMMSS(ui.pomoSecondsLeft)}</div>
            <p id="pomo-phase-note" class="muted" style="margin:4px 0 0;">
              ${
                ui.pomoPhase === "focus"
                  ? "Lascia il telefono lontano e concentrati su un solo compito."
                  : "Alzati, bevi acqua, guarda lontano e fai un po' di movimento senza schermi."
              }
            </p>
          </div>

          <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:16px;">
            <button type="button" id="pomo-start-pause" class="btn btn-primary">
              ${ui.pomoRunning ? "Metti in pausa" : "Avvia timer"}
            </button>
            <button type="button" id="pomo-switch-phase" class="btn btn-secondary">
              ${ui.pomoPhase === "focus" ? "Passa alla pausa" : "Torna allo studio"}
            </button>
            <button type="button" id="pomo-reset" class="btn btn-secondary">Ricomincia</button>
          </div>
        </section>

        <aside class="trainer-stage-card" aria-label="Supporto alla concentrazione">
          <label for="pomo-goal-input" class="confidence-label">Il tuo obiettivo concreto per questo blocco</label>
          <input id="pomo-goal-input" type="text" class="search-input" value="${escapeHtml(
            ui.pomoGoal
          )}" placeholder="Es. Capire e schematizzare le pagine 24-32..." style="margin-bottom:16px;" />

          <label for="pomo-parking-input" class="confidence-label">Parcheggio pensieri intrusivi</label>
          <p class="muted" style="font-size:0.82rem; margin:0 0 8px;">Se ti viene in mente una faccenda da fare, annotala qui e torna subito sul libro: liberi la memoria di lavoro.</p>
          <textarea id="pomo-parking-input" class="feynman-textarea" rows="4" placeholder="Es. Rispondere alla segreteria dopo la pausa...">${escapeHtml(
            ui.pomoParking
          )}</textarea>

          <div style="margin-top:14px;">
            <a href="#/guida/sezione/cap-1-4-3" class="btn btn-secondary btn-sm">Leggi il metodo nel Cap. 1.4.3</a>
          </div>
        </aside>
      </div>`;
  }

  if (ui.tabId === "breathing") {
    const stepIdx = Math.floor((ui.breathElapsed % 16) / 4);
    const stepLabels = [
      { title: "Inspira lentamente dal naso", sub: "1 · 2 · 3 · 4", scale: 1.18, color: "var(--phase-1)" },
      { title: "Trattieni con calma", sub: "1 · 2 · 3 · 4", scale: 1.18, color: "var(--cot-navy)" },
      { title: "Espira morbido", sub: "1 · 2 · 3 · 4", scale: 0.85, color: "var(--phase-2)" },
      { title: "Resta a polmoni vuoti", sub: "1 · 2 · 3 · 4", scale: 0.85, color: "var(--cot-slate)" },
    ];
    const curStep = ui.breathRunning ? stepLabels[stepIdx] : { title: "Pronto per iniziare", sub: "Ciclo 4 · 4 · 4 · 4", scale: 1, color: "var(--cot-navy)" };
    const secLeft = Math.max(0, ui.breathTotalSec - ui.breathElapsed);

    return `
      ${tabsHtml}
      <div class="tool-split-grid">
        <section class="trainer-stage-card" aria-labelledby="breath-heading">
          <div class="trainer-card-meta">
            <span id="breath-heading"><strong>Respirazione a Scatola (4-4-4-4)</strong></span>
            <span id="breath-remaining">${formatMMSS(secLeft)}</span>
          </div>

          <div class="filter-pills" style="margin-bottom:14px;" role="group" aria-label="Durata esercizio di respirazione">
            ${[60, 120, 180]
              .map(
                (s) => `
              <button type="button" class="btn-pill" data-breath-dur="${s}" aria-pressed="${
                  ui.breathTotalSec === s ? "true" : "false"
                }">${s / 60} ${s === 60 ? "minuto" : "minuti"}</button>`
              )
              .join("")}
          </div>

          <div class="breath-stage">
            <div id="breath-orb" class="breath-orb" style="transform:scale(${curStep.scale}); border-color:${curStep.color};">
              <strong id="breath-phase-title">${escapeHtml(curStep.title)}</strong>
              <span id="breath-phase-sub">${escapeHtml(
                ui.breathRunning ? `Secondo ${(ui.breathElapsed % 4) + 1} di 4` : curStep.sub
              )}</span>
            </div>
          </div>

          <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap; margin-top:16px;">
            <button type="button" id="breath-toggle" class="btn btn-primary">
              ${ui.breathRunning ? "Ferma" : "Avvia respirazione guidata"}
            </button>
            <button type="button" id="breath-reset" class="btn btn-secondary">Azzera</button>
          </div>
        </section>

        <aside class="trainer-stage-card">
          <h2 class="section-heading" style="font-size:1.08rem;">Ancoraggio Fisico prima della prova</h2>
          <div class="filter-pills" style="margin:10px 0 14px;" role="group" aria-label="Tipo di esame">
            <button type="button" class="btn-pill" data-breath-ctx="orale" aria-pressed="${
              ui.breathContext === "orale" ? "true" : "false"
            }">Esame orale</button>
            <button type="button" class="btn-pill" data-breath-ctx="scritto" aria-pressed="${
              ui.breathContext === "scritto" ? "true" : "false"
            }">Esame scritto</button>
          </div>
          ${
            ui.breathContext === "orale"
              ? `<ul style="padding-left:18px; display:grid; gap:8px; font-size:0.9rem;">
                   <li><strong>In corridoio:</strong> fai 1-2 minuti di respiro 4-4-4-4 prima che tocchi a te.</li>
                   <li><strong>Appena ti siedi:</strong> pianta bene entrambi i piedi a terra, posa le mani composte, rilassa le spalle.</li>
                   <li><strong>Prima di parlare:</strong> concediti 3–5 secondi di silenzio con un espiro lento per ordinare la risposta.</li>
                 </ul>`
              : `<ul style="padding-left:18px; display:grid; gap:8px; font-size:0.9rem;">
                   <li><strong>Al banco:</strong> percepisci il peso sulla sedia, i piedi a terra e la penna tra le dita.</li>
                   <li><strong>Prima di scrivere:</strong> dedica i primi minuti a leggere tutte le domande partendo da quella più sicura.</li>
                   <li><strong>Se incontri un blocco:</strong> passa alla domanda successiva per lasciare agire il richiamo associativo.</li>
                 </ul>`
          }
          <div style="margin-top:14px;">
            <a href="#/guida/sezione/cap-3-4" class="btn btn-secondary btn-sm">Approfondisci nel Cap. 3.4</a>
          </div>
        </aside>
      </div>`;
  }

  // Tab mindfulness
  return `
    ${tabsHtml}
    <div class="tool-split-grid">
      <section class="trainer-stage-card" aria-labelledby="mind-heading">
        <div class="trainer-card-meta">
          <span id="mind-heading"><strong>Pausa Mindfulness per ritrovare lucidità</strong></span>
        </div>
        <div class="filter-pills" style="margin-bottom:14px;" role="group" aria-label="Durata pratica">
          ${[2, 3, 5]
            .map(
              (m) => `
            <button type="button" class="btn-pill" data-mind-dur="${m}" aria-pressed="${
                ui.mindMin === m ? "true" : "false"
              }">${m} minuti</button>`
            )
            .join("")}
        </div>
        <div class="timer-display-box">
          <div id="mind-clock" class="timer-clock">${formatMMSS(ui.mindSecondsLeft)}</div>
          <p class="muted" style="margin:4px 0 0;">Chiudi gli occhi o posa lo sguardo su un punto neutro e segui il respiro naturale.</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:16px;">
          <button type="button" id="mind-toggle" class="btn btn-primary">${
            ui.mindRunning ? "Metti in pausa" : "Avvia pratica"
          }</button>
          <button type="button" id="mind-reset" class="btn btn-secondary">Ricomincia</button>
        </div>
      </section>

      <aside class="trainer-stage-card">
        <h2 class="section-heading" style="font-size:1.08rem;">Il Ciclo della Consapevolezza (Cap. 4.2)</h2>
        <ol style="padding-left:20px; display:grid; gap:8px; font-size:0.9rem;">
          <li><strong>Ancora l'attenzione:</strong> nota l'aria che entra ed esce dal respiro.</li>
          <li><strong>La mente vaga:</strong> è normale pensare allo studio o ad altro — non è un errore.</li>
          <li><strong>Accorgitene con gentilezza:</strong> riconosci la distrazione senza giudicarti.</li>
          <li><strong>Ritorna:</strong> riporta l'attenzione al respiro; ogni ritorno allena la concentrazione.</li>
        </ol>
        <div style="margin-top:14px;">
          <a href="#/guida/sezione/cap-4-2" class="btn btn-secondary btn-sm">Leggi il Cap. 4.2</a>
        </div>
      </aside>
    </div>`;
}

// ============================================================================
// 2. LABORATORIO CORNELL, RISPOSTA P-E-C & DIARIO ERRORI
// ============================================================================
function clipLabel(text, maxLen = 18) {
  const s = String(text || "").trim();
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

function renderMindMapSvg(draft) {
  const rootLabel = clipLabel(draft.rootNode || "TEMA CENTRALE", 18).toUpperCase();
  const branches = Array.isArray(draft.branches) ? draft.branches : [];
  const n = branches.length;
  const W = 780;
  const H = 480;
  const cx = W / 2;
  const cy = H / 2;

  let shapes = "";
  if (n === 0) {
    shapes = `<text x="${cx}" y="372" text-anchor="middle" fill="#64748b" font-size="14" font-family="Montserrat, sans-serif">Aggiungi almeno un ramo principale dal pannello a sinistra</text>`;
  } else {
    const startAngle = n === 1 ? 0 : n === 2 ? Math.PI : -Math.PI / 4;
    branches.forEach((branch, idx) => {
      const ang = startAngle + (2 * Math.PI * idx) / n;
      const distX = n === 2 ? 175 : 148;
      const distY = n === 2 ? 0 : 122;
      const bx = cx + Math.cos(ang) * distX;
      const by = cy + Math.sin(ang) * distY;
      const ctrlX = cx + Math.cos(ang) * (distX * 0.45) - Math.sin(ang) * 20;
      const ctrlY = cy + Math.sin(ang) * (distY * 0.45) + Math.cos(ang) * 20;
      const color = branch.color || "#1E4E79";
      const labelText = clipLabel(branch.label || "RAMO", 16).toUpperCase();
      const pillW = Math.max(88, Math.min(144, labelText.length * 7.8 + 24));

      // Curva principale
      shapes += `<path d="M ${cx} ${cy} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}" fill="none" stroke="${escapeHtml(color)}" stroke-width="5" stroke-linecap="round" />`;

      // Sotto-rami disposti lateralmente in pila ordinata (zero sovrapposizioni)
      const subs = (branch.subitems || []).slice(0, 5);
      const goRight = Math.cos(ang) >= -0.05;
      const dirX = goRight ? 1 : -1;
      subs.forEach((sub, sIdx) => {
        const subText = clipLabel(sub, 16);
        const subW = Math.max(66, Math.min(126, subText.length * 6.5 + 18));
        const offsetY = (sIdx - (subs.length - 1) / 2) * 30;
        const sxCenterRaw = bx + dirX * (pillW / 2 + subW / 2 + 28);
        const sxCenter = Math.max(16 + subW / 2, Math.min(W - 16 - subW / 2, sxCenterRaw));
        const sy = Math.max(24, Math.min(H - 24, by + offsetY));
        const edgeStartX = bx + dirX * (pillW / 2 - 4);
        const edgeEndX = sxCenter - dirX * (subW / 2);
        const midX = (edgeStartX + edgeEndX) / 2;

        shapes += `<path d="M ${edgeStartX.toFixed(1)} ${by.toFixed(1)} Q ${midX.toFixed(1)} ${sy.toFixed(1)} ${edgeEndX.toFixed(1)} ${sy.toFixed(1)}" fill="none" stroke="${escapeHtml(color)}" stroke-width="1.8" stroke-opacity="0.82" />`;
        shapes += `<rect x="${(sxCenter - subW / 2).toFixed(1)}" y="${(sy - 12).toFixed(1)}" width="${subW.toFixed(1)}" height="24" rx="12" fill="#f8fafc" stroke="${escapeHtml(color)}" stroke-width="1.4" />`;
        shapes += `<text x="${sxCenter.toFixed(1)}" y="${(sy + 4).toFixed(1)}" text-anchor="middle" fill="#1e293b" font-size="11" font-weight="600" font-family="Montserrat, sans-serif">${escapeHtml(subText)}</text>`;
      });

      // Nodo ramo
      shapes += `<rect x="${(bx - pillW / 2).toFixed(1)}" y="${(by - 16).toFixed(1)}" width="${pillW.toFixed(1)}" height="32" rx="16" fill="${escapeHtml(color)}" />`;
      shapes += `<text x="${bx.toFixed(1)}" y="${(by + 4.5).toFixed(1)}" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="800" font-family="Montserrat, sans-serif">${escapeHtml(labelText)}</text>`;
    });
  }

  const rootW = Math.max(122, Math.min(182, rootLabel.length * 8.4 + 32));
  const centerNode = `
    <rect x="${(cx - rootW / 2).toFixed(1)}" y="${cy - 25}" width="${rootW.toFixed(1)}" height="50" rx="25" fill="#1E4E79" stroke="#ffffff" stroke-width="3" />
    <text x="${cx}" y="${cy + 5}" text-anchor="middle" fill="#ffffff" font-size="14" font-weight="800" font-family="Montserrat, sans-serif">${escapeHtml(rootLabel)}</text>
  `;

  return `
    <svg viewBox="0 0 ${W} ${H}" class="map-svg-canvas" role="img" aria-label="Anteprima grafica della Mappa Mentale su ${escapeHtml(rootLabel)}">
      <rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5" />
      ${shapes}
      ${centerNode}
    </svg>`;
}

function renderConceptMapSvg(draft) {
  const rootName = String(draft.rootNode || "Concetto Radice").trim();
  const props = Array.isArray(draft.propositions) ? draft.propositions : [];

  const nodesOrder = [];
  const addNode = (label) => {
    const clean = String(label || "").trim();
    if (clean && !nodesOrder.includes(clean)) nodesOrder.push(clean);
  };
  addNode(rootName);
  props.forEach((p) => {
    addNode(p.from);
    addNode(p.to);
  });

  // Calcolo livelli gerarchici via BFS sui legami principali
  const depthMap = new Map([[rootName, 0]]);
  const queue = [rootName];
  while (queue.length > 0) {
    const curr = queue.shift();
    const d = depthMap.get(curr) || 0;
    props
      .filter((p) => !p.isCrossLink && p.from.trim() === curr)
      .forEach((p) => {
        const target = p.to.trim();
        if (target && !depthMap.has(target)) {
          depthMap.set(target, d + 1);
          queue.push(target);
        }
      });
  }
  nodesOrder.forEach((name) => {
    if (!depthMap.has(name)) depthMap.set(name, 1);
  });

  const levels = new Map();
  nodesOrder.forEach((name) => {
    const lvl = Math.min(4, depthMap.get(name) || 0);
    if (!levels.has(lvl)) levels.set(lvl, []);
    levels.get(lvl).push(name);
  });

  const maxPerLevel = Math.max(1, ...Array.from(levels.values()).map((arr) => arr.length));
  const svgW = Math.max(760, maxPerLevel * 205 + 60);
  const maxLvl = Math.max(0, ...levels.keys());
  const svgHeight = Math.max(330, (maxLvl + 1) * 116 + 44);
  const pos = new Map();
  levels.forEach((names, lvl) => {
    const y = 48 + lvl * 114;
    const count = names.length;
    names.forEach((name, idx) => {
      const marginX = 115;
      const x = count === 1 ? svgW / 2 : marginX + (idx * (svgW - marginX * 2)) / (count - 1);
      pos.set(name, { x, y });
    });
  });

  let edgesSvg = "";
  if (props.length === 0) {
    edgesSvg = `<text x="${svgW / 2}" y="170" text-anchor="middle" fill="#64748b" font-size="14" font-family="Montserrat, sans-serif">Aggiungi proposizioni [Da] —(legame)→ [A] per costruire la rete gerarchica</text>`;
  } else {
    props.forEach((p, idx) => {
      const p1 = pos.get(p.from.trim());
      const p2 = pos.get(p.to.trim());
      if (!p1 || !p2) return;
      const isCross = Boolean(p.isCrossLink);
      const stroke = isCross ? "#6D28D9" : "#1E4E79";
      const marker = isCross ? "url(#cm-arrow-cross)" : "url(#cm-arrow)";
      const sameRow = Math.abs(p1.y - p2.y) < 10;
      const curveShiftX = isCross && !sameRow ? (idx % 2 === 0 ? 48 : -48) : 0;
      const curveShiftY = sameRow ? (idx % 2 === 0 ? 44 : -44) : isCross ? -22 : 0;
      const mx = (p1.x + p2.x) / 2 + curveShiftX;
      const my = (p1.y + p2.y) / 2 + curveShiftY;
      const startY = sameRow ? p1.y : p1.y + 18;
      const endY = sameRow ? p2.y : p2.y - 21;
      const dPath = isCross || sameRow
        ? `M ${p1.x.toFixed(1)} ${startY.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${p2.x.toFixed(1)} ${endY.toFixed(1)}`
        : `M ${p1.x.toFixed(1)} ${startY.toFixed(1)} L ${p2.x.toFixed(1)} ${endY.toFixed(1)}`;
      const linkTxt = clipLabel(p.linkWord || "collega", 18);
      const pillW = Math.max(66, Math.min(144, linkTxt.length * 6.5 + 16));
      const labelX = isCross || sameRow ? (p1.x + p2.x + mx * 2) / 4 : (p1.x + p2.x) / 2;
      const labelY = isCross || sameRow ? (startY + endY + my * 2) / 4 : (startY + endY) / 2;

      edgesSvg += `<path d="${dPath}" fill="none" stroke="${stroke}" stroke-width="2.1" ${isCross ? 'stroke-dasharray="5,4"' : ""} marker-end="${marker}" />`;
      edgesSvg += `<rect x="${(labelX - pillW / 2).toFixed(1)}" y="${(labelY - 10).toFixed(1)}" width="${pillW.toFixed(1)}" height="20" rx="10" fill="${isCross ? "#f5f3ff" : "#f8fafc"}" stroke="${stroke}" stroke-width="1" />`;
      edgesSvg += `<text x="${labelX.toFixed(1)}" y="${(labelY + 3.5).toFixed(1)}" text-anchor="middle" fill="${stroke}" font-size="10.5" font-style="italic" font-weight="700" font-family="Montserrat, sans-serif">${escapeHtml(linkTxt)}</text>`;
    });
  }

  let nodesSvg = "";
  nodesOrder.forEach((name) => {
    const coord = pos.get(name);
    if (!coord) return;
    const isRoot = name === rootName;
    const txt = clipLabel(name, 20);
    const boxW = Math.max(106, Math.min(182, txt.length * 7.2 + 24));
    nodesSvg += `<rect x="${(coord.x - boxW / 2).toFixed(1)}" y="${(coord.y - 18).toFixed(1)}" width="${boxW.toFixed(1)}" height="36" rx="8" fill="${isRoot ? "#1E4E79" : "#DCEEF8"}" stroke="#1E4E79" stroke-width="${isRoot ? "2.2" : "1.6"}" />`;
    nodesSvg += `<text x="${coord.x.toFixed(1)}" y="${(coord.y + 4.5).toFixed(1)}" text-anchor="middle" fill="${isRoot ? "#ffffff" : "#0f172a"}" font-size="11.5" font-weight="700" font-family="Montserrat, sans-serif">${escapeHtml(txt)}</text>`;
  });

  return `
    <svg viewBox="0 0 ${svgW} ${svgHeight}" class="map-svg-canvas" role="img" aria-label="Anteprima grafica della Mappa Concettuale su ${escapeHtml(rootName)}">
      <defs>
        <marker id="cm-arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
          <polygon points="0 0, 8 3, 0 6" fill="#1E4E79" />
        </marker>
        <marker id="cm-arrow-cross" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
          <polygon points="0 0, 8 3, 0 6" fill="#6D28D9" />
        </marker>
      </defs>
      <rect x="2" y="2" width="${svgW - 4}" height="${svgHeight - 4}" rx="12" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5" />
      ${edgesSvg}
      ${nodesSvg}
    </svg>`;
}

function renderColorCodingTab(state, tabsHtml) {
  const cc = state.tools.colorCoding || {};
  const legend = Array.isArray(cc.legend) && cc.legend.length === 3 ? cc.legend : DEFAULT_COLOR_LEGEND;
  const savedNotes = Array.isArray(cc.notes) ? cc.notes : [];
  const segments = ui.colorDraftSegments || [];

  const totalChars = segments.reduce((acc, s) => acc + s.text.length, 0);
  const coloredChars = segments.reduce((acc, s) => acc + (s.colorId ? s.text.length : 0), 0);
  const ratio = totalChars > 0 ? Math.round((coloredChars / totalChars) * 100) : 0;

  let meterStatusClass = "is-good";
  let meterMessage = "Ottima selezione: evidenzia solo parole chiave e snodi essenziali.";
  if (ratio === 0) {
    meterStatusClass = "is-idle";
    meterMessage = "Nessuna frase ancora evidenziata: scegli un colore e clicca sulle frasi chiave.";
  } else if (ratio > 40) {
    meterStatusClass = "is-warn";
    meterMessage = "Attenzione: oltre il 40% del testo è colorato. Riduci al minimo indispensabile per non perdere gerarchia.";
  } else if (ratio > 30) {
    meterStatusClass = "is-mid";
    meterMessage = "Buon equilibrio: cerca di non superare il 35% del paragrafo.";
  }

  return `
    ${tabsHtml}
    <div class="cornell-toolbar no-print">
      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
        <label for="color-note-select" class="sr-only">Seleziona scheda colori salvata</label>
        <select id="color-note-select" class="search-input" style="width:auto; min-width:220px;">
          <option value="">+ Nuova esercitazione a 3 colori</option>
          ${savedNotes
            .map(
              (n) =>
                `<option value="${escapeHtml(n.id)}" ${n.id === ui.activeColorNoteId ? "selected" : ""}>${escapeHtml(
                  n.title || "Brano salvato"
                )}</option>`
            )
            .join("")}
        </select>
        ${
          ui.activeColorNoteId
            ? `<button type="button" id="color-del-note" class="btn btn-secondary btn-sm">Elimina scheda</button>`
            : ""
        }
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" class="btn btn-secondary btn-sm" data-print-tool="true">Stampa scheda</button>
        <a href="#/guida/sezione/cap-2-2" class="btn btn-slate btn-sm">Regole Codifica a 3 Colori (§ 2.2)</a>
      </div>
    </div>

    <section class="trainer-stage-card no-print" style="margin-bottom:16px;">
      <h2 class="section-heading" style="font-size:1.05rem; margin-bottom:6px;">La tua legenda fissa a 3 colori</h2>
      <p class="muted" style="font-size:0.84rem; margin-top:0;">Mantieni sempre gli stessi 3 colori e lo stesso significato per ogni materia (Cap. 2.2).</p>
      <div class="color-legend-grid">
        ${legend
          .map(
            (c) => `
          <div class="color-legend-item" style="border-left:6px solid ${escapeHtml(c.hex)};">
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:4px;">
              <span class="color-swatch-dot" style="background:${escapeHtml(c.hex)};"></span>
              <strong>${escapeHtml(c.name)}</strong>
            </div>
            <label for="legend-meaning-${escapeHtml(c.id)}" class="sr-only">Significato per ${escapeHtml(c.name)}</label>
            <input id="legend-meaning-${escapeHtml(c.id)}" type="text" class="search-input" data-legend-id="${escapeHtml(
              c.id
            )}" value="${escapeHtml(c.meaning)}" />
          </div>`
          )
          .join("")}
      </div>
    </section>

    <div class="tool-split-grid">
      <section class="trainer-stage-card">
        <div class="trainer-card-meta no-print">
          <strong>${
            ui.colorStep === "read"
              ? "Passo 1 · Prima lettura senza colori"
              : "Passo 2 · Sottolineatura selettiva a 3 colori"
          }</strong>
          <div class="filter-pills">
            ${COLOR_CODING_SAMPLES.map(
              (s) =>
                `<button type="button" class="btn-pill" data-color-sample="${escapeHtml(s.id)}">${escapeHtml(
                  s.label
                )}</button>`
            ).join("")}
          </div>
        </div>

        <div class="no-print" style="margin-bottom:12px;">
          <label for="color-note-title" class="confidence-label">Titolo del brano o capitolo</label>
          <input id="color-note-title" type="text" class="search-input" value="${escapeHtml(
            ui.colorDraftTitle
          )}" placeholder="Es. Il Contratto – Cap. 2" />
        </div>

        <details class="no-print" style="margin-bottom:12px;">
          <summary style="cursor:pointer; font-weight:700; font-size:0.88rem; color:var(--cot-navy);">Oppure incolla un tuo paragrafo su cui allenarti</summary>
          <div style="margin-top:8px; display:grid; gap:8px;">
            <textarea id="color-custom-input" class="feynman-textarea" rows="3" placeholder="Incolla qui 4-6 frasi del tuo libro di testo..."></textarea>
            <button type="button" id="color-parse-custom" class="btn btn-secondary btn-sm" style="justify-self:start;">Suddividi in frasi e inizia</button>
          </div>
        </details>

        ${
          ui.colorStep === "read"
            ? `<div class="callout-box callout-tip" style="margin:0 0 12px; padding:12px 14px;">
                 <strong>Regola della sottolineatura differita:</strong> leggi tutto il brano una prima volta per capire l'idea generale. Sblocca i colori solo quando ti senti orientato.
               </div>
               <div class="color-passage-box">
                 ${segments.map((s) => `<p style="margin:0 0 8px;">${escapeHtml(s.text)}</p>`).join("")}
               </div>
               <div class="no-print" style="margin-top:12px;">
                 <button type="button" id="color-unlock-step2" class="btn btn-primary">Ho letto e compreso: sblocca i 3 colori →</button>
               </div>`
            : `<div class="color-brush-bar no-print" role="group" aria-label="Seleziona pennarello">
                 ${legend
                   .map(
                     (c) => `
                   <button type="button" class="btn-pill color-brush-btn" data-select-brush="${escapeHtml(
                     c.id
                   )}" aria-pressed="${ui.selectedColorId === c.id ? "true" : "false"}">
                     <span class="color-swatch-dot" style="background:${escapeHtml(c.hex)};"></span>
                     <span>${escapeHtml(c.name)}</span>
                   </button>`
                   )
                   .join("")}
                 <button type="button" class="btn-pill" data-select-brush="clear" aria-pressed="${
                   ui.selectedColorId === "clear" ? "true" : "false"
                 }">Togli colore</button>
                 <button type="button" id="color-back-read" class="btn btn-secondary btn-sm">Rileggi neutro</button>
               </div>

               <div class="color-meter ${meterStatusClass}">
                 <div class="color-meter-head">
                   <span>Superficie evidenziata: <strong>${ratio}%</strong></span>
                   <span>${escapeHtml(meterMessage)}</span>
                 </div>
                 <div class="color-meter-track"><span style="width:${Math.min(100, ratio)}%;"></span></div>
               </div>

               <p class="muted no-print" style="font-size:0.8rem; margin:8px 0;">Clicca su una frase qui sotto per applicare o rimuovere il colore scelto.</p>

               <div class="color-passage-box">
                 ${segments
                   .map((seg, idx) => {
                     const colorObj = legend.find((c) => c.id === seg.colorId);
                     const bgStyle = colorObj ? `background:${escapeHtml(colorObj.hex)}; color:#0f172a;` : "";
                     return `<button type="button" class="color-clause-btn ${
                       colorObj ? "is-colored" : ""
                     }" data-clause-idx="${idx}" style="${bgStyle}" title="Clicca per colorare">${escapeHtml(
                       seg.text
                     )}</button>`;
                   })
                   .join(" ")}
               </div>

               <div class="no-print" style="display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-top:14px;">
                 <button type="button" id="color-save-btn" class="btn btn-primary">Salva codifica</button>
                 <button type="button" id="color-reset-marks" class="btn btn-secondary btn-sm">Azzera colori</button>
                 <span class="muted" role="status" style="font-size:0.84rem;">${escapeHtml(ui.colorSaveMsg)}</span>
               </div>`
        }
      </section>

      <section class="trainer-stage-card">
        <h2 class="section-heading" style="font-size:1.12rem;">Estrazione automatica dai 3 colori</h2>
        <p class="muted" style="font-size:0.84rem; margin-top:0;">Quello che evidenzi si organizza già in una scaletta pulita pronta da trasformare in mappa o flashcard.</p>
        <div style="display:grid; gap:10px;">
          ${legend
            .map((c) => {
              const items = segments.filter((s) => s.colorId === c.id);
              return `
                <article class="tough-group-card" style="border-left:5px solid ${escapeHtml(c.hex)};">
                  <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px;">
                    <span class="color-swatch-dot" style="background:${escapeHtml(c.hex)};"></span>
                    <strong>${escapeHtml(c.name)}:</strong>
                    <span class="muted" style="font-size:0.82rem;">${escapeHtml(c.meaning)}</span>
                  </div>
                  ${
                    items.length === 0
                      ? `<p class="muted" style="margin:0; font-size:0.82rem;">Nessuna frase evidenziata in ${escapeHtml(
                          c.name.toLowerCase()
                        )}.</p>`
                      : `<ul style="margin:0; padding-left:18px; font-size:0.88rem; display:grid; gap:4px;">
                           ${items.map((x) => `<li>${escapeHtml(x.text)}</li>`).join("")}
                         </ul>`
                  }
                </article>`;
            })
            .join("")}
        </div>
      </section>
    </div>`;
}

function renderMapsTab(state, tabsHtml) {
  const savedMaps = Array.isArray(state.tools.mindMaps) ? state.tools.mindMaps : [];
  if (!ui.mapDraft) ui.mapDraft = createGuidedMapExample("mind");
  const draft = ui.mapDraft;
  const isMind = draft.mapType === "mind";

  return `
    ${tabsHtml}
    <div class="cornell-toolbar no-print">
      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
        <label for="map-select" class="sr-only">Seleziona mappa salvata</label>
        <select id="map-select" class="search-input" style="width:auto; min-width:210px;">
          <option value="__new__">+ Nuova mappa</option>
          ${savedMaps
            .map(
              (m) =>
                `<option value="${escapeHtml(m.id)}" ${m.id === draft.id ? "selected" : ""}>[${
                  m.mapType === "concept" ? "Concettuale" : "Mentale"
                }] ${escapeHtml(m.title || m.rootNode || "Senza titolo")}</option>`
            )
            .join("")}
        </select>
        <button type="button" id="map-new-btn" class="btn btn-secondary btn-sm">Nuova vuota</button>
        ${
          draft.id
            ? `<button type="button" id="map-del-btn" class="btn btn-secondary btn-sm">Elimina</button>`
            : ""
        }
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" id="map-load-example" class="btn btn-secondary btn-sm">Carica esempio guidato (Il Contratto)</button>
        <button type="button" class="btn btn-secondary btn-sm" data-print-tool="true">Stampa mappa</button>
        <a href="#/guida/sezione/cap-2-4-2" class="btn btn-slate btn-sm">Regole Mappe (§ 2.4.2)</a>
      </div>
    </div>

    <div class="tool-split-grid">
      <section class="trainer-stage-card no-print">
        <div class="trainer-card-meta">
          <strong>Tipo di mappa</strong>
          <div class="filter-pills" role="group" aria-label="Scegli tipo di mappa">
            <button type="button" class="btn-pill" data-map-type="mind" aria-pressed="${
              isMind ? "true" : "false"
            }">Mappa Mentale (Radiale)</button>
            <button type="button" class="btn-pill" data-map-type="concept" aria-pressed="${
              !isMind ? "true" : "false"
            }">Mappa Concettuale (Proposizioni)</button>
          </div>
        </div>

        <p class="muted" style="font-size:0.84rem; margin:0 0 12px;">
          ${
            isMind
              ? "Usa la Mappa Mentale all'inizio dello studio per fotografare la struttura con colori e 1 sola parola chiave per ramo."
              : "Usa la Mappa Concettuale dopo la prima comprensione per verificare i nessi logici tramite parole-legame esplicite."
          }
        </p>

        <div class="tool-two-col" style="margin-bottom:12px;">
          <div>
            <label for="map-title-input" class="confidence-label">Titolo della mappa</label>
            <input id="map-title-input" type="text" class="search-input" value="${escapeHtml(
              draft.title
            )}" placeholder="Es. Il Contratto – Diritto Privato" />
          </div>
          <div>
            <label for="map-root-input" class="confidence-label">${
              isMind ? "Parola al centro" : "Concetto radice (in alto)"
            }</label>
            <input id="map-root-input" type="text" class="search-input" value="${escapeHtml(
              draft.rootNode
            )}" placeholder="${isMind ? "Es. CONTRATTO" : "Es. Contratto"}" />
          </div>
        </div>

        ${
          isMind
            ? `<form id="map-branch-form" class="tough-group-card" style="display:grid; gap:10px; margin-bottom:12px;">
                 <strong style="font-size:0.92rem;">Aggiungi un ramo principale</strong>
                 <div class="tool-two-col">
                   <div>
                     <label for="mb-label" class="confidence-label">Parola chiave del ramo</label>
                     <input id="mb-label" name="label" type="text" class="search-input" required placeholder="Es. REQUISITI (1-2 parole)" />
                   </div>
                   <div>
                     <label for="mb-color" class="confidence-label">Colore del ramo</label>
                     <select id="mb-color" name="color" class="search-input">
                       ${MAP_BRANCH_COLORS.map(
                         (c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.label)}</option>`
                       ).join("")}
                     </select>
                   </div>
                 </div>
                 <div>
                   <label for="mb-subs" class="confidence-label">Sotto-rami (separati da virgola, max 5)</label>
                   <input id="mb-subs" name="subitems" type="text" class="search-input" placeholder="Es. Accordo, Causa, Oggetto, Forma" />
                 </div>
                 <button type="submit" class="btn btn-secondary btn-sm" style="justify-self:start;">+ Aggiungi ramo alla mappa</button>
               </form>

               <div style="display:grid; gap:8px; margin-bottom:14px;">
                 ${
                   draft.branches.length === 0
                     ? `<p class="muted" style="font-size:0.84rem;">Nessun ramo inserito ancora.</p>`
                     : draft.branches
                         .map((b) => {
                           const wordCount = b.label.trim().split(/\s+/).filter(Boolean).length;
                           return `
                             <article class="tough-group-card" style="border-left:5px solid ${escapeHtml(
                               b.color
                             )}; padding:10px 12px;">
                               <div style="display:flex; justify-content:space-between; gap:8px; align-items:center;">
                                 <strong>${escapeHtml(b.label.toUpperCase())}</strong>
                                 <button type="button" class="btn btn-secondary btn-sm" data-del-map-branch="${escapeHtml(
                                   b.id
                                 )}">✕</button>
                               </div>
                               ${
                                 wordCount > 3
                                   ? `<p class="muted" style="margin:4px 0 0; font-size:0.78rem; color:var(--color-danger);">Suggerimento: prova a condensare questo ramo in 1-2 parole chiave invece di una frase intera.</p>`
                                   : ""
                               }
                               ${
                                 b.subitems?.length
                                   ? `<p class="muted" style="margin:4px 0 0; font-size:0.82rem;">Sotto-rami: ${escapeHtml(
                                       b.subitems.join(" · ")
                                     )}</p>`
                                   : ""
                               }
                             </article>`;
                         })
                         .join("")
                 }
               </div>`
            : `<form id="map-prop-form" class="tough-group-card" style="display:grid; gap:10px; margin-bottom:12px;">
                 <strong style="font-size:0.92rem;">Aggiungi una proposizione (niente frecce mute!)</strong>
                 <div class="tool-two-col">
                   <div>
                     <label for="mp-from" class="confidence-label">Concetto di partenza</label>
                     <input id="mp-from" name="from" type="text" class="search-input" required placeholder="Es. Contratto" />
                   </div>
                   <div>
                     <label for="mp-to" class="confidence-label">Concetto di arrivo</label>
                     <input id="mp-to" name="to" type="text" class="search-input" required placeholder="Es. 4 Requisiti essenziali" />
                   </div>
                 </div>
                 <div>
                   <label for="mp-link" class="confidence-label">Parola-legame sulla freccia (verbo/nesso)</label>
                   <input id="mp-link" name="linkWord" type="text" class="search-input" required placeholder="Es. richiede / determina / si distingue da" />
                   <div class="filter-pills" style="margin-top:6px;">
                     ${CONCEPT_LINK_SUGGESTIONS.map(
                       (w) =>
                         `<button type="button" class="btn-pill" data-map-link-seed="${escapeHtml(
                           w
                         )}">${escapeHtml(w)}</button>`
                     ).join("")}
                   </div>
                 </div>
                 <label style="display:flex; gap:8px; align-items:center; font-size:0.85rem; cursor:pointer;">
                   <input type="checkbox" name="isCrossLink" value="1" /> Legame trasversale (collega rami diversi tra loro)
                 </label>
                 <button type="submit" class="btn btn-secondary btn-sm" style="justify-self:start;">+ Aggiungi proposizione</button>
               </form>

               <div style="display:grid; gap:8px; margin-bottom:14px;">
                 ${
                   draft.propositions.length === 0
                     ? `<p class="muted" style="font-size:0.84rem;">Nessuna proposizione inserita ancora.</p>`
                     : draft.propositions
                         .map(
                           (p, i) => `
                         <article class="tough-group-card" style="padding:8px 12px;">
                           <div style="display:flex; justify-content:space-between; gap:8px; align-items:center;">
                             <span style="font-size:0.86rem;">
                               <strong>${i + 1}.</strong> ${escapeHtml(p.from)}
                               <em>—(${escapeHtml(p.linkWord)})→</em>
                               ${escapeHtml(p.to)}
                               ${p.isCrossLink ? `<span class="phase-chip">Trasversale</span>` : ""}
                             </span>
                             <button type="button" class="btn btn-secondary btn-sm" data-del-map-prop="${escapeHtml(
                               p.id
                             )}">✕</button>
                           </div>
                         </article>`
                         )
                         .join("")
                 }
               </div>`
        }

        <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
          <button type="button" id="map-save-btn" class="btn btn-primary">Salva mappa in locale</button>
          <span class="muted" role="status" style="font-size:0.84rem;">${escapeHtml(ui.mapSaveMsg)}</span>
        </div>
      </section>

      <section class="trainer-stage-card">
        <div class="trainer-card-meta">
          <strong>${escapeHtml(draft.title || "Anteprima della mappa")}</strong>
          <span class="phase-chip">${isMind ? "Radiale" : "Gerarchica"}</span>
        </div>

        ${isMind ? renderMindMapSvg(draft) : renderConceptMapSvg(draft)}

        ${
          !isMind && draft.propositions.length > 0
            ? `<div class="callout-box callout-tip" style="margin-top:12px;">
                 <h3 class="callout-title">Verifica ad alta voce (dal nodo radice alle foglie)</h3>
                 <p class="muted" style="margin:0 0 6px; font-size:0.82rem;">Leggi ogni riga come una frase compiuta: se suona naturale, il nesso è pronto per l'esame orale e scritto.</p>
                 <ol style="margin:0; padding-left:20px; font-size:0.86rem; display:grid; gap:4px;">
                   ${draft.propositions
                     .map(
                       (p) =>
                         `<li><strong>${escapeHtml(p.from)}</strong> <em>${escapeHtml(
                           p.linkWord
                         )}</em> <strong>${escapeHtml(p.to)}</strong>${
                           p.isCrossLink ? " (legame trasversale)" : ""
                         }.</li>`
                     )
                     .join("")}
                 </ol>
               </div>`
            : `<div class="callout-box callout-example" style="margin-top:12px;">
                 <h3 class="callout-title">Controllo rapido prima di chiudere</h3>
                 <p style="margin:0; font-size:0.85rem;">${
                   isMind
                     ? "Ogni ramo usa una parola chiave sintetica e un colore riconoscibile? Prova ora a chiudere il libro e a rievocare i rami a memoria."
                     : "Ogni freccia contiene un verbo o una preposizione che chiarisce causa, effetto o differenza? Prova a leggere il percorso ad alta voce."
                 }</p>
               </div>`
        }
      </section>
    </div>`;
}

function renderCornellTool(data, state) {
  const tabsHtml = renderSubTabs([
    { id: "cornell", label: "Foglio Cornell" },
    { id: "colors", label: "Codifica a 3 Colori" },
    { id: "maps", label: "Mappe Mentali e Concettuali" },
    { id: "pec", label: "Risposta P-E-C (Scritto e Orale)" },
    { id: "errors", label: "Diario degli Errori" },
  ]);

  if (ui.tabId === "colors") {
    return renderColorCodingTab(state, tabsHtml);
  }
  if (ui.tabId === "maps") {
    return renderMapsTab(state, tabsHtml);
  }

  if (ui.tabId === "cornell") {
    const notesList = state.tools.cornellNotes || [];
    const emptyNote = {
      id: "",
      course: "",
      topic: "",
      date: getLocalTodayISO(),
      cues: "",
      notes: "",
      summary: "",
    };
    const activeNote =
      ui.activeCornellId === "__new__"
        ? emptyNote
        : notesList.find((n) => n.id === ui.activeCornellId) || notesList[0] || emptyNote;

    return `
      ${tabsHtml}
      <div class="cornell-toolbar no-print">
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <label for="cornell-select" class="sr-only">Seleziona foglio salvato</label>
          <select id="cornell-select" class="search-input" style="width:auto; min-width:210px;">
            <option value="__new__">+ Nuovo foglio Cornell</option>
            ${notesList
              .map(
                (n) =>
                  `<option value="${escapeHtml(n.id)}" ${n.id === activeNote.id ? "selected" : ""}>${escapeHtml(
                    n.course || "Corso"
                  )} – ${escapeHtml(n.topic || "Senza titolo")}</option>`
              )
              .join("")}
          </select>
          <button type="button" id="cornell-new-btn" class="btn btn-secondary btn-sm">Nuovo</button>
          ${
            activeNote.id
              ? `<button type="button" id="cornell-del-btn" class="btn btn-secondary btn-sm">Elimina</button>`
              : ""
          }
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" id="cornell-cover-toggle" class="btn btn-secondary btn-sm" aria-pressed="${
            ui.cornellCoverNotes ? "true" : "false"
          }">
            ${ui.cornellCoverNotes ? "Mostra le Note" : "Copri le Note per ripassare"}
          </button>
          <button type="button" id="cornell-print-btn" class="btn btn-secondary btn-sm">Stampa foglio</button>
          <a href="${encodeURI(
            "./assets/downloads/Modello Cornell word.docx"
          )}" download="Modello Cornell word.docx" class="btn btn-slate btn-sm">Scarica modello (.docx)</a>
        </div>
      </div>

      <form id="cornell-form" class="cornell-paper">
        <input type="hidden" name="id" value="${escapeHtml(activeNote.id)}" />
        <div class="cornell-header-grid">
          <div>
            <label for="cornell-course">Corso / Esame</label>
            <input id="cornell-course" name="course" type="text" class="search-input" value="${escapeHtml(
              activeNote.course
            )}" placeholder="Es. Diritto Privato" />
          </div>
          <div>
            <label for="cornell-topic">Argomento della lezione o capitolo</label>
            <input id="cornell-topic" name="topic" type="text" class="search-input" value="${escapeHtml(
              activeNote.topic
            )}" placeholder="Es. Il Contratto: requisiti e patologie" />
          </div>
          <div>
            <label for="cornell-date">Data</label>
            <input id="cornell-date" name="date" type="date" class="search-input" value="${escapeHtml(
              activeNote.date || getLocalTodayISO()
            )}" />
          </div>
        </div>

        <div class="cornell-body-grid">
          <div class="cornell-cues-col">
            <label for="cornell-cues"><strong>1. Parole chiave e domande</strong></label>
            <span class="muted no-print" style="font-size:0.78rem; display:block; margin-bottom:6px;">Compila dopo la lezione per interrogarti a libro chiuso.</span>
            <textarea id="cornell-cues" name="cues" class="cornell-textarea" rows="12" placeholder="- Quali sono i 4 requisiti?&#10;- Differenza nullità vs annullabilità?">${escapeHtml(
              activeNote.cues
            )}</textarea>
          </div>

          <div class="cornell-notes-col ${ui.cornellCoverNotes ? "is-covered" : ""}">
            <label for="cornell-notes"><strong>2. Area delle Note</strong></label>
            <span class="muted no-print" style="font-size:0.78rem; display:block; margin-bottom:6px;">Appunti schematici, definizioni, frecce ed esempi.</span>
            <div class="cornell-notes-wrap">
              <textarea id="cornell-notes" name="notes" class="cornell-textarea" rows="12" placeholder="Scrivi qui gli appunti essenziali usando abbreviazioni ed esempi...">${escapeHtml(
                activeNote.notes
              )}</textarea>
              ${
                ui.cornellCoverNotes
                  ? `<div class="cornell-veil no-print"><span>Note coperte: prova a rispondere guardando la colonna a sinistra!</span></div>`
                  : ""
              }
            </div>
          </div>
        </div>

        <div class="cornell-summary-row">
          <label for="cornell-summary"><strong>3. Sintesi finale (il cuore di questa pagina in 2-3 righe)</strong></label>
          <textarea id="cornell-summary" name="summary" class="cornell-textarea" rows="3" placeholder="Riassumi con parole tue ciò che devi assolutamente ricordare di questo foglio...">${escapeHtml(
            activeNote.summary
          )}</textarea>
        </div>

        <div class="no-print" style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-top:14px;">
          <div style="display:flex; gap:10px; align-items:center;">
            <button type="submit" class="btn btn-primary">Salva foglio</button>
            <span id="cornell-save-msg" class="muted" role="status" style="font-size:0.84rem;"></span>
          </div>
          <a href="#/guida/sezione/cap-2-4-1" class="btn btn-secondary btn-sm">Rileggi il Metodo Cornell (§ 2.4.1)</a>
        </div>
      </form>`;
  }

  if (ui.tabId === "pec") {
    const saved = state.tools.pecResponses || [];
    return `
      ${tabsHtml}
      <div class="tool-split-grid">
        <section class="trainer-stage-card">
          <div class="trainer-card-meta">
            <span><strong>Prepara una risposta chiara con il Metodo P-E-C</strong></span>
            <div class="filter-pills" role="group" aria-label="Formato di prova">
              <button type="button" class="btn-pill" data-pec-mode="orale" aria-pressed="${
                ui.pecMode === "orale" ? "true" : "false"
              }">Esame orale</button>
              <button type="button" class="btn-pill" data-pec-mode="scritto" aria-pressed="${
                ui.pecMode === "scritto" ? "true" : "false"
              }">Esame scritto</button>
            </div>
          </div>

          ${
            ui.pecMode === "orale"
              ? `<div class="callout-box callout-tip" style="margin-top:0; padding:12px 16px;">
                   <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                     <div>
                       <strong>Simula l'esposizione a voce (3-5s di pausa + 60s risposta)</strong>
                       <div class="muted" style="font-size:0.82rem;">Ordina i punti qui sotto, poi clicca Avvia cronometro e spiega ad alta voce.</div>
                     </div>
                     <div style="display:flex; align-items:center; gap:8px;">
                       <strong id="pec-clock" style="font-size:1.15rem; color:var(--cot-navy);">${formatMMSS(
                         ui.pecTimerSec
                       )}</strong>
                       <button type="button" id="pec-timer-toggle" class="btn btn-secondary btn-sm">${
                         ui.pecTimerRunning ? "Ferma" : "Avvia 60s"
                       }</button>
                     </div>
                   </div>
                 </div>`
              : ""
          }

          <form id="pec-form" style="display:grid; gap:12px;">
            <div>
              <label for="pec-question" class="confidence-label">Materia e domanda d'esame</label>
              <input id="pec-question" name="question" type="text" class="search-input" required placeholder="Es. Quali cause portarono allo scoppio della Prima Guerra Mondiale?" />
            </div>
            <div>
              <label for="pec-p" class="confidence-label">P – Punto (risposta diretta subito nella prima frase)</label>
              <textarea id="pec-p" name="point" class="feynman-textarea" rows="2" required placeholder="Apri con la tesi centrale senza giri di parole..."></textarea>
            </div>
            <div>
              <label for="pec-e" class="confidence-label">E – Evidenza (2-3 prove, dati, date, norme o esempi concreti)</label>
              <textarea id="pec-e" name="evidence" class="feynman-textarea" rows="3" required placeholder="Porta gli elementi precisi che dimostrano il tuo punto..."></textarea>
            </div>
            <div>
              <label for="pec-c" class="confidence-label">C – Connessione (collegamento con altre parti del corso o riflessione critica)</label>
              <textarea id="pec-c" name="connection" class="feynman-textarea" rows="2" required placeholder="Collega questo argomento alla visione generale della materia..."></textarea>
            </div>
            <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
              <button type="submit" class="btn btn-primary">Salva traccia P-E-C</button>
              <a href="#/guida/sezione/cap-3-4" class="btn btn-secondary btn-sm">Rivedi gli esempi nel Cap. 3.4</a>
            </div>
          </form>
        </section>

        <aside class="trainer-stage-card">
          <h2 class="section-heading" style="font-size:1.08rem;">Le tue risposte salvate (${saved.length})</h2>
          ${
            saved.length === 0
              ? `<p class="muted">Non hai ancora salvato risposte P-E-C. Prova con una domanda tipica del tuo prossimo esame!</p>`
              : `<div style="display:grid; gap:12px; margin-top:12px;">
                  ${saved
                    .map(
                      (item) => `
                    <article class="tough-group-card">
                      <div style="display:flex; justify-content:space-between; gap:8px; align-items:start;">
                        <div>
                          <span class="status-pill status-info">${escapeHtml(item.mode === "orale" ? "Orale" : "Scritto")}</span>
                          <strong style="display:block; margin-top:4px;">${escapeHtml(item.question)}</strong>
                        </div>
                        <button type="button" class="btn btn-secondary btn-sm" data-del-pec="${escapeHtml(item.id)}">✕</button>
                      </div>
                      <p style="margin:8px 0 4px; font-size:0.86rem;"><strong>P:</strong> ${escapeHtml(item.point)}</p>
                      <p style="margin:0 0 4px; font-size:0.86rem;"><strong>E:</strong> ${escapeHtml(item.evidence)}</p>
                      <p style="margin:0; font-size:0.86rem;"><strong>C:</strong> ${escapeHtml(item.connection)}</p>
                    </article>`
                    )
                    .join("")}
                </div>`
          }
        </aside>
      </div>`;
  }

  // Tab Diario degli Errori
  const entries = state.tools.errorJournal || [];
  const filtered = entries.filter((e) => {
    if (ui.errorFilter === "open") return !e.resolved;
    if (ui.errorFilter === "resolved") return e.resolved;
    return true;
  });

  return `
    ${tabsHtml}
    <div class="tool-split-grid">
      <section class="trainer-stage-card">
        <h2 class="section-heading" style="font-size:1.12rem;">Registra un errore dalla tua ultima simulazione</h2>
        <p class="muted" style="font-size:0.86rem;">Ogni sbaglio allo scritto o all'orale ti dice esattamente su cosa intervenire.</p>
        <form id="error-form" style="display:grid; gap:12px;">
          <div class="tool-two-col">
            <div>
              <label for="err-subject" class="confidence-label">Materia / Esame</label>
              <input id="err-subject" name="subject" type="text" class="search-input" required placeholder="Es. Biologia Cellulare" />
            </div>
            <div>
              <label for="err-format" class="confidence-label">Formato prova</label>
              <select id="err-format" name="examFormat" class="search-input">
                <option value="scritto">Scritto</option>
                <option value="orale">Orale</option>
              </select>
            </div>
          </div>
          <div>
            <label for="err-type" class="confidence-label">Che tipo di errore è stato?</label>
            <select id="err-type" name="errorType" class="search-input">
              <option value="conoscenza">Conoscenza (non sapevo bene il concetto)</option>
              <option value="richiamo">Richiamo / lapsus (lo sapevo ma non è uscito)</option>
              <option value="applicazione">Applicazione (teoria nota, sbagliato l'esercizio/caso)</option>
              <option value="distrazione">Distrazione o ascolto (letto male o risposta fuori tema)</option>
            </select>
          </div>
          <div>
            <label for="err-desc" class="confidence-label">Cosa è successo?</label>
            <textarea id="err-desc" name="description" class="feynman-textarea" rows="2" required placeholder="Descrivi brevemente la domanda e dove ti sei inceppato..."></textarea>
          </div>
          <div>
            <label for="err-fix" class="confidence-label">Come lo correggo la prossima volta?</label>
            <textarea id="err-fix" name="fixAction" class="feynman-textarea" rows="2" required placeholder="Es. Rifaccio 5 esercizi simili a libro chiuso..."></textarea>
          </div>
          <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary">Aggiungi al Diario</button>
            <a href="#/guida/sezione/cap-3-3" class="btn btn-secondary btn-sm">Leggi Cap. 3.3</a>
          </div>
        </form>
      </section>

      <section class="trainer-stage-card">
        <div class="trainer-card-meta">
          <strong>Errori annotati (${entries.length})</strong>
          <div class="filter-pills">
            ${[
              ["all", "Tutti"],
              ["open", "Da chiarire"],
              ["resolved", "Risolti"],
            ]
              .map(
                ([k, lbl]) => `
              <button type="button" class="btn-pill" data-err-filter="${k}" aria-pressed="${
                  ui.errorFilter === k ? "true" : "false"
                }">${lbl}</button>`
              )
              .join("")}
          </div>
        </div>
        ${
          filtered.length === 0
            ? `<p class="muted">Nessuna voce in questa vista.</p>`
            : `<div style="display:grid; gap:10px;">
                ${filtered
                  .map(
                    (it) => `
                  <article class="tough-group-card">
                    <div style="display:flex; justify-content:space-between; gap:8px; align-items:start;">
                      <div>
                        <span class="status-pill ${it.resolved ? "status-success" : "status-warning"}">${escapeHtml(
                      it.errorType
                    )} · ${escapeHtml(it.examFormat || "scritto")}</span>
                        <strong style="display:block; margin-top:4px;">${escapeHtml(it.subject)}</strong>
                      </div>
                      <div style="display:flex; gap:6px; align-items:center;">
                        <label style="font-size:0.8rem; cursor:pointer; display:inline-flex; gap:4px; align-items:center;">
                          <input type="checkbox" data-toggle-err="${escapeHtml(it.id)}" ${
                      it.resolved ? "checked" : ""
                    } /> Chiarito
                        </label>
                        <button type="button" class="btn btn-secondary btn-sm" data-del-err="${escapeHtml(it.id)}">✕</button>
                      </div>
                    </div>
                    <p style="margin:6px 0 4px; font-size:0.86rem;">${escapeHtml(it.description)}</p>
                    <p style="margin:0 0 4px; font-size:0.84rem; color:var(--cot-navy);"><strong>Azione:</strong> ${escapeHtml(
                      it.fixAction
                    )}</p>
                    <p class="muted" style="margin:0; font-size:0.78rem;">${escapeHtml(
                      ERROR_GUIDANCE[it.errorType] || ""
                    )}</p>
                  </article>`
                  )
                  .join("")}
              </div>`
        }
      </section>
    </div>`;
}

// ============================================================================
// 3. PIANIFICATORE STRATEGICO (Obiettivi S.M.A.R.T. & Matrice di Eisenhower)
// ============================================================================
function renderPlannerTool(state) {
  const tabsHtml = renderSubTabs([
    { id: "smart", label: "Obiettivi S.M.A.R.T." },
    { id: "eisenhower", label: "Matrice di Eisenhower" },
  ]);

  if (ui.tabId === "smart") {
    const goals = state.tools.smartGoals || [];
    return `
      ${tabsHtml}
      <div class="tool-split-grid">
        <section class="trainer-stage-card">
          <h2 class="section-heading" style="font-size:1.12rem;">Trasforma un proposito vago in un obiettivo S.M.A.R.T.</h2>
          <form id="smart-form" style="display:grid; gap:10px;">
            <div>
              <label for="sm-specific" class="confidence-label">S · Specifico (cosa vuoi fare di concreto?)</label>
              <input id="sm-specific" name="specific" type="text" class="search-input" required placeholder="Es. Leggere con SQ3R e mappare i cap. 1-3 di Psicologia" />
            </div>
            <div>
              <label for="sm-measurable" class="confidence-label">M · Misurabile (come capisci che è finito?)</label>
              <input id="sm-measurable" name="measurable" type="text" class="search-input" required placeholder="Es. 3 mappe complete e 10 domande di ripasso" />
            </div>
            <div>
              <label for="sm-achievable" class="confidence-label">A · Raggiungibile (tempo ed energia realistici)</label>
              <input id="sm-achievable" name="achievable" type="text" class="search-input" required placeholder="Es. 4 sessioni da 50 min" />
            </div>
            <div>
              <label for="sm-relevant" class="confidence-label">R · Rilevante (perché conta per te?)</label>
              <input id="sm-relevant" name="relevant" type="text" class="search-input" required placeholder="Es. Preparare la prima parte dell'esonero di novembre" />
            </div>
            <div>
              <label for="sm-time" class="confidence-label">T · Temporizzabile (entro quando lo chiudi?)</label>
              <input id="sm-time" name="timebound" type="text" class="search-input" required placeholder="Es. Domenica alle 18:00" />
            </div>
            <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap; margin-top:4px;">
              <button type="submit" class="btn btn-primary">Salva obiettivo</button>
              <a href="#/guida/sezione/cap-1-4-1" class="btn btn-secondary btn-sm">Leggi gli esempi nel Cap. 1.4.1</a>
            </div>
          </form>
        </section>

        <section class="trainer-stage-card">
          <h2 class="section-heading" style="font-size:1.12rem;">I tuoi obiettivi salvati (${goals.length})</h2>
          ${
            goals.length === 0
              ? `<p class="muted">Nessun obiettivo salvato. Definisci il primo obiettivo concreto per questa settimana!</p>`
              : `<div style="display:grid; gap:10px;">
                  ${goals
                    .map(
                      (g) => `
                    <article class="tough-group-card">
                      <div style="display:flex; justify-content:space-between; gap:8px; align-items:start;">
                        <label style="font-weight:800; cursor:pointer; display:flex; gap:8px; align-items:start;">
                          <input type="checkbox" data-toggle-smart="${escapeHtml(g.id)}" ${g.done ? "checked" : ""} style="margin-top:3px;" />
                          <span style="${g.done ? "text-decoration:line-through; opacity:0.7;" : ""}">${escapeHtml(
                        g.specific
                      )}</span>
                        </label>
                        <button type="button" class="btn btn-secondary btn-sm" data-del-smart="${escapeHtml(g.id)}">✕</button>
                      </div>
                      <p class="muted" style="margin:6px 0 0; font-size:0.83rem;">
                        <strong>M · Misura:</strong> ${escapeHtml(g.measurable)} · <strong>A · Impegno:</strong> ${escapeHtml(
                        g.achievable
                      )} · <strong>R · Perché conta:</strong> ${escapeHtml(g.relevant)} · <strong>T · Entro quando:</strong> ${escapeHtml(
                        g.timebound
                      )}
                      </p>
                    </article>`
                    )
                    .join("")}
                </div>`
          }
        </section>
      </div>`;
  }

  // Matrice di Eisenhower
  const tasks = state.tools.eisenhowerTasks || [];
  const quadrants = [
    { id: "q1", title: "Q1 · Urgente e Importante", hint: "Fai subito (emergenze)" },
    { id: "q2", title: "Q2 · Importante, Non Urgente ★", hint: "Cuore dello studio sereno (pianifica qui!)" },
    { id: "q3", title: "Q3 · Urgente, Non Importante", hint: "Riduci o sposta in orari dedicati" },
    { id: "q4", title: "Q4 · Né Urgente né Importante", hint: "Elimina per proteggere l'energia" },
  ];

  return `
    ${tabsHtml}
    <section class="trainer-stage-card no-print" style="margin-bottom:20px;">
      <form id="eisen-form" style="display:flex; gap:10px; flex-wrap:wrap; align-items:end;">
        <div style="flex:1 1 260px;">
          <label for="eisen-text" class="confidence-label">Nuova attività o impegno</label>
          <input id="eisen-text" name="text" type="text" class="search-input" required placeholder="Es. Costruire Big Picture di Anatomia" />
        </div>
        <div style="flex:0 1 260px;">
          <label for="eisen-quad" class="confidence-label">Quadrante</label>
          <select id="eisen-quad" name="quadrant" class="search-input">
            <option value="q2">Q2 · Importante, Non Urgente ★</option>
            <option value="q1">Q1 · Urgente e Importante</option>
            <option value="q3">Q3 · Urgente, Non Importante</option>
            <option value="q4">Q4 · Da eliminare</option>
          </select>
        </div>
        <button type="submit" class="btn btn-primary">Aggiungi</button>
        <button type="button" class="btn btn-secondary" data-print-tool="true">Stampa matrice</button>
        <a href="#/guida/sezione/cap-1-4-2" class="btn btn-secondary btn-sm">Cap. 1.4.2</a>
      </form>
    </section>

    <div class="eisen-grid">
      ${quadrants
        .map((q) => {
          const list = tasks.filter((t) => t.quadrant === q.id);
          return `
            <section class="eisen-card eisen-${q.id}">
              <h3>${escapeHtml(q.title)}</h3>
              <p class="muted" style="margin:0 0 10px; font-size:0.8rem;">${escapeHtml(q.hint)}</p>
              ${
                list.length === 0
                  ? `<p class="muted" style="font-size:0.84rem; margin:0;">Nessuna attività in questo quadrante.</p>`
                  : `<ul class="eisen-list">
                      ${list
                        .map(
                          (it) => `
                        <li>
                          <label style="display:flex; gap:8px; align-items:start; cursor:pointer; flex:1;">
                            <input type="checkbox" data-toggle-eisen="${escapeHtml(it.id)}" ${it.done ? "checked" : ""} />
                            <span style="${it.done ? "text-decoration:line-through; opacity:0.65;" : ""}">${escapeHtml(
                            it.text
                          )}</span>
                          </label>
                          <button type="button" class="btn btn-secondary btn-sm no-print" style="min-height:28px; padding:2px 8px;" data-del-eisen="${escapeHtml(
                            it.id
                          )}">✕</button>
                        </li>`
                        )
                        .join("")}
                    </ul>`
              }
            </section>`;
        })
        .join("")}
    </div>`;
}

// ============================================================================
// 4. DIARIO SETTIMANALE, MINDSET & MAZZI PERSONALI
// ============================================================================
function renderDiaryTool(state) {
  const tabsHtml = renderSubTabs([
    { id: "diary", label: "Planner Settimanale" },
    { id: "mindset", label: "Cambia Prospettiva (Mindset)" },
    { id: "decks", label: "I tuoi Mazzi Flashcard" },
  ]);

  if (ui.tabId === "diary") {
    const entries = (state.tools.weeklyDiary?.entries || []).map((e) => ({
      ...e,
      energy: normalizeEnergyInt(e.energy),
    }));
    const doneCount = entries.filter((e) => e.done).length;
    const avgEnergy =
      entries.length > 0
        ? (entries.reduce((sum, e) => sum + e.energy, 0) / entries.length).toFixed(1)
        : null;
    const visibleDays = ui.diaryDayFilter === "all" ? WEEK_DAYS : [ui.diaryDayFilter];
    const selectedEnergy = normalizeEnergyInt(ui.diaryEnergy);

    return `
      ${tabsHtml}
      <section class="trainer-stage-card no-print" style="margin-bottom:18px;">
        <div class="trainer-card-meta">
          <div>
            <h2 class="section-heading" style="font-size:1.12rem; margin:0 0 2px;">Planner Settimanale di Studio e Monitoraggio Energia</h2>
            <p class="muted" style="font-size:0.84rem; margin:0;">Organizza la settimana per blocchi orari e registra il tuo livello di energia reale da 1 a 5 (Cap. 1.5 e 4.5).</p>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" data-print-tool="true">Stampa Planner A4</button>
            <a href="#/guida/sezione/cap-1-5" class="btn btn-secondary btn-sm">Cap. 1.5</a>
          </div>
        </div>

        <form id="diary-form" style="display:grid; gap:12px;">
          <div class="planner-form-row">
            <div>
              <label for="dy-day" class="confidence-label">Giorno</label>
              <select id="dy-day" name="day" class="search-input">
                ${WEEK_DAYS.map(
                  (d) => `<option value="${d}" ${ui.diaryPresetDay === d ? "selected" : ""}>${d}</option>`
                ).join("")}
              </select>
            </div>
            <div>
              <label for="dy-slot" class="confidence-label">Fascia oraria</label>
              <input id="dy-slot" name="slot" type="text" class="search-input" required placeholder="Es. 09:00 – 11:00" />
            </div>
            <div class="planner-task-field">
              <label for="dy-task" class="confidence-label">Attività / Modulo di studio</label>
              <input id="dy-task" name="task" type="text" class="search-input" required placeholder="Es. Lettura SQ3R Cap. 4 + 10 flashcard" />
            </div>
          </div>

          <div class="tool-two-col">
            <div>
              <span class="confidence-label" style="display:block; margin-bottom:4px;">Livello di energia (da 1 a 5)</span>
              <input type="hidden" id="dy-energy" name="energy" value="${selectedEnergy}" />
              <div class="energy-scale-row" role="group" aria-label="Livello di energia da 1 a 5">
                ${[1, 2, 3, 4, 5]
                  .map(
                    (lvl) => `
                  <button type="button" class="energy-num-btn energy-${lvl}" data-diary-energy="${lvl}" aria-pressed="${
                      selectedEnergy === lvl ? "true" : "false"
                    }" title="${escapeHtml(ENERGY_DESCRIPTIONS[lvl])}">${lvl}</button>`
                  )
                  .join("")}
              </div>
              <span class="muted" id="dy-energy-hint" style="font-size:0.78rem; display:block; margin-top:4px;">${escapeHtml(
                ENERGY_DESCRIPTIONS[selectedEnergy]
              )}</span>
            </div>
            <div>
              <label for="dy-dist" class="confidence-label">Distrazione o nota da tenere d'occhio</label>
              <input id="dy-dist" name="distraction" type="text" class="search-input" placeholder="Es. Silenziare telefono in un'altra stanza" />
            </div>
          </div>

          <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary">+ Aggiungi al Planner</button>
          </div>
        </form>
      </section>

      <section class="trainer-stage-card">
        <div class="trainer-card-meta">
          <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
            <strong>Settimana di Studio (${doneCount}/${entries.length} blocchi completati)</strong>
            ${
              avgEnergy
                ? `<span class="phase-chip">Energia media: ${escapeHtml(avgEnergy)} / 5</span>`
                : `<span class="muted" style="font-size:0.84rem;">Usa "+" su qualsiasi giorno per iniziare</span>`
            }
          </div>
          <div class="no-print" style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <label for="dy-filter" class="sr-only">Filtra vista per giorno</label>
            <select id="dy-filter" class="search-input" style="width:auto; min-height:36px; padding:4px 10px;">
              <option value="all" ${ui.diaryDayFilter === "all" ? "selected" : ""}>Vista Planner completo (7 giorni)</option>
              ${WEEK_DAYS.map(
                (d) => `<option value="${d}" ${ui.diaryDayFilter === d ? "selected" : ""}>Focus su ${d}</option>`
              ).join("")}
            </select>
          </div>
        </div>

        <div class="planner-week-grid ${ui.diaryDayFilter !== "all" ? "is-single-day" : ""}">
          ${visibleDays
            .map((day) => {
              const dayItems = entries
                .filter((e) => e.day === day)
                .sort((a, b) => parseSlotStartMinutes(a.slot) - parseSlotStartMinutes(b.slot));
              const dayAvg =
                dayItems.length > 0
                  ? (dayItems.reduce((s, x) => s + x.energy, 0) / dayItems.length).toFixed(1)
                  : null;
              return `
                <article class="planner-day-col">
                  <header class="planner-day-head">
                    <div>
                      <h3>${escapeHtml(day)}</h3>
                      <span class="muted" style="font-size:0.75rem;">${dayItems.length} blocc${
                dayItems.length === 1 ? "o" : "hi"
              }${dayAvg ? ` · Ø ${dayAvg}/5` : ""}</span>
                    </div>
                    <button type="button" class="btn btn-secondary btn-sm no-print" data-diary-add-day="${escapeHtml(
                      day
                    )}" title="Pianifica un blocco su ${escapeHtml(day)}" style="min-height:28px; padding:2px 8px;">+</button>
                  </header>
                  <div class="planner-day-body">
                    ${
                      dayItems.length === 0
                        ? `<p class="planner-empty-day muted">Nessun blocco</p>`
                        : dayItems
                            .map(
                              (it) => `
                            <div class="planner-block-card ${it.done ? "is-done" : ""}">
                              <div class="planner-block-top">
                                <span class="planner-slot-chip">${escapeHtml(it.slot)}</span>
                                <button type="button" class="btn btn-secondary btn-sm no-print" data-del-diary="${escapeHtml(
                                  it.id
                                )}" style="min-height:24px; padding:1px 6px; font-size:0.75rem;">✕</button>
                              </div>
                              <label class="planner-block-task">
                                <input type="checkbox" data-toggle-diary="${escapeHtml(it.id)}" ${
                                it.done ? "checked" : ""
                              } />
                                <span>${escapeHtml(it.task)}</span>
                              </label>
                              <div class="planner-block-meta">
                                <span class="energy-badge energy-${it.energy}">Energia ${it.energy}/5</span>
                                ${
                                  it.distraction
                                    ? `<span class="muted" style="font-size:0.75rem;">${escapeHtml(it.distraction)}</span>`
                                    : ""
                                }
                              </div>
                            </div>`
                            )
                            .join("")
                    }
                  </div>
                </article>`;
            })
            .join("")}
        </div>
      </section>`;
  }

  if (ui.tabId === "mindset") {
    const items = state.tools.mindsetReframes || [];
    return `
      ${tabsHtml}
      <div class="tool-split-grid">
        <section class="trainer-stage-card">
          <h2 class="section-heading" style="font-size:1.12rem;">Trasforma un pensiero che ti frena</h2>
          <p class="muted" style="font-size:0.85rem;">Allena la mentalità di crescita aggiungendo il "non ancora" e una mossa pratica concreta (Cap. 1.3).</p>
          <div class="filter-pills" style="margin-bottom:12px;">
            ${MINDSET_SUGGESTIONS.map(
              (s) =>
                `<button type="button" class="btn-pill" data-mindset-seed="${escapeHtml(s)}">"${escapeHtml(s)}"</button>`
            ).join("")}
          </div>
          <form id="mindset-form" style="display:grid; gap:12px;">
            <div>
              <label for="ms-fixed" class="confidence-label">Pensiero rigido (cosa ti stai dicendo?)</label>
              <textarea id="ms-fixed" name="fixedThought" class="feynman-textarea" rows="2" required placeholder="Es. Non riuscirò mai a capire questa parte..."></textarea>
            </div>
            <div>
              <label for="ms-growth" class="confidence-label">Nuova prospettiva + azione pratica</label>
              <textarea id="ms-growth" name="growthReframe" class="feynman-textarea" rows="3" required placeholder="Es. Non lo padroneggio ANCORA: lo divido in due blocchi più piccoli e vado a ricevimento..."></textarea>
            </div>
            <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
              <button type="submit" class="btn btn-primary">Salva riformulazione</button>
              <a href="#/guida/sezione/cap-1-3-2" class="btn btn-secondary btn-sm">Leggi Cap. 1.3.2</a>
            </div>
          </form>
        </section>

        <section class="trainer-stage-card">
          <h2 class="section-heading" style="font-size:1.12rem;">Le tue riformulazioni (${items.length})</h2>
          ${
            items.length === 0
              ? `<p class="muted">Nessuna riformulazione salvata. Scegli uno spunto a sinistra o scrivi un pensiero reale che hai avuto studiando.</p>`
              : `<div style="display:grid; gap:10px;">
                  ${items
                    .map(
                      (it) => `
                    <article class="tough-group-card">
                      <div style="display:flex; justify-content:space-between; gap:8px;">
                        <p style="margin:0; font-size:0.86rem; color:var(--text-muted);"><s>"${escapeHtml(
                          it.fixedThought
                        )}"</s></p>
                        <button type="button" class="btn btn-secondary btn-sm" data-del-mindset="${escapeHtml(
                          it.id
                        )}">✕</button>
                      </div>
                      <p style="margin:6px 0 0; font-size:0.9rem; font-weight:600; color:var(--cot-navy);">→ ${escapeHtml(
                        it.growthReframe
                      )}</p>
                    </article>`
                    )
                    .join("")}
                </div>`
          }
        </section>
      </div>`;
  }

  // Mazzi personali (SM-2 per singola materia)
  const decks = state.tools.customDecks || [];
  const activeDeck = decks.find((d) => d.id === ui.activeDeckId) || decks[0] || null;
  const todayISO = getLocalTodayISO();

  let studyHtml = "";
  if (ui.deckStudyActive && activeDeck) {
    if (ui.deckStudyIdx >= ui.deckStudyQueue.length) {
      studyHtml = `
        <article class="trainer-stage-card" style="margin-top:16px;">
          <h3>Ottimo lavoro! Hai completato il ripasso di "${escapeHtml(activeDeck.name)}"</h3>
          <button type="button" id="deck-stop-study" class="btn btn-primary btn-sm">Torna al mazzo</button>
        </article>`;
    } else {
      const cardId = ui.deckStudyQueue[ui.deckStudyIdx];
      const card = (activeDeck.cards || []).find((c) => c.id === cardId);
      if (card) {
        const previews = previewIntervalDays(card.progress, ui.deckConfidence || "unsure", todayISO);
        studyHtml = `
          <article class="trainer-stage-card" style="margin-top:16px;">
            <div class="trainer-card-meta">
              <span>${escapeHtml(activeDeck.name)} · Carta ${ui.deckStudyIdx + 1} di ${ui.deckStudyQueue.length}</span>
              <button type="button" id="deck-stop-study" class="btn btn-secondary btn-sm">Esci</button>
            </div>
            <h3 class="fc-front-question">${escapeHtml(card.front)}</h3>
            <div class="confidence-box">
              <p class="confidence-label">Quanto ti senti sicuro?</p>
              <div class="confidence-pills">
                ${CONFIDENCE_OPTIONS.map(
                  (opt) => `
                  <button type="button" class="btn-pill" data-deck-conf="${opt.id}" aria-pressed="${
                    ui.deckConfidence === opt.id ? "true" : "false"
                  }" ${ui.deckRevealed ? "disabled" : ""}>${escapeHtml(opt.label)}</button>`
                ).join("")}
              </div>
            </div>
            ${
              !ui.deckRevealed
                ? `<div style="margin-top:14px;"><button type="button" id="deck-reveal" class="btn btn-primary" ${
                    ui.deckConfidence ? "" : "disabled"
                  }>Mostra risposta</button></div>`
                : `<div class="fc-answer-panel">
                     <p class="fc-back-text">${escapeHtml(card.back)}</p>
                     <div class="rating-grid">
                       ${RATING_OPTIONS.map(
                         (r) => `
                         <button type="button" class="rating-btn rating-${r.id}" data-deck-rate="${r.id}">
                           <strong>${escapeHtml(r.label)}</strong>
                           <span>${escapeHtml(formatIntervalLabel(previews[r.id]))}</span>
                         </button>`
                       ).join("")}
                     </div>
                   </div>`
            }
          </article>`;
      }
    }
  }

  return `
    ${tabsHtml}
    <div class="tool-split-grid">
      <section class="trainer-stage-card">
        <h2 class="section-heading" style="font-size:1.12rem;">Crea un mazzo per una tua materia</h2>
        <p class="muted" style="font-size:0.85rem;">Ogni materia ha il proprio mazzo separato con ripassi dilazionati nel tempo (Cap. 3.1).</p>
        <form id="deck-create-form" style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:18px;">
          <input id="deck-name-input" name="name" type="text" class="search-input" style="flex:1 1 200px;" required placeholder="Es. Psicologia Generale" />
          <button type="submit" class="btn btn-primary">Crea mazzo</button>
        </form>

        ${
          decks.length === 0
            ? `<p class="muted">Non hai ancora mazzi personali. Creane uno sopra per aggiungere le tue domande d'esame.</p>`
            : `<div style="display:grid; gap:8px;">
                ${decks
                  .map((d) => {
                    const due = (d.cards || []).filter(
                      (c) => !c.progress || c.progress.status === "new" || !c.progress.dueDateISO || c.progress.dueDateISO <= todayISO
                    ).length;
                    const isSel = activeDeck && d.id === activeDeck.id;
                    return `
                      <div class="tough-group-card" style="${isSel ? "border:2px solid var(--cot-navy);" : ""}">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                          <button type="button" class="btn btn-secondary btn-sm" data-select-deck="${escapeHtml(
                            d.id
                          )}" style="font-weight:800;">
                            ${escapeHtml(d.name)} (${(d.cards || []).length} carte)
                          </button>
                          <div style="display:flex; gap:6px; align-items:center;">
                            <span class="status-pill status-${due > 0 ? "warning" : "success"}">${due} pronte</span>
                            <button type="button" class="btn btn-secondary btn-sm" data-del-deck="${escapeHtml(d.id)}">✕</button>
                          </div>
                        </div>
                      </div>`;
                  })
                  .join("")}
              </div>`
        }
      </section>

      <section class="trainer-stage-card">
        ${
          !activeDeck
            ? `<p class="muted">Seleziona o crea un mazzo a sinistra per inserire le tue flashcard e iniziare a ripassare.</p>`
            : `
              <div class="trainer-card-meta">
                <strong>Mazzo: ${escapeHtml(activeDeck.name)} (${(activeDeck.cards || []).length} carte)</strong>
                ${
                  (activeDeck.cards || []).length > 0
                    ? `<button type="button" id="deck-start-study" class="btn btn-primary btn-sm">Ripassa questo mazzo</button>`
                    : ""
                }
              </div>
              <form id="deck-card-form" style="display:grid; gap:10px; margin-bottom:16px;">
                <div>
                  <label for="dc-front" class="confidence-label">Domanda (fronte)</label>
                  <input id="dc-front" name="front" type="text" class="search-input" required placeholder="Scrivi una domanda chiara..." />
                </div>
                <div>
                  <label for="dc-back" class="confidence-label">Risposta (retro)</label>
                  <textarea id="dc-back" name="back" class="feynman-textarea" rows="2" required placeholder="Risposta sintetica e precisa..."></textarea>
                </div>
                <button type="submit" class="btn btn-secondary btn-sm">Aggiungi carta al mazzo</button>
              </form>
              ${
                (activeDeck.cards || []).length > 0
                  ? `<ul class="tough-item-list">
                      ${activeDeck.cards
                        .map(
                          (c) => `
                        <li class="tough-item-row">
                          <div style="flex:1;">
                            <strong>${escapeHtml(c.front)}</strong>
                            <div class="muted" style="font-size:0.82rem;">${escapeHtml(c.back)}</div>
                          </div>
                          <button type="button" class="btn btn-secondary btn-sm" data-del-deck-card="${escapeHtml(
                            c.id
                          )}">✕</button>
                        </li>`
                        )
                        .join("")}
                    </ul>`
                  : ""
              }`
        }
      </section>
    </div>
    ${studyHtml}`;
}

// ============================================================================
// ENTRY-POINT & HANDLERS Cassetta degli Attrezzi
// ============================================================================
export function renderToolsView(data, state) {
  const toolPills = TOOL_CATALOG.map(
    (t) => `
    <a href="#/strumenti/${t.id}?tab=${t.defaultTab}" class="btn-pill ${
      ui.toolId === t.id ? "is-active" : ""
    }" style="text-decoration:none; display:inline-flex; align-items:center;">${escapeHtml(t.label)}</a>`
  ).join("");

  let innerHtml = "";
  if (ui.toolId === "focus") innerHtml = renderFocusTool();
  else if (ui.toolId === "cornell") innerHtml = renderCornellTool(data, state);
  else if (ui.toolId === "pianificatore") innerHtml = renderPlannerTool(state);
  else innerHtml = renderDiaryTool(state);

  return `
    <section aria-labelledby="tools-page-title">
      <div class="dash-page-header no-print">
        <div>
          <h1 id="tools-page-title" class="section-heading">Strumenti per i tuoi esami</h1>
          <p class="section-lead" style="margin-bottom:0;">Tutto l'occorrente per studiare in autonomia con i metodi della guida: timer, appunti, risposte P-E-C, piani ed errori.</p>
        </div>
        <a href="#/guida" class="btn btn-secondary btn-sm">← Torna alla Guida</a>
      </div>

      <div class="trainer-top-switchers no-print">
        <div class="filter-pills" role="navigation" aria-label="Scegli strumento operativo">${toolPills}</div>
      </div>

      ${innerHtml}
    </section>
  `;
}

export function bindToolsInteractions({ container, storage, onRerender }) {
  const todayISO = getLocalTodayISO();
  bindTablistKeyboard(container);

  // Cambio sub-tab dello strumento corrente
  container.querySelectorAll("[data-tool-subtab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      cleanupToolsTimers();
      ui.tabId = btn.getAttribute("data-tool-subtab");
      onRerender();
    });
  });

  container.querySelectorAll("[data-print-tool]").forEach((btn) => {
    btn.addEventListener("click", () => window.print());
  });

  // --- FOCUS: POMODORO ---
  container.querySelectorAll("[data-pomo-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const [f, b] = btn.getAttribute("data-pomo-preset").split("-").map(Number);
      clearFocusInterval("pomo");
      ui.pomoRunning = false;
      ui.pomoFocusMin = f;
      ui.pomoBreakMin = b;
      ui.pomoPhase = "focus";
      ui.pomoSecondsLeft = f * 60;
      onRerender();
    });
  });

  container.querySelector("#pomo-goal-input")?.addEventListener("input", (e) => {
    ui.pomoGoal = e.target.value;
  });
  container.querySelector("#pomo-parking-input")?.addEventListener("input", (e) => {
    ui.pomoParking = e.target.value;
  });

  container.querySelector("#pomo-start-pause")?.addEventListener("click", () => {
    if (ui.pomoRunning) {
      clearFocusInterval("pomo");
      ui.pomoRunning = false;
      onRerender();
      return;
    }
    ui.pomoRunning = true;
    ui.pomoTimerId = window.setInterval(() => {
      const clockEl = document.getElementById("pomo-clock");
      if (!clockEl) {
        clearFocusInterval("pomo");
        ui.pomoRunning = false;
        return;
      }
      ui.pomoSecondsLeft -= 1;
      if (ui.pomoSecondsLeft <= 0) {
        playSoftChime();
        if (ui.pomoPhase === "focus") {
          ui.pomoPhase = "break";
          const isLong = ui.pomoCycle >= 4;
          ui.pomoSecondsLeft = (isLong ? Math.max(15, ui.pomoBreakMin * 2) : ui.pomoBreakMin) * 60;
        } else {
          ui.pomoPhase = "focus";
          ui.pomoCycle = ui.pomoCycle >= 4 ? 1 : ui.pomoCycle + 1;
          ui.pomoSecondsLeft = ui.pomoFocusMin * 60;
        }
        clearFocusInterval("pomo");
        ui.pomoRunning = false;
        onRerender();
      } else {
        clockEl.textContent = formatMMSS(ui.pomoSecondsLeft);
      }
    }, 1000);
    onRerender();
  });

  container.querySelector("#pomo-switch-phase")?.addEventListener("click", () => {
    clearFocusInterval("pomo");
    ui.pomoRunning = false;
    if (ui.pomoPhase === "focus") {
      ui.pomoPhase = "break";
      ui.pomoSecondsLeft = ui.pomoBreakMin * 60;
    } else {
      ui.pomoPhase = "focus";
      ui.pomoSecondsLeft = ui.pomoFocusMin * 60;
    }
    onRerender();
  });

  container.querySelector("#pomo-reset")?.addEventListener("click", () => {
    clearFocusInterval("pomo");
    ui.pomoRunning = false;
    ui.pomoPhase = "focus";
    ui.pomoSecondsLeft = ui.pomoFocusMin * 60;
    onRerender();
  });

  // --- FOCUS: BOX BREATHING ---
  container.querySelectorAll("[data-breath-dur]").forEach((btn) => {
    btn.addEventListener("click", () => {
      clearFocusInterval("breath");
      ui.breathRunning = false;
      ui.breathTotalSec = Number(btn.getAttribute("data-breath-dur"));
      ui.breathElapsed = 0;
      onRerender();
    });
  });

  container.querySelectorAll("[data-breath-ctx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.breathContext = btn.getAttribute("data-breath-ctx");
      onRerender();
    });
  });

  container.querySelector("#breath-toggle")?.addEventListener("click", () => {
    if (ui.breathRunning) {
      clearFocusInterval("breath");
      ui.breathRunning = false;
      onRerender();
      return;
    }
    ui.breathRunning = true;
    ui.breathTimerId = window.setInterval(() => {
      const orb = document.getElementById("breath-orb");
      const titleEl = document.getElementById("breath-phase-title");
      const subEl = document.getElementById("breath-phase-sub");
      const remEl = document.getElementById("breath-remaining");
      if (!orb || !titleEl || !subEl || !remEl) {
        clearFocusInterval("breath");
        ui.breathRunning = false;
        return;
      }
      ui.breathElapsed += 1;
      if (ui.breathElapsed >= ui.breathTotalSec) {
        playSoftChime();
        clearFocusInterval("breath");
        ui.breathRunning = false;
        ui.breathElapsed = 0;
        onRerender();
        return;
      }
      const stepIdx = Math.floor((ui.breathElapsed % 16) / 4);
      const steps = [
        { title: "Inspira lentamente dal naso", scale: 1.18, color: "var(--phase-1)" },
        { title: "Trattieni con calma", scale: 1.18, color: "var(--cot-navy)" },
        { title: "Espira morbido", scale: 0.85, color: "var(--phase-2)" },
        { title: "Resta a polmoni vuoti", scale: 0.85, color: "var(--cot-slate)" },
      ];
      const cur = steps[stepIdx];
      orb.style.transform = `scale(${cur.scale})`;
      orb.style.borderColor = cur.color;
      titleEl.textContent = cur.title;
      subEl.textContent = `Secondo ${(ui.breathElapsed % 4) + 1} di 4`;
      remEl.textContent = formatMMSS(ui.breathTotalSec - ui.breathElapsed);
    }, 1000);
    onRerender();
  });

  container.querySelector("#breath-reset")?.addEventListener("click", () => {
    clearFocusInterval("breath");
    ui.breathRunning = false;
    ui.breathElapsed = 0;
    onRerender();
  });

  // --- FOCUS: MINDFULNESS ---
  container.querySelectorAll("[data-mind-dur]").forEach((btn) => {
    btn.addEventListener("click", () => {
      clearFocusInterval("mind");
      ui.mindRunning = false;
      ui.mindMin = Number(btn.getAttribute("data-mind-dur"));
      ui.mindSecondsLeft = ui.mindMin * 60;
      onRerender();
    });
  });

  container.querySelector("#mind-toggle")?.addEventListener("click", () => {
    if (ui.mindRunning) {
      clearFocusInterval("mind");
      ui.mindRunning = false;
      onRerender();
      return;
    }
    ui.mindRunning = true;
    ui.mindTimerId = window.setInterval(() => {
      const clock = document.getElementById("mind-clock");
      if (!clock) {
        clearFocusInterval("mind");
        ui.mindRunning = false;
        return;
      }
      ui.mindSecondsLeft -= 1;
      if (ui.mindSecondsLeft <= 0) {
        playSoftChime();
        clearFocusInterval("mind");
        ui.mindRunning = false;
        ui.mindSecondsLeft = ui.mindMin * 60;
        onRerender();
      } else {
        clock.textContent = formatMMSS(ui.mindSecondsLeft);
      }
    }, 1000);
    onRerender();
  });

  container.querySelector("#mind-reset")?.addEventListener("click", () => {
    clearFocusInterval("mind");
    ui.mindRunning = false;
    ui.mindSecondsLeft = ui.mindMin * 60;
    onRerender();
  });

  // --- CORNELL ---
  container.querySelector("#cornell-select")?.addEventListener("change", (e) => {
    ui.activeCornellId = e.target.value === "__new__" ? "__new__" : e.target.value;
    onRerender();
  });
  container.querySelector("#cornell-new-btn")?.addEventListener("click", () => {
    ui.activeCornellId = "__new__";
    onRerender();
  });
  container.querySelector("#cornell-del-btn")?.addEventListener("click", () => {
    const id = ui.activeCornellId || storage.getState().tools.cornellNotes?.[0]?.id;
    if (!id) return;
    storage.updateTools((tools) => {
      tools.cornellNotes = tools.cornellNotes.filter((n) => n.id !== id);
    });
    ui.activeCornellId = null;
    onRerender();
  });
  container.querySelector("#cornell-cover-toggle")?.addEventListener("click", () => {
    ui.cornellCoverNotes = !ui.cornellCoverNotes;
    onRerender();
  });
  container.querySelector("#cornell-print-btn")?.addEventListener("click", () => window.print());
  container.querySelector("#cornell-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const existingId = String(fd.get("id") || "");
    const noteId = existingId || `cn-${Date.now()}`;
    const noteObj = {
      id: noteId,
      course: String(fd.get("course") || ""),
      topic: String(fd.get("topic") || ""),
      date: String(fd.get("date") || todayISO),
      cues: String(fd.get("cues") || ""),
      notes: String(fd.get("notes") || ""),
      summary: String(fd.get("summary") || ""),
    };
    storage.updateTools((tools) => {
      const idx = tools.cornellNotes.findIndex((n) => n.id === noteId);
      if (idx >= 0) tools.cornellNotes[idx] = noteObj;
      else tools.cornellNotes.unshift(noteObj);
    }, todayISO);
    ui.activeCornellId = noteId;
    onRerender();
    const msg = container.querySelector("#cornell-save-msg");
    if (msg) msg.textContent = "Foglio Cornell salvato!";
  });

  // --- CODIFICA A 3 COLORI ---
  container.querySelector("#color-note-select")?.addEventListener("change", (e) => {
    const chosenId = e.target.value;
    ui.colorSaveMsg = "";
    if (!chosenId) {
      ui.activeColorNoteId = "";
      ui.colorDraftTitle = COLOR_CODING_SAMPLES[0].title;
      ui.colorDraftSegments = splitPassageToSegments(COLOR_CODING_SAMPLES[0].text);
      ui.colorStep = "read";
    } else {
      const note = storage.getState().tools.colorCoding?.notes?.find((n) => n.id === chosenId);
      if (note) {
        ui.activeColorNoteId = note.id;
        ui.colorDraftTitle = note.title || "";
        ui.colorDraftSegments = (note.segments || []).map((s) => ({ ...s }));
        ui.colorStep = "highlight";
      }
    }
    onRerender();
  });
  container.querySelector("#color-del-note")?.addEventListener("click", () => {
    if (!ui.activeColorNoteId) return;
    storage.updateTools((tools) => {
      if (tools.colorCoding?.notes) {
        tools.colorCoding.notes = tools.colorCoding.notes.filter((n) => n.id !== ui.activeColorNoteId);
      }
    });
    ui.activeColorNoteId = "";
    ui.colorDraftTitle = COLOR_CODING_SAMPLES[0].title;
    ui.colorDraftSegments = splitPassageToSegments(COLOR_CODING_SAMPLES[0].text);
    ui.colorStep = "read";
    ui.colorSaveMsg = "";
    onRerender();
  });
  container.querySelectorAll("[data-legend-id]").forEach((inp) => {
    inp.addEventListener("change", () => {
      const cid = inp.getAttribute("data-legend-id");
      storage.updateTools((tools) => {
        const item = tools.colorCoding?.legend?.find((c) => c.id === cid);
        if (item) item.meaning = inp.value.trim() || item.meaning;
      });
      onRerender();
    });
  });
  container.querySelectorAll("[data-color-sample]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sid = btn.getAttribute("data-color-sample");
      const sample = COLOR_CODING_SAMPLES.find((s) => s.id === sid);
      if (!sample) return;
      ui.activeColorNoteId = "";
      ui.colorDraftTitle = sample.title;
      ui.colorDraftSegments = splitPassageToSegments(sample.text);
      ui.colorStep = "read";
      ui.colorSaveMsg = "";
      onRerender();
    });
  });
  container.querySelector("#color-note-title")?.addEventListener("input", (e) => {
    ui.colorDraftTitle = e.target.value;
  });
  container.querySelector("#color-parse-custom")?.addEventListener("click", () => {
    const raw = container.querySelector("#color-custom-input")?.value || "";
    const parsed = splitPassageToSegments(raw);
    if (!parsed.length) return;
    ui.activeColorNoteId = "";
    if (!ui.colorDraftTitle || COLOR_CODING_SAMPLES.some((s) => s.title === ui.colorDraftTitle)) {
      ui.colorDraftTitle = "Il mio brano personale";
    }
    ui.colorDraftSegments = parsed;
    ui.colorStep = "read";
    ui.colorSaveMsg = "";
    onRerender();
  });
  container.querySelector("#color-unlock-step2")?.addEventListener("click", () => {
    ui.colorStep = "highlight";
    onRerender();
  });
  container.querySelector("#color-back-read")?.addEventListener("click", () => {
    ui.colorStep = "read";
    onRerender();
  });
  container.querySelectorAll("[data-select-brush]").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.selectedColorId = btn.getAttribute("data-select-brush");
      onRerender();
    });
  });
  container.querySelectorAll("[data-clause-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.getAttribute("data-clause-idx"));
      const seg = ui.colorDraftSegments?.[idx];
      if (!seg) return;
      if (ui.selectedColorId === "clear" || seg.colorId === ui.selectedColorId) {
        seg.colorId = null;
      } else {
        seg.colorId = ui.selectedColorId;
      }
      ui.colorSaveMsg = "";
      onRerender();
    });
  });
  container.querySelector("#color-reset-marks")?.addEventListener("click", () => {
    (ui.colorDraftSegments || []).forEach((s) => {
      s.colorId = null;
    });
    ui.colorSaveMsg = "";
    onRerender();
  });
  container.querySelector("#color-save-btn")?.addEventListener("click", () => {
    const noteId = ui.activeColorNoteId || `cc-${Date.now()}`;
    const noteObj = {
      id: noteId,
      title: String(ui.colorDraftTitle || "Brano codificato").trim(),
      sourceText: (ui.colorDraftSegments || []).map((s) => s.text).join(" "),
      segments: (ui.colorDraftSegments || []).map((s) => ({ ...s })),
    };
    storage.updateTools((tools) => {
      if (!tools.colorCoding) tools.colorCoding = { legend: DEFAULT_COLOR_LEGEND.map((x) => ({ ...x })), notes: [] };
      const idx = tools.colorCoding.notes.findIndex((n) => n.id === noteId);
      if (idx >= 0) tools.colorCoding.notes[idx] = noteObj;
      else tools.colorCoding.notes.unshift(noteObj);
    }, todayISO);
    ui.activeColorNoteId = noteId;
    ui.colorSaveMsg = "Codifica salvata in locale!";
    onRerender();
  });

  // --- MAPPE MENTALI & CONCETTUALI ---
  container.querySelector("#map-select")?.addEventListener("change", (e) => {
    const val = e.target.value;
    ui.mapSaveMsg = "";
    if (val === "__new__") {
      ui.mapDraft = createEmptyMapDraft(ui.mapDraft?.mapType || "mind");
    } else {
      const found = storage.getState().tools.mindMaps?.find((m) => m.id === val);
      if (found) {
        ui.mapDraft = {
          id: found.id,
          mapType: found.mapType === "concept" ? "concept" : "mind",
          title: found.title || "",
          rootNode: found.rootNode || "",
          branches: (found.branches || []).map((b) => ({ ...b, subitems: [...(b.subitems || [])] })),
          propositions: (found.propositions || []).map((p) => ({ ...p })),
        };
      }
    }
    onRerender();
  });
  container.querySelector("#map-new-btn")?.addEventListener("click", () => {
    ui.mapDraft = createEmptyMapDraft(ui.mapDraft?.mapType || "mind");
    ui.mapSaveMsg = "";
    onRerender();
  });
  container.querySelector("#map-del-btn")?.addEventListener("click", () => {
    const id = ui.mapDraft?.id;
    if (!id) return;
    storage.updateTools((tools) => {
      tools.mindMaps = (tools.mindMaps || []).filter((m) => m.id !== id);
    });
    ui.mapDraft = createEmptyMapDraft(ui.mapDraft?.mapType || "mind");
    ui.mapSaveMsg = "";
    onRerender();
  });
  container.querySelector("#map-load-example")?.addEventListener("click", () => {
    ui.mapDraft = createGuidedMapExample(ui.mapDraft?.mapType || "mind");
    ui.mapSaveMsg = "Esempio guidato caricato!";
    onRerender();
  });
  container.querySelectorAll("[data-map-type]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextMode = btn.getAttribute("data-map-type") === "concept" ? "concept" : "mind";
      if (!ui.mapDraft) ui.mapDraft = createEmptyMapDraft(nextMode);
      ui.mapDraft.mapType = nextMode;
      ui.mapSaveMsg = "";
      onRerender();
    });
  });
  container.querySelector("#map-title-input")?.addEventListener("input", (e) => {
    if (ui.mapDraft) ui.mapDraft.title = e.target.value;
  });
  container.querySelector("#map-root-input")?.addEventListener("input", (e) => {
    if (!ui.mapDraft) return;
    ui.mapDraft.rootNode = e.target.value;
    const svgHost = container.querySelector(".map-svg-canvas");
    if (svgHost) {
      svgHost.outerHTML =
        ui.mapDraft.mapType === "mind" ? renderMindMapSvg(ui.mapDraft) : renderConceptMapSvg(ui.mapDraft);
    }
  });
  container.querySelector("#map-branch-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!ui.mapDraft) return;
    const fd = new FormData(e.target);
    const label = String(fd.get("label") || "").trim();
    if (!label) return;
    const subsRaw = String(fd.get("subitems") || "");
    const subitems = subsRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5);
    ui.mapDraft.branches.push({
      id: `br-${Date.now()}`,
      label,
      color: String(fd.get("color") || "#1E4E79"),
      subitems,
    });
    ui.mapSaveMsg = "";
    onRerender();
  });
  container.querySelectorAll("[data-del-map-branch]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const bid = btn.getAttribute("data-del-map-branch");
      if (ui.mapDraft) {
        ui.mapDraft.branches = ui.mapDraft.branches.filter((b) => b.id !== bid);
      }
      ui.mapSaveMsg = "";
      onRerender();
    });
  });
  container.querySelectorAll("[data-map-link-seed]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const inp = container.querySelector("#mp-link");
      if (inp) {
        inp.value = btn.getAttribute("data-map-link-seed");
        inp.focus();
      }
    });
  });
  container.querySelector("#map-prop-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!ui.mapDraft) return;
    const fd = new FormData(e.target);
    const from = String(fd.get("from") || "").trim();
    const linkWord = String(fd.get("linkWord") || "").trim();
    const to = String(fd.get("to") || "").trim();
    if (!from || !linkWord || !to) return;
    ui.mapDraft.propositions.push({
      id: `pr-${Date.now()}`,
      from,
      linkWord,
      to,
      isCrossLink: Boolean(fd.get("isCrossLink")),
    });
    ui.mapSaveMsg = "";
    onRerender();
  });
  container.querySelectorAll("[data-del-map-prop]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pid = btn.getAttribute("data-del-map-prop");
      if (ui.mapDraft) {
        ui.mapDraft.propositions = ui.mapDraft.propositions.filter((p) => p.id !== pid);
      }
      ui.mapSaveMsg = "";
      onRerender();
    });
  });
  container.querySelector("#map-save-btn")?.addEventListener("click", () => {
    if (!ui.mapDraft) return;
    const mapId = ui.mapDraft.id || `mp-${Date.now()}`;
    const savedObj = {
      id: mapId,
      mapType: ui.mapDraft.mapType === "concept" ? "concept" : "mind",
      title: String(ui.mapDraft.title || ui.mapDraft.rootNode || "Mappa personale").trim(),
      rootNode: String(ui.mapDraft.rootNode || "Tema").trim(),
      branches: (ui.mapDraft.branches || []).map((b) => ({ ...b, subitems: [...(b.subitems || [])] })),
      propositions: (ui.mapDraft.propositions || []).map((p) => ({ ...p })),
    };
    storage.updateTools((tools) => {
      if (!Array.isArray(tools.mindMaps)) tools.mindMaps = [];
      const idx = tools.mindMaps.findIndex((m) => m.id === mapId);
      if (idx >= 0) tools.mindMaps[idx] = savedObj;
      else tools.mindMaps.unshift(savedObj);
    }, todayISO);
    ui.mapDraft.id = mapId;
    ui.mapSaveMsg = "Mappa salvata in locale!";
    onRerender();
  });

  // --- P-E-C ---
  container.querySelectorAll("[data-pec-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.pecMode = btn.getAttribute("data-pec-mode");
      clearFocusInterval("pec");
      ui.pecTimerRunning = false;
      ui.pecTimerSec = 0;
      onRerender();
    });
  });
  container.querySelector("#pec-timer-toggle")?.addEventListener("click", () => {
    if (ui.pecTimerRunning) {
      clearFocusInterval("pec");
      ui.pecTimerRunning = false;
      onRerender();
      return;
    }
    ui.pecTimerSec = 60;
    ui.pecTimerRunning = true;
    ui.pecTimerId = window.setInterval(() => {
      const el = document.getElementById("pec-clock");
      if (!el) {
        clearFocusInterval("pec");
        ui.pecTimerRunning = false;
        return;
      }
      ui.pecTimerSec -= 1;
      if (ui.pecTimerSec <= 0) {
        playSoftChime();
        clearFocusInterval("pec");
        ui.pecTimerRunning = false;
        ui.pecTimerSec = 0;
        onRerender();
      } else {
        el.textContent = formatMMSS(ui.pecTimerSec);
      }
    }, 1000);
    onRerender();
  });
  container.querySelector("#pec-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    storage.updateTools((tools) => {
      tools.pecResponses.unshift({
        id: `pec-${Date.now()}`,
        mode: ui.pecMode,
        question: String(fd.get("question") || ""),
        point: String(fd.get("point") || ""),
        evidence: String(fd.get("evidence") || ""),
        connection: String(fd.get("connection") || ""),
      });
    }, todayISO);
    onRerender();
  });
  container.querySelectorAll("[data-del-pec]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-del-pec");
      storage.updateTools((tools) => {
        tools.pecResponses = tools.pecResponses.filter((p) => p.id !== id);
      });
      onRerender();
    });
  });

  // --- ERRORI ---
  container.querySelector("#error-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    storage.updateTools((tools) => {
      tools.errorJournal.unshift({
        id: `err-${Date.now()}`,
        subject: String(fd.get("subject") || ""),
        examFormat: String(fd.get("examFormat") || "scritto"),
        errorType: String(fd.get("errorType") || "conoscenza"),
        description: String(fd.get("description") || ""),
        fixAction: String(fd.get("fixAction") || ""),
        resolved: false,
      });
    }, todayISO);
    onRerender();
  });
  container.querySelectorAll("[data-err-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.errorFilter = btn.getAttribute("data-err-filter");
      onRerender();
    });
  });
  container.querySelectorAll("[data-toggle-err]").forEach((cb) => {
    cb.addEventListener("change", () => {
      const id = cb.getAttribute("data-toggle-err");
      storage.updateTools((tools) => {
        const item = tools.errorJournal.find((x) => x.id === id);
        if (item) item.resolved = cb.checked;
      });
      onRerender();
    });
  });
  container.querySelectorAll("[data-del-err]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-del-err");
      storage.updateTools((tools) => {
        tools.errorJournal = tools.errorJournal.filter((x) => x.id !== id);
      });
      onRerender();
    });
  });

  // --- SMART & EISENHOWER ---
  container.querySelector("#smart-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    storage.updateTools((tools) => {
      tools.smartGoals.unshift({
        id: `sm-${Date.now()}`,
        specific: String(fd.get("specific") || ""),
        measurable: String(fd.get("measurable") || ""),
        achievable: String(fd.get("achievable") || ""),
        relevant: String(fd.get("relevant") || ""),
        timebound: String(fd.get("timebound") || ""),
        done: false,
      });
    }, todayISO);
    onRerender();
  });
  container.querySelectorAll("[data-toggle-smart]").forEach((cb) => {
    cb.addEventListener("change", () => {
      const id = cb.getAttribute("data-toggle-smart");
      storage.updateTools((tools) => {
        const g = tools.smartGoals.find((x) => x.id === id);
        if (g) g.done = cb.checked;
      });
      onRerender();
    });
  });
  container.querySelectorAll("[data-del-smart]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-del-smart");
      storage.updateTools((tools) => {
        tools.smartGoals = tools.smartGoals.filter((x) => x.id !== id);
      });
      onRerender();
    });
  });

  container.querySelector("#eisen-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    storage.updateTools((tools) => {
      tools.eisenhowerTasks.unshift({
        id: `ei-${Date.now()}`,
        text: String(fd.get("text") || ""),
        quadrant: String(fd.get("quadrant") || "q2"),
        done: false,
      });
    }, todayISO);
    onRerender();
  });
  container.querySelectorAll("[data-toggle-eisen]").forEach((cb) => {
    cb.addEventListener("change", () => {
      const id = cb.getAttribute("data-toggle-eisen");
      storage.updateTools((tools) => {
        const t = tools.eisenhowerTasks.find((x) => x.id === id);
        if (t) t.done = cb.checked;
      });
      onRerender();
    });
  });
  container.querySelectorAll("[data-del-eisen]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-del-eisen");
      storage.updateTools((tools) => {
        tools.eisenhowerTasks = tools.eisenhowerTasks.filter((x) => x.id !== id);
      });
      onRerender();
    });
  });

  // --- PLANNER SETTIMANALE, MINDSET & MAZZI PERSONALI ---
  container.querySelectorAll("[data-diary-energy]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const lvl = normalizeEnergyInt(btn.getAttribute("data-diary-energy"));
      ui.diaryEnergy = lvl;
      const hidden = container.querySelector("#dy-energy");
      if (hidden) hidden.value = String(lvl);
      container.querySelectorAll("[data-diary-energy]").forEach((other) => {
        other.setAttribute(
          "aria-pressed",
          Number(other.getAttribute("data-diary-energy")) === lvl ? "true" : "false"
        );
      });
      const hint = container.querySelector("#dy-energy-hint");
      if (hint) hint.textContent = ENERGY_DESCRIPTIONS[lvl] || "";
    });
  });
  container.querySelectorAll("[data-diary-add-day]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const day = btn.getAttribute("data-diary-add-day") || "Lunedì";
      ui.diaryPresetDay = day;
      const sel = container.querySelector("#dy-day");
      if (sel) sel.value = day;
      const slot = container.querySelector("#dy-slot");
      if (slot) {
        slot.scrollIntoView({ behavior: "smooth", block: "center" });
        slot.focus();
      }
    });
  });
  container.querySelector("#diary-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const chosenDay = String(fd.get("day") || "Lunedì");
    ui.diaryPresetDay = chosenDay;
    storage.updateTools((tools) => {
      if (!tools.weeklyDiary || !Array.isArray(tools.weeklyDiary.entries)) {
        tools.weeklyDiary = { entries: [] };
      }
      tools.weeklyDiary.entries.push({
        id: `dy-${Date.now()}`,
        day: chosenDay,
        slot: String(fd.get("slot") || ""),
        task: String(fd.get("task") || ""),
        energy: normalizeEnergyInt(fd.get("energy")),
        distraction: String(fd.get("distraction") || ""),
        done: false,
      });
    }, todayISO);
    onRerender();
  });
  container.querySelector("#dy-filter")?.addEventListener("change", (e) => {
    ui.diaryDayFilter = e.target.value;
    onRerender();
  });
  container.querySelectorAll("[data-toggle-diary]").forEach((cb) => {
    cb.addEventListener("change", () => {
      const id = cb.getAttribute("data-toggle-diary");
      storage.updateTools((tools) => {
        const entry = tools.weeklyDiary?.entries?.find((x) => x.id === id);
        if (entry) entry.done = cb.checked;
      });
      onRerender();
    });
  });
  container.querySelectorAll("[data-del-diary]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-del-diary");
      storage.updateTools((tools) => {
        if (tools.weeklyDiary?.entries) {
          tools.weeklyDiary.entries = tools.weeklyDiary.entries.filter((x) => x.id !== id);
        }
      });
      onRerender();
    });
  });

  container.querySelectorAll("[data-mindset-seed]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = container.querySelector("#ms-fixed");
      if (input) {
        input.value = btn.getAttribute("data-mindset-seed");
        input.focus();
      }
    });
  });
  container.querySelector("#mindset-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    storage.updateTools((tools) => {
      tools.mindsetReframes.unshift({
        id: `ms-${Date.now()}`,
        fixedThought: String(fd.get("fixedThought") || ""),
        growthReframe: String(fd.get("growthReframe") || ""),
      });
    }, todayISO);
    onRerender();
  });
  container.querySelectorAll("[data-del-mindset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-del-mindset");
      storage.updateTools((tools) => {
        tools.mindsetReframes = tools.mindsetReframes.filter((x) => x.id !== id);
      });
      onRerender();
    });
  });

  // --- MAZZI PERSONALI SM-2 ---
  container.querySelector("#deck-create-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const id = `dk-${Date.now()}`;
    storage.updateTools((tools) => {
      tools.customDecks.push({ id, name: String(fd.get("name") || "Nuova materia"), cards: [] });
    });
    ui.activeDeckId = id;
    ui.deckStudyActive = false;
    onRerender();
  });
  container.querySelectorAll("[data-select-deck]").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.activeDeckId = btn.getAttribute("data-select-deck");
      ui.deckStudyActive = false;
      onRerender();
    });
  });
  container.querySelectorAll("[data-del-deck]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-del-deck");
      storage.updateTools((tools) => {
        tools.customDecks = tools.customDecks.filter((d) => d.id !== id);
      });
      if (ui.activeDeckId === id) ui.activeDeckId = null;
      ui.deckStudyActive = false;
      onRerender();
    });
  });
  container.querySelector("#deck-card-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const decks = storage.getState().tools.customDecks || [];
    const targetDeck = decks.find((d) => d.id === ui.activeDeckId) || decks[0];
    if (!targetDeck) return;
    storage.updateTools((tools) => {
      const d = tools.customDecks.find((x) => x.id === targetDeck.id);
      if (d) {
        d.cards.push({
          id: `dc-${Date.now()}`,
          front: String(fd.get("front") || ""),
          back: String(fd.get("back") || ""),
          progress: null,
        });
      }
    });
    onRerender();
  });
  container.querySelectorAll("[data-del-deck-card]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cid = btn.getAttribute("data-del-deck-card");
      const decks = storage.getState().tools.customDecks || [];
      const targetDeck = decks.find((d) => d.id === ui.activeDeckId) || decks[0];
      if (!targetDeck) return;
      storage.updateTools((tools) => {
        const d = tools.customDecks.find((x) => x.id === targetDeck.id);
        if (d) d.cards = d.cards.filter((c) => c.id !== cid);
      });
      onRerender();
    });
  });
  container.querySelector("#deck-start-study")?.addEventListener("click", () => {
    const decks = storage.getState().tools.customDecks || [];
    const targetDeck = decks.find((d) => d.id === ui.activeDeckId) || decks[0];
    if (!targetDeck || !targetDeck.cards.length) return;
    const due = targetDeck.cards.filter(
      (c) => !c.progress || c.progress.status === "new" || !c.progress.dueDateISO || c.progress.dueDateISO <= todayISO
    );
    ui.deckStudyQueue = (due.length ? due : targetDeck.cards).map((c) => c.id);
    ui.deckStudyIdx = 0;
    ui.deckConfidence = null;
    ui.deckRevealed = false;
    ui.deckStudyActive = true;
    onRerender();
  });
  container.querySelector("#deck-stop-study")?.addEventListener("click", () => {
    ui.deckStudyActive = false;
    onRerender();
  });
  container.querySelectorAll("[data-deck-conf]").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.deckConfidence = btn.getAttribute("data-deck-conf");
      onRerender();
    });
  });
  container.querySelector("#deck-reveal")?.addEventListener("click", () => {
    if (!ui.deckConfidence) return;
    ui.deckRevealed = true;
    onRerender();
  });
  container.querySelectorAll("[data-deck-rate]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ratingId = btn.getAttribute("data-deck-rate");
      const decks = storage.getState().tools.customDecks || [];
      const targetDeck = decks.find((d) => d.id === ui.activeDeckId) || decks[0];
      const cid = ui.deckStudyQueue[ui.deckStudyIdx];
      if (!targetDeck || !cid) return;
      storage.updateTools((tools) => {
        const d = tools.customDecks.find((x) => x.id === targetDeck.id);
        const card = d?.cards?.find((c) => c.id === cid);
        if (card) {
          const { nextState } = applySm2Review(card.progress, {
            ratingId,
            confidence: ui.deckConfidence || "unsure",
            todayISO,
          });
          card.progress = nextState;
        }
      }, todayISO);
      ui.deckStudyIdx += 1;
      ui.deckConfidence = null;
      ui.deckRevealed = false;
      onRerender();
    });
  });
}
