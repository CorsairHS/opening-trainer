// Lichess OAuth2 PKCE login, entirely client-side (Lichess needs no app registration).
import { useSyncExternalStore } from 'react';

const LICHESS = 'https://lichess.org';
const CLIENT_ID = 'opening-trainer-pwa';
const TOKEN_KEY = 'ot-lichess-token';
const USER_KEY = 'ot-lichess-user';

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const redirectUri = () => `${location.origin}/`;

function b64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export const getToken = () => read(TOKEN_KEY);

export function useAuth() {
  const token = useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, getToken);
  return { token, user: token ? read(USER_KEY) : null };
}

export async function setToken(token: string | null) {
  try {
    if (!token) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      return;
    }
    localStorage.setItem(TOKEN_KEY, token);
    const res = await fetch(`${LICHESS}/api/account`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) localStorage.setItem(USER_KEY, (await res.json()).username);
  } catch {
    /* username is cosmetic */
  } finally {
    emit();
  }
}

export async function login() {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64url(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))),
  );
  const state = b64url(crypto.getRandomValues(new Uint8Array(16)));
  sessionStorage.setItem('ot-pkce', JSON.stringify({ verifier, state }));
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    redirect_uri: redirectUri(),
    code_challenge_method: 'S256',
    code_challenge: challenge,
    state,
  });
  location.href = `${LICHESS}/oauth?${params}`;
}

/** Call on startup: finishes the OAuth flow if Lichess redirected back with a code. Returns an error message or null. */
export async function handleRedirect(): Promise<string | null> {
  const url = new URL(location.href);
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');
  if (!code && !error) return null;
  history.replaceState(null, '', url.pathname);
  if (error) return `Logowanie anulowane (${error}).`;
  const saved = JSON.parse(sessionStorage.getItem('ot-pkce') ?? 'null');
  sessionStorage.removeItem('ot-pkce');
  if (!saved || saved.state !== url.searchParams.get('state')) return 'Błąd logowania: niezgodny stan.';
  try {
    const res = await fetch(`${LICHESS}/api/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: code!,
        code_verifier: saved.verifier,
        redirect_uri: redirectUri(),
        client_id: CLIENT_ID,
      }),
    });
    if (!res.ok) return `Błąd logowania (${res.status}).`;
    await setToken((await res.json()).access_token);
    return null;
  } catch (e) {
    return `Błąd logowania: ${(e as Error).message}`;
  }
}
