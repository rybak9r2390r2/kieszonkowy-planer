// widok-pamietaj.js — zakładka „Listy" (dawne "Pamiętaj", kp-v6)
"use strict";

// Stan zwijanych sekcji i filtrów
const PAM_STATE = {
  doPieciaOpen: true,
  listyOpen: {},
  hideCheckedListy: {}
};

// Renderuj zakładkę „Listy"
function pamietajRender() {
  if (!APP.currentPlan) {
    document.getElementById("tab-pamietaj").innerHTML = "<div class='container'><p>Brak planu</p></div>";
    return;
  }

  // Sprawdź, czy sekcje „Do dopięcia" i „Listy kontrolne" są puste
  const hasFiltered = pamFiltruj(APP.currentPlan.pamietaj || []).length > 0;
  const hasListy = APP.currentPlan.listy && APP.currentPlan.listy.length > 0;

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
    ${pamietajSekcjaDoPiecia()}
    ${pamietajSekcjaListy()}
  `;

  document.getElementById("tab-pamietaj").innerHTML = html;
  pamietajNasluchy();
}

// Sekcja „Do dopięcia" (pamietaj, odfiltrowane)
function pamietajSekcjaDoPiecia() {
  const filtered = pamFiltruj(APP.currentPlan.pamietaj || []);
  if (filtered.length === 0) return "";

  // Sortuj: odhaczone na dół, pilne na górze
  const sorted = [...filtered].sort((a, b) => {
    const aDone = APP.doneIds.has(a.id);
    const bDone = APP.doneIds.has(b.id);
    if (aDone !== bDone) return aDone ? 1 : -1;
    if (a.warn !== b.warn) return b.warn ? 1 : -1;
    if (a.date && b.date) return a.date.localeCompare(b.date);
    return 0;
  });

  const html = sorted.map(item => {
    const done = APP.doneIds.has(item.id);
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
  }).join("");

  return `
    <div class="pam-sekcja">
      <h2 class="pam-sekcja-title">Do dopięcia</h2>
      ${html}
    </div>
  `;
}

// Sekcja „Listy kontrolne" (zwijane, z filtrem „Ukryj odhaczone")
function pamietajSekcjaListy() {
  if (!APP.currentPlan.listy || APP.currentPlan.listy.length === 0) {
    return "";
  }

  const html = APP.currentPlan.listy.map((lista, idx) => {
    const listaId = `lista-${idx}`;
    const isOpen = PAM_STATE.listyOpen[listaId] !== false; // domyślnie otwarte
    const hideChecked = PAM_STATE.hideCheckedListy[listaId] || false;

    const doneCount = lista.items.filter(item => APP.doneIds.has(item.id)).length;
    const totalCount = lista.items.length;
    const progress = `${doneCount}/${totalCount}`;

    const itemsHtml = lista.items.map(item => {
      const done = APP.doneIds.has(item.id);
      const doneClass = done ? "done" : "";
      const hidden = hideChecked && done ? "hidden" : "";

      return `
        <div class="lista-item ${doneClass} ${hidden}">
          <label class="pam-checkbox">
            <input type="checkbox" data-id="${item.id}" ${done ? "checked" : ""}>
            <span class="pam-checkmark"></span>
          </label>
          <div class="lista-text">${item.text}</div>
        </div>
      `;
    }).join("");

    return `
      <div class="pam-sekcja">
        <div class="pam-sekcja-header" data-toggle="${listaId}">
          <div class="pam-sekcja-title-row">
            <h2 class="pam-sekcja-title" style="margin: 0; border: 0; padding: 0;">${lista.title}</h2>
            <span class="pam-progress">${progress}</span>
          </div>
          <span class="pam-toggle-icon">${isOpen ? ikona("chevronUp", 12) : ikona("chevronDown", 12)}</span>
        </div>
        <div id="${listaId}" class="pam-sekcja-body ${isOpen ? "" : "hidden"}">
          <div class="pam-filter">
            <input type="checkbox" id="filter-${listaId}" data-lista="${listaId}" ${hideChecked ? "checked" : ""}>
            <label for="filter-${listaId}">Ukryj odhaczone</label>
          </div>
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
  document.querySelectorAll(".pam-checkbox input, .lista-item input").forEach(checkbox => {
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

  // Zwijanie sekcji list
  document.querySelectorAll(".pam-sekcja-header[data-toggle]").forEach(header => {
    header.addEventListener("click", () => {
      const listaId = header.dataset.toggle;
      const body = document.getElementById(listaId);
      if (body) {
        PAM_STATE.listyOpen[listaId] = body.classList.contains("hidden");
        pamietajRender();
      }
    });
  });

  // Filtry „Ukryj odhaczone"
  document.querySelectorAll(".pam-filter input[type='checkbox']").forEach(checkbox => {
    checkbox.addEventListener("change", (e) => {
      const listaId = e.target.dataset.lista;
      PAM_STATE.hideCheckedListy[listaId] = e.target.checked;
      pamietajRender();
    });
  });
}
