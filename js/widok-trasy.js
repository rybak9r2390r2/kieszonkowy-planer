// widok-trasy.js — zakładka „Trasy" (zbiorcza lista transit_group i outdoor, filtr, GPX dnia)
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

  const html = `
    <div class="container">
      ${trasyFiltr()}
      ${trasyLista()}
    </div>
  `;

  document.getElementById("tab-trasy").innerHTML = html;
  trasyNasluchy();
}

// Filtr pigułkowy u góry
function trasyFiltr() {
  return `
    <div class="trasy-filtr">
      <button class="filtr-btn ${TRASY_FILTER.current === "all" ? "active" : ""}" data-filtr="all">Wszystkie</button>
      <button class="filtr-btn ${TRASY_FILTER.current === "transit" ? "active" : ""}" data-filtr="transit">Komunikacja</button>
      <button class="filtr-btn ${TRASY_FILTER.current === "outdoor" ? "active" : ""}" data-filtr="outdoor">Pieszo / Rower (GPX)</button>
    </div>
  `;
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

    html += `<div class="trasy-dzien">`;
    html += `<div class="trasy-dzien-header">${dayHeader}</div>`;

    // Transit
    if (TRASY_FILTER.current === "all" || TRASY_FILTER.current === "transit") {
      for (const item of transitItems) {
        html += trasyKartaTransit(item, day);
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
    return "<p>Brak tras odpowiadających filtrowi</p>";
  }

  return html;
}

// Karta przejazdu (transit)
function trasyKartaTransit(item, day) {
  const iconSvg = item.icon === "bus" ? ikona("bus", 32) : ikona("train", 32);
  const stopsHtml = item.stops ? item.stops.map(stop => {
    return `<div class="stop-item"><span class="stop-time">${stop.time}</span> ${stop.name}</div>`;
  }).join("") : "";

  return `
    <div class="trasy-karta trasy-transit">
      <div class="trasy-transit-header">
        <div class="trasy-icon">${iconSvg}</div>
        <div>
          <div class="trasy-title">${item.title}</div>
          <div class="trasy-summary">${item.summary}</div>
        </div>
      </div>
      ${stopsHtml ? `<div class="trasy-stops">${stopsHtml}</div>` : ""}
      ${item.mapsUrl ? `<a href="${item.mapsUrl}" target="_blank" class="btn-action btn-maps">Sprawdź rozkład w Mapach</a>` : ""}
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
  document.querySelectorAll(".filtr-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      TRASY_FILTER.current = btn.dataset.filtr;
      trasyRender();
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
