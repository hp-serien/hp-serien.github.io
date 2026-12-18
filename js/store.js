// Lagring: krypterad fil i repot, lokalt utkast i webbläsaren, publicering via GitHubs API.

const REPO = "hp-serien/hp-serien.github.io";
const FILE = "data/profiles.enc.json";
const API = `https://api.github.com/repos/${REPO}/contents/${FILE}`;
const DRAFT = "studiekollen.draft";
const PASS = "studiekollen.password";
const TOKEN = "studiekollen.token";
const ITERATIONS = 600_000;

const enc = new TextEncoder();
const b64 = (buf) => {
  let s = "";
  for (const byte of new Uint8Array(buf)) s += String.fromCharCode(byte);
  return btoa(s);
};
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function keyFrom(password, salt, iterations) {
  const raw = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, raw,
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function encrypt(data, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFrom(password, salt, ITERATIONS);
  const body = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(data)));
  return { v: 1, iterations: ITERATIONS, salt: b64(salt), iv: b64(iv), data: b64(body) };
}

export async function decrypt(file, password) {
  const key = await keyFrom(password, unb64(file.salt), file.iterations);
  const body = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(file.iv) }, key, unb64(file.data));
  return JSON.parse(new TextDecoder().decode(body));
}

/** Krypterad fil, eller null om inget har publicerats än. */
export async function fetchPublished() {
  const r = await fetch(FILE, { cache: "no-store" });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Could not load the profiles (${r.status}).`);
  return r.json();
}

export const loadDraft = () => {
  try { return JSON.parse(localStorage.getItem(DRAFT)); } catch { return null; }
};
export const saveDraft = (d) => localStorage.setItem(DRAFT, JSON.stringify(d));
export const clearDraft = () => localStorage.removeItem(DRAFT);

export const savedPassword = () => localStorage.getItem(PASS) ?? "";
export const rememberPassword = (p) => localStorage.setItem(PASS, p);
export const savedToken = () => localStorage.getItem(TOKEN) ?? "";
export function rememberToken(token, keep) {
  if (keep) localStorage.setItem(TOKEN, token);
  else localStorage.removeItem(TOKEN);
}

/** Kastar ett fel om nyckeln inte hör till ett konto med skrivrätt till repot. */
export async function checkToken(token) {
  const r = await fetch(`https://api.github.com/repos/${REPO}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" }, cache: "no-store",
  });
  if (r.status === 401) throw new Error("GitHub did not accept the token. It may be mistyped or expired.");
  if (!r.ok) throw new Error(`GitHub answered ${r.status}.`);
  if (!(await r.json()).permissions?.push) throw new Error("The token belongs to an account that may not change the site.");
}

/**
 * Publicerar profilerna. Stannar om en annan version har publicerats sedan
 * utkastet skapades, om inte force är satt.
 */
export async function publish({ profiles, base, password, currentPassword, token, force }) {
  const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" };
  const r = await fetch(API, { headers, cache: "no-store" });
  let sha;
  if (r.ok) {
    const remote = await r.json();
    sha = remote.sha;
    let existing;
    try {
      existing = await decrypt(JSON.parse(atob(remote.content.replace(/\s/g, ""))), currentPassword);
    } catch {
      throw new Error("The published profiles cannot be unlocked with your current password. Reload the page and unlock first.");
    }
    if (!force && existing.updatedAt !== base) {
      throw Object.assign(new Error("There is a newer published version than the one you started from."), { conflict: true });
    }
  } else if (r.status === 401) {
    throw new Error("GitHub did not accept the token. It may be mistyped or expired.");
  } else if (r.status !== 404) {
    throw new Error(`GitHub answered ${r.status}.`);
  }
  const state = { updatedAt: new Date().toISOString(), profiles };
  const content = btoa(JSON.stringify(await encrypt(state, password)));
  const put = await fetch(API, {
    method: "PUT", headers, body: JSON.stringify({ message: "Uppdatera profiler", content, sha }),
  });
  if (put.status === 409) throw new Error("Someone published at the same time. Try again.");
  if (put.status === 403 || put.status === 404) throw new Error("The token has no write access to the repository. It needs Contents: Read and write.");
  if (!put.ok) throw new Error(`GitHub answered ${put.status}.`);
  return state;
}
