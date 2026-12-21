// ═══════════════════════════════════════════════════════════════
//  Centralized API Client — client/src/api/client.js
//
//  Handles:
//  - Environment-based API base URL (VITE_API_URL)
//  - Minimal JWT storage (token string only; no user PII stored)
//  - JSON and FormData requests (auto-boundary for multipart uploads)
//  - Proactive client-side token expiry check + 401 session handler
//  - Request timeouts, network failures, and structured ApiClientError
// ═══════════════════════════════════════════════════════════════

import { API_BASE_URL, isJwtExpired } from '../utils/format';

const TOKEN_STORAGE_KEY = 'ecoquest_token';
const DEFAULT_TIMEOUT_MS = 15_000;

let onUnauthorizedCallback = null;
let lastInvalidatedToken = null;

export class ApiClientError extends Error {
  constructor(message, { status = 0, errors = [], data = null } = {}) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.errors = errors;
    this.data = data;
  }
}

export function getStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      lastInvalidatedToken = null;
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    throw new ApiClientError(
      `Unable to ${token ? 'save' : 'clear'} your session in browser storage. Check your browser settings and try again.`,
      { status: 0 }
    );
  }
}

export function clearStoredToken() {
  setStoredToken(null);
}

export function setUnauthorizedHandler(handler) {
  onUnauthorizedCallback = typeof handler === 'function' ? handler : null;
}

function invalidateSession(token, message) {
  if (!token || getStoredToken() !== token || lastInvalidatedToken === token) return false;

  lastInvalidatedToken = token;
  let notice = message;
  try {
    clearStoredToken();
  } catch {
    notice = `${message} Browser storage could not be cleared automatically — please clear site data if this persists.`;
  }

  if (onUnauthorizedCallback) {
    onUnauthorizedCallback(notice);
  }
  return true;
}

function buildUrl(path, query) {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${API_BASE_URL}${cleanPath}`);

  if (query && typeof query === 'object') {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

export async function apiRequest(
  path,
  {
    method = 'GET',
    body = undefined,
    query = undefined,
    auth = true,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal = undefined,
  } = {}
) {
  if (signal?.aborted) {
    throw new DOMException('The operation was aborted.', 'AbortError');
  }

  const headers = new Headers();
  const token = auth ? getStoredToken() : null;

  if (auth && token) {
    if (isJwtExpired(token)) {
      invalidateSession(token, 'Your session has expired. Please sign in again.');
      throw new ApiClientError('Your session has expired. Please sign in again.', {
        status: 401,
      });
    }
    headers.set('Authorization', `Bearer ${token}`);
  }

  let payload;
  if (body instanceof FormData) {
    // Do NOT manually set Content-Type for FormData — browser adds multipart boundary.
    payload = body;
  } else if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
    payload = JSON.stringify(body);
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: payload,
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson =
      contentType.includes('application/json') || /\+json(?:\s*;|$)/i.test(contentType);
    const isNoContent = response.status === 204 || response.status === 205;
    let data = null;
    if (isJson) {
      try {
        data = await response.json();
      } catch (err) {
        if (err?.name === 'AbortError') throw err;
        if (!(err instanceof SyntaxError)) throw err;
        if (response.ok) {
          throw new ApiClientError('The server returned an invalid JSON response.', {
            status: 502,
          });
        }
      }
    } else if (response.ok && !isNoContent) {
      throw new ApiClientError('The server returned an unexpected non-JSON response.', {
        status: 502,
      });
    }

    if (!response.ok) {
      const message =
        data?.message || `Request failed with status ${response.status}`;

      if (response.status === 401 && auth && token) {
        invalidateSession(token, 'Your session is no longer valid. Please sign in again.');
      }

      throw new ApiClientError(message, {
        status: response.status,
        errors: Array.isArray(data?.errors) ? data.errors : [],
        data,
      });
    }

    return data;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }

    if (err?.name === 'AbortError') {
      if (signal?.aborted) {
        throw err;
      }
      throw new ApiClientError('Request timed out. Please check your connection and try again.', {
        status: 408,
      });
    }

    throw new ApiClientError(
      'Unable to reach the EcoQuest server. Ensure the backend is running.',
      { status: 0 }
    );
  } finally {
    window.clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener('abort', onExternalAbort);
    }
  }
}
