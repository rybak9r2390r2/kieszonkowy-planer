// app.js — główna aplikacja (nawigacja, import JSON, ustawienia, motyw)
"use strict";

// Stan aplikacji
const APP = {
  currentPlan: null,
  currentTab: "dzis",
  currentDayIndex: 0,
  doneIds: new Set(),
  theme: "light",
  navMode: "geo" // "geo" lub "gmaps"
};

// Init przy starcie
async function appInit() {
  await dbOpen();

  // Załaduj ustawienia
  const savedTheme = await dbGetSetting("theme");
  if (savedTheme) {
    APP.theme = savedTheme;
  } else {
    // Domyślny motyw jasny (mobilny Wanderlog)
    APP.theme = "light";
  }
  document.body.classList.toggle("dark", APP.theme === "dark");

  const savedNavMode = await dbGetSetting("navMode");
  if (savedNavMode) APP.navMode = savedNavMode;

  // Załaduj ostatni plan
  const lastTripId = await dbGetSetting("lastTripId");
  if (lastTripId) {
    const plan = await dbGetPlan(lastTripId);
    if (plan) {
      await appLoadPlan(plan);
    } else {
      appShowNoData();
    }
  } else {
    appShowNoData();
  }

  // Nawigacja zakładek
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.tab;
      appSwitchTab(tab);
    });
  });

  // Przycisk ustawień
  document.getElementById("btn-settings").addEventListener("click", () => {
    appShowSettings();
  });

  // Nasłuchy modala ustawień (raz, żeby się nie dublowały)
  document.getElementById("btn-close-settings").addEventListener("click", () => {
    document.getElementById("modal-settings").classList.add("hidden");
  });

  document.getElementById("btn-save-settings").addEventListener("click", async () => {
    APP.theme = document.getElementById("setting-theme").value;
    APP.navMode = document.getElementById("setting-navmode").value;

    await dbSaveSetting("theme", APP.theme);
    await dbSaveSetting("navMode", APP.navMode);

    document.body.classList.toggle("dark", APP.theme === "dark");

    document.getElementById("modal-settings").classList.add("hidden");
  });

  document.getElementById("btn-import-json").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      const text = await file.text();
      const plan = JSON.parse(text);

      if (plan.format !== "planer2-telefon" || !plan.tripId) {
        alert("Nieprawidłowy format pliku JSON");
        e.target.value = "";
        return;
      }

      // Zachowaj stare doneIds przy ponownym imporcie
      const oldDoneIds = await dbGetDoneIds(plan.tripId);

      await dbSavePlan(plan);
      await appLoadPlan(plan);

      // Przywróć doneIds (lub inicjalizuj początkowe item.done dla nowego tripId)
      if (oldDoneIds.size > 0) {
        APP.doneIds = oldDoneIds;
      } else {
        // Pierwszy import tego tripId — dopisz początkowe item.done === true
        if (plan.listy) {
          for (const lista of plan.listy) {
            for (const item of lista.items) {
              if (item.done === true) {
                APP.doneIds.add(item.id);
              }
            }
          }
        }
      }
      await dbSaveDoneIds(plan.tripId, APP.doneIds);

      document.getElementById("modal-settings").classList.add("hidden");
      appSwitchTab("dzis");
      e.target.value = "";
    } catch (err) {
      alert("Błąd wczytywania pliku: " + err.message);
      e.target.value = "";
    }
  });
}

// Załaduj plan
async function appLoadPlan(plan) {
  APP.currentPlan = plan;
  APP.doneIds = await dbGetDoneIds(plan.tripId);

  // Zapisz jako ostatni
  await dbSaveSetting("lastTripId", plan.tripId);

  // Wybierz dzień startowy
  appSelectInitialDay();

  // Wpisz tytuł planu w górny pasek
  document.querySelector(".top-bar-title").textContent = plan.title;

  // Odkryj aktywną zakładkę
  document.querySelectorAll(".tab-content").forEach(content => {
    content.classList.toggle("hidden", content.dataset.tab !== APP.currentTab);
  });

  // Odśwież widok
  appRefreshView();
}

// Wybierz dzień startowy (dziś / pierwszy / ostatni)
function appSelectInitialDay() {
  if (!APP.currentPlan || !APP.currentPlan.dni || APP.currentPlan.dni.length === 0) {
    APP.currentDayIndex = 0;
    return;
  }

  // Data lokalna YYYY-MM-DD
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const today = `${year}-${month}-${day}`;

  const days = APP.currentPlan.dni;

  // Szukaj dzisiejszego dnia
  const todayIndex = days.findIndex(d => d.date === today);
  if (todayIndex >= 0) {
    APP.currentDayIndex = todayIndex;
    return;
  }

  // Przed wyjazdem → pierwszy dzień
  if (today < days[0].date) {
    APP.currentDayIndex = 0;
    return;
  }

  // Po wyjeździe → ostatni dzień
  if (today > days[days.length - 1].date) {
    APP.currentDayIndex = days.length - 1;
    return;
  }

  // W środku (gap) → najbliższy późniejszy
  for (let i = 0; i < days.length; i++) {
    if (days[i].date > today) {
      APP.currentDayIndex = i;
      return;
    }
  }

  APP.currentDayIndex = 0;
}

// Przełącz zakładkę
function appSwitchTab(tab) {
  APP.currentTab = tab;

  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.tab === tab);
  });

  document.querySelectorAll(".tab-content").forEach(content => {
    content.classList.toggle("hidden", content.dataset.tab !== tab);
  });

  appRefreshView();
}

// Odśwież widok bieżącej zakładki
function appRefreshView() {
  if (!APP.currentPlan) {
    appShowNoData();
    return;
  }

  document.getElementById("screen-no-data").classList.add("hidden");

  if (APP.currentTab === "dzis") {
    // Zakładka "Dziś" — Etap 2
    dzisRender();
  } else if (APP.currentTab === "rezerwacje") {
    // Zakładka "Rezerwacje" — kp-v6
    rezerwacjeRender();
  } else if (APP.currentTab === "trasy") {
    // Zakładka "Trasy" — Etap 4
    trasyRender();
  } else if (APP.currentTab === "pamietaj") {
    // Zakładka "Listy" (dawne "Pamiętaj") — Etap 3
    pamietajRender();
  }
}

// Pokaż ekran "Brak danych"
function appShowNoData() {
  document.getElementById("screen-no-data").classList.remove("hidden");
  document.querySelectorAll(".tab-content").forEach(c => c.classList.add("hidden"));
}

// Pokaż okno ustawień
function appShowSettings() {
  const modal = document.getElementById("modal-settings");
  modal.classList.remove("hidden");

  // Wypełnij ustawienia
  document.getElementById("setting-theme").value = APP.theme;
  document.getElementById("setting-navmode").value = APP.navMode;

  // Lista planów
  appRefreshPlansList();
}

// Odśwież listę planów w ustawieniach
async function appRefreshPlansList() {
  const plans = await dbGetAllPlans();
  const list = document.getElementById("plans-list");
  list.innerHTML = "";

  if (plans.length === 0) {
    list.innerHTML = "<div class='no-plans'>Brak wgranych planów</div>";
    return;
  }

  for (const plan of plans) {
    const div = document.createElement("div");
    div.className = "plan-item";

    const active = APP.currentPlan && APP.currentPlan.tripId === plan.tripId;
    if (active) div.classList.add("active");

    div.innerHTML = `
      <div class="plan-info">
        <div class="plan-title">${plan.title}</div>
        <div class="plan-meta">Eksport: ${new Date(plan.exportedAt).toLocaleDateString("pl-PL")}</div>
      </div>
      <button class="btn-delete-plan" data-tripid="${plan.tripId}">Usuń</button>
    `;

    div.addEventListener("click", async (e) => {
      if (e.target.classList.contains("btn-delete-plan")) {
        if (confirm(`Usunąć plan "${plan.title}"?`)) {
          await dbDeletePlan(plan.tripId);
          appRefreshPlansList();

          if (APP.currentPlan && APP.currentPlan.tripId === plan.tripId) {
            APP.currentPlan = null;
            appShowNoData();
          }
        }
      } else {
        await appLoadPlan(plan);
        document.getElementById("modal-settings").classList.add("hidden");
        appSwitchTab("dzis");
      }
    });

    list.appendChild(div);
  }
}

// Start
document.addEventListener("DOMContentLoaded", () => {
  appInit();

  // Zarejestruj Service Worker (PWA Offline)
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
});
