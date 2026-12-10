// widok-dzis.js — zakładka „Dziś" kp-v11 (3-sekcyjny pilot + listy kontrolne dnia)
"use strict";

// Stan zwijanych sekcji „Zaliczono" per dzień
let DZIS_DONE_OPEN = {};
// Stan zwijanych list kontrolnych dnia per lista.id
let DZIS_LIST_OPEN = {};

// Renderuj zakładkę „Dziś"
function dzisRender() {
  if (!APP.currentPlan || !APP.currentPlan.dni || APP.currentPlan.dni.length === 0) {
    document.getElementById("tab-dzis").innerHTML = "<div class='container'><p>Brak dni w planie</p></div>";
    return;
  }

  const day = APP.currentPlan.dni[APP.currentDayIndex];
  if (!day) {
    document.getElementById("tab-dzis").innerHTML = "<div class='container'><p>Błąd: dzień nie istnieje</p></div>";
    return;
  }

  // Ustaw kolor dnia w CSS (dla pinezki-łezki)
  document.body.setAttribute("data-day-color", day.color || "#3F52E3");
  document.documentElement.style.setProperty("--day-color", day.color || "#3F52E3");

  const html = `
    ${dzisPasekPigulek()}
    ${day.subtitle ? `<div class="day-subtitle">${day.subtitle}</div>` : ""}
    ${dzisKompaktowePaski(day)}
    ${dzisListyDnia(day)}
    ${dzisOsDnia(day)}
    ${dzisCiekawostkiSekcja(day)}
    ${dzisPrzyrodaSekcja(day)}
  `;

  document.getElementById("tab-dzis").innerHTML = html;

  // Podepnij nasłuchy
  dzisNasluchy();

  // Przewiń pasek pigułek do aktywnej
  dzisPrzewinPasek();
}

// Poziomy pasek pigułek dni
function dzisPasekPigulek() {
  const pills = APP.currentPlan.dni.map((d, i) => {
    const date = new Date(d.date + "T12:00:00");
    const dayNames = ["Nd", "Pn", "Wt", "Śr", "Cz", "Pt", "Sb"];
    const dayName = dayNames[date.getDay()];
    const dayMonth = `${date.getDate()}.${String(date.getMonth() + 1).padStart(2, "0")}`;
    const active = i === APP.currentDayIndex ? "active" : "";
    const color = d.color || "#3F52E3";

    return `
      <div class="day-pill ${active}" data-index="${i}" style="--day-color: ${color}">
        <span class="day-pill-dot" style="background: ${active ? "rgba(255,255,255,0.5)" : color}"></span>
        <span>${dayName}, ${dayMonth}</span>
      </div>
    `;
  }).join("");

  return `<div class="day-strip" id="day-strip">${pills}</div>`;
}

// Przewiń pasek pigułek do aktywnej (automatycznie na środek)
function dzisPrzewinPasek() {
  setTimeout(() => {
    const strip = document.getElementById("day-strip");
    const activePill = strip?.querySelector(".day-pill.active");
    if (strip && activePill) {
      const stripWidth = strip.offsetWidth;
      const pillLeft = activePill.offsetLeft;
      const pillWidth = activePill.offsetWidth;
      strip.scrollLeft = pillLeft - stripWidth / 2 + pillWidth / 2;
    }
  }, 50);
}

// Kompaktowe paski na górze dnia
function dzisKompaktowePaski(day) {
  const strips = [];

  // Rezerwacje przejazdów z tego dnia (loty, pociągi)
  if (APP.currentPlan.rezerwacje) {
    for (const rez of APP.currentPlan.rezerwacje) {
      if (rez.date === day.date) {
        const icon = rez.type === "flight" ? ikona("plane", 16) : ikona("train", 16);
        const iconClass = rez.type === "flight" ? "plane" : "ticket";
        strips.push(`
          <div class="top-strip">
            <div class="top-strip-left">
              <div class="top-strip-icon ${iconClass}">${icon}</div>
              <div class="top-strip-text">${rez.label}</div>
            </div>
            <div class="top-strip-right">${rez.time || ""}</div>
          </div>
        `);
      }
    }
  }

  // Notatki-rezerwacje z tego dnia (Nocleg —, Lot —, Pociąg —, Prom —)
  if (day.items) {
    for (const item of day.items) {
      if (item.kind !== "note") continue;
      const text = item.text || "";
      if (text.startsWith("Nocleg —")) {
        strips.push(`
          <div class="top-strip">
            <div class="top-strip-left">
              <div class="top-strip-icon hotel">${ikona("bed", 16)}</div>
              <div class="top-strip-text">${text}</div>
            </div>
          </div>
        `);
      } else if (text.startsWith("Lot —") || text.startsWith("Pociąg —") || text.startsWith("Prom —")) {
        strips.push(`
          <div class="top-strip">
            <div class="top-strip-left">
              <div class="top-strip-icon plane">${ikona("plane", 16)}</div>
              <div class="top-strip-text">${text}</div>
            </div>
          </div>
        `);
      }
    }
  }

  // Hotel dzisiejszej nocy (każdy dzień pobytu, nie tylko cin/cout)
  if (APP.currentPlan.noclegi) {
    for (const nocleg of APP.currentPlan.noclegi) {
      // Zameldowanie (dzień cin)
      if (nocleg.cin === day.date) {
        const cinTxt = nocleg.cinFrom && nocleg.cinTo ? `${nocleg.cinFrom}–${nocleg.cinTo}` : nocleg.cinFrom || "15:00";
        strips.push(`
          <div class="top-strip" style="cursor: pointer;" data-hotel-toggle="${nocleg.cin}">
            <div class="top-strip-left">
              <div class="top-strip-icon hotel">${ikona("bed", 16)}</div>
              <div class="top-strip-text">Zameldowanie: ${nocleg.name}</div>
            </div>
            <div class="top-strip-right">${cinTxt}</div>
          </div>
          <div id="hotel-drawer-${nocleg.cin}" class="hotel-drawer hidden">
            ${nocleg.addr ? `<div><strong>Adres:</strong> ${nocleg.addr}</div>` : ""}
            ${nocleg.cinFrom && nocleg.cinTo ? `<div><strong>Zameldowanie:</strong> ${nocleg.cinFrom}–${nocleg.cinTo}</div>` : ""}
            ${nocleg.coutTime ? `<div><strong>Wymeldowanie:</strong> ${nocleg.coutTime}</div>` : ""}
            ${nocleg.bf === "tak" && nocleg.bfFrom && nocleg.bfTo ? `<div><strong>Śniadanie:</strong> ${nocleg.bfFrom}–${nocleg.bfTo}</div>` : ""}
            <div style="display: flex; gap: 8px; margin-top: 12px;">
              ${nocleg.ll ? `<button class="btn-prowadz" data-ll="${nocleg.ll.join(",")}" data-name="${nocleg.name}">${ikona("nav", 16)} Prowadź</button>` : ""}
              ${nocleg.loc || nocleg.addr ? `<button class="btn-pokaz" data-hotel-name="${nocleg.name}" data-hotel-addr="${nocleg.addr || ""}" data-hotel-loc='${JSON.stringify(nocleg.loc || {})}'>${ikona("eye", 16)} Pokaż</button>` : ""}
            </div>
          </div>
        `);
      }
      // Wymeldowanie (dzień cout)
      else if (nocleg.cout === day.date) {
        const coutTxt = nocleg.coutTime || "11:00";
        strips.push(`
          <div class="top-strip" style="cursor: pointer;" data-hotel-toggle="${nocleg.cout}-out">
            <div class="top-strip-left">
              <div class="top-strip-icon hotel">${ikona("bed", 16)}</div>
              <div class="top-strip-text">Wymeldowanie: ${nocleg.name}</div>
            </div>
            <div class="top-strip-right">${coutTxt}</div>
          </div>
          <div id="hotel-drawer-${nocleg.cout}-out" class="hotel-drawer hidden">
            ${nocleg.addr ? `<div><strong>Adres:</strong> ${nocleg.addr}</div>` : ""}
            ${nocleg.coutTime ? `<div><strong>Wymeldowanie:</strong> ${nocleg.coutTime}</div>` : ""}
            ${nocleg.bf === "tak" && nocleg.bfFrom && nocleg.bfTo ? `<div><strong>Śniadanie:</strong> ${nocleg.bfFrom}–${nocleg.bfTo}</div>` : ""}
            <div style="display: flex; gap: 8px; margin-top: 12px;">
              ${nocleg.ll ? `<button class="btn-prowadz" data-ll="${nocleg.ll.join(",")}" data-name="${nocleg.name}">${ikona("nav", 16)} Prowadź</button>` : ""}
              ${nocleg.loc || nocleg.addr ? `<button class="btn-pokaz" data-hotel-name="${nocleg.name}" data-hotel-addr="${nocleg.addr || ""}" data-hotel-loc='${JSON.stringify(nocleg.loc || {})}'>${ikona("eye", 16)} Pokaż</button>` : ""}
            </div>
          </div>
        `);
      }
      // Pozostałe noce (między cin a cout, pominięte cin/cout)
      else if (day.date > nocleg.cin && day.date < nocleg.cout) {
        strips.push(`
          <div class="top-strip" style="cursor: pointer;" data-hotel-toggle="${day.date}-stay">
            <div class="top-strip-left">
              <div class="top-strip-icon hotel">${ikona("bed", 16)}</div>
              <div class="top-strip-text">Nocleg: ${nocleg.name}</div>
            </div>
          </div>
          <div id="hotel-drawer-${day.date}-stay" class="hotel-drawer hidden">
            ${nocleg.addr ? `<div><strong>Adres:</strong> ${nocleg.addr}</div>` : ""}
            ${nocleg.bf === "tak" && nocleg.bfFrom && nocleg.bfTo ? `<div><strong>Śniadanie:</strong> ${nocleg.bfFrom}–${nocleg.bfTo}</div>` : ""}
            <div style="display: flex; gap: 8px; margin-top: 12px;">
              ${nocleg.ll ? `<button class="btn-prowadz" data-ll="${nocleg.ll.join(",")}" data-name="${nocleg.name}">${ikona("nav", 16)} Prowadź</button>` : ""}
              ${nocleg.loc || nocleg.addr ? `<button class="btn-pokaz" data-hotel-name="${nocleg.name}" data-hotel-addr="${nocleg.addr || ""}" data-hotel-loc='${JSON.stringify(nocleg.loc || {})}'>${ikona("eye", 16)} Pokaż</button>` : ""}
            </div>
          </div>
        `);
      }
    }
  }

  // Pozycje z pamietaj na tę datę (odfiltrowane, jako odhaczalne zadania)
  if (APP.currentPlan.pamietaj) {
    const filtered = pamFiltruj(APP.currentPlan.pamietaj.filter(p => p.date === day.date));
    for (const pam of filtered) {
      const done = APP.doneIds.has(pam.id);
      const iconClass = pam.warn ? "alert" : "ticket";
      const textClass = pam.warn ? "warn" : "";
      const doneClass = done ? "done" : "";
      const warnBorder = pam.warn ? "border-left: 3px solid var(--danger);" : "";
      strips.push(`
        <div class="top-strip top-strip-task ${doneClass}" style="${warnBorder}">
          <div class="top-strip-left">
            <input type="checkbox" class="top-strip-check" data-pam-id="${pam.id}" ${done ? "checked" : ""}>
            <div class="top-strip-icon ${iconClass}">${ikona(pam.warn ? "alert" : "info", 16)}</div>
            <div class="top-strip-text ${textClass}">${pam.title}${pam.sub ? ` · ${pam.sub}` : ""}</div>
          </div>
        </div>
      `);
    }
  }

  return strips.join("");
}

// Listy kontrolne dnia (kp-v11)
function dzisListyDnia(day) {
  if (!APP.currentPlan.listy || APP.currentPlan.listy.length === 0) return "";

  // Zbierz listy przypisane do tego dnia
  const dayLists = APP.currentPlan.listy.filter(lista => listaDataDnia(lista) === day.date);
  if (dayLists.length === 0) return "";

  let html = "";
  for (const lista of dayLists) {
    const doneCount = lista.items.filter(item => APP.doneIds.has(item.id)).length;
    const totalCount = lista.items.length;
    const progress = totalCount > 0 ? (doneCount / totalCount) * 100 : 0;
    const isDone = doneCount === totalCount;

    // Domyślnie rozwinięta, jeśli ma nieodhaczone pozycje
    const defaultOpen = doneCount < totalCount;
    const isOpen = DZIS_LIST_OPEN[lista.id] !== undefined ? DZIS_LIST_OPEN[lista.id] : defaultOpen;

    const itemsHtml = lista.items.map(item => {
      const done = APP.doneIds.has(item.id);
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
    }).join("");

    html += `
      <div class="lista-card dzis-lista-card ${isDone ? "done" : ""}" data-toggle-list="${lista.id}">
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
  }

  return html;
}

// Oś dnia (3-sekcyjny pilot: Zaliczono → TERAZ → Dalej)
function dzisOsDnia(day) {
  if (!day.items || day.items.length === 0) {
    return "<div style='padding: 16px; text-align: center; color: var(--text-secondary);'>Brak elementów na ten dzień</div>";
  }

  // Zbierz kroki (place, transit_group, outdoor) z deterministycznymi ID i numerami miejsc
  const steps = [];
  const notes = [];
  let placeNum = 0;

  for (let idx = 0; idx < day.items.length; idx++) {
    const item = day.items[idx];
    if (item.kind === "note") {
      const text = item.text || "";
      // Pomiń notatki-rezerwacje (już u góry)
      if (!text.startsWith("Nocleg —") && !text.startsWith("Lot —") && !text.startsWith("Pociąg —") && !text.startsWith("Prom —")) {
        notes.push(item);
      }
      continue;
    }
    if (item.kind === "place" || item.kind === "transit_group" || item.kind === "outdoor") {
      const stepId = item.id ? "step-" + item.id : "step-" + day.date + "-" + idx;
      if (item.kind === "place") {
        placeNum++;
        steps.push({ item, idx, stepId, placeNum });
      } else {
        steps.push({ item, idx, stepId, placeNum: null });
      }
    }
  }

  if (steps.length === 0 && notes.length === 0) {
    return "<div style='padding: 16px; text-align: center; color: var(--text-secondary);'>Brak kroków na ten dzień</div>";
  }

  // Podział na zaliczone i todo
  const doneSteps = steps.filter(s => APP.doneIds.has(s.stepId));
  const todoSteps = steps.filter(s => !APP.doneIds.has(s.stepId));
  const totalSteps = steps.length;

  let html = `<div class="os-dnia">`;

  // Sekcja 1: Zaliczono (zwijana)
  if (doneSteps.length > 0) {
    const isOpen = DZIS_DONE_OPEN[day.date] || false;
    const progress = totalSteps > 0 ? (doneSteps.length / totalSteps) * 100 : 0;
    html += `
      <div class="dzis-done-bar" data-toggle-done="${day.date}">
        <div class="dzis-done-bar-row">
          <div class="dzis-done-bar-left">
            <span>${ikona("check", 16)}</span>
            <span>Zaliczono (${doneSteps.length}/${totalSteps})</span>
          </div>
          <span class="toggle-icon">${isOpen ? ikona("chevronUp", 12) : ikona("chevronDown", 12)}</span>
        </div>
        <div class="lista-progress-bar">
          <div class="lista-progress-fill" style="width: ${progress}%"></div>
        </div>
      </div>
    `;
    if (isOpen) {
      html += `<div class="dzis-done-list">`;
      for (const step of doneSteps) {
        const numOrIcon = step.placeNum ? `<span class="dzis-done-num">${step.placeNum}</span>` : `<span class="dzis-done-icon">${step.item.kind === "outdoor" ? ikona("hike", 18) : ikona("train", 18)}</span>`;
        html += `
          <div class="dzis-done-item">
            <div class="dzis-done-item-left">
              ${numOrIcon}
              <span class="dzis-done-name">${step.item.name || step.item.title || step.item.from}</span>
            </div>
            <button class="btn-undo" data-step-undo="${step.stepId}">Cofnij</button>
          </div>
        `;
      }
      html += `</div>`;
    }
  }

  // Sekcja 2: TERAZ
  if (todoSteps.length === 0) {
    // Wszystko zaliczone
    html += `
      <div class="dzis-all-done">
        <div class="dzis-all-done-icon">${ikona("check", 48)}</div>
        <div class="dzis-all-done-title">Dzień zaliczony!</div>
        <div class="dzis-all-done-sub">${totalSteps}/${totalSteps} kroków</div>
        ${APP.currentDayIndex < APP.currentPlan.dni.length - 1 ? `<button class="btn-primary" id="btn-next-day">Następny dzień →</button>` : ""}
      </div>
    `;
  } else {
    const currentStep = todoSteps[0];
    html += `
      <div class="dzis-teraz-wrap">
        <div class="dzis-teraz-header">
          <span class="dzis-teraz-label">TERAZ</span>
          <span class="dzis-teraz-progress">Krok ${doneSteps.length + 1} z ${totalSteps}</span>
        </div>
        ${dzisRenderStep(currentStep, true)}
        <button class="btn-zaliczone" data-step-done="${currentStep.stepId}">${ikona("check", 18)} Zaliczone — dalej</button>
      </div>
    `;

    // Sekcja 3: Dalej
    const nextSteps = todoSteps.slice(1);
    if (nextSteps.length > 0) {
      html += `
        <div class="dzis-dalej-header">Dalej (${nextSteps.length})</div>
        <div class="dzis-dalej-list">
      `;
      for (const step of nextSteps) {
        html += dzisRenderStepDalej(step);
      }
      html += `</div>`;
    }
  }

  // Notatki na końcu
  if (notes.length > 0) {
    html += `<div class="dzis-notes">`;
    for (const note of notes) {
      html += `<div class="karta karta-note">${note.text}</div>`;
    }
    html += `</div>`;
  }

  html += `</div>`;
  return html;
}

// Renderuj pojedynczy krok (pełna karta)
function dzisRenderStep(step, isTeraz = false) {
  const { item, idx, placeNum } = step;
  const kartaClass = isTeraz ? "karta karta-teraz" : "karta";

  if (item.kind === "place") {
    const timeTxt = item.time && item.tend ? `${item.time}–${item.tend}` : item.time || "";
    const hasLoc = item.loc && (item.loc.n || item.loc.a);
    const hasAddr = item.addr;
    return `
      <div class="${kartaClass} karta-place" data-num="${placeNum}">
        <div class="karta-name">${item.name}</div>
        ${item.addr ? `<div class="karta-addr">${item.addr}</div>` : ""}
        ${item.note ? `<div class="karta-place-note">${item.note}</div>` : ""}
        <div class="karta-actions">
          ${timeTxt ? `<span class="karta-time">${timeTxt}</span>` : ""}
          ${item.ll ? `<button class="btn-prowadz" data-ll="${item.ll.join(",")}" data-name="${item.name}">${ikona("nav", 16)} Prowadź</button>` : ""}
          ${hasLoc || hasAddr ? `<button class="btn-pokaz" data-idx="${idx}">${ikona("eye", 16)} Pokaż</button>` : ""}
        </div>
      </div>
    `;
  }

  if (item.kind === "transit_group") {
    const iconSvg = item.icon === "bus" ? ikona("bus", 32) : ikona("train", 32);
    const stopsHtml = item.stops ? item.stops.map(stop => `<div class="stop-item"><span class="stop-time">${stop.time}</span> ${stop.name}</div>`).join("") : "";
    return `
      <div class="${kartaClass} karta-transit">
        <div class="karta-transit-header" data-toggle="transit-${idx}">
          <div class="karta-transit-icon">${iconSvg}</div>
          <div class="karta-transit-info">
            <div class="karta-name">${item.title}</div>
            <div class="karta-summary">${item.summary}</div>
          </div>
          <span class="toggle-icon">${ikona("chevronDown", 12)}</span>
        </div>
        <div class="karta-transit-body hidden" id="transit-${idx}">
          ${stopsHtml}
          ${item.mapsUrl ? `<a href="${item.mapsUrl}" target="_blank" class="btn-action btn-maps">Sprawdź rozkład w Mapach</a>` : ""}
        </div>
      </div>
    `;
  }

  if (item.kind === "outdoor") {
    const iconSvg = item.mode === "trek" ? ikona("hike", 32) : ikona("bike", 32);
    const upDown = `↑ ${item.up} m · ↓ ${item.down} m`;
    const minTxt = item.min >= 60 ? `${Math.floor(item.min / 60)} h ${item.min % 60} min` : `${item.min} min`;
    return `
      <div class="${kartaClass} karta-outdoor">
        <div class="karta-outdoor-header">
          <span class="outdoor-icon">${iconSvg}</span>
          <div>
            <div class="karta-name">${item.from} → ${item.to}</div>
            <div class="karta-outdoor-params">${item.km} km · ${upDown} · ${minTxt}</div>
          </div>
        </div>
        ${item.pts && item.pts.length > 0 ? `<div class="karta-outdoor-actions"><button class="btn-action btn-gpx" data-idx="${idx}">${ikona("download", 16)} Pobierz GPX</button></div>` : ""}
      </div>
    `;
  }

  return "";
}

// Renderuj krok w sekcji „Dalej" (kompaktowy, zwijany)
function dzisRenderStepDalej(step) {
  const { item, idx, stepId, placeNum } = step;
  const toggleId = `dalej-${stepId}`;

  if (item.kind === "place") {
    const timeTxt = item.time && item.tend ? `${item.time}–${item.tend}` : item.time || "";
    const hasLoc = item.loc && (item.loc.n || item.loc.a);
    const hasAddr = item.addr;
    return `
      <div class="karta-dalej" data-toggle-dalej="${toggleId}">
        <div class="karta-dalej-header">
          <span class="karta-dalej-num" style="background: var(--day-color, var(--primary));">${placeNum}</span>
          <div class="karta-dalej-info">
            <div class="karta-dalej-name">${item.name}</div>
            ${item.addr ? `<div class="karta-dalej-addr">${item.addr}</div>` : ""}
            ${timeTxt ? `<div class="karta-dalej-time">${timeTxt}</div>` : ""}
          </div>
          <span class="toggle-icon">${ikona("chevronDown", 12)}</span>
        </div>
        <div class="karta-dalej-body hidden" id="${toggleId}">
          ${item.note ? `<div class="karta-place-note">${item.note}</div>` : ""}
          <div class="karta-actions" style="margin-top: 10px;">
            ${item.ll ? `<button class="btn-prowadz" data-ll="${item.ll.join(",")}" data-name="${item.name}">${ikona("nav", 16)} Prowadź</button>` : ""}
            ${hasLoc || hasAddr ? `<button class="btn-pokaz" data-idx="${idx}">${ikona("eye", 16)} Pokaż</button>` : ""}
          </div>
          <button class="btn-zaliczone-small" data-step-done="${stepId}">${ikona("check", 16)} Zaliczone</button>
        </div>
      </div>
    `;
  }

  if (item.kind === "transit_group") {
    const iconSvg = item.icon === "bus" ? ikona("bus", 24) : ikona("train", 24);
    const stopsHtml = item.stops ? item.stops.map(stop => `<div class="stop-item"><span class="stop-time">${stop.time}</span> ${stop.name}</div>`).join("") : "";
    return `
      <div class="karta-dalej" data-toggle-dalej="${toggleId}">
        <div class="karta-dalej-header">
          <span class="karta-dalej-icon">${iconSvg}</span>
          <div class="karta-dalej-info">
            <div class="karta-dalej-name">${item.title}</div>
            <div class="karta-dalej-addr">${item.summary}</div>
          </div>
          <span class="toggle-icon">${ikona("chevronDown", 12)}</span>
        </div>
        <div class="karta-dalej-body hidden" id="${toggleId}">
          ${stopsHtml}
          ${item.mapsUrl ? `<a href="${item.mapsUrl}" target="_blank" class="btn-action btn-maps" style="margin-top: 10px;">Sprawdź rozkład w Mapach</a>` : ""}
          <button class="btn-zaliczone-small" data-step-done="${stepId}">${ikona("check", 16)} Zaliczone</button>
        </div>
      </div>
    `;
  }

  if (item.kind === "outdoor") {
    const iconSvg = item.mode === "trek" ? ikona("hike", 24) : ikona("bike", 24);
    const upDown = `↑ ${item.up} m · ↓ ${item.down} m`;
    const minTxt = item.min >= 60 ? `${Math.floor(item.min / 60)} h ${item.min % 60} min` : `${item.min} min`;
    return `
      <div class="karta-dalej" data-toggle-dalej="${toggleId}">
        <div class="karta-dalej-header">
          <span class="karta-dalej-icon">${iconSvg}</span>
          <div class="karta-dalej-info">
            <div class="karta-dalej-name">${item.from} → ${item.to}</div>
            <div class="karta-dalej-addr">${item.km} km · ${upDown} · ${minTxt}</div>
          </div>
          <span class="toggle-icon">${ikona("chevronDown", 12)}</span>
        </div>
        <div class="karta-dalej-body hidden" id="${toggleId}">
          ${item.pts && item.pts.length > 0 ? `<button class="btn-action btn-gpx" data-idx="${idx}" style="margin-top: 10px;">${ikona("download", 16)} Pobierz GPX</button>` : ""}
          <button class="btn-zaliczone-small" data-step-done="${stepId}">${ikona("check", 16)} Zaliczone</button>
        </div>
      </div>
    `;
  }

  return "";
}

// Sekcja „Ciekawostki i święta" (zwijana)
function dzisCiekawostkiSekcja(day) {
  if (!day.ciekawostki || day.ciekawostki.length === 0) return "";

  const html = day.ciekawostki.map(c => {
    let icon = ikona("info", 14);
    if (c.ic === "flag") icon = "🚩";
    if (c.ic === "star") icon = "⭐";
    if (c.ic === "bus") icon = ikona("info", 14);

    const tip = c.tip ? `<small>${c.tip}</small>` : "";
    return `<div class="ciekawostka-item">${icon} ${c.tx}${tip ? `<br>${tip}` : ""}</div>`;
  }).join("");

  return `
    <div class="sekcja-zwijana">
      <div class="sekcja-header" data-toggle="sekcja-ciekawostki">
        Ciekawostki i święta <span class="toggle-icon">${ikona("chevronDown", 12)}</span>
      </div>
      <div class="sekcja-body hidden" id="sekcja-ciekawostki">
        ${html}
      </div>
    </div>
  `;
}

// Sekcja „Przyroda dnia" (zwijana)
function dzisPrzyrodaSekcja(day) {
  if (!day.przyroda || day.przyroda.length === 0) return "";

  const html = day.przyroda.map(p => {
    const tip = p.tip ? `<small>${p.tip}</small>` : "";
    return `<div class="przyroda-item">${ikona("info", 14)} <strong>${p.name}</strong> <em>(${p.lat})</em>${tip ? `<br>${tip}` : ""}</div>`;
  }).join("");

  return `
    <div class="sekcja-zwijana">
      <div class="sekcja-header" data-toggle="sekcja-przyroda">
        Przyroda dnia <span class="toggle-icon">${ikona("chevronDown", 12)}</span>
      </div>
      <div class="sekcja-body hidden" id="sekcja-przyroda">
        ${html}
      </div>
    </div>
  `;
}

// Podepnij nasłuchy
function dzisNasluchy() {
  // Pigułki dni (klik)
  document.querySelectorAll("#tab-dzis .day-pill").forEach(pill => {
    pill.addEventListener("click", () => {
      const idx = parseInt(pill.dataset.index);
      if (idx !== APP.currentDayIndex) {
        APP.currentDayIndex = idx;
        dzisRender();
      }
    });
  });

  // Klik w pasek hotelu → rozwiń/zwiń szufladkę
  document.querySelectorAll("[data-hotel-toggle]").forEach(strip => {
    strip.addEventListener("click", () => {
      const drawerId = `hotel-drawer-${strip.dataset.hotelToggle}`;
      const drawer = document.getElementById(drawerId);
      if (drawer) {
        drawer.classList.toggle("hidden");
      }
    });
  });

  // Przyciski "Prowadź" i "Pokaż" w szufladkach hoteli
  document.querySelectorAll(".hotel-drawer .btn-prowadz").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const ll = btn.dataset.ll.split(",").map(Number);
      const name = btn.dataset.name;
      const url = linkiProwadz(ll, name);
      if (url) {
        if (url.startsWith("geo:")) {
          window.location.href = url;
        } else {
          window.open(url, "_blank");
        }
      }
    });
  });

  document.querySelectorAll(".hotel-drawer .btn-pokaz").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const name = btn.dataset.hotelName;
      const addr = btn.dataset.hotelAddr;
      const loc = JSON.parse(btn.dataset.hotelLoc || "{}");
      dzisPokazModal({ name, addr, loc });
    });
  });

  // Checkboxy zadań na dany dzień
  document.querySelectorAll(".top-strip-check").forEach(checkbox => {
    checkbox.addEventListener("change", async (e) => {
      e.stopPropagation();
      const id = e.target.dataset.pamId;
      if (e.target.checked) {
        APP.doneIds.add(id);
      } else {
        APP.doneIds.delete(id);
      }
      await dbSaveDoneIds(APP.currentPlan.tripId, APP.doneIds);
      dzisRender();
    });
  });

  // Klik w „Zaliczono" (rozwiń/zwiń)
  document.querySelectorAll("[data-toggle-done]").forEach(bar => {
    bar.addEventListener("click", () => {
      const dayDate = bar.dataset.toggleDone;
      DZIS_DONE_OPEN[dayDate] = !DZIS_DONE_OPEN[dayDate];
      dzisRender();
    });
  });

  // Przyciski „Zaliczone — dalej" i „Zaliczone"
  document.querySelectorAll("[data-step-done]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const stepId = btn.dataset.stepDone;
      APP.doneIds.add(stepId);
      await dbSaveDoneIds(APP.currentPlan.tripId, APP.doneIds);
      if (typeof pokazToast === "function") pokazToast("Zaliczone");
      dzisRender();
    });
  });

  // Przyciski „Cofnij"
  document.querySelectorAll("[data-step-undo]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const stepId = btn.dataset.stepUndo;
      APP.doneIds.delete(stepId);
      await dbSaveDoneIds(APP.currentPlan.tripId, APP.doneIds);
      dzisRender();
    });
  });

  // Przycisk „Następny dzień →"
  const btnNextDay = document.getElementById("btn-next-day");
  if (btnNextDay) {
    btnNextDay.addEventListener("click", () => {
      if (APP.currentDayIndex < APP.currentPlan.dni.length - 1) {
        APP.currentDayIndex++;
        dzisRender();
      }
    });
  }

  // Zwijanie/rozwijanie kart „Dalej" (bez pełnego przerenderowania)
  document.querySelectorAll("[data-toggle-dalej]").forEach(card => {
    card.addEventListener("click", (e) => {
      // Ignoruj klik w przyciski wewnątrz karty
      if (e.target.closest("button") || e.target.closest("a")) return;

      const toggleId = card.dataset.toggleDalej;
      const body = document.getElementById(toggleId);
      const header = card.querySelector(".karta-dalej-header");
      const icon = header?.querySelector(".toggle-icon");
      if (body) {
        body.classList.toggle("hidden");
        if (icon) {
          icon.innerHTML = body.classList.contains("hidden") ? ikona("chevronDown", 12) : ikona("chevronUp", 12);
        }
      }
    });
  });

  // Gest swipe (lewo/prawo) na całej zakładce
  const tabDzis = document.getElementById("tab-dzis");
  if (tabDzis) {
    let touchStartX = 0;
    let touchStartY = 0;

    tabDzis.addEventListener("touchstart", (e) => {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    });

    tabDzis.addEventListener("touchend", (e) => {
      if (e.target.closest("#day-strip")) return;

      const touchEndX = e.changedTouches[0].clientX;
      const touchEndY = e.changedTouches[0].clientY;
      const deltaX = touchEndX - touchStartX;
      const deltaY = touchEndY - touchStartY;

      if (Math.abs(deltaY) > Math.abs(deltaX)) return;

      if (deltaX > 60 && APP.currentDayIndex > 0) {
        APP.currentDayIndex--;
        dzisRender();
      } else if (deltaX < -60 && APP.currentDayIndex < APP.currentPlan.dni.length - 1) {
        APP.currentDayIndex++;
        dzisRender();
      }
    });
  }

  // Przyciski „Prowadź", „Pokaż", GPX w osi dnia (wszystkie sekcje)
  document.querySelectorAll("#tab-dzis .os-dnia .btn-prowadz").forEach(btn => {
    btn.addEventListener("click", () => {
      const ll = btn.dataset.ll.split(",").map(Number);
      const name = btn.dataset.name;
      const url = linkiProwadz(ll, name);
      if (url) {
        if (url.startsWith("geo:")) {
          window.location.href = url;
        } else {
          window.open(url, "_blank");
        }
      }
    });
  });

  document.querySelectorAll("#tab-dzis .os-dnia .btn-pokaz").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.idx);
      const day = APP.currentPlan.dni[APP.currentDayIndex];
      const item = day.items[idx];
      if (item) dzisPokazModal(item);
    });
  });

  document.querySelectorAll("#tab-dzis .os-dnia .btn-gpx").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.idx);
      const day = APP.currentPlan.dni[APP.currentDayIndex];
      const outdoor = day.items[idx];
      if (outdoor) dzisGenerujGPX(outdoor);
    });
  });

  // Zwijanie/rozwijanie list kontrolnych dnia (zawężone do #tab-dzis)
  document.querySelectorAll("#tab-dzis .dzis-lista-card[data-toggle-list]").forEach(card => {
    card.addEventListener("click", (e) => {
      // Ignoruj klik w checkbox i pozycje
      if (e.target.closest(".pam-checkbox") || e.target.closest(".lista-item")) return;

      const listId = card.dataset.toggleList;
      const body = card.querySelector(".lista-card-body");
      DZIS_LIST_OPEN[listId] = body ? body.classList.contains("hidden") : false;
      dzisRender();
    });
  });

  // Checkboxy list kontrolnych dnia (zawężone do #tab-dzis .dzis-lista-card)
  document.querySelectorAll("#tab-dzis .dzis-lista-card .pam-checkbox input").forEach(checkbox => {
    checkbox.addEventListener("change", async (e) => {
      const id = e.target.dataset.id;
      if (e.target.checked) {
        APP.doneIds.add(id);
      } else {
        APP.doneIds.delete(id);
      }
      await dbSaveDoneIds(APP.currentPlan.tripId, APP.doneIds);
      dzisRender();
    });
  });

  // Zwijane sekcje (ciekawostki, przyroda)
  document.querySelectorAll("#tab-dzis [data-toggle]").forEach(header => {
    header.addEventListener("click", () => {
      const targetId = header.dataset.toggle;
      const body = document.getElementById(targetId);
      if (body) {
        body.classList.toggle("hidden");
        const icon = header.querySelector(".toggle-icon");
        if (icon) {
          icon.innerHTML = body.classList.contains("hidden") ? ikona("chevronDown", 12) : ikona("chevronUp", 12);
        }
      }
    });
  });
}

// Pełnoekranowy modal „Pokaż" (z auto-skalowaniem i „Kopiuj adres")
function dzisPokazModal(item) {
  let wakeLock = null;

  // Wybierz adres do pokazania i skopiowania
  let displayName = "";
  let displayAddr = "";
  let copyText = "";

  if (item.loc && item.loc.n) {
    displayName = item.loc.n;
    copyText = item.loc.n;
  } else if (item.addr) {
    displayName = item.addr;
    copyText = item.addr;
  } else {
    displayName = item.name;
    copyText = item.name;
  }

  if (item.loc && item.loc.a) {
    displayAddr = item.loc.a;
    if (copyText === item.loc.n) copyText += ", " + item.loc.a;
  }

  // Auto-skalowanie czcionki (mniejsza dla adresów > 35 znaków)
  const nameFontSize = displayName.length > 35 ? "36px" : "48px";
  const addrFontSize = displayAddr.length > 35 ? "28px" : "36px";

  const modal = document.createElement("div");
  modal.className = "modal-pokaz";
  modal.innerHTML = `
    <div class="modal-pokaz-content">
      <button class="btn-close-pokaz" id="btn-close-pokaz">×</button>
      <div class="pokaz-local">
        <div class="pokaz-local-name" style="font-size: ${nameFontSize}">${displayName}</div>
        ${displayAddr ? `<div class="pokaz-local-addr" style="font-size: ${addrFontSize}">${displayAddr}</div>` : ""}
      </div>
      <div class="pokaz-english">
        ${item.name !== displayName ? `<div>${item.name}</div>` : ""}
        ${item.addr && item.addr !== displayAddr && item.addr !== displayName ? `<div>${item.addr}</div>` : ""}
      </div>
      <button class="btn-primary" id="btn-copy-addr" style="margin-top: 32px;">
        ${ikona("copy", 18)} Kopiuj adres
      </button>
    </div>
  `;

  document.body.appendChild(modal);

  // WakeLock (blokada wygaszania ekranu)
  if ("wakeLock" in navigator) {
    navigator.wakeLock.request("screen").then(lock => {
      wakeLock = lock;
    }).catch(() => {});
  }

  document.getElementById("btn-close-pokaz").addEventListener("click", () => {
    if (wakeLock) wakeLock.release();
    modal.remove();
  });

  document.getElementById("btn-copy-addr").addEventListener("click", () => {
    linkiKopiuj(copyText);
  });
}

// Generuj plik GPX z outdoor (używa gpx.js)
function dzisGenerujGPX(outdoor) {
  gpxGeneruj(outdoor);
}
