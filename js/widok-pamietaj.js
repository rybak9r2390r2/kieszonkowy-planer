// widok-pamietaj.js — zakładka „Pamiętaj" (Do dopięcia, Listy, Bilety, Noclegi, Rezerwacje)
"use strict";

// Renderuj zakładkę „Pamiętaj"
function pamietajRender() {
  if (!APP.currentPlan) {
    document.getElementById("tab-pamietaj").innerHTML = "<div class='container'><p>Brak planu</p></div>";
    return;
  }

  const html = `
    <div class="container">
      ${pamietajSekcjaDoPiecia()}
      ${pamietajSekcjaListy()}
      ${pamietajSekcjaBilety()}
      ${pamietajSekcjaNoclegi()}
      ${pamietajSekcjaRezerwacje()}
    </div>
  `;

  document.getElementById("tab-pamietaj").innerHTML = html;
  pamietajNasluchy();
}

// Sekcja „Do dopięcia" (pamietaj)
function pamietajSekcjaDoPiecia() {
  if (!APP.currentPlan.pamietaj || APP.currentPlan.pamietaj.length === 0) {
    return "";
  }

  // Sortuj: odhaczone na dół, pilne na górze
  const sorted = [...APP.currentPlan.pamietaj].sort((a, b) => {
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

// Sekcja „Listy kontrolne" (listy)
function pamietajSekcjaListy() {
  if (!APP.currentPlan.listy || APP.currentPlan.listy.length === 0) {
    return "";
  }

  const html = APP.currentPlan.listy.map(lista => {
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

    return `
      <div class="lista-kontrolna">
        <h3 class="lista-title">${lista.title}</h3>
        ${itemsHtml}
      </div>
    `;
  }).join("");

  return `
    <div class="pam-sekcja">
      <h2 class="pam-sekcja-title">Listy kontrolne</h2>
      ${html}
    </div>
  `;
}

// Sekcja „Bilety okresowe" (bilety)
function pamietajSekcjaBilety() {
  if (!APP.currentPlan.bilety || APP.currentPlan.bilety.length === 0) {
    return "";
  }

  const html = APP.currentPlan.bilety.map(bilet => {
    const start = bilet.start ? new Date(bilet.start + "T12:00:00") : null;
    const wazn = bilet.wazn ? new Date(bilet.wazn + "T12:00:00") : null;
    const wymStatus = bilet.wym ? "⚠️ Wymień voucher przed użyciem" : "";
    const startTxt = start ? start.toLocaleDateString("pl-PL", { day: "numeric", month: "long" }) : "bez dnia startu";

    return `
      <div class="bilet-item">
        <div class="bilet-header">
          <div class="bilet-name">🎫 ${bilet.name}</div>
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
    <div class="pam-sekcja">
      <h2 class="pam-sekcja-title">Bilety okresowe</h2>
      ${html}
    </div>
  `;
}

// Sekcja „Noclegi" (noclegi)
function pamietajSekcjaNoclegi() {
  if (!APP.currentPlan.noclegi || APP.currentPlan.noclegi.length === 0) {
    return "";
  }

  const html = APP.currentPlan.noclegi.map((nocleg, idx) => {
    const cin = new Date(nocleg.cin + "T12:00:00");
    const cout = new Date(nocleg.cout + "T12:00:00");
    const cinTxt = nocleg.cinFrom && nocleg.cinTo ? `${nocleg.cinFrom}–${nocleg.cinTo}` : nocleg.cinFrom || "15:00";
    const coutTxt = nocleg.coutTime || "11:00";
    const bfTxt = nocleg.bf === "tak" && nocleg.bfFrom && nocleg.bfTo ? `🍳 Śniadanie: ${nocleg.bfFrom}–${nocleg.bfTo}` : nocleg.bf === "nie" ? "Bez śniadania" : "";
    const cxlTxt = nocleg.cxl ? `⚠️ Bezpłatne anulowanie do ${new Date(nocleg.cxl.d + "T12:00:00").toLocaleDateString("pl-PL", { day: "numeric", month: "long" })} ${nocleg.cxl.t}` : "";

    const hasLoc = nocleg.loc && (nocleg.loc.n || nocleg.loc.a);
    const hasAddr = nocleg.addr;

    return `
      <div class="nocleg-item">
        <div class="nocleg-header">
          <div class="nocleg-name">🏨 ${nocleg.name}</div>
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
          ${nocleg.ll ? `<button class="btn-action btn-prowadz-nocleg" data-ll="${nocleg.ll.join(",")}" data-name="${nocleg.name}">🗺️ Prowadź</button>` : ""}
          ${hasLoc || hasAddr ? `<button class="btn-action btn-pokaz-nocleg" data-idx="${idx}">🪧 Pokaż</button>` : ""}
        </div>
      </div>
    `;
  }).join("");

  return `
    <div class="pam-sekcja">
      <h2 class="pam-sekcja-title">Noclegi</h2>
      ${html}
    </div>
  `;
}

// Sekcja „Rezerwacje" (rezerwacje)
function pamietajSekcjaRezerwacje() {
  if (!APP.currentPlan.rezerwacje || APP.currentPlan.rezerwacje.length === 0) {
    return "";
  }

  const html = APP.currentPlan.rezerwacje.map(rez => {
    const date = rez.date ? new Date(rez.date + "T12:00:00") : null;
    const icon = rez.type === "flight" ? "✈️" : rez.type === "train" ? "🚂" : "🚢";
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
        ${rez.conf ? `<button class="btn-action btn-kopiuj-conf" data-conf="${rez.conf}">📋 Kopiuj rezerwację: ${rez.conf}</button>` : ""}
      </div>
    `;
  }).join("");

  return `
    <div class="pam-sekcja">
      <h2 class="pam-sekcja-title">Rezerwacje</h2>
      ${html}
    </div>
  `;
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

  // Przyciski „Kopiuj rezerwację"
  document.querySelectorAll(".btn-kopiuj-conf").forEach(btn => {
    btn.addEventListener("click", () => {
      const conf = btn.dataset.conf;
      linkiKopiuj(conf, "Numer rezerwacji");
    });
  });
}
