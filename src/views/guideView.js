/**
 * Vista Portale di Studio (Milestone 2 – Pagina Web Navigabile COT UniPa).
 * Comprende:
 *  - Home / Accoglienza, Bussola Diagnostica e Mappa Circolare delle 4 Fasi
 *  - Lettore Capitoli Strutturato (Introduzione, Cap. 1-4, Conclusioni, Sidebar, SVG, Compiti per Casa)
 *  - Glossario Metodologico filtrabile
 *  - Risorse, Bibliografia APA, Sitografia Istituzionale, Download Cornell e Sportello COT
 */

import { escapeHtml, renderTextWithGlossary } from "../utils/dataService.js?v=4";
import { renderDidacticDiagram, renderPhasesCircleDiagram } from "../components/diagrams.js?v=4";

const TOOL_LABELS = {
  focus: "Focus e Respiro",
  cornell: "Appunti, Mappe, Colori e P-E-C",
  pianificatore: "Obiettivi S.M.A.R.T. ed Eisenhower",
  diario: "Planner Settimanale e Mindset",
};

const TOOL_TAB_LABELS = {
  pomodoro: "Timer Pomodoro",
  breathing: "Respirazione 4-4-4-4",
  mindfulness: "Pausa Mindfulness",
  cornell: "Foglio Cornell",
  colors: "Allena la Codifica a 3 Colori",
  maps: "Allenati con le Mappe",
  pec: "Palestra Risposta P-E-C",
  errors: "Diario degli Errori",
  smart: "Obiettivi S.M.A.R.T.",
  eisenhower: "Matrice di Eisenhower",
  diary: "Planner Settimanale",
  mindset: "Cambia Prospettiva",
  decks: "Mazzi Flashcard Personali",
};

const CALLOUT_LABELS = {
  reflection: { icon: "?", prefix: "Riflessione" },
  example: { icon: "★", prefix: "Esempio Pratico" },
  tip: { icon: "✓", prefix: "Protocollo Operativo" },
};

/**
 * Calcola lo stato di lettura aggregato per ciascun modulo e complessivo.
 */
function computeReadingStats(data, readSections) {
  const readSet = new Set(readSections);
  const perModule = new Map();
  let totalRead = 0;
  let totalAll = 0;

  for (const mod of data.modules) {
    let modTotal = 0;
    let modRead = 0;
    for (const sec of mod.sections || []) {
      modTotal += 1;
      if (readSet.has(sec.sectionId)) modRead += 1;
      for (const sub of sec.subsections || []) {
        modTotal += 1;
        if (readSet.has(sub.sectionId)) modRead += 1;
      }
    }
    perModule.set(mod.moduleId, { read: modRead, total: modTotal });
    totalRead += modRead;
    totalAll += modTotal;
  }

  const pct = totalAll > 0 ? Math.round((totalRead / totalAll) * 100) : 0;
  return { perModule, totalRead, totalAll, pct, readSet };
}

/**
 * Renderizza Home / Accoglienza & Bussola Diagnostica.
 */
export function renderGuideHome(data, state) {
  const { meta, modules } = data;
  const stats = computeReadingStats(data, state.readingProgress.readSections);
  const lastId = state.readingProgress.lastVisitedSectionId;
  const lastEntry = lastId ? data.sectionById.get(lastId) : null;

  const pillarsHtml = (meta.coreObjectives || [])
    .map(
      (obj) => `
      <div class="pillar-item">
        <strong>${escapeHtml(obj.label)}</strong>
        <span>${escapeHtml(obj.description)}</span>
      </div>`
    )
    .join("");

  const compassHtml = (meta.diagnosticCompass?.items || [])
    .map(
      (item) => `
      <article class="compass-card">
        <div>
          <p class="compass-situation">"${escapeHtml(item.situation)}"</p>
          <p class="compass-desc">${escapeHtml(item.whatYouFind)}</p>
        </div>
        <div class="compass-actions">
          <a href="#/guida/modulo-${item.targetModuleId}" class="btn btn-primary btn-sm">
            Vai al ${escapeHtml(item.targetLabel)}
          </a>
          <span class="muted" style="font-size:0.78rem;">Strumento collegato: ${escapeHtml(
            TOOL_LABELS[item.relatedToolId]?.split(" (")[0] || item.relatedToolId
          )}</span>
        </div>
      </article>`
    )
    .join("");

  const phasesHtml = (meta.phasesSummary || [])
    .map((phase) => {
      const mod = modules.find((m) => m.moduleId === phase.moduleId);
      const stat = stats.perModule.get(phase.moduleId) || { read: 0, total: 0 };
      const cardsCount = (data.cardsByModule.get(phase.moduleId) || []).length;
      const quizCount = (data.quizByModule.get(phase.moduleId) || []).length;
      return `
        <article class="phase-card" style="--phase-accent:${escapeHtml(
          phase.accentHex
        )}; --phase-bg: var(--phase-${phase.moduleId}-bg); --phase-ink: var(--phase-${
        phase.moduleId
      }-ink);">
          <span class="phase-chip">${escapeHtml(phase.code)} · Cap. ${phase.moduleId}</span>
          <h3>${escapeHtml(phase.title)}</h3>
          <p class="phase-subtitle">${escapeHtml(phase.subtitle)}</p>
          <p>${escapeHtml(phase.summary)}</p>
          <div class="phase-meta-row">
            <span>${stat.read}/${stat.total} lette · ~${mod?.readingMinutes || 15} min</span>
            <span>${cardsCount} flashcard · ${quizCount} quiz</span>
          </div>
          <a href="#/guida/modulo-${phase.moduleId}" class="btn btn-secondary btn-sm">
            Apri Capitolo ${phase.moduleId}
          </a>
        </article>`;
    })
    .join("");

  const circleSvg = renderPhasesCircleDiagram(meta.phasesSummary || [], stats.perModule);

  return `
    <div class="inst-banner-bar" aria-label="Loghi istituzionali Università degli Studi di Palermo e COT">
      <img src="./assets/img/loghi-cot-unipa.png" alt="Università degli Studi di Palermo – Area didattica e servizi agli studenti – COT Centro Orientamento e Tutorato – UNIPA ORIENTA" />
    </div>

    <section class="hero-editorial" aria-labelledby="hero-title">
      <div>
        <span class="hero-badge">${escapeHtml(meta.institution.center)} · ${escapeHtml(
    meta.institution.university
  )}</span>
        <h1 id="hero-title">${escapeHtml(meta.projectTitle)}</h1>
        <p>${escapeHtml(meta.projectSubtitle)}. Un ambiente digitale accessibile per trasformare lo studio in un percorso consapevole da vero <strong>Studente-Regista</strong>.</p>
        <div class="hero-cta-row">
          <a href="#/guida/modulo-0" class="btn hero-cta-primary">Inizia dall'Introduzione</a>
          ${
            lastEntry
              ? `<a href="#/guida/sezione/${escapeHtml(
                  lastEntry.sectionId
                )}" class="btn hero-cta-ghost">Riprendi da ${escapeHtml(lastEntry.code)} ${escapeHtml(
                  lastEntry.title
                )}</a>`
              : `<a href="#/guida/modulo-1" class="btn hero-cta-ghost">Vai al Capitolo 1</a>`
          }
        </div>
      </div>
      <div class="hero-pillars" aria-label="Tre obiettivi del percorso">
        ${pillarsHtml}
      </div>
    </section>

    <section class="progress-banner" aria-label="Avanzamento lettura della guida">
      <div>
        <strong>Il tuo percorso di lettura</strong>
        <div class="muted" style="font-size:0.85rem;">
          Hai letto <strong>${stats.totalRead}</strong> su <strong>${stats.totalAll}</strong> paragrafi (${stats.pct}%).
        </div>
      </div>
      <div style="display:flex; align-items:center; gap:12px;">
        <div class="progress-track" role="progressbar" aria-valuenow="${stats.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Percentuale paragrafi letti">
          <div class="progress-fill" style="width:${stats.pct}%;"></div>
        </div>
        <strong style="color:var(--cot-navy);">${stats.pct}%</strong>
      </div>
    </section>

    <section class="section-block" aria-labelledby="compass-heading">
      <h2 id="compass-heading" class="section-heading">${escapeHtml(meta.diagnosticCompass.title)}</h2>
      <p class="section-lead">${escapeHtml(meta.diagnosticCompass.subtitle)}</p>
      <div class="compass-grid">${compassHtml}</div>
    </section>

    <section class="section-block" aria-labelledby="phases-heading">
      <h2 id="phases-heading" class="section-heading">Il percorso in 4 Fasi</h2>
      <p class="section-lead">Puoi seguire i capitoli dall'inizio alla fine oppure partire subito dall'area in cui senti più bisogno.</p>
      <div class="phases-wrapper">
        <div>${circleSvg}</div>
        <div class="phases-grid">${phasesHtml}</div>
      </div>
    </section>

    <section class="section-block" aria-labelledby="quick-strip-heading">
      <h2 id="quick-strip-heading" class="section-heading">Esplora anche</h2>
      <div class="quick-strip">
        <a href="#/guida/modulo-0" class="strip-card">
          <strong>0. Introduzione</strong>
          <span>Logica del percorso, obiettivi e guida alle Schede Operative.</span>
        </a>
        <a href="#/guida/modulo-5" class="strip-card">
          <strong>5. Conclusioni</strong>
          <span>Sintesi finale per consolidare la tua autonomia di studente-regista.</span>
        </a>
        <a href="#/guida/glossario" class="strip-card">
          <strong>Glossario (${data.glossario.terms.length} termini)</strong>
          <span>Definizioni chiare con rimandi diretti ai paragrafi della guida.</span>
        </a>
        <a href="#/guida/risorse" class="strip-card">
          <strong>Bibliografia &amp; Sportello COT</strong>
          <span>Fonti scientifiche APA, modello Cornell .docx e contatti UniPa.</span>
        </a>
      </div>
    </section>
  `;
}

/**
 * Renderizza la Sidebar TOC del lettore capitoli.
 */
function renderReaderSidebar(data, currentModuleId, activeSectionId, readSet) {
  const modulesHtml = data.modules
    .map((mod) => {
      const isCurrent = mod.moduleId === currentModuleId;
      const sectionsHtml = (mod.sections || [])
        .map((sec) => {
          const isSecActive = activeSectionId === sec.sectionId;
          const isSecRead = readSet.has(sec.sectionId);
          const subsHtml = (sec.subsections || [])
            .map((sub) => {
              const isSubActive = activeSectionId === sub.sectionId;
              const isSubRead = readSet.has(sub.sectionId);
              return `
                <li>
                  <a href="#/guida/sezione/${escapeHtml(
                    sub.sectionId
                  )}" class="toc-section-link toc-sub-link ${isSubActive ? "is-active" : ""}">
                    <span>${escapeHtml(sub.code)} ${escapeHtml(sub.title)}</span>
                    ${isSubRead ? '<span class="read-check" aria-label="Letto">✓</span>' : ""}
                  </a>
                </li>`;
            })
            .join("");

          return `
            <li>
              <a href="#/guida/sezione/${escapeHtml(
                sec.sectionId
              )}" class="toc-section-link ${isSecActive ? "is-active" : ""}">
                <span>${escapeHtml(sec.code)} ${escapeHtml(sec.title)}</span>
                ${isSecRead ? '<span class="read-check" aria-label="Letto">✓</span>' : ""}
              </a>
            </li>
            ${subsHtml}`;
        })
        .join("");

      const prefixLabel =
        mod.kind === "chapter" ? `Cap. ${mod.moduleId}` : escapeHtml(mod.numberLabel);

      return `
        <div class="toc-module">
          <button type="button" class="toc-module-btn ${
            isCurrent ? "is-current" : ""
          }" data-goto-module="${mod.moduleId}">
            <span>${prefixLabel} · ${escapeHtml(mod.title.split(":")[0])}</span>
            <span aria-hidden="true">${isCurrent ? "▾" : "▸"}</span>
          </button>
          ${isCurrent ? `<ul class="toc-section-list">${sectionsHtml}</ul>` : ""}
        </div>`;
    })
    .join("");

  return `
    <aside id="reader-sidebar" class="reader-sidebar" aria-label="Indice dei capitoli">
      <p class="toc-heading">Indice della Guida</p>
      <a href="#/guida" class="toc-section-link" style="margin-bottom:10px; font-weight:700;">← Torna alla Home e Bussola</a>
      ${modulesHtml}
    </aside>
  `;
}

/**
 * Renderizza un blocco editoriale (sezione o sottosezione).
 */
function renderEditorialBlock(block, mod, data, readSet, targetSectionId, isSubsection) {
  const seenInSection = new Set();
  const isTarget = targetSectionId === block.sectionId;
  const isRead = readSet.has(block.sectionId);

  const paragraphsHtml = (block.paragraphs || [])
    .map((p) => `<p>${renderTextWithGlossary(p, data.termById, seenInSection)}</p>`)
    .join("");

  const diagramHtml = block.diagramId ? renderDidacticDiagram(block.diagramId) : "";

  const keyPointsHtml = (block.keyPoints || []).length
    ? `<div class="keypoints-grid">
        ${block.keyPoints
          .map(
            (kp) => `
          <div class="keypoint-item">
            <span class="keypoint-label">${escapeHtml(kp.label)}</span>
            <p class="keypoint-text">${escapeHtml(kp.text)}</p>
          </div>`
          )
          .join("")}
      </div>`
    : "";

  const comparisonsHtml = (block.comparisons || [])
    .map(
      (cmp) => `
      <div class="comparison-wrapper">
        ${cmp.title ? `<h4 class="comparison-title">${escapeHtml(cmp.title)}</h4>` : ""}
        <div class="comparison-grid">
          <div class="comparison-col comparison-col-left">
            <h4>${escapeHtml(cmp.leftLabel)}</h4>
            <ul>${(cmp.leftItems || []).map((li) => `<li>${escapeHtml(li)}</li>`).join("")}</ul>
          </div>
          <div class="comparison-col comparison-col-right">
            <h4>${escapeHtml(cmp.rightLabel)}</h4>
            <ul>${(cmp.rightItems || []).map((li) => `<li>${escapeHtml(li)}</li>`).join("")}</ul>
          </div>
        </div>
      </div>`
    )
    .join("");

  const tablesHtml = (block.tables || [])
    .map((tbl, idx) => {
      const capId = `tbl-cap-${block.sectionId}-${idx}`;
      return `
      <figure class="table-figure">
        ${tbl.caption ? `<figcaption id="${escapeHtml(capId)}" class="table-caption-bar">${escapeHtml(tbl.caption)}</figcaption>` : ""}
        <div class="table-scroll">
          <table class="cot-table" ${tbl.caption ? `aria-labelledby="${escapeHtml(capId)}"` : ""}>
            <thead>
              <tr>${(tbl.headers || []).map((h) => `<th scope="col">${escapeHtml(h)}</th>`).join("")}</tr>
            </thead>
            <tbody>
              ${(tbl.rows || [])
                .map(
                  (row) =>
                    `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </figure>`;
    })
    .join("");

  const calloutsHtml = (block.callouts || [])
    .map((c) => {
      const meta = CALLOUT_LABELS[c.type] || CALLOUT_LABELS.tip;
      const cls = c.type === "example" ? "callout-example" : c.type === "reflection" ? "callout-reflection" : "callout-tip";
      return `
        <div class="callout-box ${cls}">
          <h4 class="callout-title"><span aria-hidden="true">${meta.icon}</span> ${escapeHtml(
        c.title || meta.prefix
      )}</h4>
          <ul class="callout-list">
            ${(c.items || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
          </ul>
        </div>`;
    })
    .join("");

  const cornellDownloadHtml =
    block.sectionId === "cap-2-4-1"
      ? `<a href="${encodeURI(
          "./assets/downloads/Modello Cornell word.docx"
        )}" download="Modello Cornell word.docx" class="btn btn-slate btn-sm">Scarica Modello Cornell (.docx)</a>`
      : "";

  const toolTabQuery = block.relatedToolTab ? `?tab=${encodeURIComponent(block.relatedToolTab)}` : "";
  const toolButtonLabel =
    (block.relatedToolTab && TOOL_TAB_LABELS[block.relatedToolTab]) ||
    TOOL_LABELS[block.relatedToolId] ||
    block.relatedToolId;
  const toolButtonHtml = block.relatedToolId
    ? `<a href="#/strumenti/${escapeHtml(block.relatedToolId)}${toolTabQuery}" class="btn btn-secondary btn-sm">
         ${escapeHtml(toolButtonLabel)}
       </a>`
    : "";

  const modQuizCount = (data.quizByModule.get(mod.moduleId) || []).length;
  const modFeyCount = (data.feynmanByModule.get(mod.moduleId) || []).length;
  const practiceBtnHtml =
    mod.kind === "chapter" && !isSubsection
      ? `<a href="#/palestra/modulo-${mod.moduleId}" class="btn btn-secondary btn-sm">
           Mettiti alla prova sul Capitolo ${mod.moduleId} (${modQuizCount} quiz)
         </a>
         <a href="#/palestra/modulo-${mod.moduleId}?tab=feynman" class="btn btn-secondary btn-sm">
           Spiega con Feynman (${modFeyCount})
         </a>`
      : "";

  const subsectionsHtml = !isSubsection
    ? (block.subsections || [])
        .map((sub) => renderEditorialBlock(sub, mod, data, readSet, targetSectionId, true))
        .join("")
    : "";

  const tag = isSubsection ? "div" : "section";
  const headingTag = isSubsection ? "h3" : "h2";

  return `
    <${tag} id="sec-${escapeHtml(block.sectionId)}" class="${
    isSubsection ? "subsection-block" : "section-card"
  } ${isTarget ? "is-target-highlight" : ""}" aria-labelledby="title-${escapeHtml(block.sectionId)}">
      <div class="section-title-row">
        <${headingTag} id="title-${escapeHtml(block.sectionId)}">
          <span class="section-code">${escapeHtml(block.code)}</span>${escapeHtml(block.title)}
        </${headingTag}>
        <button type="button" class="read-toggle-btn no-print" data-toggle-read="${escapeHtml(
          block.sectionId
        )}" aria-pressed="${isRead ? "true" : "false"}">
          ${isRead ? "✓ Letto" : "Segna come letto"}
        </button>
      </div>

      <div class="reading-prose">${paragraphsHtml}</div>
      ${diagramHtml}
      ${keyPointsHtml}
      ${comparisonsHtml}
      ${tablesHtml}
      ${calloutsHtml}

      <div class="section-actions no-print">
        <div class="section-actions-left">
          ${cornellDownloadHtml}
          ${toolButtonHtml}
          ${practiceBtnHtml}
        </div>
      </div>

      ${subsectionsHtml}
    </${tag}>
  `;
}

/**
 * Renderizza le Schede Operative / Compiti per Casa di fine capitolo.
 */
function renderHomeworkBlock(mod, completedHomework) {
  const list = mod.homework || [];
  if (!list.length) return "";
  const doneSet = new Set(completedHomework);

  const itemsHtml = list
    .map((hw) => {
      const isDone = doneSet.has(hw.taskId);
      const inputId = `hw-check-${hw.taskId}`;
      return `
        <div class="homework-item ${isDone ? "is-completed" : ""}">
          <input id="${escapeHtml(inputId)}" type="checkbox" class="homework-checkbox" data-toggle-hw="${escapeHtml(
        hw.taskId
      )}" ${isDone ? "checked" : ""} />
          <div>
            <label for="${escapeHtml(inputId)}" class="homework-title">${escapeHtml(hw.title)}</label>
            <p class="homework-desc">${escapeHtml(hw.description)}</p>
            ${
              hw.relatedToolId
                ? `<a href="#/strumenti/${escapeHtml(hw.relatedToolId)}${
                    hw.relatedToolTab ? `?tab=${encodeURIComponent(hw.relatedToolTab)}` : ""
                  }" class="btn btn-slate btn-sm no-print">Apri: ${escapeHtml(
                    (hw.relatedToolTab && TOOL_TAB_LABELS[hw.relatedToolTab]) ||
                      TOOL_LABELS[hw.relatedToolId] ||
                      hw.relatedToolId
                  )}</a>`
                : ""
            }
          </div>
        </div>`;
    })
    .join("");

  return `
    <section class="homework-section" aria-labelledby="hw-heading-${mod.moduleId}">
      <div class="homework-header">
        <div>
          <h2 id="hw-heading-${mod.moduleId}">Compiti per Casa – Metti in pratica il Capitolo ${mod.moduleId}</h2>
          <p class="muted" style="margin:4px 0 0; font-size:0.86rem;">Spunta gli esercizi mano a mano che li provi sui tuoi esami oppure stampa la scheda.</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm no-print" data-print-guide="true">Stampa scheda</button>
      </div>
      <div class="homework-list">${itemsHtml}</div>
    </section>
  `;
}

/**
 * Renderizza il Lettore di Capitolo completo.
 */
export function renderChapterReader(data, state, moduleId, targetSectionId = null) {
  const mod = data.moduleById.get(moduleId) || data.moduleById.get(0);
  const stats = computeReadingStats(data, state.readingProgress.readSections);
  const modStat = stats.perModule.get(mod.moduleId) || { read: 0, total: 0 };

  const activeSection = targetSectionId || mod.sections?.[0]?.sectionId || null;
  const sidebarHtml = renderReaderSidebar(data, mod.moduleId, activeSection, stats.readSet);
  const sectionsHtml = (mod.sections || [])
    .map((sec) => renderEditorialBlock(sec, mod, data, stats.readSet, targetSectionId, false))
    .join("");
  const homeworkHtml = renderHomeworkBlock(mod, state.readingProgress.completedHomework);

  const prevMod = data.moduleById.get(mod.moduleId - 1);
  const nextMod = data.moduleById.get(mod.moduleId + 1);

  return `
    <div class="mobile-toc-bar no-print">
      <button type="button" class="btn btn-secondary btn-sm" id="toggle-mobile-toc" aria-expanded="false" aria-controls="reader-sidebar">
        ☰ Indice dei Capitoli
      </button>
      <span class="muted" style="font-size:0.82rem;">${modStat.read}/${modStat.total} sezioni lette</span>
    </div>

    <div class="reader-layout">
      ${sidebarHtml}
      <div class="reader-content">
        <header class="chapter-hero">
          <div class="chapter-top-meta">
            <span class="chapter-badge">${escapeHtml(mod.numberLabel)}</span>
            <span id="reader-mod-progress" class="chapter-time">Lettura ~${
              mod.readingMinutes
            } min · ${modStat.read}/${modStat.total} paragrafi letti</span>
          </div>
          <h1>${escapeHtml(mod.title)}</h1>
          <p class="chapter-subtitle">${escapeHtml(mod.subtitle)}</p>
        </header>

        ${sectionsHtml}
        ${homeworkHtml}

        <nav class="chapter-pager no-print" aria-label="Navigazione tra capitoli">
          <div>
            ${
              prevMod
                ? `<a href="#/guida/modulo-${prevMod.moduleId}" class="btn btn-secondary">← ${escapeHtml(
                    prevMod.numberLabel
                  )}: ${escapeHtml(prevMod.title.split(":")[0])}</a>`
                : `<a href="#/guida" class="btn btn-secondary">← Torna alla Home</a>`
            }
          </div>
          <div>
            ${
              nextMod
                ? `<a href="#/guida/modulo-${nextMod.moduleId}" class="btn btn-primary">${escapeHtml(
                    nextMod.numberLabel
                  )}: ${escapeHtml(nextMod.title.split(":")[0])} →</a>`
                : `<a href="#/guida/risorse" class="btn btn-primary">Bibliografia &amp; Sportello COT →</a>`
            }
          </div>
        </nav>
      </div>
    </div>
  `;
}

/**
 * Renderizza il Glossario Metodologico interattivo.
 */
export function renderGlossaryView(data, highlightTermId = null) {
  const terms = data.glossario.terms || [];
  const cardsHtml = terms
    .map((t) => {
      const sec = data.sectionById.get(t.sectionId);
      const isHighlighted = highlightTermId === t.termId;
      return `
        <article id="glossary-${escapeHtml(t.termId)}" class="glossary-card ${
        isHighlighted ? "is-target-highlight" : ""
      }" data-glossary-card data-module="${
        t.moduleId
      }" data-search="${escapeHtml(`${t.term} ${t.shortDef} ${t.fullDef}`.toLowerCase())}">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <span class="section-code">Cap. ${t.moduleId}</span>
            <span class="muted" style="font-size:0.76rem;">§ ${escapeHtml(sec?.code || "")}</span>
          </div>
          <h3>${escapeHtml(t.term)}</h3>
          <p class="glossary-short">${escapeHtml(t.shortDef)}</p>
          <p class="glossary-full">${escapeHtml(t.fullDef)}</p>
          <div>
            <a href="#/guida/sezione/${escapeHtml(t.sectionId)}" class="btn btn-secondary btn-sm">
              Vai al paragrafo ${escapeHtml(sec?.code || "")} nella Guida
            </a>
          </div>
        </article>`;
    })
    .join("");

  return `
    <section aria-labelledby="glossary-page-title">
      <h1 id="glossary-page-title" class="section-heading">Glossario Metodologico e Neuroscientifico</h1>
      <p class="section-lead">Tutti i ${terms.length} concetti chiave della Guida al Metodo di Studio, con rimando diretto al paragrafo teorico di riferimento.</p>

      <div class="filter-panel">
        <label for="glossary-filter-input" class="sr-only">Cerca nel glossario</label>
        <input id="glossary-filter-input" type="search" class="search-input" placeholder="Filtra per parola chiave (es. Cornell, Mappa, P-E-C, BDNF, Sonno)..." />
        <div class="filter-pills" role="group" aria-label="Filtra termini per capitolo">
          <button type="button" class="btn-pill" data-glossary-mod="all" aria-pressed="true">Tutti (${terms.length})</button>
          <button type="button" class="btn-pill" data-glossary-mod="1" aria-pressed="false">Cap. 1</button>
          <button type="button" class="btn-pill" data-glossary-mod="2" aria-pressed="false">Cap. 2</button>
          <button type="button" class="btn-pill" data-glossary-mod="3" aria-pressed="false">Cap. 3</button>
          <button type="button" class="btn-pill" data-glossary-mod="4" aria-pressed="false">Cap. 4</button>
        </div>
      </div>

      <div id="glossary-grid" class="glossary-grid">${cardsHtml}</div>
      <p id="glossary-empty" class="muted" hidden>Nessun termine corrisponde al filtro selezionato.</p>
    </section>
  `;
}

/**
 * Renderizza Risorse, Download Cornell, Sportello COT, Bibliografia APA e Sitografia Istituzionale.
 */
export function renderResourcesView(data) {
  const { meta, bibliografia } = data;
  const inst = meta.institution;
  const works = bibliografia.scientificWorks || [];
  const sitography = bibliografia.institutionalSitography || [];

  const worksHtml = works
    .map(
      (w) => `
      <div class="bib-item" data-bib-item data-modules="${(w.relatedModules || []).join(",")}" data-search="${escapeHtml(
        `${w.authors} ${w.year} ${w.title} ${w.publication}`.toLowerCase()
      )}">
        <strong>${escapeHtml(w.authors)}</strong> (${escapeHtml(w.year)}). <em>${escapeHtml(
        w.title
      )}</em>. ${escapeHtml(w.publication)}.
        ${
          w.url
            ? ` <a href="${escapeHtml(w.url)}" target="_blank" rel="noopener noreferrer">Consulta fonte</a>`
            : ""
        }
      </div>`
    )
    .join("");

  const sitographyHtml = sitography
    .map(
      (s) => `
      <div class="bib-item">
        <strong>${escapeHtml(s.organization)}</strong> (${escapeHtml(s.year)}). <em>${escapeHtml(
        s.title
      )}</em>.
        <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.url)}</a>
      </div>`
    )
    .join("");

  return `
    <section aria-labelledby="resources-title">
      <h1 id="resources-title" class="section-heading">Risorse, Bibliografia e Sportello COT UniPa</h1>
      <p class="section-lead">Materiali ufficiali scaricabili, contatti diretti per consulenze individuali gratuite di metodologia dello studio e riferimenti scientifici verificati.</p>

      <div class="resources-top-grid">
        <article class="resource-box">
          <h2>Servizio di Metodologia dello Studio (COT)</h2>
          <p>${escapeHtml(inst.serviceDescription)}</p>
          <ul style="padding-left:18px; margin:12px 0; font-size:0.9rem; display:grid; gap:6px;">
            <li><strong>Ente:</strong> ${escapeHtml(inst.university)} – ${escapeHtml(inst.center)}</li>
            <li><strong>Telefono Sportello:</strong> <a href="tel:${escapeHtml(inst.contacts.phone.replaceAll(" ", ""))}">${escapeHtml(
    inst.contacts.phone
  )}</a></li>
            <li><strong>Email Sportello COT:</strong> <a href="mailto:${escapeHtml(inst.contacts.email)}">${escapeHtml(
    inst.contacts.email
  )}</a></li>
            <li><strong>Email Operatori:</strong> ${(inst.contacts.operatorEmails || [])
              .map(
                (em) =>
                  `<a href="mailto:${escapeHtml(em)}">${escapeHtml(em)}</a>`
              )
              .join(" · ")}</li>
            <li><strong>Pagina ufficiale:</strong> <a href="${escapeHtml(
              inst.contacts.websiteUrl
            )}" target="_blank" rel="noopener noreferrer">Sito UniPa Metodologia e Tutorato</a></li>
          </ul>
          <p class="muted" style="font-size:0.82rem; margin:8px 0 0;">${escapeHtml(inst.program)} · <strong>${escapeHtml(
    inst.curator?.credit || "A cura del Dott. Luca Canduci"
  )}</strong></p>
        </article>

        <article class="resource-box">
          <h2>Modello Cornell &amp; Materiali Scaricabili</h2>
          <p>Scarica il modello ufficiale pronto da compilare e stampare, oppure apri direttamente il Capitolo 2.4.1 per ripassare il funzionamento delle tre zone del foglio.</p>
          <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:14px;">
            <a href="${encodeURI(
              "./assets/downloads/Modello Cornell word.docx"
            )}" download="Modello Cornell word.docx" class="btn btn-primary">
              Scarica Modello Cornell (.docx)
            </a>
            <a href="#/guida/sezione/cap-2-4-1" class="btn btn-secondary">
              Leggi Guida al Cornell (§ 2.4.1)
            </a>
          </div>
        </article>
      </div>

      <section class="section-block" aria-labelledby="bib-heading">
        <h2 id="bib-heading" class="section-heading">Bibliografia Scientifica (APA) – ${works.length} opere</h2>
        <div class="filter-panel">
          <label for="bib-filter-input" class="sr-only">Cerca in bibliografia</label>
          <input id="bib-filter-input" type="search" class="search-input" placeholder="Cerca autore, anno o parola chiave (es. Paivio, Bjork, Sweller, Ebbinghaus, Walker)..." />
          <div class="filter-pills" role="group" aria-label="Filtra bibliografia per capitolo">
            <button type="button" class="btn-pill" data-bib-mod="all" aria-pressed="true">Tutte</button>
            <button type="button" class="btn-pill" data-bib-mod="1" aria-pressed="false">Cap. 1</button>
            <button type="button" class="btn-pill" data-bib-mod="2" aria-pressed="false">Cap. 2</button>
            <button type="button" class="btn-pill" data-bib-mod="3" aria-pressed="false">Cap. 3</button>
            <button type="button" class="btn-pill" data-bib-mod="4" aria-pressed="false">Cap. 4</button>
          </div>
        </div>
        <div id="bib-list" class="bib-list">${worksHtml}</div>
      </section>

      <section class="section-block" aria-labelledby="sit-heading">
        <h2 id="sit-heading" class="section-heading">Sitografia Accademica e Istituzionale – ${sitography.length} voci</h2>
        <div class="bib-list">${sitographyHtml}</div>
      </section>
    </section>
  `;
}

/**
 * Vista informativa per gli strumenti pratici in preparazione.
 */
export function renderMilestone3Preview(data, routeType, param = null) {
  const toolLabel = TOOL_LABELS[param] || "Cassetta degli Attrezzi dello Studente";
  const title = `${toolLabel} — Prossimamente disponibile`;
  const desc =
    "Stiamo completando questa sezione pratica per aiutarti ad applicare subito le tecniche della guida allo studio dei tuoi esami:";
  const details = [
    "Timer Pomodoro modulabile, Respirazione a Scatola (4-4-4-4) e guida Mindfulness",
    "Foglio Cornell digitale (con opzione 'Copri le Note'), guida alle risposte P-E-C e Diario degli Errori",
    "Obiettivi S.M.A.R.T., Matrice di Eisenhower e Diario di Studio Settimanale",
  ];

  return `
    <article class="milestone-teaser">
      <span class="phase-chip" style="margin-bottom:12px;">Sezione in preparazione</span>
      <h1 class="section-heading">${escapeHtml(title)}</h1>
      <p>${escapeHtml(desc)}</p>
      <ul style="padding-left:20px; margin:16px 0; display:grid; gap:6px;">
        ${details.map((d) => `<li>${escapeHtml(d)}</li>`).join("")}
      </ul>
      <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:20px;">
        <a href="#/guida" class="btn btn-primary">Torna alla Guida</a>
        <a href="#/palestra/modulo-1" class="btn btn-secondary">Vai alla Palestra</a>
      </div>
    </article>
  `;
}

/**
 * Aggancia gli handler interattivi dopo il render di una vista del Portale.
 */
export function bindGuideInteractions({
  container,
  storage,
  onOpenGlossaryPopover,
  onNavigate,
}) {
  // Toggle sidebar mobile
  const mobileTocBtn = container.querySelector("#toggle-mobile-toc");
  const sidebar = container.querySelector("#reader-sidebar");
  if (mobileTocBtn && sidebar) {
    mobileTocBtn.addEventListener("click", () => {
      const open = sidebar.classList.toggle("is-open");
      mobileTocBtn.setAttribute("aria-expanded", String(open));
    });
  }

  // Click modulo in sidebar
  container.querySelectorAll("[data-goto-module]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const modId = btn.getAttribute("data-goto-module");
      onNavigate(`#/guida/modulo-${modId}`);
    });
  });

  // Toggle "Segna come letto"
  container.querySelectorAll("[data-toggle-read]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sid = btn.getAttribute("data-toggle-read");
      const nowRead = storage.toggleReadSection(sid);
      btn.setAttribute("aria-pressed", String(nowRead));
      btn.textContent = nowRead ? "✓ Letto" : "Segna come letto";
      const tocLink = container.querySelector(`.toc-section-link[href="#/guida/sezione/${sid}"]`);
      if (tocLink) {
        const existing = tocLink.querySelector(".read-check");
        if (nowRead && !existing) {
          tocLink.insertAdjacentHTML("beforeend", '<span class="read-check" aria-label="Letto">✓</span>');
        } else if (!nowRead && existing) {
          existing.remove();
        }
      }
      const progEl = container.querySelector("#reader-mod-progress");
      if (progEl) {
        const allButtons = [...container.querySelectorAll("[data-toggle-read]")];
        const doneCount = allButtons.filter((b) => b.getAttribute("aria-pressed") === "true").length;
        const minutesPart = progEl.textContent.split("·")[0].trim();
        progEl.textContent = `${minutesPart} · ${doneCount}/${allButtons.length} paragrafi letti`;
      }
    });
  });

  // Toggle checkbox Compiti per Casa
  container.querySelectorAll("[data-toggle-hw]").forEach((input) => {
    input.addEventListener("change", () => {
      const tid = input.getAttribute("data-toggle-hw");
      const isDone = storage.toggleHomework(tid, input.checked);
      input.closest(".homework-item")?.classList.toggle("is-completed", isDone);
    });
  });

  // Stampa capitolo / scheda operativa
  container.querySelectorAll("[data-print-guide]").forEach((btn) => {
    btn.addEventListener("click", () => window.print());
  });

  // Popover tooltip glossario inline
  container.querySelectorAll("[data-glossary-term]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const termId = btn.getAttribute("data-glossary-term");
      onOpenGlossaryPopover(termId, e.currentTarget);
    });
  });

  // Filtro live Glossario
  const glosInput = container.querySelector("#glossary-filter-input");
  const glosCards = [...container.querySelectorAll("[data-glossary-card]")];
  const glosPills = [...container.querySelectorAll("[data-glossary-mod]")];
  const glosEmpty = container.querySelector("#glossary-empty");
  if (glosInput && glosCards.length) {
    let activeMod = "all";
    const applyGlosFilter = () => {
      const q = glosInput.value.trim().toLowerCase();
      let visible = 0;
      for (const card of glosCards) {
        const matchMod = activeMod === "all" || card.getAttribute("data-module") === activeMod;
        const matchText = !q || card.getAttribute("data-search").includes(q);
        const show = matchMod && matchText;
        card.hidden = !show;
        if (show) visible += 1;
      }
      if (glosEmpty) glosEmpty.hidden = visible > 0;
    };
    glosInput.addEventListener("input", applyGlosFilter);
    glosPills.forEach((pill) => {
      pill.addEventListener("click", () => {
        activeMod = pill.getAttribute("data-glossary-mod") || "all";
        glosPills.forEach((p) => p.setAttribute("aria-pressed", String(p === pill)));
        applyGlosFilter();
      });
    });
  }

  // Filtro live Bibliografia
  const bibInput = container.querySelector("#bib-filter-input");
  const bibItems = [...container.querySelectorAll("[data-bib-item]")];
  const bibPills = [...container.querySelectorAll("[data-bib-mod]")];
  if (bibInput && bibItems.length) {
    let activeMod = "all";
    const applyBibFilter = () => {
      const q = bibInput.value.trim().toLowerCase();
      for (const item of bibItems) {
        const mods = (item.getAttribute("data-modules") || "").split(",");
        const matchMod = activeMod === "all" || mods.includes(activeMod);
        const matchText = !q || item.getAttribute("data-search").includes(q);
        item.hidden = !(matchMod && matchText);
      }
    };
    bibInput.addEventListener("input", applyBibFilter);
    bibPills.forEach((pill) => {
      pill.addEventListener("click", () => {
        activeMod = pill.getAttribute("data-bib-mod") || "all";
        bibPills.forEach((p) => p.setAttribute("aria-pressed", String(p === pill)));
        applyBibFilter();
      });
    });
  }
}
