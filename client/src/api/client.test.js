import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiClientError,
  apiRequest,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from './client';

let tokenSequence = 0;

function makeToken(expiration = Math.floor(Date.now() / 1000) + 3600) {
  const payload = btoa(JSON.stringify({ exp: expiration, jti: ++tokenSequence }));
  return `header.${payload}.signature`;
}

function deferred() {
  let resolve;
  const promise = new Promise((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function installLocalStorage() {
  const values = new Map();
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
      clear: () => values.clear(),
    },
  });
}

describe('apiRequest session and response handling', () => {
  beforeEach(() => {
    installLocalStorage();
    window.localStorage.clear();
    setUnauthorizedHandler(null);
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('does not let a stale 401 clear a newer token', async () => {
    const request = deferred();
    const unauthorized = vi.fn();
    setStoredToken(makeToken());
    setUnauthorizedHandler(unauthorized);
    fetch.mockReturnValue(request.promise);

    const pending = apiRequest('/private');
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    const newerToken = makeToken();
    setStoredToken(newerToken);

    request.resolve(
      new Response(JSON.stringify({ message: 'Expired' }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      })
    );

    await expect(pending).rejects.toMatchObject({ status: 401 });
    expect(getStoredToken()).toBe(newerToken);
    expect(unauthorized).not.toHaveBeenCalled();
  });

  it('invalidates once when concurrent requests return 401', async () => {
    const first = deferred();
    const second = deferred();
    const unauthorized = vi.fn();
    setStoredToken(makeToken());
    setUnauthorizedHandler(unauthorized);
    fetch.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    const requests = [apiRequest('/private/a'), apiRequest('/private/b')];
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    const response = () =>
      new Response(JSON.stringify({ message: 'Expired' }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      });
    first.resolve(response());
    second.resolve(response());

    await Promise.allSettled(requests);
    expect(getStoredToken()).toBeNull();
    expect(unauthorized).toHaveBeenCalledOnce();
  });

  it('reports browser storage write failures as structured errors', () => {
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage disabled', 'SecurityError');
    });

    expect(() => setStoredToken(makeToken())).toThrow(ApiClientError);
  });

  it('rejects malformed JSON success responses', async () => {
    fetch.mockResolvedValue(
      new Response('{not json', {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );

    await expect(apiRequest('/public', { auth: false })).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 502,
      message: 'The server returned an invalid JSON response.',
    });
  });

  it('does not convert an abort while parsing JSON into a malformed-response error', async () => {
    const externalController = new AbortController();
    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => {
        externalController.abort();
        throw new DOMException('Aborted', 'AbortError');
      },
    });

    await expect(
      apiRequest('/public', { auth: false, signal: externalController.signal })
    ).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('still calls unauthorized handler once and throws 401 when storage removal fails', async () => {
    const first = deferred();
    const second = deferred();
    const unauthorized = vi.fn();
    setStoredToken(makeToken());
    setUnauthorizedHandler(unauthorized);
    vi.spyOn(window.localStorage, 'removeItem').mockImplementation(() => {
      throw new DOMException('Storage locked', 'SecurityError');
    });
    fetch.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    const reqA = apiRequest('/private/a');
    const reqB = apiRequest('/private/b');
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));

    const make401 = () =>
      new Response(JSON.stringify({ message: 'Expired' }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      });
    first.resolve(make401());
    second.resolve(make401());

    await expect(reqA).rejects.toMatchObject({ name: 'ApiClientError', status: 401 });
    await expect(reqB).rejects.toMatchObject({ name: 'ApiClientError', status: 401 });
    expect(unauthorized).toHaveBeenCalledOnce();
    expect(unauthorized.mock.calls[0][0]).toContain('Browser storage could not be cleared');
  });

  it('throws 401 and notifies unauthorized handler on proactive expiry even if storage removal fails', async () => {
    const unauthorized = vi.fn();
    setStoredToken(makeToken(Math.floor(Date.now() / 1000) - 60));
    setUnauthorizedHandler(unauthorized);
    vi.spyOn(window.localStorage, 'removeItem').mockImplementation(() => {
      throw new DOMException('Storage locked', 'SecurityError');
    });

    await expect(apiRequest('/private')).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 401,
    });
    expect(fetch).not.toHaveBeenCalled();
    expect(unauthorized).toHaveBeenCalledOnce();
    expect(unauthorized.mock.calls[0][0]).toContain('Browser storage could not be cleared');
  });

  it('aborts without invalidating session when signal is already aborted', async () => {
    const unauthorized = vi.fn();
    const expiredToken = makeToken(Math.floor(Date.now() / 1000) - 60);
    setStoredToken(expiredToken);
    setUnauthorizedHandler(unauthorized);
    const controller = new AbortController();
    controller.abort();

    await expect(apiRequest('/private', { signal: controller.signal })).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(fetch).not.toHaveBeenCalled();
    expect(getStoredToken()).toBe(expiredToken);
    expect(unauthorized).not.toHaveBeenCalled();
  });

  it('rejects non-JSON 200 responses with 502 and allows 204 responses to return null', async () => {
    fetch.mockResolvedValueOnce(
      new Response('<html>fallback</html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })
    );

    await expect(apiRequest('/public', { auth: false })).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 502,
      message: 'The server returned an unexpected non-JSON response.',
    });

    fetch.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(apiRequest('/public', { auth: false })).resolves.toBeNull();
  });
});
