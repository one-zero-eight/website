import type { Persona } from "../personas.ts";
import type { Variant } from "../variants.ts";

/** Every page sees the same moment: a weekday in the middle of the fall semester. */
export const FIXED_TIME = new Date("2026-10-14T10:30:00+03:00");
export const TIMEZONE = "Europe/Moscow";

const DAY = 24 * 60 * 60 * 1000;

function base64Url(value: object) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

/**
 * The app only reads `exp` from the token. It expires a week after the frozen
 * time: far enough to stay valid, close enough for `setTimeout` (≤ 24.8 days).
 */
export function fakeJwt(subject: string) {
  const exp = Math.floor((FIXED_TIME.getTime() + 7 * DAY) / 1000);
  return `${base64Url({ alg: "none", typ: "JWT" })}.${base64Url({ sub: subject, exp })}.visual`;
}

/** localStorage the app finds on start, as it stores the values itself (JSON). */
export function initialStorage(
  persona: Persona,
  variant: Variant,
  user: unknown,
): Record<string, string> {
  const storage: Record<string, string> = {
    "theme-v2": JSON.stringify(variant.theme),
    locale: JSON.stringify(variant.locale),
    snow: "false",
    // A recent sign-in attempt disables the hidden auto sign-in iframe.
    lastLogin: String(FIXED_TIME.getTime()),
  };
  if (persona.account) {
    storage.accessToken = JSON.stringify(fakeJwt(persona.account.email));
    storage.accessTokenSport = JSON.stringify(fakeJwt(persona.account.email));
    storage.user = JSON.stringify(user);
  }
  return storage;
}

/** Runs in the page before any app code. */
export function pageInitScript({
  storage,
  css,
}: {
  storage: Record<string, string>;
  css: string;
}) {
  if (window.top === window && !sessionStorage.getItem("visual-initialized")) {
    sessionStorage.setItem("visual-initialized", "1");
    for (const [key, value] of Object.entries(storage)) {
      localStorage.setItem(key, value);
    }
  }

  // Deterministic Math.random (mulberry32)
  let seed = 0x5eed;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const injectStyle = () => {
    const style = document.createElement("style");
    style.dataset.visual = "";
    style.textContent = css;
    document.head.append(style);
  };
  if (document.head) injectStyle();
  else document.addEventListener("DOMContentLoaded", injectStyle);
}

/** Removes motion and other sources of pixel noise. */
export const stabilizeCss = `
*, *::before, *::after {
  transition: none !important;
  animation-delay: 0s !important;
  animation-duration: 0s !important;
  animation-iteration-count: 1 !important;
  caret-color: transparent !important;
  scroll-behavior: auto !important;
}
* { scrollbar-width: none !important; }
::-webkit-scrollbar { display: none !important; }
`;
