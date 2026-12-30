import { inject, track } from "@vercel/analytics";

/* Same choice as the main site. Nothing is loaded or sent before the user allows it. */
const CONSENT_KEY = "workout-consent-v1";
const EVENTS = new Set(["Treino iniciado", "Treino concluído", "Treino encerrado antes", "Ficha salva", "Ordem alterada"]);
let injected = false;

function readConsent() {
  try {
    const value = JSON.parse(localStorage.getItem(CONSENT_KEY));
    return value && typeof value.analytics === "boolean" ? value : null;
  } catch {
    return null;
  }
}

const allowed = () => readConsent()?.analytics === true;

function enable() {
  if (injected || !allowed()) return;
  injected = true;
  inject({
    beforeSend(event) {
      if (!allowed()) return null;
      const url = new URL(event.url);
      return { ...event, url: url.origin + url.pathname };
    }
  });
}

/* Only fixed event names and the entry method leave the device: never workout content. */
window.WorkoutAnalytics = Object.freeze({
  track(name, method) {
    if (!allowed() || !EVENTS.has(name)) return;
    enable();
    track(name, method === "importar" || method === "manual" ? { metodo: method } : undefined);
  }
});

const banner = document.getElementById("analytics-consent");
const toggle = document.getElementById("analytics-enabled");

function refresh() {
  if (banner) banner.hidden = readConsent() !== null;
  if (toggle) toggle.checked = allowed();
}

function choose(analytics) {
  try {
    const ads = readConsent()?.ads === true;
    localStorage.setItem(CONSENT_KEY, JSON.stringify({ necessary: true, analytics, ads, updatedAt: new Date().toISOString() }));
  } catch {}
  refresh();
  if (banner) banner.hidden = true;
  enable();
}

document.getElementById("analytics-allow")?.addEventListener("click", () => choose(true));
document.getElementById("analytics-reject")?.addEventListener("click", () => choose(false));
toggle?.addEventListener("change", () => choose(toggle.checked));
window.addEventListener("storage", (event) => { if (event.key === CONSENT_KEY) { refresh(); enable(); } });

refresh();
enable();
