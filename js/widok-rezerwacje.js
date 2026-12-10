// widok-rezerwacje.js — zakładka „Rezerwacje" (kp-v6)
"use strict";

// Stan filtra
let REZ_FILTER = "all"; // "all" | "noclegi" | "loty" | "bilety"

// Renderuj zakładkę „Rezerwacje"
function rezerwacjeRender() {
  if (!APP.currentPlan) {
    document.getElementById("tab-rezerwacje").innerHTML = "<div class='container'><p>Brak planu</p></div>";
    return;
  }

  // Wykryj rezerwacje ze szkiców (notatki zaczynające się od "Nocleg —", "Lot —", "Pociąg —", "Prom —")
  const szkiceNoclegi = [];
  const szkiceLoty = [];

  if (APP.currentPlan.dni) {
    for (const day of APP.currentPlan.dni) {
      if (!day.items) continue;
      for (const item of day.items) {
        if (item.kind !== "note") continue;
        const text = item.text || "";
        if (text.startsWith("Nocleg —")) {
          szkiceNoclegi.push({ day: day.date, text });
        } else if (text.startsWith("Lot —") || text.startsWith("Pociąg —") || text.startsWith("Prom —")) {
          szkiceLoty.push({ day: day.date, text });
        }
      }
    }
  }

  // Liczby dla przełącznika
  const countNoclegi = (APP.currentPlan.noclegi ? APP.currentPlan.noclegi.length : 0) + szkiceNoclegi.length;
  const countLotyPrzejazdy = (APP.currentPlan.rezerwacje ? APP.currentPlan.rezerwacje.length : 0) + szkiceLoty.length;
  const countBilety = APP.currentPlan.bilety ? APP.currentPlan.bilety.length : 0;

  const totalCount = countNoclegi + countLotyPrzejazdy + countBilety;
  const html = `
    <div class="wl-filter-grid cols-4">
      <button class="wl-filter-btn ${REZ_FILTER === "all" ? "active" : ""}" data-filter="all">
        <span class="top-strip-icon" style="background: var(--primary-light); color: var(--primary); border-radius: 50%; display: flex; align-items: center; justify-content: center;">${ikona("check", 15)}</span>
        <span class="wl-filter-label">Wszystko</span>
        <span class="rez-chip-count">${totalCount}</span>
      </button>
      <button class="wl-filter-btn ${REZ_FILTER === "noclegi" ? "active" : ""}" data-filter="noclegi" title="Hotele">
        <span class="top-strip-icon hotel">${ikona("bed", 15)}</span>
        <span class="wl-filter-label">Hotele</span>
        <span class="rez-chip-count">${countNoclegi}</span>
      </button>
      <button class="wl-filter-btn ${REZ_FILTER === "loty" ? "active" : ""}" data-filter="loty" title="Loty i przejazdy">
        <span class="top-strip-icon plane">${ikona("plane", 15)}</span>
        <span class="wl-filter-label">Loty/Kolej</span>
        <span class="rez-chip-count">${countLotyPrzejazdy}</span>
      </button>
      <button class="wl-filter-btn ${REZ_FILTER === "bilety" ? "active" : ""}" data-filter="bilety" title="Bilety okresowe">
        <span class="top-strip-icon ticket">${ikona("ticket", 15)}</span>
        <span class="wl-filter-label">Bilety</span>
        <span class="rez-chip-count">${countBilety}</span>
      </button>
    </div>
    ${rezSekcjaNoclegi(szkiceNoclegi)}
    ${rezSekcjaLotyPrzejazdy(szkiceLoty)}
    ${rezSekcjaBilety()}
  `;

  document.getElementById("tab-rezerwacje").innerHTML = html;
  rezNasluchy();
}

// Sekcja „Noclegi"
function rezSekcjaNoclegi(szkice) {
  if (REZ_FILTER !== "all" && REZ_FILTER !== "noclegi") return "";

  const noclegi = APP.currentPlan.noclegi || [];
  if (noclegi.length === 0 && szkice.length === 0) return "";

  const html = noclegi.map((nocleg, idx) => {
    const cin = new Date(nocleg.cin + "T12:00:00");
    const cout = new Date(nocleg.cout + "T12:00:00");
    const cinTxt = nocleg.cinFrom && nocleg.cinTo ? `${nocleg.cinFrom}–${nocleg.cinTo}` : nocleg.cinFrom || "15:00";
    const coutTxt = nocleg.coutTime || "11:00";
    const bfTxt = nocleg.bf === "tak" && nocleg.bfFrom && nocleg.bfTo ? `Śniadanie: ${nocleg.bfFrom}–${nocleg.bfTo}` : nocleg.bf === "nie" ? "Bez śniadania" : "";
    const cxlTxt = nocleg.cxl ? `${ikona("alert", 16)} Bezpłatne anulowanie do ${new Date(nocleg.cxl.d + "T12:00:00").toLocaleDateString("pl-PL", { day: "numeric", month: "long" })} ${nocleg.cxl.t}` : "";

    const hasLoc = nocleg.loc && (nocleg.loc.n || nocleg.loc.a);
    const hasAddr = nocleg.addr;

    return `
      <div class="nocleg-item">
        <div class="nocleg-header">
          <div class="nocleg-name">${ikona("bed", 18)} ${nocleg.name}</div>
          <div class="nocleg-city">${nocleg.city}</div>
        </div>
        <div class="nocleg-info">
          <div>Zameldowanie: ${cin.toLocaleDateString("pl-PL", { day: "numeric", month: "long" })} · ${cinTxt}</div>
          <div>Wymeldowanie: ${cout.toLocaleDateString("pl-PL", { day: "numeric", month: "long" })} · ${coutTxt}</div>
          ${bfTxt ? `<div>${bfTxt}</div>` : ""}
          ${cxlTxt ? `<div class="nocleg-cxl">${cxlTxt}</div>` : ""}
          ${nocleg.note ? `<div class="nocleg-note">${nocleg.note}</div>` : ""}
        </div>
        <div class="nocleg-actions">
          ${nocleg.ll ? `<button class="btn-prowadz-nocleg" data-ll="${nocleg.ll.join(",")}" data-name="${nocleg.name}">${ikona("nav", 16)} Prowadź</button>` : ""}
          ${hasLoc || hasAddr ? `<button class="btn-pokaz-nocleg" data-idx="${idx}">${ikona("eye", 16)} Pokaż</button>` : ""}
        </div>
      </div>
    `;
  }).join("");

  const szkiceHtml = szkice.map(s => {
    const day = new Date(s.day + "T12:00:00");
    const dayTxt = day.toLocaleDateString("pl-PL", { day: "numeric", month: "long" });
    return `
      <div class="nocleg-item">
        <div class="nocleg-header">
          <div class="nocleg-name">
            ${ikona("bed", 18)} ${s.text}
            <span class="rez-szkic-badge">w planie (notatka)</span>
          </div>
        </div>
        <button class="btn-pokaz-dzien" data-day="${s.day}">${ikona("calendar", 16)} Pokaż dzień (${dayTxt})</button>
      </div>
    `;
  }).join("");

  return `
    <div class="rez-sekcja">
      <h2 class="pam-sekcja-title">Noclegi</h2>
      ${html}
      ${szkiceHtml}
    </div>
  `;
}

// Sekcja „Loty i przejazdy"
function rezSekcjaLotyPrzejazdy(szkice) {
  if (REZ_FILTER !== "all" && REZ_FILTER !== "loty") return "";

  const rezerwacje = APP.currentPlan.rezerwacje || [];
  if (rezerwacje.length === 0 && szkice.length === 0) return "";

  const html = rezerwacje.map(rez => {
    const date = rez.date ? new Date(rez.date + "T12:00:00") : null;
    const icon = rez.type === "flight" ? ikona("plane", 32) : rez.type === "train" ? ikona("train", 32) : ikona("plane", 32);
    const dateTxt = date ? date.toLocaleDateString("pl-PL", { weekday: "short", day: "numeric", month: "long" }) : "bez daty";

    return `
      <div class="rez-item">
        <div class="rez-header">
          <div class="rez-icon">${icon}</div>
          <div>
            <div class="rez-label">${rez.label}</div>
            <div class="rez-date">${dateTxt}${rez.time ? ` · ${rez.time}` : ""}</div>
            ${rez.no ? `<div class="rez-no">Numer: ${rez.no}</div>` : ""}
          </div>
        </div>
        ${rez.conf ? `<button class="btn-action btn-kopiuj-conf" data-conf="${rez.conf}">${ikona("copy", 16)} Kopiuj kod: ${rez.conf}</button>` : ""}
      </div>
    `;
  }).join("");

  const szkiceHtml = szkice.map(s => {
    const day = new Date(s.day + "T12:00:00");
    const dayTxt = day.toLocaleDateString("pl-PL", { day: "numeric", month: "long" });
    return `
      <div class="rez-item">
        <div class="rez-header">
          <div class="rez-icon">${ikona("plane", 32)}</div>
          <div>
            <div class="rez-label">
              ${s.text}
              <span class="rez-szkic-badge">w planie (notatka)</span>
            </div>
          </div>
        </div>
        <button class="btn-pokaz-dzien" data-day="${s.day}">${ikona("calendar", 16)} Pokaż dzień (${dayTxt})</button>
      </div>
    `;
  }).join("");

  return `
    <div class="rez-sekcja">
      <h2 class="pam-sekcja-title">Loty i przejazdy</h2>
      ${html}
      ${szkiceHtml}
    </div>
  `;
}

// Sekcja „Bilety okresowe"
function rezSekcjaBilety() {
  if (REZ_FILTER !== "all" && REZ_FILTER !== "bilety") return "";

  const bilety = APP.currentPlan.bilety || [];
  if (bilety.length === 0) return "";

  const html = bilety.map(bilet => {
    const start = bilet.start ? new Date(bilet.start + "T12:00:00") : null;
    const wazn = bilet.wazn ? new Date(bilet.wazn + "T12:00:00") : null;
    const wymStatus = bilet.wym ? `${ikona("alert", 16)} Wymień voucher przed użyciem` : "";
    const startTxt = start ? start.toLocaleDateString("pl-PL", { day: "numeric", month: "long" }) : "bez dnia startu";

    return `
      <div class="bilet-item">
        <div class="bilet-header">
          <div class="bilet-name">${ikona("ticket", 18)} ${bilet.name}</div>
          ${bilet.costTxt ? `<div class="bilet-cost">${bilet.costTxt}</div>` : ""}
        </div>
        <div class="bilet-info">
          <div>Ważny: ${startTxt}${bilet.days > 1 ? ` – ${bilet.days} dni` : ""}</div>
          ${wazn ? `<div>Do: ${wazn.toLocaleDateString("pl-PL", { day: "numeric", month: "long" })}</div>` : ""}
          ${wymStatus ? `<div class="bilet-wym">${wymStatus}</div>` : ""}
        </div>
      </div>
    `;
  }).join("");

  return `
    <div class="rez-sekcja">
      <h2 class="pam-sekcja-title">Bilety okresowe</h2>
      ${html}
    </div>
  `;
}

// Podepnij nasłuchy
function rezNasluchy() {
  // Przełącznik filtra
  document.querySelectorAll("#tab-rezerwacje .wl-filter-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      REZ_FILTER = btn.dataset.filter;
      rezerwacjeRender();
    });
  });

  // Przyciski „Prowadź" w noclegach
  document.querySelectorAll(".btn-prowadz-nocleg").forEach(btn => {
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

  // Przyciski „Pokaż" w noclegach
  document.querySelectorAll(".btn-pokaz-nocleg").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.dataset.idx);
      const nocleg = APP.currentPlan.noclegi[idx];
      if (nocleg) {
        // Użyj wspólnego dzisPokazModal z widok-dzis.js
        dzisPokazModal({ name: nocleg.name, addr: nocleg.addr, loc: nocleg.loc });
      }
    });
  });

  // Przyciski „Kopiuj kod"
  document.querySelectorAll(".btn-kopiuj-conf").forEach(btn => {
    btn.addEventListener("click", () => {
      const conf = btn.dataset.conf;
      linkiKopiuj(conf, "Kod rezerwacji");
    });
  });

  // Przyciski „Pokaż dzień" (wykryte szkice)
  document.querySelectorAll(".btn-pokaz-dzien").forEach(btn => {
    btn.addEventListener("click", () => {
      const day = btn.dataset.day;
      const dayIndex = APP.currentPlan.dni.findIndex(d => d.date === day);
      if (dayIndex >= 0) {
        APP.currentDayIndex = dayIndex;
        appSwitchTab("dzis");
      }
    });
  });
}
