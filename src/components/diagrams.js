/**
 * Diagrammi SVG vettoriali nativi e accessibili per i concetti chiave
 * della Guida al Metodo di Studio COT UniPa (adattati automaticamente a Light/Dark/DSA/Print).
 */

import { escapeHtml } from "../utils/dataService.js?v=4";

/**
 * Restituisce il figure SVG corrispondente al diagramId richiesto in capitoli.json.
 * @param {string} diagramId
 * @returns {string}
 */
export function renderDidacticDiagram(diagramId) {
  switch (diagramId) {
    case "eisenhower-matrix":
      return renderEisenhowerSvg();
    case "pomodoro-cycle":
      return renderPomodoroSvg();
    case "cornell-layout":
      return renderCornellSvg();
    case "maps-mind-vs-concept":
      return renderMapsComparisonSvg();
    case "forgetting-curve":
      return renderForgettingCurveSvg();
    case "big-picture-schema":
      return renderBigPictureSvg();
    case "performance-triangle":
      return renderPerformanceTriangleSvg();
    default:
      return "";
  }
}

/**
 * Mappa Circolare interattiva delle 4 Fasi per la Home del Portale.
 * @param {Array<object>} phasesSummary
 * @param {Map<number, {read: number, total: number}>} moduleProgress
 * @returns {string}
 */
export function renderPhasesCircleDiagram(phasesSummary, moduleProgress) {
  const nodes = [
    { modId: 1, x: 170, y: 72, label: "Fase 1", sub: "Pianificazione", color: "var(--phase-1)" },
    { modId: 2, x: 268, y: 170, label: "Fase 2", sub: "Studio Attivo", color: "var(--phase-2)" },
    { modId: 3, x: 170, y: 268, label: "Fase 3", sub: "Consolidamento", color: "var(--phase-3)" },
    { modId: 4, x: 72, y: 170, label: "Fase 4", sub: "Ecosistema", color: "var(--phase-4)" },
  ];

  const itemsSvg = nodes
    .map((n, idx) => {
      const p = phasesSummary.find((item) => item.moduleId === n.modId);
      const stat = moduleProgress.get(n.modId) || { read: 0, total: 1 };
      const title = p ? `${n.label}: ${p.title}` : n.label;
      return `
        <a href="#/guida/modulo-${n.modId}" aria-label="Apri ${escapeHtml(title)} (${stat.read}/${stat.total} sezioni lette)">
          <g class="svg-phase-node" transform="translate(${n.x}, ${n.y})">
            <circle r="48" fill="var(--svg-bg)" stroke="${n.color}" stroke-width="4" />
            <circle r="40" fill="${n.color}" fill-opacity="0.14" />
            <text y="-10" text-anchor="middle" font-size="11" font-weight="800" fill="${n.color}">${escapeHtml(
              n.label.toUpperCase()
            )}</text>
            <text y="7" text-anchor="middle" font-size="11" font-weight="700" fill="var(--svg-ink)">${escapeHtml(
              n.sub
            )}</text>
            <text y="23" text-anchor="middle" font-size="10" font-weight="600" fill="var(--svg-muted)">${stat.read}/${
        stat.total
      } lette</text>
          </g>
        </a>
      `;
    })
    .join("");

  return `
    <figure class="diagram-figure" style="margin:0;">
      <svg viewBox="0 0 340 340" role="img" aria-labelledby="svg-phases-title">
        <title id="svg-phases-title">Ciclo circolare delle 4 Fasi del Metodo di Studio COT UniPa</title>
        <defs>
          <marker id="phase-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--cot-slate)" />
          </marker>
        </defs>
        <circle cx="170" cy="170" r="98" fill="none" stroke="var(--svg-grid)" stroke-width="2.5" stroke-dasharray="6 5" />
        <path d="M 218 82 A 98 98 0 0 1 258 122" fill="none" stroke="var(--cot-slate)" stroke-width="2.2" marker-end="url(#phase-arrow)" />
        <path d="M 258 218 A 98 98 0 0 1 218 258" fill="none" stroke="var(--cot-slate)" stroke-width="2.2" marker-end="url(#phase-arrow)" />
        <path d="M 122 258 A 98 98 0 0 1 82 218" fill="none" stroke="var(--cot-slate)" stroke-width="2.2" marker-end="url(#phase-arrow)" />
        <path d="M 82 122 A 98 98 0 0 1 122 82" fill="none" stroke="var(--cot-slate)" stroke-width="2.2" marker-end="url(#phase-arrow)" />
        <circle cx="170" cy="170" r="42" fill="var(--cot-navy-soft)" stroke="var(--cot-navy)" stroke-width="1.5" />
        <text x="170" y="165" text-anchor="middle" font-size="11" font-weight="800" fill="var(--cot-navy)">STUDENTE</text>
        <text x="170" y="181" text-anchor="middle" font-size="11" font-weight="800" fill="var(--cot-navy)">REGISTA</text>
        ${itemsSvg}
      </svg>
      <figcaption class="diagram-caption">Clicca una fase per aprire direttamente il relativo capitolo.</figcaption>
    </figure>
  `;
}

function renderEisenhowerSvg() {
  return `
    <figure class="diagram-figure">
      <svg viewBox="0 0 720 340" role="img" aria-labelledby="svg-eisenhower-title">
        <title id="svg-eisenhower-title">Matrice di Eisenhower: priorità tra Urgenza e Importanza</title>
        <text x="235" y="24" text-anchor="middle" font-size="13" font-weight="800" fill="var(--cot-navy)">URGENTE</text>
        <text x="530" y="24" text-anchor="middle" font-size="13" font-weight="800" fill="var(--phase-2)">NON URGENTE</text>
        <text x="26" y="115" text-anchor="middle" font-size="13" font-weight="800" fill="var(--cot-navy)" transform="rotate(-90 26 115)">IMPORTANTE</text>
        <text x="26" y="255" text-anchor="middle" font-size="12" font-weight="700" fill="var(--svg-muted)" transform="rotate(-90 26 255)">NON IMPORTANTE</text>

        <!-- Q1 -->
        <rect x="65" y="38" width="315" height="135" rx="10" fill="var(--svg-panel)" stroke="var(--phase-4)" stroke-width="2" />
        <text x="82" y="64" font-size="13" font-weight="800" fill="var(--phase-4)">Q1 · Emergenze &amp; Scadenze</text>
        <text x="82" y="86" font-size="11.5" fill="var(--svg-ink)">Esame domani, consegna imminente.</text>
        <text x="82" y="106" font-size="11.5" font-weight="700" fill="var(--svg-muted)">Azione: FAI ORA (poi riduci gli imprevisti)</text>
        <rect x="82" y="122" width="165" height="28" rx="6" fill="var(--phase-4)" fill-opacity="0.14" />
        <text x="92" y="140" font-size="11" font-weight="700" fill="var(--phase-4)">Alto stress se ci vivi sempre</text>

        <!-- Q2 TARGET -->
        <rect x="394" y="38" width="315" height="135" rx="10" fill="var(--phase-2-bg, #eff7e6)" stroke="var(--phase-2)" stroke-width="3" />
        <text x="411" y="64" font-size="13" font-weight="800" fill="var(--phase-2-ink)">Q2 · Pianificazione &amp; Studio Vero ★</text>
        <text x="411" y="86" font-size="11.5" fill="var(--svg-ink)">Studio settimanale, Big Picture, ripassi SRS,</text>
        <text x="411" y="103" font-size="11.5" fill="var(--svg-ink)">sonno e sport regolare.</text>
        <rect x="411" y="122" width="248" height="28" rx="6" fill="var(--svg-pill-green)" />
        <text x="535" y="140" text-anchor="middle" font-size="11.5" font-weight="800" fill="#ffffff">PIANIFICA QUI IL TUO SUCCESSO</text>

        <!-- Q3 -->
        <rect x="65" y="186" width="315" height="135" rx="10" fill="var(--svg-panel)" stroke="var(--phase-3)" stroke-width="2" />
        <text x="82" y="212" font-size="13" font-weight="800" fill="var(--phase-3)">Q3 · Distrazioni Travestite</text>
        <text x="82" y="234" font-size="11.5" fill="var(--svg-ink)">Notifiche chat, richieste altrui non essenziali,</text>
        <text x="82" y="251" font-size="11.5" fill="var(--svg-ink)">urgenze degli altri.</text>
        <text x="82" y="280" font-size="11.5" font-weight="700" fill="var(--svg-muted)">Azione: DELEGA O LIMITA IN ORARI DEDICATI</text>

        <!-- Q4 -->
        <rect x="394" y="186" width="315" height="135" rx="10" fill="var(--svg-panel)" stroke="var(--svg-grid)" stroke-width="2" />
        <text x="411" y="212" font-size="13" font-weight="800" fill="var(--svg-muted)">Q4 · Spreco di Energia</text>
        <text x="411" y="234" font-size="11.5" fill="var(--svg-ink)">Scorrere social senza scopo, perfezionismo</text>
        <text x="411" y="251" font-size="11.5" fill="var(--svg-ink)">sterile, cambiare colore agli appunti.</text>
        <text x="411" y="280" font-size="11.5" font-weight="700" fill="var(--svg-muted)">Azione: ELIMINA SENZA SENSI DI COLPA</text>
      </svg>
      <figcaption class="diagram-caption">Schema 1.1 – Concentrare le energie sul Quadrante 2 svuota progressivamente le emergenze del Quadrante 1.</figcaption>
    </figure>
  `;
}

function renderPomodoroSvg() {
  const blocks = [0, 1, 2, 3]
    .map((i) => {
      const x = 22 + i * 140;
      return `
        <rect x="${x}" y="58" width="94" height="78" rx="10" fill="var(--svg-pill-navy)" />
        <text x="${x + 47}" y="90" text-anchor="middle" font-size="13" font-weight="800" fill="#ffffff">Focus ${i + 1}</text>
        <text x="${x + 47}" y="111" text-anchor="middle" font-size="11.5" fill="#dceef8">25 min</text>
        ${
          i < 3
            ? `<rect x="${x + 100}" y="72" width="34" height="50" rx="6" fill="var(--svg-pill-green)" />
               <text x="${x + 117}" y="96" text-anchor="middle" font-size="10.5" font-weight="800" fill="#ffffff">5'</text>
               <text x="${x + 117}" y="110" text-anchor="middle" font-size="8.5" fill="#ffffff">Off</text>`
            : ""
        }
      `;
    })
    .join("");

  return `
    <figure class="diagram-figure">
      <svg viewBox="0 0 720 220" role="img" aria-labelledby="svg-pomodoro-title">
        <title id="svg-pomodoro-title">Ciclo completo Tecnica del Pomodoro con pause attive senza schermo</title>
        <text x="22" y="34" font-size="14" font-weight="800" fill="var(--cot-navy)">Ciclo Standard (4 Pomodori) e Defaticamento Naturale</text>
        ${blocks}
        <rect x="556" y="52" width="144" height="90" rx="12" fill="var(--svg-pill-amber)" />
        <text x="628" y="86" text-anchor="middle" font-size="13" font-weight="800" fill="#ffffff">Pausa Lunga</text>
        <text x="628" y="106" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff">15–30 min</text>
        <text x="628" y="126" text-anchor="middle" font-size="10" fill="#fffbeb">Riposo &amp; movimento</text>
        <rect x="22" y="156" width="678" height="44" rx="8" fill="var(--svg-panel)" stroke="var(--svg-grid)" />
        <text x="36" y="176" font-size="11.5" font-weight="700" fill="var(--cot-navy)">Pausa efficace = zero smartphone:</text>
        <text x="255" y="176" font-size="11.5" fill="var(--svg-ink)">alzati, bevi acqua, guarda lontano, fai 2 minuti di stretching.</text>
        <text x="36" y="193" font-size="11" fill="var(--svg-muted)">Modulazioni flessibili per letture o problemi complessi: 40/10 min oppure 50/15 min.</text>
      </svg>
      <figcaption class="diagram-caption">Schema 1.2 – Il ciclo Pomodoro protegge l'attenzione sostenuta e previene la fatica da cambio di contesto.</figcaption>
    </figure>
  `;
}

function renderCornellSvg() {
  return `
    <figure class="diagram-figure">
      <svg viewBox="0 0 720 350" role="img" aria-labelledby="svg-cornell-title">
        <title id="svg-cornell-title">Schema del foglio Metodo Cornell diviso in 3 zone</title>
        <rect x="30" y="16" width="660" height="318" rx="10" fill="var(--svg-bg)" stroke="var(--cot-navy)" stroke-width="2.5" />
        <!-- Header riga -->
        <rect x="30" y="16" width="660" height="42" rx="10" fill="var(--cot-ice)" />
        <line x1="30" y1="58" x2="690" y2="58" stroke="var(--cot-navy)" stroke-width="2" />
        <text x="48" y="42" font-size="12.5" font-weight="800" fill="var(--cot-indigo)">Intestazione: Corso / Argomento / Data</text>

        <!-- Divisione Colonne -->
        <line x1="230" y1="58" x2="230" y2="254" stroke="var(--cot-navy)" stroke-width="2" />
        <line x1="30" y1="254" x2="690" y2="254" stroke="var(--cot-navy)" stroke-width="2" />

        <!-- Colonna Sinistra -->
        <text x="46" y="84" font-size="12.5" font-weight="800" fill="var(--cot-navy)">1. Colonna Sinistra</text>
        <text x="46" y="102" font-size="11.5" font-weight="700" fill="var(--cot-slate)">Indizi &amp; Domande (~25%)</text>
        <text x="46" y="128" font-size="11" fill="var(--svg-ink)">• Parole chiave</text>
        <text x="46" y="148" font-size="11" fill="var(--svg-ink)">• Domande guida d'esame</text>
        <text x="46" y="168" font-size="11" fill="var(--svg-ink)">• Micro-schizzi nei margini</text>
        <rect x="44" y="192" width="170" height="44" rx="6" fill="var(--phase-2-bg, #eff7e6)" stroke="var(--phase-2)" />
        <text x="129" y="211" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--phase-2)">Fase Ripasso:</text>
        <text x="129" y="227" text-anchor="middle" font-size="10" fill="var(--svg-ink)">copri destra e rispondi qui!</text>

        <!-- Colonna Destra -->
        <text x="252" y="84" font-size="12.5" font-weight="800" fill="var(--cot-navy)">2. Colonna Destra – Area delle Note (~75%)</text>
        <text x="252" y="104" font-size="11" fill="var(--svg-muted)">Compilata durante la lezione o lettura SQ3R in stile telegrafico:</text>
        <line x1="252" y1="126" x2="660" y2="126" stroke="var(--svg-grid)" stroke-dasharray="4 4" />
        <text x="256" y="122" font-size="11" fill="var(--svg-ink)">• Concetti essenziali, definizioni chiave e formule</text>
        <line x1="252" y1="154" x2="660" y2="154" stroke="var(--svg-grid)" stroke-dasharray="4 4" />
        <text x="256" y="150" font-size="11" fill="var(--svg-ink)">• Esempi pratici spiegati dal docente + schemi rapidi</text>
        <line x1="252" y1="182" x2="660" y2="182" stroke="var(--svg-grid)" stroke-dasharray="4 4" />
        <text x="256" y="178" font-size="11" fill="var(--svg-ink)">• Abbreviazioni e spazi bianchi per integrare dopo</text>
        <rect x="520" y="198" width="146" height="36" rx="6" fill="var(--svg-panel)" stroke="var(--svg-grid)" />
        <text x="593" y="220" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--svg-muted)">Copribile per testarsi</text>

        <!-- Fascia Bassa -->
        <text x="48" y="278" font-size="12.5" font-weight="800" fill="var(--cot-indigo)">3. Fascia Inferiore – Sintesi / Riassunto (2–3 righe con parole tue)</text>
        <text x="48" y="302" font-size="11" fill="var(--svg-ink)">"Qual è il cuore di questa pagina se dovessi spiegarlo in 30 secondi a un collega?"</text>
      </svg>
      <figcaption class="diagram-caption">Schema 2.1 – Struttura del Metodo Cornell (Pauk, 2001): separa la presa appunti dal richiamo attivo e dalla sintesi.</figcaption>
    </figure>
  `;
}

function renderMapsComparisonSvg() {
  return `
    <figure class="diagram-figure">
      <svg viewBox="0 0 720 330" role="img" aria-labelledby="svg-maps-title">
        <title id="svg-maps-title">Confronto visivo tra Mappa Mentale radiale e Mappa Concettuale gerarchica con parole-legame</title>
        <!-- Left panel: Mind Map -->
        <rect x="14" y="14" width="336" height="302" rx="12" fill="var(--svg-panel)" stroke="var(--phase-1)" stroke-width="2" />
        <text x="182" y="40" text-anchor="middle" font-size="13" font-weight="800" fill="var(--phase-1-ink)">Mappa Mentale (Radiale)</text>
        <text x="182" y="57" text-anchor="middle" font-size="10.5" fill="var(--svg-muted)">1 parola chiave / ramo + colori (es. Il Contratto)</text>

        <path d="M 182 175 C 145 145, 118 125, 86 112" fill="none" stroke="var(--phase-1)" stroke-width="3.5" />
        <path d="M 182 175 C 218 145, 245 125, 276 112" fill="none" stroke="var(--phase-2)" stroke-width="3.5" />
        <path d="M 182 175 C 145 208, 118 228, 86 242" fill="none" stroke="var(--phase-4)" stroke-width="3.5" />
        <path d="M 182 175 C 218 208, 245 228, 276 242" fill="none" stroke="var(--phase-3)" stroke-width="3.5" />

        <ellipse cx="182" cy="175" rx="52" ry="26" fill="var(--svg-pill-navy)" />
        <text x="182" y="179" text-anchor="middle" font-size="11.5" font-weight="800" fill="#ffffff">CONTRATTO</text>

        <text x="72" y="102" text-anchor="middle" font-size="11" font-weight="800" fill="var(--phase-1-ink)">REQUISITI</text>
        <text x="64" y="130" text-anchor="middle" font-size="9.5" fill="var(--svg-ink)">Accordo · Causa · Oggetto</text>

        <text x="290" y="102" text-anchor="middle" font-size="11" font-weight="800" fill="var(--phase-2-ink)">EFFETTI</text>
        <text x="292" y="130" text-anchor="middle" font-size="9.5" fill="var(--svg-ink)">Vincolo · Trasferimento</text>

        <text x="74" y="262" text-anchor="middle" font-size="11" font-weight="800" fill="var(--phase-4-ink)">PATOLOGIE</text>
        <text x="76" y="279" text-anchor="middle" font-size="9.5" fill="var(--svg-ink)">! Nullità · Annullabilità</text>

        <text x="290" y="262" text-anchor="middle" font-size="11" font-weight="800" fill="var(--phase-3-ink)">TIPI</text>
        <text x="290" y="279" text-anchor="middle" font-size="9.5" fill="var(--svg-ink)">Vendita · Locazione</text>

        <!-- Right panel: Concept Map -->
        <rect x="370" y="14" width="336" height="302" rx="12" fill="var(--svg-panel)" stroke="var(--phase-2)" stroke-width="2" />
        <text x="538" y="40" text-anchor="middle" font-size="13" font-weight="800" fill="var(--phase-2-ink)">Mappa Concettuale (Gerarchica)</text>
        <text x="538" y="57" text-anchor="middle" font-size="10.5" fill="var(--svg-muted)">Nodi + parole-legame = proposizioni per orale/scritto</text>

        <defs>
          <marker id="map-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-ink)" />
          </marker>
        </defs>

        <rect x="478" y="74" width="120" height="32" rx="6" fill="var(--svg-pill-navy)" />
        <text x="538" y="94" text-anchor="middle" font-size="11" font-weight="800" fill="#ffffff">Contratto</text>

        <line x1="510" y1="106" x2="452" y2="152" stroke="var(--svg-ink)" stroke-width="1.6" marker-end="url(#map-arrow)" />
        <text x="454" y="128" font-size="9.5" font-weight="700" fill="var(--cot-indigo)">richiede</text>

        <line x1="566" y1="106" x2="624" y2="152" stroke="var(--svg-ink)" stroke-width="1.6" marker-end="url(#map-arrow)" />
        <text x="615" y="128" font-size="9.5" font-weight="700" fill="var(--cot-indigo)">se viziato</text>

        <rect x="390" y="156" width="126" height="34" rx="6" fill="var(--svg-bg)" stroke="var(--cot-navy)" stroke-width="1.6" />
        <text x="453" y="177" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--svg-ink)">4 Requisiti essenziali</text>

        <rect x="558" y="156" width="130" height="34" rx="6" fill="var(--svg-bg)" stroke="var(--cot-navy)" stroke-width="1.6" />
        <text x="623" y="177" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--svg-ink)">Patologie dell'atto</text>

        <line x1="453" y1="190" x2="453" y2="246" stroke="var(--svg-ink)" stroke-width="1.6" marker-end="url(#map-arrow)" />
        <text x="458" y="222" font-size="9.5" font-weight="700" fill="var(--cot-indigo)">assenza causa</text>

        <line x1="623" y1="190" x2="623" y2="246" stroke="var(--svg-ink)" stroke-width="1.6" marker-end="url(#map-arrow)" />
        <text x="628" y="222" font-size="9.5" font-weight="700" fill="var(--cot-indigo)">vizio consenso</text>

        <rect x="394" y="250" width="118" height="34" rx="6" fill="var(--phase-4-bg, #fdebf0)" stroke="var(--phase-4)" stroke-width="1.6" />
        <text x="453" y="271" text-anchor="middle" font-size="11" font-weight="800" fill="var(--phase-4)">Nullità</text>

        <rect x="564" y="250" width="118" height="34" rx="6" fill="var(--phase-3-bg, #fef4e2)" stroke="var(--phase-3)" stroke-width="1.6" />
        <text x="623" y="271" text-anchor="middle" font-size="11" font-weight="800" fill="var(--phase-3)">Annullabilità</text>

        <line x1="516" y1="267" x2="560" y2="267" stroke="var(--phase-2)" stroke-width="1.8" stroke-dasharray="4 3" />
        <text x="538" y="261" text-anchor="middle" font-size="8.8" font-weight="700" fill="var(--phase-2)">diversa</text>
      </svg>
      <figcaption class="diagram-caption">Schema 2.2 – Sinistra: Mappa Mentale radiale per esplorare i blocchi. Destra: Mappa Concettuale con parole-legame verificabili per l'esame.</figcaption>
    </figure>
  `;
}

function renderForgettingCurveSvg() {
  return `
    <figure class="diagram-figure">
      <svg viewBox="0 0 720 310" role="img" aria-labelledby="svg-forgetting-title">
        <title id="svg-forgetting-title">Curva dell'Oblio di Ebbinghaus rispetto all'appiattimento con Spaced Repetition</title>
        <text x="58" y="26" font-size="13.5" font-weight="800" fill="var(--cot-navy)">Memoria Trattenuta (%): Studio Singolo vs Ripetizione Dilazionata (SRS)</text>

        <!-- Assi -->
        <line x1="58" y1="46" x2="58" y2="246" stroke="var(--svg-ink)" stroke-width="2" />
        <line x1="58" y1="246" x2="684" y2="246" stroke="var(--svg-ink)" stroke-width="2" />
        <line x1="58" y1="96" x2="684" y2="96" stroke="var(--svg-grid)" stroke-dasharray="4 4" />
        <line x1="58" y1="146" x2="684" y2="146" stroke="var(--svg-grid)" stroke-dasharray="4 4" />
        <line x1="58" y1="196" x2="684" y2="196" stroke="var(--svg-grid)" stroke-dasharray="4 4" />

        <text x="48" y="54" text-anchor="end" font-size="11" font-weight="700" fill="var(--svg-muted)">100%</text>
        <text x="48" y="100" text-anchor="end" font-size="11" fill="var(--svg-muted)">75%</text>
        <text x="48" y="150" text-anchor="end" font-size="11" fill="var(--svg-muted)">50%</text>
        <text x="48" y="200" text-anchor="end" font-size="11" fill="var(--svg-muted)">25%</text>

        <!-- Etichette tempo -->
        <text x="64" y="266" font-size="11" font-weight="700" fill="var(--svg-ink)">Giorno 0</text>
        <text x="172" y="266" text-anchor="middle" font-size="11" font-weight="700" fill="var(--cot-navy)">24 ore</text>
        <text x="315" y="266" text-anchor="middle" font-size="11" font-weight="700" fill="var(--cot-navy)">3–4 giorni</text>
        <text x="470" y="266" text-anchor="middle" font-size="11" font-weight="700" fill="var(--cot-navy)">7–10 giorni</text>
        <text x="636" y="266" text-anchor="middle" font-size="11" font-weight="700" fill="var(--cot-navy)">3–4 settimane</text>

        <!-- Curva Oblio Ebbinghaus senza ripassi -->
        <path d="M 64 52 C 110 155, 160 198, 250 218 C 380 232, 520 237, 676 240" fill="none" stroke="var(--phase-4)" stroke-width="3.2" stroke-dasharray="6 4" />
        <text x="275" y="208" font-size="11" font-weight="700" fill="var(--phase-4)">Senza ripassi: oblio 50–80% già in 24h</text>

        <!-- Curve SRS a intervalli crescenti -->
        <path d="M 64 52 Q 116 108 172 132 L 172 56 Q 238 92 315 104 L 315 58 Q 390 80 470 86 L 470 60 Q 560 72 676 74" fill="none" stroke="var(--phase-2)" stroke-width="3.5" />

        <circle cx="172" cy="56" r="5" fill="var(--phase-2)" />
        <circle cx="315" cy="58" r="5" fill="var(--phase-2)" />
        <circle cx="470" cy="60" r="5" fill="var(--phase-2)" />
        <circle cx="636" cy="72" r="5" fill="var(--phase-2)" />

        <text x="450" y="138" font-size="11.5" font-weight="800" fill="var(--phase-2)">Con Spaced Repetition (SRS): curva appiattita!</text>

        <!-- Legenda -->
        <line x1="64" y1="292" x2="104" y2="292" stroke="var(--phase-4)" stroke-width="3" stroke-dasharray="6 4" />
        <text x="112" y="296" font-size="11" fill="var(--svg-ink)">Curva dell'Oblio senza richiami</text>
        <line x1="360" y1="292" x2="400" y2="292" stroke="var(--phase-2)" stroke-width="3.5" />
        <text x="408" y="296" font-size="11" fill="var(--svg-ink)">Richiami attivi distribuiti a intervalli crescenti</text>
      </svg>
      <figcaption class="diagram-caption">Schema 3.1 – Ogni richiamo attivo nel momento critico rallenta l'oblio e raddoppia la tenuta della traccia mnestica.</figcaption>
    </figure>
  `;
}

function renderBigPictureSvg() {
  return `
    <figure class="diagram-figure">
      <svg viewBox="0 0 720 300" role="img" aria-labelledby="svg-bigpicture-title">
        <title id="svg-bigpicture-title">Struttura Big Picture dal Syllabus ai Pilastri fino alle Connessioni Trasversali</title>
        <rect x="240" y="18" width="240" height="44" rx="10" fill="var(--svg-pill-navy)" />
        <text x="360" y="38" text-anchor="middle" font-size="12" font-weight="800" fill="#ffffff">SYLLABUS / VISIONE GENERALE</text>
        <text x="360" y="54" text-anchor="middle" font-size="10" fill="#dceef8">("La Stele di Rosetta" del corso)</text>

        <line x1="310" y1="62" x2="130" y2="108" stroke="var(--cot-navy)" stroke-width="2" />
        <line x1="360" y1="62" x2="360" y2="108" stroke="var(--cot-navy)" stroke-width="2" />
        <line x1="410" y1="62" x2="590" y2="108" stroke="var(--cot-navy)" stroke-width="2" />

        <rect x="42" y="108" width="176" height="44" rx="8" fill="var(--phase-1-bg, #e8f4fd)" stroke="var(--phase-1)" stroke-width="2" />
        <text x="130" y="134" text-anchor="middle" font-size="12" font-weight="800" fill="var(--phase-1)">Pilastro 1</text>

        <rect x="272" y="108" width="176" height="44" rx="8" fill="var(--phase-2-bg, #eff7e6)" stroke="var(--phase-2)" stroke-width="2" />
        <text x="360" y="134" text-anchor="middle" font-size="12" font-weight="800" fill="var(--phase-2)">Pilastro 2</text>

        <rect x="502" y="108" width="176" height="44" rx="8" fill="var(--phase-3-bg, #fef4e2)" stroke="var(--phase-3)" stroke-width="2" />
        <text x="590" y="134" text-anchor="middle" font-size="12" font-weight="800" fill="var(--phase-3)">Pilastro 3</text>

        <!-- Micro-dettagli -->
        <line x1="130" y1="152" x2="86" y2="196" stroke="var(--svg-muted)" stroke-width="1.5" />
        <line x1="130" y1="152" x2="174" y2="196" stroke="var(--svg-muted)" stroke-width="1.5" />
        <rect x="34" y="196" width="96" height="34" rx="6" fill="var(--svg-bg)" stroke="var(--svg-grid)" />
        <text x="82" y="217" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--svg-ink)">Dettaglio A1</text>
        <rect x="138" y="196" width="96" height="34" rx="6" fill="var(--svg-bg)" stroke="var(--svg-grid)" />
        <text x="186" y="217" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--svg-ink)">Dettaglio A2</text>

        <line x1="360" y1="152" x2="316" y2="196" stroke="var(--svg-muted)" stroke-width="1.5" />
        <line x1="360" y1="152" x2="404" y2="196" stroke="var(--svg-muted)" stroke-width="1.5" />
        <rect x="266" y="196" width="92" height="34" rx="6" fill="var(--svg-bg)" stroke="var(--svg-grid)" />
        <text x="312" y="217" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--svg-ink)">Dettaglio B1</text>
        <rect x="366" y="196" width="92" height="34" rx="6" fill="var(--svg-bg)" stroke="var(--svg-grid)" />
        <text x="412" y="217" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--svg-ink)">Dettaglio B2</text>

        <line x1="590" y1="152" x2="546" y2="196" stroke="var(--svg-muted)" stroke-width="1.5" />
        <line x1="590" y1="152" x2="634" y2="196" stroke="var(--svg-muted)" stroke-width="1.5" />
        <rect x="494" y="196" width="94" height="34" rx="6" fill="var(--svg-bg)" stroke="var(--svg-grid)" />
        <text x="541" y="217" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--svg-ink)">Dettaglio C1</text>
        <rect x="596" y="196" width="94" height="34" rx="6" fill="var(--svg-bg)" stroke="var(--svg-grid)" />
        <text x="643" y="217" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--svg-ink)">Dettaglio C2</text>

        <!-- Connessioni trasversali -->
        <path d="M 186 230 C 230 278, 490 278, 541 230" fill="none" stroke="var(--phase-4)" stroke-width="2.5" stroke-dasharray="5 4" />
        <rect x="236" y="252" width="248" height="30" rx="15" fill="var(--svg-pill-coral)" />
        <text x="360" y="271" text-anchor="middle" font-size="11" font-weight="800" fill="#ffffff">Connessioni trasversali ("è causa di / si oppone a")</text>
      </svg>
      <figcaption class="diagram-caption">Schema 3.2 – La Big Picture organizza l'intero esame dal generale al particolare esplicitando i ponti tra blocchi diversi.</figcaption>
    </figure>
  `;
}

function renderPerformanceTriangleSvg() {
  return `
    <figure class="diagram-figure">
      <svg viewBox="0 0 720 310" role="img" aria-labelledby="svg-triangle-title">
        <title id="svg-triangle-title">Triangolo della Performance Cognitiva: Sonno, Alimentazione e Movimento</title>
        <polygon points="360,54 150,248 570,248" fill="var(--cot-ice-alt)" stroke="var(--cot-navy)" stroke-width="3" />

        <circle cx="360" cy="182" r="56" fill="var(--svg-bg)" stroke="var(--cot-indigo)" stroke-width="2" />
        <text x="360" y="177" text-anchor="middle" font-size="11.5" font-weight="800" fill="var(--cot-navy)">LUCIDITÀ</text>
        <text x="360" y="194" text-anchor="middle" font-size="11" font-weight="700" fill="var(--svg-ink)">&amp; MEMORIA</text>

        <!-- Vertice Top: Sonno -->
        <rect x="220" y="14" width="280" height="58" rx="10" fill="var(--svg-pill-navy)" />
        <text x="360" y="38" text-anchor="middle" font-size="12.5" font-weight="800" fill="#ffffff">1. Sonno (7–9 ore)</text>
        <text x="360" y="57" text-anchor="middle" font-size="10.5" fill="#dceef8">Consolidamento ricordi &amp; Sistema Glinfatico</text>

        <!-- Vertice Bottom Left: Alimentazione -->
        <rect x="34" y="230" width="260" height="64" rx="10" fill="var(--svg-pill-green)" />
        <text x="164" y="256" text-anchor="middle" font-size="12.5" font-weight="800" fill="#ffffff">2. Alimentazione &amp; Acqua</text>
        <text x="164" y="275" text-anchor="middle" font-size="10.5" fill="#ffffff">Carboidrati complessi, Omega-3, zero crolli</text>

        <!-- Vertice Bottom Right: Movimento -->
        <rect x="426" y="230" width="260" height="64" rx="10" fill="var(--svg-pill-coral)" />
        <text x="556" y="256" text-anchor="middle" font-size="12.5" font-weight="800" fill="#ffffff">3. Movimento Fisico</text>
        <text x="556" y="275" text-anchor="middle" font-size="10.5" fill="#ffffff">Flusso cerebrale, BDNF &amp; riduzione stress</text>
      </svg>
      <figcaption class="diagram-caption">Schema 4.1 – Uno studente non è un "cervello su un bastone": i tre vertici biologici sostengono attenzione e memoria.</figcaption>
    </figure>
  `;
}
