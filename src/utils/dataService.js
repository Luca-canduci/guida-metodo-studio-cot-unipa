/**
 * Caricamento centralizzato della Single Source of Truth (`src/data/*.json`),
 * indicizzazione di navigazione, ricerca istantanea e collegamento termini del glossario.
 */

const DATA_FILES = [
  "meta",
  "capitoli",
  "glossario",
  "autovalutazione",
  "flashcards",
  "quiz",
  "feynman",
  "bibliografia",
];

/**
 * Esegue escape sicuro di caratteri speciali HTML prima di inserire markup controllato.
 * @param {string} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Costruisce una mappatura controllata di frasi chiave -> termId per tooltip nel testo.
 */
const TERM_TRIGGERS = [
  { termId: "term-cramming", pattern: /\bcramming\b/i },
  { termId: "term-metacognizione", pattern: /\bmetacognizione\b/i },
  { termId: "term-studente-regista", pattern: /\bStudente-Regista\b/i },
  { termId: "term-fixed-mindset", pattern: /\bFixed Mindset\b/i },
  { termId: "term-growth-mindset", pattern: /\bGrowth Mindset\b/i },
  { termId: "term-neuroplasticita", pattern: /\bneuroplasticit[àa](?![a-zA-ZÀ-ÿ])/i },
  { termId: "term-falso-growth-mindset", pattern: /\bFalso Growth Mindset\b/i },
  { termId: "term-ritmi-ultradiani", pattern: /\britmi ultradiani\b/i },
  { termId: "term-smart", pattern: /\bS\.M\.A\.R\.T\./ },
  { termId: "term-eisenhower", pattern: /\bMatrice di Eisenhower\b/i },
  { termId: "term-pomodoro", pattern: /\bTecnica del Pomodoro\b/i },
  { termId: "term-illusione-fluidita", pattern: /\billusione della fluidit[àa](?![a-zA-ZÀ-ÿ])/i },
  { termId: "term-difficolta-desiderabile", pattern: /\bDifficolt[àa] Desiderabile\b/i },
  { termId: "term-active-recall", pattern: /\b(?:Active Recall|Testing Effect)\b/i },
  { termId: "term-feynman", pattern: /\b(?:Tecnica di Feynman|Test di Feynman)\b/i },
  { termId: "term-sq3r", pattern: /\b(?:Metodo )?SQ3R\b/i },
  { termId: "term-carico-cognitivo", pattern: /\b(?:Teoria del Carico Cognitivo|Carico Pertinente|Carico Estraneo|Carico Intrinseco)\b/i },
  { termId: "term-chunking", pattern: /\bchunking\b/i },
  { termId: "term-metodo-cornell", pattern: /\bMetodo Cornell\b/i },
  { termId: "term-doppia-codifica", pattern: /\bDoppia Codifica\b/i },
  { termId: "term-mappe-mentali-concettuali", pattern: /\bMapp[ae] (?:Mentali?|Concettuali?)\b/i },
  { termId: "term-curva-oblio", pattern: /\bCurva dell['’]Oblio\b/i },
  { termId: "term-spaced-repetition", pattern: /\b(?:Spaced Repetition|Ripetizione Dilazionata)\b/i },
  { termId: "term-big-picture", pattern: /\bBig Picture\b/i },
  { termId: "term-analisi-errore", pattern: /\bAnalisi dell['’]Errore\b/i },
  { termId: "term-box-breathing", pattern: /\bBox Breathing\b/i },
  { termId: "term-grounding-fisico", pattern: /\b(?:Ancoraggio Fisico|Grounding)\b/i },
  { termId: "term-triage-priming", pattern: /\b(?:Triage Strategico|Priming)\b/i },
  { termId: "term-metodo-pec", pattern: /\bMetodo P-E-C\b/i },
  { termId: "term-sistema-glinfatico", pattern: /\bsistema glinfatico\b/i },
  { termId: "term-bdnf", pattern: /\bBDNF\b/ },
  { termId: "term-mindfulness", pattern: /\bMindfulness\b/i },
  { termId: "term-deep-work", pattern: /\bDeep Work\b/i },
  { termId: "term-grounding-documentale", pattern: /\bgrounding documentale\b/i },
  { termId: "term-ai-hallucinations", pattern: /\bAI Hallucinations\b/i },
  { termId: "term-over-reliance", pattern: /\bOver-reliance\b/i },
  { termId: "term-time-blocking", pattern: /\bTime Blocking\b/i },
];

/**
 * Arricchisce un paragrafo con pulsanti glossario sulla prima occorrenza per sezione.
 * @param {string} rawText
 * @param {Map<string, object>} termMap
 * @param {Set<string>} seenInSection
 * @returns {string} HTML sicuro
 */
export function renderTextWithGlossary(rawText, termMap, seenInSection) {
  let remaining = String(rawText ?? "");
  const parts = [];

  while (remaining.length > 0) {
    let bestMatch = null;
    let bestTrigger = null;

    for (const trig of TERM_TRIGGERS) {
      if (seenInSection.has(trig.termId) || !termMap.has(trig.termId)) continue;
      const m = trig.pattern.exec(remaining);
      if (m && (!bestMatch || m.index < bestMatch.index)) {
        bestMatch = m;
        bestTrigger = trig;
      }
    }

    if (!bestMatch || !bestTrigger) {
      parts.push(escapeHtml(remaining));
      break;
    }

    if (bestMatch.index > 0) {
      parts.push(escapeHtml(remaining.slice(0, bestMatch.index)));
    }

    const matchedText = bestMatch[0];
    seenInSection.add(bestTrigger.termId);
    parts.push(
      `<button type="button" class="glossary-inline-btn" data-glossary-term="${escapeHtml(
        bestTrigger.termId
      )}" aria-label="Definizione glossario: ${escapeHtml(matchedText)}">${escapeHtml(matchedText)}</button>`
    );

    remaining = remaining.slice(bestMatch.index + matchedText.length);
  }

  return parts.join("");
}

/**
 * Carica tutti i dataset JSON in parallelo e costruisce gli indici.
 */
export async function loadAppData() {
  const entries = await Promise.all(
    DATA_FILES.map(async (name) => {
      const res = await fetch(`./src/data/${name}.json?v=4`, { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`Impossibile caricare src/data/${name}.json (HTTP ${res.status})`);
      }
      return [name, await res.json()];
    })
  );

  const raw = Object.fromEntries(entries);
  const modules = raw.capitoli.modules || [];
  const moduleById = new Map();
  const sectionById = new Map();
  const allSectionsFlat = [];

  for (const mod of modules) {
    moduleById.set(mod.moduleId, mod);
    for (const sec of mod.sections || []) {
      const topEntry = {
        sectionId: sec.sectionId,
        code: sec.code,
        title: sec.title,
        moduleId: mod.moduleId,
        moduleTitle: mod.title,
        isSubsection: false,
        item: sec,
      };
      sectionById.set(sec.sectionId, topEntry);
      allSectionsFlat.push(topEntry);

      for (const sub of sec.subsections || []) {
        const subEntry = {
          sectionId: sub.sectionId,
          code: sub.code,
          title: sub.title,
          moduleId: mod.moduleId,
          moduleTitle: mod.title,
          isSubsection: true,
          parentSectionId: sec.sectionId,
          item: sub,
        };
        sectionById.set(sub.sectionId, subEntry);
        allSectionsFlat.push(subEntry);
      }
    }
  }

  const termById = new Map((raw.glossario.terms || []).map((t) => [t.termId, t]));

  const cardsByModule = new Map();
  for (const card of raw.flashcards.cards || []) {
    if (!cardsByModule.has(card.moduleId)) cardsByModule.set(card.moduleId, []);
    cardsByModule.get(card.moduleId).push(card);
  }

  const quizByModule = new Map();
  for (const q of raw.quiz.questions || []) {
    if (!quizByModule.has(q.moduleId)) quizByModule.set(q.moduleId, []);
    quizByModule.get(q.moduleId).push(q);
  }

  const feynmanByModule = new Map();
  for (const p of raw.feynman.prompts || []) {
    if (!feynmanByModule.has(p.moduleId)) feynmanByModule.set(p.moduleId, []);
    feynmanByModule.get(p.moduleId).push(p);
  }

  // Indice di ricerca unificato
  const searchItems = [];
  for (const entry of allSectionsFlat) {
    const item = entry.item;
    const textChunks = [
      ...(item.paragraphs || []),
      ...(item.keyPoints || []).map((k) => `${k.label} ${k.text}`),
      ...(item.callouts || []).flatMap((c) => [c.title, ...(c.items || [])]),
      ...(item.comparisons || []).flatMap((c) => [c.title, ...(c.leftItems || []), ...(c.rightItems || [])]),
    ];
    searchItems.push({
      kind: "Guida",
      title: `${entry.code} ${entry.title}`,
      meta: entry.moduleTitle,
      body: textChunks.join(" "),
      route: `#/guida/sezione/${entry.sectionId}`,
    });
  }

  for (const term of raw.glossario.terms || []) {
    searchItems.push({
      kind: "Glossario",
      title: term.term,
      meta: `Capitolo ${term.moduleId}`,
      body: `${term.shortDef} ${term.fullDef}`,
      route: `#/guida/glossario?term=${encodeURIComponent(term.termId)}`,
    });
  }

  for (const work of raw.bibliografia.scientificWorks || []) {
    searchItems.push({
      kind: "Bibliografia",
      title: `${work.authors} (${work.year})`,
      meta: "Opera scientifica APA",
      body: `${work.title} ${work.publication}`,
      route: "#/guida/risorse",
    });
  }

  return {
    ...raw,
    modules,
    moduleById,
    sectionById,
    allSectionsFlat,
    termById,
    cardsByModule,
    quizByModule,
    feynmanByModule,
    searchItems,
  };
}

/**
 * Ricerca istantanea su tutto l'indice didattico.
 * @param {Array<object>} searchItems
 * @param {string} query
 * @returns {Array<object>}
 */
export function runGlobalSearch(searchItems, query) {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];

  const tokens = q.split(/\s+/).filter(Boolean);
  const results = [];

  for (const item of searchItems) {
    const titleL = item.title.toLowerCase();
    const bodyL = item.body.toLowerCase();
    const haystack = `${titleL} ${item.meta.toLowerCase()} ${bodyL}`;

    if (!tokens.every((t) => haystack.includes(t))) continue;

    let score = 0;
    if (titleL.includes(q)) score += 10;
    for (const t of tokens) {
      if (titleL.includes(t)) score += 4;
      if (bodyL.includes(t)) score += 1;
    }

    const firstIdx = bodyL.indexOf(tokens[0]);
    const start = Math.max(0, firstIdx - 42);
    const rawSnippet =
      firstIdx >= 0
        ? (start > 0 ? "..." : "") + item.body.slice(start, start + 150).trim() + "..."
        : item.body.slice(0, 140).trim();

    results.push({ ...item, score, snippet: rawSnippet });
  }

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, 18);
}

let pendingTabSelector = null;

/**
 * Abilita la navigazione da tastiera (Frecce Sinistra/Destra, Home, End)
 * sui tab WAI-ARIA mantenendo il focus dopo il re-render.
 * @param {HTMLElement} container
 */
export function bindTablistKeyboard(container) {
  if (pendingTabSelector) {
    const target = container.querySelector(pendingTabSelector);
    pendingTabSelector = null;
    target?.focus();
  }

  container.querySelectorAll('[role="tablist"]').forEach((tablist) => {
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    if (!tabs.length) return;
    tabs.forEach((tab, idx) => {
      tab.addEventListener("keydown", (e) => {
        let nextIdx = -1;
        if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
        else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") nextIdx = 0;
        else if (e.key === "End") nextIdx = tabs.length - 1;
        if (nextIdx < 0) return;

        e.preventDefault();
        const nextBtn = tabs[nextIdx];
        if (nextBtn.hasAttribute("data-tool-subtab")) {
          pendingTabSelector = `[data-tool-subtab="${nextBtn.getAttribute("data-tool-subtab")}"]`;
        } else if (nextBtn.hasAttribute("data-switch-tab")) {
          pendingTabSelector = `[data-switch-tab="${nextBtn.getAttribute("data-switch-tab")}"]`;
        }
        nextBtn.click();
      });
    });
  });
}
