# Guida al Metodo di Studio – COT Università degli Studi di Palermo

Portale di studio interattivo e Web App operativa per gli studenti universitari, realizzati per il **Servizio di Metodologia dello Studio e Tutorato** del **Centro Orientamento e Tutorato (COT) – Università degli Studi di Palermo (UniPa)**.

*A cura del Dott. Luca Canduci.*

---

## Contenuti e Funzionalità

1. **Guida al Metodo (Portale di Studio)**
   - **Bussola diagnostica** iniziale per partire subito dal bisogno pratico di studio.
   - Percorso in **4 Fasi** (*Consapevolezza e Pianificazione*, *Apprendimento Attivo e Profondo*, *Memorizzazione, Consolidamento e Flessibilità*, *Benessere, Sistema e Strumenti*) con diagrammi SVG accessibili, tabelle comparative e *Compiti per Casa* interattivi.
   - **Ricerca istantanea** (`Ctrl+K`), **Glossario** con definizioni contestuali, **Bibliografia scientifica APA** e **Sitografia istituzionale**.

2. **Dashboard Studente & Palestra per Singolo Modulo**
   - Check-up iniziale sui 4 Profili dello Studente.
   - **Flashcard e Quiz ragionati** per singolo capitolo con algoritmo di *Spaced Repetition* (**SM-2**) e **Calibrazione della Sicurezza** (*Confidence-Based Learning*).
   - **Metodo Feynman guidato** con checklist di autoverifica a chiusura di ogni modulo.
   - Salvataggio ed esportazione/ripristino dei progressi in formato **JSON**.

3. **Strumenti Operativi per gli Esami**
   - **Focus e Respiro:** Timer Pomodoro modulabile, Respirazione a Scatola `4-4-4-4` e Pausa Mindfulness.
   - **Appunti, Colori, Mappe e P-E-C:** Foglio Cornell digitale/stampabile (con download del modello `.docx`), Laboratorio **Codifica a 3 Colori**, **Mappe Mentali & Concettuali** interattive in SVG, Trainer risposta **P-E-C** (scritto e orale) e Diario degli Errori.
   - **Obiettivi ed Eisenhower:** Builder **S.M.A.R.T.** e Matrice di Eisenhower.
   - **Planner, Mindset e Mazzi:** **Planner Settimanale** a 7 giorni con livelli di energia da `1` a `5`, Riformulatore *Growth Mindset* e mazzi flashcard personali.

4. **Installabile (PWA), Privacy e Accessibilità**
   - Installabile come **Web App (PWA)** sia su **PC desktop** che su **smartphone e tablet** (Android, iPhone e iPad) tramite l'apposito pulsante **"Installa App"**, con supporto per la consultazione **offline**.
   - Nessuna registrazione e nessun tracciamento esterno: tutti i progressi restano salvati esclusivamente sul dispositivo dello studente tramite `localStorage`.
   - Controllo dimensione testo, **Modalità Alta Leggibilità / DSA**, **Tema Scuro** e fogli dedicati per stampa **A4**.

---

## Avvio in locale

Essendo un'applicazione statica senza dipendenze esterne, può essere consultata con qualsiasi server web locale:

```bash
python -m http.server 8080
```

Oppure aprendo il sito pubblicato tramite **GitHub Pages**.

---

## Contatti COT UniPa

- **Tutorato COT:** [tutorato.cot@unipa.it](mailto:tutorato.cot@unipa.it)
- **Operatori del Servizio:** [antoninoluca.canduci@unipa.it](mailto:antoninoluca.canduci@unipa.it) · [valentina.macaluso04@unipa.it](mailto:valentina.macaluso04@unipa.it)
- **Telefono:** `091 23865500`
- **Portale istituzionale:** https://www.unipa.it/strutture/orientamento/metodologia-e-tutorato/
