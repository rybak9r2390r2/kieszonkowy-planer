// linki.js — linki geo: / Google Maps + kopiowanie do schowka + toast
"use strict";

// Generuj link nawigacji (geo: lub Google Maps wg ustawień)
function linkiProwadz(ll, name) {
  if (!ll || ll.length !== 2) return null;

  const [lat, lng] = ll;

  if (APP.navMode === "geo") {
    // Android geo: link
    return `geo:${lat},${lng}?q=${lat},${lng}(${encodeURIComponent(name || "")})`;
  } else {
    // Google Maps URL
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
}

// Skopiuj do schowka + pokaż toast
async function linkiKopiuj(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    linkiToast(`Skopiowano: ${label || text}`);
  } catch (err) {
    linkiToast("Nie udało się skopiować");
  }
}

// Pokaż toast (krótka wiadomość na dole ekranu)
function linkiToast(message) {
  const existing = document.getElementById("toast-message");
  if (existing) existing.remove();

  const toast = document.createElement("div");
  toast.id = "toast-message";
  toast.className = "toast";
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.classList.add("show");
  }, 10);

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 300);
  }, 2000);
}
