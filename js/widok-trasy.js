// widok-trasy.js — zakładka „Trasy" (zbiorcza lista transit_group i outdoor, kafelki, pasek skoku, zwijane)
"use strict";

// Stan filtra
const TRASY_FILTER = {
  current: "all" // "all" | "transit" | "outdoor"
};

// Renderuj zakładkę „Trasy"
function trasyRender() {
  if (!APP.currentPlan || !APP.currentPlan.dni || APP.currentPlan.dni.length === 0) {
    document.getElementById("tab-trasy").innerHTML = "<div class='container'><p>Brak tras w planie</p></div>";
    return;
  }

  // Policz trasy dla kafelków
  let countAll = 0;
  let countTransit = 0;
  let countOutdoor = 0;
  for (const day of APP.currentPlan.dni) {
    if (!day.items) continue;
    const transit = day.items.filter(item => item.kind === "transit_group").length;
    const outdoor = day.items.filter(item => item.kind === "outdoor").length;
    countTransit += transit;
    countOutdoor += outdoor;
    countAll += transit + outdoor;
  }

  const html = `
    ${trasyFiltr(countAll, countTransit, countOutdoor)}
    ${trasyPasekDni()}
    ${trasyLista()}
  `;

  document.getElementById("tab-trasy").innerHTML = html;
  trasyNasluchy();
}

// Filtr kafelkowy u góry (3 kolumny)
function trasyFiltr(countAll, countTransit, countOutdoor) {
  return `
    <div class="wl-filter-grid cols-3">
      <button class="wl-filter-btn ${TRASY_FILTER.current === "all" ? "active" : ""}" data-filtr="all">
        <span class="top-strip-icon" style="background: var(--primary-light); color: var(--primary); border-radius: 50%; display: flex; align-items: center; justify-content: center;">${ikona("map", 15)}</span>
        <span class="wl-filter-label">Wszystkie</span>
        <span class="wl-filter-count">${countAll}</span>
      </button>
      <button class="wl-filter-btn ${TRASY_FILTER.current === "transit" ? "active" : ""}" data-filtr="transit" title="Komunikacja">
        <span class="top-strip-icon ticket">${ikona("train", 15)}</span>
        <span class="wl-filter-label">Komunikacja</span>
        <span class="wl-filter-count">${countTransit}</span>
      </button>
      <button class="wl-filter-btn ${TRASY_FILTER.current === "outdoor" ? "active" : ""}" data-filtr="outdoor" title="Szlaki GPX">
        <span class="top-strip-icon alert">${ikona("hike", 15)}</span>
        <span class="wl-filter-label">Szlaki GPX</span>
        <span class="wl-filter-count">${countOutdoor}</span>
      </button>
    </div>
  `;
}

// Pasek szybkiego skoku do dnia (pigułki z kolorami dni)
function trasyPasekDni() {
  const daysWithTrasy = [];
  for (const day of APP.currentPlan.dni) {
    if (!day.items) continue;
    const transitItems = day.items.filter(item => item.kind === "transit_group");
    const outdoorItems = day.items.filter(item => item.kind === "outdoor");

    // Pomiń dzień, jeśli nie ma tras odpowiadających filtrowi
    if (TRASY_FILTER.current === "transit" && transitItems.length === 0) continue;
    if (TRASY_FILTER.current === "outdoor" && outdoorItems.length === 0) continue;
    if (TRASY_FILTER.current === "all" && transitItems.length === 0 && outdoorItems.length === 0) continue;

    daysWithTrasy.push(day);
  }

  if (daysWithTrasy.length === 0) return "";

  const pills = daysWithTrasy.map(day => {
    const date = new Date(day.date + "T12:00:00");
    const dayNames = ["Nd", "Pn", "Wt", "Śr", "Cz", "Pt", "Sb"];
    const dayName = dayNames[date.getDay()];
    const dayMonth = `${date.getDate()}.${String(date.getMonth() + 1).padStart(2, "0")}`;
    const color = day.color || "#3F52E3";

    return `
      <div class="day-pill" data-date="${day.date}" style="--day-color: ${color}">
        <span class="day-pill-dot" style="background: ${color}"></span>
        <span>${dayName}, ${dayMonth}</span>
      </div>
    `;
  }).join("");

  return `<div class="day-strip trasy-day-strip" id="trasy-day-strip">${pills}</div>`;
}

// Zbiorcza lista tras ze wszystkich dni
function trasyLista() {
  let html = "";

  for (const day of APP.currentPlan.dni) {
    if (!day.items || day.items.length === 0) continue;

    const transitItems = day.items.filter(item => item.kind === "transit_group");
    const outdoorItems = day.items.filter(item => item.kind === "outdoor");

    // Pomiń dzień, jeśli nie ma tras odpowiadających filtrowi
    if (TRASY_FILTER.current === "transit" && transitItems.length === 0) continue;
    if (TRASY_FILTER.current === "outdoor" && outdoorItems.length === 0) continue;
    if (TRASY_FILTER.current === "all" && transitItems.length === 0 && outdoorItems.length === 0) continue;

    const date = new Date(day.date + "T12:00:00");
    const dayHeader = `${date.toLocaleDateString("pl-PL", { weekday: "short", day: "numeric", month: "long" })}${day.subtitle ? ` · ${day.subtitle}` : ""}`;

    html += `<div class="trasy-dzien" id="trasy-day-${day.date}">`;
    html += `<div class="trasy-dzien-header">${dayHeader}</div>`;

    // Transit
    if (TRASY_FILTER.current === "all" || TRASY_FILTER.current === "transit") {
      for (let idx = 0; idx < transitItems.length; idx++) {
        html += trasyKartaTransit(transitItems[idx], day, idx);
      }
    }

    // Outdoor
    if (TRASY_FILTER.current === "all" || TRASY_FILTER.current === "outdoor") {
      for (const item of outdoorItems) {
        html += trasyKartaOutdoor(item, day);
      }
    }

    // Przycisk "Pobierz GPX całego dnia" (jeśli dzień ma > 1 outdoor)
    if (outdoorItems.length > 1 && (TRASY_FILTER.current === "all" || TRASY_FILTER.current === "outdoor")) {
      html += `<button class="btn-action btn-gpx-dzien" data-date="${day.date}">${ikona("download", 16)} Pobierz GPX całego dnia (${outdoorItems.length} tras)</button>`;
    }

    html += `</div>`;
  }

  if (!html) {
    return "<p style='padding: 16px; text-align: center; color: var(--text-secondary);'>Brak tras odpowiadających filtrowi</p>";
  }

  return html;
}

// Karta przejazdu (transit) — przystanki domyślnie zwinięte
function trasyKartaTransit(item, day, idx) {
  const iconSvg = item.icon === "bus" ? ikona("bus", 32) : ikona("train", 32);
  const transitId = `transit-${day.date}-${idx}`;
  const stopsHtml = item.stops ? item.stops.map(stop => {
    return `<div class="stop-item"><span class="stop-time">${stop.time}</span> ${stop.name}</div>`;
  }).join("") : "";

  return `
    <div class="trasy-karta trasy-transit">
      <div class="trasy-transit-header" data-toggle="${transitId}" style="cursor: pointer;">
        <div class="trasy-icon">${iconSvg}</div>
        <div style="flex: 1;">
          <div class="trasy-title">${item.title}</div>
          <div class="trasy-summary">${item.summary}</div>
        </div>
        <span class="toggle-icon">${ikona("chevronDown", 12)}</span>
      </div>
      ${stopsHtml ? `<div class="trasy-stops hidden" id="${transitId}">${stopsHtml}${item.mapsUrl ? `<a href="${item.mapsUrl}" target="_blank" class="btn-action btn-maps">Sprawdź rozkład w Mapach</a>` : ""}</div>` : ""}
    </div>
  `;
}

// Karta outdoor (pieszo/rower)
function trasyKartaOutdoor(item, day) {
  const iconSvg = item.mode === "trek" ? ikona("hike", 32) : ikona("bike", 32);
  const upDown = `↑ ${item.up} m · ↓ ${item.down} m`;
  const minTxt = item.min >= 60 ? `${Math.floor(item.min / 60)} h ${item.min % 60} min` : `${item.min} min`;
  const profil = item.pts && item.pts.length >= 2 ? gpxProfilSVG(item.pts, 200, 60) : "";
  const hasPts = item.pts && item.pts.length > 0;

  return `
    <div class="trasy-karta trasy-outdoor">
      <div class="trasy-outdoor-header">
        <div class="trasy-icon">${iconSvg}</div>
        <div>
          <div class="trasy-title">${item.from} → ${item.to}</div>
          <div class="trasy-params">${item.km} km · ${upDown} · ${minTxt}</div>
        </div>
      </div>
      ${profil ? `<div class="trasy-profil">${profil}</div>` : ""}
      ${hasPts ? `<button class="btn-action btn-gpx-outdoor" data-date="${day.date}" data-id="${item.id}">${ikona("download", 16)} Pobierz GPX</button>` : ""}
    </div>
  `;
}

// Podepnij nasłuchy
function trasyNasluchy() {
  // Filtr
  document.querySelectorAll("#tab-trasy .wl-filter-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      TRASY_FILTER.current = btn.dataset.filtr;
      trasyRender();
    });
  });

  // Pasek dni (klik → płynne przewinięcie do dnia)
  document.querySelectorAll(".trasy-day-strip .day-pill").forEach(pill => {
    pill.addEventListener("click", () => {
      const date = pill.dataset.date;
      const dayElement = document.getElementById(`trasy-day-${date}`);
      if (dayElement) {
        dayElement.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });

  // Zwijanie/rozwijanie przystanków w komunikacji
  document.querySelectorAll("#tab-trasy [data-toggle]").forEach(header => {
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

  // Przyciski GPX pojedynczego odcinka
  document.querySelectorAll(".btn-gpx-outdoor").forEach(btn => {
    btn.addEventListener("click", () => {
      const date = btn.dataset.date;
      const id = btn.dataset.id;

      const day = APP.currentPlan.dni.find(d => d.date === date);
      if (!day) return;

      const outdoor = day.items.find(item => item.id === id);
      if (outdoor) gpxGeneruj(outdoor);
    });
  });

  // Przyciski GPX całego dnia
  document.querySelectorAll(".btn-gpx-dzien").forEach(btn => {
    btn.addEventListener("click", () => {
      const date = btn.dataset.date;
      const day = APP.currentPlan.dni.find(d => d.date === date);
      if (day) gpxGenerujDzien(day);
    });
  });
}
