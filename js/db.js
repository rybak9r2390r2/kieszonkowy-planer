// db.js — IndexedDB (plany + tabela doneIds)
"use strict";

const DB_NAME = "KieszonkowyPlanerDB";
const DB_VERSION = 1;

let db = null;

// Otwórz bazę
async function dbOpen() {
  if (db) return db;

  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      db = req.result;
      resolve(db);
    };

    req.onupgradeneeded = (e) => {
      const database = e.target.result;

      // Store "plans" — klucz tripId
      if (!database.objectStoreNames.contains("plans")) {
        const plansStore = database.createObjectStore("plans", { keyPath: "tripId" });
        plansStore.createIndex("title", "title", { unique: false });
      }

      // Store "doneIds" — klucz tripId, wartość { tripId, ids: Set() }
      if (!database.objectStoreNames.contains("doneIds")) {
        database.createObjectStore("doneIds", { keyPath: "tripId" });
      }

      // Store "settings" — klucz name
      if (!database.objectStoreNames.contains("settings")) {
        database.createObjectStore("settings", { keyPath: "name" });
      }
    };
  });
}

// Zapisz plan (nowy lub nadpisz)
async function dbSavePlan(plan) {
  const database = await dbOpen();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(["plans"], "readwrite");
    const store = tx.objectStore("plans");
    const req = store.put(plan);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Odczytaj plan po tripId
async function dbGetPlan(tripId) {
  const database = await dbOpen();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(["plans"], "readonly");
    const store = tx.objectStore("plans");
    const req = store.get(tripId);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

// Lista wszystkich planów
async function dbGetAllPlans() {
  const database = await dbOpen();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(["plans"], "readonly");
    const store = tx.objectStore("plans");
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

// Usuń plan
async function dbDeletePlan(tripId) {
  const database = await dbOpen();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(["plans", "doneIds"], "readwrite");
    tx.objectStore("plans").delete(tripId);
    tx.objectStore("doneIds").delete(tripId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Odczytaj doneIds dla tripId
async function dbGetDoneIds(tripId) {
  const database = await dbOpen();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(["doneIds"], "readonly");
    const store = tx.objectStore("doneIds");
    const req = store.get(tripId);
    req.onsuccess = () => {
      const result = req.result;
      resolve(result ? new Set(result.ids) : new Set());
    };
    req.onerror = () => reject(req.error);
  });
}

// Zapisz doneIds dla tripId
async function dbSaveDoneIds(tripId, doneSet) {
  const database = await dbOpen();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(["doneIds"], "readwrite");
    const store = tx.objectStore("doneIds");
    const req = store.put({ tripId, ids: Array.from(doneSet) });
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// Odczytaj ustawienie
async function dbGetSetting(name) {
  const database = await dbOpen();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(["settings"], "readonly");
    const store = tx.objectStore("settings");
    const req = store.get(name);
    req.onsuccess = () => resolve(req.result ? req.result.value : null);
    req.onerror = () => reject(req.error);
  });
}

// Zapisz ustawienie
async function dbSaveSetting(name, value) {
  const database = await dbOpen();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(["settings"], "readwrite");
    const store = tx.objectStore("settings");
    const req = store.put({ name, value });
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}
