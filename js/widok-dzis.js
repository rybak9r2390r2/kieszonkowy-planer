// widok-dzis.js — zakładka „Dziś" (górny pasek dnia, ramka „Pamiętaj dziś", oś dnia, modal „Pokaż")
"use strict";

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

  const html = `
    ${dzisGornyPasek(day)}
    <div class="container">
      ${dzisRamkaPamietaj(day)}
      ${dzisOsDnia(day)}
      ${dzisCiekawostkiSekcja(day)}
      ${dzisPrzyrodaSekcja(day)}
    </div>
  `;

  document.getElementById("tab-dzis").innerHTML = html;

  // Podepnij nasłuchy
  dzisNasluchy();
}

// Górny pasek nawigacji dnia
function dzisGornyPasek(day) {
  const dayNames = ["Nd", "Pn", "Wt", "Śr", "Cz", "Pt", "Sb"];
  const date = new Date(day.date + "T12:00:00");
  const dayName = dayNames[date.getDay()];
  const dayMonth = `${date.getDate()}.${String(date.getMonth() + 1).padStart(2, "0")}`;

  const canPrev = APP.currentDayIndex > 0;
  const canNext = APP.currentDayIndex < APP.currentPlan.dni.length - 1;

  return `
    <div class="day-nav">
      <button class="day-nav-btn" id="btn-day-prev" ${!canPrev ? "disabled" : ""}>←</button>
      <button class="day-nav-label" id="btn-day-picker">${dayName}, ${dayMonth}</button>
      <button class="day-nav-btn" id="btn-day-next" ${!canNext ? "disabled" : ""}>→</button>
    </div>
    ${day.subtitle ? `<div class="day-subtitle">${day.subtitle}</div>` : ""}
  `;
}

// Ramka „Pamiętaj dziś"
function dzisRamkaPamietaj(day) {
  const items = [];

  // Aktywny bilet okresowy
  if (APP.currentPlan.bilety) {
    for (const bilet of APP.currentPlan.bilety) {
      const start = new Date(bilet.start + "T12:00:00");
      const daysSinceStart = Math.floor((new Date(day.date + "T12:00:00") - start) / (1000 * 60 * 60 * 24));
      if (daysSinceStart >= 0 && daysSinceStart < bilet.days) {
        items.push(`<div class="pamietaj-item">🎫 ${bilet.name} · dzień ${daysSinceStart + 1}/${bilet.days}</div>`);
      }
    }
  }

  // Zameldowanie/wymeldowanie
  if (APP.currentPlan.noclegi) {
    for (const nocleg of APP.currentPlan.noclegi) {
      if (nocleg.cin === day.date) {
        const cinTxt = nocleg.cinFrom && nocleg.cinTo ? `${nocleg.cinFrom}–${nocleg.cinTo}` : nocleg.cinFrom || "15:00";
        items.push(`<div class="pamietaj-item">🏨 Zameldowanie: ${nocleg.name} · ${cinTxt}</div>`);
      }
      if (nocleg.cout === day.date) {
        const coutTxt = nocleg.coutTime || "11:00";
        items.push(`<div class="pamietaj-item">🏨 Wymeldowanie: ${nocleg.name} · ${coutTxt}</div>`);
      }
      // Śniadanie dzisiejszego hotelu
      if (day.date > nocleg.cin && day.date <= nocleg.cout && nocleg.bf === "tak" && nocleg.bfFrom && nocleg.bfTo) {
        items.push(`<div class="pamietaj-item">🍳 Śniadanie: ${nocleg.bfFrom}–${nocleg.bfTo}</div>`);
      }
    }
  }

  // Ostrzeżenia dnia
  if (day.warns && day.warns.length > 0) {
    for (const warn of day.warns) {
      items.push(`<div class="pamietaj-item warn">⚠️ ${warn}</div>`);
    }
  }

  // Pozycje z pamietaj na tę datę
  if (APP.currentPlan.pamietaj) {
    for (const pam of APP.currentPlan.pamietaj) {
      if (pam.date === day.date) {
        const icon = pam.warn ? "⚠️" : "📌";
        items.push(`<div class="pamietaj-item ${pam.warn ? "warn" : ""}">${icon} ${pam.title}${pam.sub ? ` · ${pam.sub}` : ""}</div>`);
      }
    }
  }

  if (items.length === 0) return "";

  return `
    <div class="ramka-pamietaj">
      <div class="ramka-title">Pamiętaj dziś</div>
      ${items.join("")}
    </div>
  `;
}

// Oś dnia (items)
function dzisOsDnia(day) {
  if (!day.items || day.items.length === 0) {
    return "<p>Brak elementów na ten dzień</p>";
  }

  const html = day.items.map((item, idx) => {
    if (item.kind === "place") return dzisKartaMiejsce(item, idx);
    if (item.kind === "transit_group") return dzisKartaPrzejazd(item, idx);
    if (item.kind === "outdoor") return dzisKartaOutdoor(item, idx);
    if (item.kind === "note") return dzisKartaNotatka(item);
    return "";
  }).join("");

  return `<div class="os-dnia">${html}</div>`;
}

// Karta miejsca
function dzisKartaMiejsce(item, idx) {
  const timeTxt = item.time && item.tend ? `${item.time}–${item.tend}` : item.time || "";
  const hasLoc = item.loc && (item.loc.n || item.loc.a);
  const hasAddr = item.addr;

  return `
    <div class="karta karta-place">
      ${timeTxt ? `<div class="karta-time">${timeTxt}</div>` : ""}
      <div class="karta-content">
        <div class="karta-name">${item.name}</div>
        ${item.addr ? `<div class="karta-addr">${item.addr}</div>` : ""}
        ${item.note ? `<div class="karta-place-note">${item.note}</div>` : ""}
      </div>
      <div class="karta-actions">
        ${item.ll ? `<button class="btn-action btn-prowadz" data-ll="${item.ll.join(",")}" data-name="${item.name}">🗺️ Prowadź</button>` : ""}
        ${hasLoc || hasAddr ? `<button class="btn-action btn-pokaz" data-idx="${idx}">🪧 Pokaż</button>` : ""}
      </div>
    </div>
  `;
}

// Karta przejazdu (transit_group) — zwijana
function dzisKartaPrzejazd(item, idx) {
  const stopsHtml = item.stops ? item.stops.map(stop => {
    return `<div class="stop-item"><span class="stop-time">${stop.time}</span> ${stop.name}</div>`;
  }).join("") : "";

  return `
    <div class="karta karta-transit">
      <div class="karta-transit-header" data-toggle="transit-${idx}">
        <div class="karta-transit-icon">${item.icon === "bus" ? "🚌" : "🚂"}</div>
        <div class="karta-transit-info">
          <div class="karta-name">${item.title}</div>
          <div class="karta-summary">${item.summary}</div>
        </div>
        <span class="toggle-icon">▼</span>
      </div>
      <div class="karta-transit-body hidden" id="transit-${idx}">
        ${stopsHtml}
        ${item.mapsUrl ? `<a href="${item.mapsUrl}" target="_blank" class="btn-action btn-maps">Sprawdź rozkład w Mapach</a>` : ""}
      </div>
    </div>
  `;
}

// Karta outdoor (szlak/rower)
function dzisKartaOutdoor(item, idx) {
  const iconMode = item.mode === "trek" ? "🥾" : "🚴";
  const upDown = `↑ ${item.up} m · ↓ ${item.down} m`;
  const minTxt = item.min >= 60 ? `${Math.floor(item.min / 60)} h ${item.min % 60} min` : `${item.min} min`;

  return `
    <div class="karta karta-outdoor">
      <div class="karta-outdoor-header">
        <span class="outdoor-icon">${iconMode}</span>
        <div>
          <div class="karta-name">${item.from} → ${item.to}</div>
          <div class="karta-outdoor-params">${item.km} km · ${upDown} · ${minTxt}</div>
        </div>
      </div>
      ${item.pts && item.pts.length > 0 ? `<div class="karta-outdoor-actions"><button class="btn-action btn-gpx" data-idx="${idx}">📍 Pobierz GPX</button></div>` : ""}
    </div>
  `;
}

// Karta notatki
function dzisKartaNotatka(item) {
  return `
    <div class="karta karta-note">
      ${item.text}
    </div>
  `;
}

// Sekcja „Ciekawostki i święta" (zwijana)
function dzisCiekawostkiSekcja(day) {
  if (!day.ciekawostki || day.ciekawostki.length === 0) return "";

  const html = day.ciekawostki.map(c => {
    const icon = c.ic === "flag" ? "🚩" : c.ic === "star" ? "⭐" : "📌";
    const tip = c.tip ? `<small>${c.tip}</small>` : "";
    return `<div class="ciekawostka-item">${icon} ${c.tx}${tip ? `<br>${tip}` : ""}</div>`;
  }).join("");

  return `
    <div class="sekcja-zwijana">
      <div class="sekcja-header" data-toggle="sekcja-ciekawostki">
        Ciekawostki i święta <span class="toggle-icon">▼</span>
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
    return `<div class="przyroda-item">🦜 <strong>${p.name}</strong> <em>(${p.lat})</em>${tip ? `<br>${tip}` : ""}</div>`;
  }).join("");

  return `
    <div class="sekcja-zwijana">
      <div class="sekcja-header" data-toggle="sekcja-przyroda">
        Przyroda dnia <span class="toggle-icon">▼</span>
      </div>
      <div class="sekcja-body hidden" id="sekcja-przyroda">
        ${html}
      </div>
    </div>
  `;
}

// Podepnij nasłuchy
function dzisNasluchy() {
  // Nawigacja dni
  const btnPrev = document.getElementById("btn-day-prev");
  const btnNext = document.getElementById("btn-day-next");
  const btnPicker = document.getElementById("btn-day-picker");

  if (btnPrev) btnPrev.addEventListener("click", () => {
    if (APP.currentDayIndex > 0) {
      APP.currentDayIndex--;
      dzisRender();
    }
  });

  if (btnNext) btnNext.addEventListener("click", () => {
    if (APP.currentDayIndex < APP.currentPlan.dni.length - 1) {
      APP.currentDayIndex++;
      dzisRender();
    }
  });

  if (btnPicker) btnPicker.addEventListener("click", () => {
    dzisPokazListeDni();
  });

  // Przyciski „Prowadź"
  document.querySelectorAll(".btn-prowadz").forEach(btn => {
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

  // Przyciski „Pokaż"
  document.querySelectorAll(".btn-pokaz").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.idx);
      const day = APP.currentPlan.dni[APP.currentDayIndex];
      const item = day.items[idx];
      if (item) dzisPokazModal(item);
    });
  });

  // Przyciski GPX
  document.querySelectorAll(".btn-gpx").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.idx);
      const day = APP.currentPlan.dni[APP.currentDayIndex];
      const outdoor = day.items[idx];
      if (outdoor) dzisGenerujGPX(outdoor);
    });
  });

  // Zwijane sekcje
  document.querySelectorAll("[data-toggle]").forEach(header => {
    header.addEventListener("click", () => {
      const targetId = header.dataset.toggle;
      const body = document.getElementById(targetId);
      if (body) {
        body.classList.toggle("hidden");
        header.querySelector(".toggle-icon").textContent = body.classList.contains("hidden") ? "▼" : "▲";
      }
    });
  });
}

// Pokaż listę dni (szybki skok)
function dzisPokazListeDni() {
  const html = APP.currentPlan.dni.map((d, i) => {
    const date = new Date(d.date + "T12:00:00");
    const active = i === APP.currentDayIndex ? "active" : "";
    return `<div class="day-picker-item ${active}" data-index="${i}">${date.toLocaleDateString("pl-PL", { weekday: "short", day: "numeric", month: "numeric" })} · ${d.city || d.subtitle || ""}</div>`;
  }).join("");

  const modal = document.createElement("div");
  modal.className = "modal";
  modal.innerHTML = `
    <div class="modal-content">
      <div class="modal-header">
        <h2 class="modal-title">Wybierz dzień</h2>
        <button class="btn-close" id="btn-close-day-picker">×</button>
      </div>
      <div class="day-picker-list">${html}</div>
    </div>
  `;

  document.body.appendChild(modal);

  document.getElementById("btn-close-day-picker").addEventListener("click", () => modal.remove());

  document.querySelectorAll(".day-picker-item").forEach(item => {
    item.addEventListener("click", () => {
      APP.currentDayIndex = parseInt(item.dataset.index);
      dzisRender();
      modal.remove();
    });
  });
}

// Pełnoekranowy modal „Pokaż" (dla taksówkarza/kasy)
function dzisPokazModal(item) {
  let wakeLock = null;

  const modal = document.createElement("div");
  modal.className = "modal-pokaz";
  modal.innerHTML = `
    <div class="modal-pokaz-content">
      <button class="btn-close-pokaz" id="btn-close-pokaz">×</button>
      <div class="pokaz-local">
        ${item.loc && item.loc.n ? `<div class="pokaz-local-name">${item.loc.n}</div>` : ""}
        ${item.loc && item.loc.a ? `<div class="pokaz-local-addr">${item.loc.a}</div>` : ""}
        ${!item.loc || (!item.loc.n && !item.loc.a) ? `<div class="pokaz-local-name">${item.addr || item.name}</div>` : ""}
      </div>
      <div class="pokaz-english">
        <div>${item.name}</div>
        ${item.addr && (!item.loc || !item.loc.a) ? `<div>${item.addr}</div>` : ""}
      </div>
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
}

// Generuj plik GPX z outdoor (używa gpx.js)
function dzisGenerujGPX(outdoor) {
  gpxGeneruj(outdoor);
}
