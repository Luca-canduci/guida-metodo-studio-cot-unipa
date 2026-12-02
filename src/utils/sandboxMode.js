/**
 * Gestione dell'Ambiente Prova (Sandbox) isolato.
 * Si attiva automaticamente su porta 8766, path `/sandbox` oppure con `?sandbox=1`.
 * In produzione resta completamente inattivo.
 */

export const PROD_STORAGE_KEY = "cot_unipa_studio_v1";
export const SANDBOX_STORAGE_KEY = "cot_unipa_studio_sandbox_v1";

export function isSandboxMode() {
  if (typeof window === "undefined") return false;
  try {
    const loc = window.location;
    const params = new URLSearchParams(loc.search || "");
    return (
      loc.port === "8766" ||
      loc.pathname.includes("/sandbox") ||
      params.get("sandbox") === "1"
    );
  } catch {
    return false;
  }
}

export function getActiveStorageKey() {
  return isSandboxMode() ? SANDBOX_STORAGE_KEY : PROD_STORAGE_KEY;
}

function shiftDateISO(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Genera dati fittizi realistici per collaudare nuove funzionalità nella Sandbox
 * senza alterare i progressi reali salvati in produzione.
 */
export function buildSandboxFixture(kind = "full") {
  const today = shiftDateISO(0);
  const yesterday = shiftDateISO(-1);
  const threeDaysAgo = shiftDateISO(-3);
  const nextWeek = shiftDateISO(5);

  if (kind === "backlog") {
    const srsCards = {};
    for (let i = 1; i <= 12; i += 1) {
      const id = `fc-m1-${String(i).padStart(2, "0")}`;
      srsCards[id] = {
        status: "learning",
        easeFactor: i === 1 ? 2.1 : 2.5,
        intervalDays: 1,
        repetitions: 1,
        dueDateISO: yesterday,
        lapses: i === 1 ? 2 : 0,
        illusionCount: i === 1 ? 1 : 0,
        toughOpen: i === 1,
        lastReviewedISO: threeDaysAgo,
      };
    }
    for (let i = 1; i <= 10; i += 1) {
      const id = `fc-m2-${String(i).padStart(2, "0")}`;
      srsCards[id] = {
        status: "learning",
        easeFactor: 2.5,
        intervalDays: 1,
        repetitions: 1,
        dueDateISO: yesterday,
        lapses: 0,
        illusionCount: 0,
        toughOpen: false,
        lastReviewedISO: threeDaysAgo,
      };
    }
    return {
      schemaVersion: 1,
      preferences: {
        fontSize: "normal",
        highReadabilityDsa: false,
        darkMode: false,
        sessionCardLimit: 10,
      },
      onboarding: {
        completedCheckup: true,
        dominantProfile: "evidenziatore",
        completedAt: threeDaysAgo,
      },
      readingProgress: {
        readSections: ["intro-1", "cap-1-1", "cap-1-2"],
        completedHomework: ["hw-1-1"],
        lastVisitedSectionId: "cap-1-2",
      },
      srsCards,
      activityDays: [threeDaysAgo, yesterday],
    };
  }

  return {
    schemaVersion: 1,
    preferences: {
      fontSize: "normal",
      highReadabilityDsa: false,
      darkMode: false,
      sessionCardLimit: 15,
    },
    onboarding: {
      completedCheckup: true,
      dominantProfile: "strategico",
      completedAt: threeDaysAgo,
    },
    readingProgress: {
      readSections: ["intro-1", "cap-1-1", "cap-1-4-1", "cap-2-2", "cap-2-4-2"],
      completedHomework: ["hw-1-1", "hw-2-1"],
      lastVisitedSectionId: "cap-2-4-2",
    },
    srsCards: {
      "fc-m1-01": {
        status: "mastered",
        easeFactor: 2.6,
        intervalDays: 14,
        repetitions: 4,
        dueDateISO: nextWeek,
        lapses: 0,
        illusionCount: 0,
        toughOpen: false,
        lastReviewedISO: yesterday,
      },
      "fc-m1-02": {
        status: "learning",
        easeFactor: 2.1,
        intervalDays: 1,
        repetitions: 0,
        dueDateISO: today,
        lapses: 2,
        illusionCount: 1,
        toughOpen: true,
        lastReviewedISO: yesterday,
      },
      "fc-m2-01": {
        status: "review",
        easeFactor: 2.5,
        intervalDays: 4,
        repetitions: 2,
        dueDateISO: today,
        lapses: 0,
        illusionCount: 0,
        toughOpen: false,
        lastReviewedISO: threeDaysAgo,
      },
    },
    activityDays: [shiftDateISO(-4), threeDaysAgo, yesterday, today],
    tools: {
      smartGoals: [
        {
          id: "sg-sb-1",
          specific: "Completare sintesi e mappa concettuale sul Contratto",
          measurable: "1 mappa completa + 8 flashcard create",
          achievable: "2 sessioni da 40 minuti",
          relevant: "Consolidare il modulo centrale prima dell'orale",
          timebound: "Venerdì alle 18:00",
          done: false,
        },
      ],
      weeklyDiary: {
        entries: [
          { id: "dy-sb-1", day: "Lunedì", slot: "09:00 – 11:00", task: "SQ3R Cap. 2 + Mappa", energy: 5, distraction: "Telefono in altra stanza", done: true },
          { id: "dy-sb-2", day: "Mercoledì", slot: "15:00 – 16:30", task: "Ripasso flashcard SM-2", energy: 3, distraction: "", done: false },
          { id: "dy-sb-3", day: "Venerdì", slot: "10:00 – 12:00", task: "Simulazione orale P-E-C", energy: 4, distraction: "Pause brevi lontane dallo schermo", done: false },
        ],
      },
    },
  };
}

export function mountSandboxToolbar({ storageAdapter, onReload }) {
  if (!isSandboxMode() || typeof document === "undefined") return;
  if (document.querySelector("#cot-sandbox-bar")) return;

  const bar = document.createElement("aside");
  bar.id = "cot-sandbox-bar";
  bar.className = "sandbox-banner no-print";
  bar.setAttribute("aria-label", "Controlli ambiente sandbox di prova");

  const hasQueryToggle = new URLSearchParams(window.location.search).get("sandbox") === "1";

  bar.innerHTML = `
    <div class="sandbox-banner-inner">
      <div class="sandbox-banner-info">
        <span class="sandbox-pill">SANDBOX PROVA</span>
        <span>Dati isolati su <code>${SANDBOX_STORAGE_KEY}</code> · Modifiche sicure (produzione protetta)</span>
      </div>
      <div class="sandbox-banner-actions">
        <button type="button" class="sandbox-btn" id="sb-load-demo">Carica dati demo</button>
        <button type="button" class="sandbox-btn" id="sb-load-backlog">Simula backlog (22)</button>
        <button type="button" class="sandbox-btn" id="sb-reset-data">Azzera dati Sandbox</button>
        ${
          hasQueryToggle
            ? `<button type="button" class="sandbox-btn sandbox-btn-exit" id="sb-exit">Esci dalla Sandbox</button>`
            : ""
        }
      </div>
    </div>
  `;

  document.body.prepend(bar);

  bar.querySelector("#sb-load-demo")?.addEventListener("click", () => {
    storageAdapter.importBackupJson(JSON.stringify(buildSandboxFixture("full")));
    onReload();
  });

  bar.querySelector("#sb-load-backlog")?.addEventListener("click", () => {
    storageAdapter.importBackupJson(JSON.stringify(buildSandboxFixture("backlog")));
    onReload();
  });

  bar.querySelector("#sb-reset-data")?.addEventListener("click", () => {
    storageAdapter.resetToDefault();
    onReload();
  });

  bar.querySelector("#sb-exit")?.addEventListener("click", () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("sandbox");
    window.location.href = url.toString();
  });
}
