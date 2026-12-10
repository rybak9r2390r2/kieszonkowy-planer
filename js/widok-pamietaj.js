// widok-pamietaj.js — zakładka „Listy" (dawne "Pamiętaj", kp-v8: karty z paskami postępu, zwijane)
"use strict";

// Stan zwijanych sekcji i filtrów
const PAM_STATE = {
  doPieciaOpen: false, // domyślnie zwinięta
  listyOpen: {}, // domyślnie wszystkie zwinięte (false)
  hideChecked: false // wspólny dla całej zakładki
};

// Renderuj zakładkę „Listy"
function pamietajRender() {
  if (!APP.currentPlan) {
    document.getElementById("tab-pamietaj").innerHTML = "<div class='container'><p>Brak planu</p></div>";
    return;
  }

  // Zbiór dat wszystkich dni wyjazdu
  const tripDates = new Set((APP.currentPlan.dni || []).map(d => d.date));

  // Sprawdź, czy sekcje „Do dopięcia" i „Listy kontrolne" są puste
  const hasFiltered = pamFiltruj(APP.currentPlan.pamietaj || []).filter(p => !p.date || !tripDates.has(p.date)).length > 0;
  // Policz tylko listy ogólne (nie przypisane do dni)
  const generalLists = (APP.currentPlan.listy || []).filter(lista => !listaDataDnia(lista));
  const hasListy = generalLists.length > 0;

  if (!hasFiltered && !hasListy) {
    document.getElementById("tab-pamietaj").innerHTML = `
      <div class="pam-empty">
        <div class="pam-empty-icon">${ikona("check", 48)}</div>
        <div class="pam-empty-title">Wszystko ogarnięte</div>
        <div class="pam-empty-desc">Brak list kontrolnych i rzeczy do dopięcia</div>
      </div>
    `;
    return;
  }

  const html = `
    ${pamietajHeader(hasListy)}
    ${pamietajSekcjaDoPiecia()}
    ${pamietajSekcjaListy()}
  `;

  document.getElementById("tab-pamietaj").innerHTML = html;
  pamietajNasluchy();
}

// Nagłówek z liczbą list i przełącznikiem „Ukryj odhaczone"
function pamietajHeader(hasListy) {
  if (!hasListy) return "";
  // Policz tylko listy ogólne (nie przypisane do dni)
  const generalLists = (APP.currentPlan.listy || []).filter(lista => !listaDataDnia(lista));
  const listCount = generalLists.length;
  if (listCount === 0) return "";
  return `
    <div class="pam-header">
      <div class="pam-header-title">${listCount} ${listCount === 1 ? "lista" : "listy"}</div>
      <label class="pam-toggle-all ${PAM_STATE.hideChecked ? "active" : ""}" for="toggle-hide-all">
        <input type="checkbox" id="toggle-hide-all" ${PAM_STATE.hideChecked ? "checked" : ""}>
        <span>Ukryj odhaczone</span>
      </label>
    </div>
  `;
}

// Sekcja „Do dopięcia" (zwijana karta z paskiem postępu)
function pamietajSekcjaDoPiecia() {
  // Zbiór dat wszystkich dni wyjazdu
  const tripDates = new Set((APP.currentPlan.dni || []).map(d => d.date));

  const filtered = pamFiltruj(APP.currentPlan.pamietaj || []).filter(p => !p.date || !tripDates.has(p.date));
  if (filtered.length === 0) return "";

  const isOpen = PAM_STATE.doPieciaOpen;
  const doneCount = filtered.filter(item => APP.doneIds.has(item.id)).length;
  const totalCount = filtered.length;
  const progress = totalCount > 0 ? (doneCount / totalCount) * 100 : 0;
  const isDone = doneCount === totalCount;

  // Sortuj: odhaczone na dół, pilne na górze
  const sorted = [...filtered].sort((a, b) => {
    const aDone = APP.doneIds.has(a.id);
    const bDone = APP.doneIds.has(b.id);
    if (aDone !== bDone) return aDone ? 1 : -1;
    if (a.warn !== b.warn) return b.warn ? 1 : -1;
    if (a.date && b.date) return a.date.localeCompare(b.date);
    return 0;
  });

  const itemsHtml = sorted.map(item => {
    const done = APP.doneIds.has(item.id);
    if (PAM_STATE.hideChecked && done) return "";
    const warnClass = item.warn ? "warn" : "";
    const doneClass = done ? "done" : "";
    const dateTxt = item.date ? new Date(item.date + "T12:00:00").toLocaleDateString("pl-PL", { day: "numeric", month: "long" }) : "";

    return `
      <div class="pam-item ${warnClass} ${doneClass}">
        <label class="pam-checkbox">
          <input type="checkbox" data-id="${item.id}" ${done ? "checked" : ""}>
          <span class="pam-checkmark"></span>
        </label>
        <div class="pam-content">
          <div class="pam-title">${item.title}</div>
          ${item.sub ? `<div class="pam-sub">${item.sub}</div>` : ""}
          ${dateTxt ? `<div class="pam-date">${dateTxt}</div>` : ""}
        </div>
      </div>
    `;
  }).filter(Boolean).join("");

  return `
    <div class="lista-card" data-toggle="dopiecia">
      <div class="lista-card-header">
        <div class="lista-card-title">Do dopięcia</div>
        <div class="lista-card-meta">
          <span class="lista-progress ${isDone ? "done" : ""}">${doneCount}/${totalCount}</span>
          <span class="lista-card-toggle">${isOpen ? ikona("chevronUp", 12) : ikona("chevronDown", 12)}</span>
        </div>
      </div>
      <div class="lista-progress-bar">
        <div class="lista-progress-fill" style="width: ${progress}%"></div>
      </div>
      <div class="lista-card-body ${isOpen ? "" : "hidden"}">
        ${itemsHtml}
      </div>
    </div>
  `;
}

// Sekcja „Listy kontrolne" (zwijane karty z paskami postępu, TYLKO ogólne listy)
function pamietajSekcjaListy() {
  if (!APP.currentPlan.listy || APP.currentPlan.listy.length === 0) {
    return "";
  }

  // Filtruj tylko listy ogólne (nie przypisane do dni)
  const generalLists = APP.currentPlan.listy.filter(lista => !listaDataDnia(lista));
  if (generalLists.length === 0) return "";

  const html = generalLists.map((lista, idx) => {
    const listaId = `lista-${idx}`;
    const isOpen = PAM_STATE.listyOpen[listaId] === true; // domyślnie zwinięte (false)

    const doneCount = lista.items.filter(item => APP.doneIds.has(item.id)).length;
    const totalCount = lista.items.length;
    const progress = totalCount > 0 ? (doneCount / totalCount) * 100 : 0;
    const isDone = doneCount === totalCount;

    const itemsHtml = lista.items.map(item => {
      const done = APP.doneIds.has(item.id);
      if (PAM_STATE.hideChecked && done) return "";
      const doneClass = done ? "done" : "";

      return `
        <div class="lista-item ${doneClass}">
          <label class="pam-checkbox">
            <input type="checkbox" data-id="${item.id}" ${done ? "checked" : ""}>
            <span class="pam-checkmark"></span>
          </label>
          <div class="lista-text">${item.text}</div>
        </div>
      `;
    }).filter(Boolean).join("");

    return `
      <div class="lista-card" data-toggle="${listaId}">
        <div class="lista-card-header">
          <div class="lista-card-title">${lista.title}</div>
          <div class="lista-card-meta">
            <span class="lista-progress ${isDone ? "done" : ""}">${doneCount}/${totalCount}</span>
            <span class="lista-card-toggle">${isOpen ? ikona("chevronUp", 12) : ikona("chevronDown", 12)}</span>
          </div>
        </div>
        <div class="lista-progress-bar">
          <div class="lista-progress-fill" style="width: ${progress}%"></div>
        </div>
        <div class="lista-card-body ${isOpen ? "" : "hidden"}">
          ${itemsHtml}
        </div>
      </div>
    `;
  }).join("");

  return html;
}

// Podepnij nasłuchy
function pamietajNasluchy() {
  // Checkboxy „Do dopięcia" i „Listy kontrolne"
  document.querySelectorAll("#tab-pamietaj .pam-checkbox input, #tab-pamietaj .lista-item input").forEach(checkbox => {
    checkbox.addEventListener("change", async (e) => {
      const id = e.target.dataset.id;
      if (e.target.checked) {
        APP.doneIds.add(id);
      } else {
        APP.doneIds.delete(id);
      }
      await dbSaveDoneIds(APP.currentPlan.tripId, APP.doneIds);
      pamietajRender(); // Odśwież widok (odhaczone spadają na dół)
    });
  });

  // Zwijanie/rozwijanie kart
  document.querySelectorAll("#tab-pamietaj .lista-card").forEach(card => {
    card.addEventListener("click", (e) => {
      // Ignoruj klik w checkbox i pozycje
      if (e.target.closest(".pam-checkbox") || e.target.closest(".lista-item") || e.target.closest(".pam-item")) return;

      const toggleId = card.dataset.toggle;
      if (toggleId === "dopiecia") {
        PAM_STATE.doPieciaOpen = !PAM_STATE.doPieciaOpen;
      } else {
        PAM_STATE.listyOpen[toggleId] = !PAM_STATE.listyOpen[toggleId];
      }
      pamietajRender();
    });
  });

  // Przełącznik „Ukryj odhaczone"
  const toggleAll = document.getElementById("toggle-hide-all");
  if (toggleAll) {
    toggleAll.addEventListener("change", (e) => {
      PAM_STATE.hideChecked = e.target.checked;
      pamietajRender();
    });
  }
}
