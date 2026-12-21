import { StrictMode, act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loginUser, registerStudent } from '../api/authApi';
import { ApiClientError, getStoredToken, setStoredToken } from '../api/client';
import { getCurrentUser } from '../api/userApi';
import { AuthProvider, useAuth } from './AuthContext';

vi.mock('../api/authApi', () => ({
  loginUser: vi.fn(),
  registerStudent: vi.fn(),
}));

vi.mock('../api/userApi', () => ({
  getCurrentUser: vi.fn(),
}));

function makeToken(id) {
  const payload = btoa(JSON.stringify({ id, exp: Math.floor(Date.now() / 1000) + 3600 }));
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

describe('AuthProvider hydration reliability', () => {
  let container;
  let root;
  let auth;

  function CaptureAuth() {
    auth = useAuth();
    return null;
  }

  async function renderProvider(strict = true) {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        strict
          ? createElement(StrictMode, null, createElement(AuthProvider, null, createElement(CaptureAuth)))
          : createElement(AuthProvider, null, createElement(CaptureAuth))
      );
    });
  }

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    installLocalStorage();
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(async () => {
    if (root) {
      await act(async () => root.unmount());
    }
    container?.remove();
    root = null;
    container = null;
    auth = null;
    vi.restoreAllMocks();
  });

  it('cancels StrictMode hydration and ignores a stale profile after login', async () => {
    const pending = [];
    getCurrentUser.mockImplementation(({ signal }) => {
      const request = deferred();
      pending.push({ ...request, signal });
      return request.promise;
    });
    const newToken = makeToken('user-b');
    const newUser = { id: 'user-b', firstName: 'New' };
    loginUser.mockResolvedValue({ token: newToken, user: newUser });
    setStoredToken(makeToken('user-a'));

    await renderProvider();
    expect(pending).toHaveLength(2);
    expect(pending[0].signal.aborted).toBe(true);

    await act(async () => {
      await auth.login({ identifier: 'b', password: 'password' });
    });
    expect(getStoredToken()).toBe(newToken);
    expect(auth.user).toEqual(newUser);
    expect(pending[1].signal.aborted).toBe(true);

    await act(async () => {
      pending[1].resolve({
        user: { id: 'user-a', firstName: 'Old' },
        stats: { points: 1 },
      });
      await pending[1].promise;
    });

    expect(auth.token).toBe(newToken);
    expect(auth.user).toEqual(newUser);
  });

  it.each([
    { status: 0, message: 'Unable to reach the EcoQuest server.' },
    { status: 500, message: 'Internal server error' },
  ])(
    'keeps the session token and reports temporary failures (status $status)',
    async ({ status, message }) => {
      const token = makeToken('user-a');
      setStoredToken(token);
      getCurrentUser.mockRejectedValue(new ApiClientError(message, { status }));

      await renderProvider();
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(getStoredToken()).toBe(token);
      expect(auth.token).toBe(token);
      expect(auth.user).toBeNull();
      expect(auth.loading).toBe(false);
      expect(auth.sessionNotice).toContain('Unable to verify your session right now');
    }
  );

  it('does not update React auth state when login token persistence fails', async () => {
    const token = makeToken('user-b');
    loginUser.mockResolvedValue({ token, user: { id: 'user-b' } });
    await renderProvider(false);
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage disabled', 'SecurityError');
    });

    await act(async () => {
      await expect(auth.login({ identifier: 'b', password: 'password' })).rejects.toMatchObject({
        name: 'ApiClientError',
      });
    });

    expect(auth.token).toBeNull();
    expect(auth.user).toBeNull();
    expect(getStoredToken()).toBeNull();
  });

  it('clears React auth state and sets a session notice if logout storage removal fails', async () => {
    const token = makeToken('user-a');
    loginUser.mockResolvedValue({ token, user: { id: 'user-a', firstName: 'Aarav' } });
    getCurrentUser.mockResolvedValue({
      user: { id: 'user-a', firstName: 'Aarav' },
      stats: { points: 50 },
    });

    await renderProvider(false);
    await act(async () => {
      await auth.login({ identifier: 'a', password: 'password' });
    });
    expect(auth.isAuthenticated).toBe(true);

    vi.spyOn(window.localStorage, 'removeItem').mockImplementation(() => {
      throw new DOMException('Storage locked', 'SecurityError');
    });

    await act(async () => {
      auth.logout();
    });

    expect(auth.token).toBeNull();
    expect(auth.user).toBeNull();
    expect(auth.stats).toBeNull();
    expect(auth.isAuthenticated).toBe(false);
    expect(auth.sessionNotice).toContain('browser storage could not be cleared');
  });

  it('recovers from a temporary hydration failure when retry succeeds', async () => {
    const token = makeToken('user-a');
    setStoredToken(token);
    getCurrentUser
      .mockRejectedValueOnce(new ApiClientError('Network down', { status: 0 }))
      .mockResolvedValueOnce({
        user: { id: 'user-a', firstName: 'Aarav' },
        stats: { quizzesCompleted: 2, tasksCompleted: 1 },
      });

    await renderProvider(false);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(auth.hydrationError).toBe(true);
    expect(auth.token).toBe(token);
    expect(auth.user).toBeNull();
    expect(getStoredToken()).toBe(token);

    let recovered;
    await act(async () => {
      recovered = await auth.refreshUser();
    });

    expect(recovered?.user?.id).toBe('user-a');
    expect(auth.hydrationError).toBe(false);
    expect(auth.sessionNotice).toBe('');
    expect(auth.user).toEqual({ id: 'user-a', firstName: 'Aarav' });
    expect(auth.stats).toEqual({ quizzesCompleted: 2, tasksCompleted: 1 });
  });

  it.each([null, {}, { user: null }, { user: 'not-an-object' }])(
    'rejects malformed /users/me payloads safely (%j)',
    async (badPayload) => {
      const token = makeToken('user-a');
      setStoredToken(token);
      getCurrentUser.mockResolvedValue(badPayload);

      await renderProvider(false);
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(getStoredToken()).toBe(token);
      expect(auth.user).toBeNull();
      expect(auth.stats).toBeNull();
      expect(auth.hydrationError).toBe(true);
      expect(auth.sessionNotice).toContain('invalid profile response');
    }
  );

  it('clears stale stats on login/register and refreshes stats on same-token re-login', async () => {
    const tokenA = makeToken('user-a');
    const tokenB = makeToken('user-b');
    const delayedHydration = deferred();

    getCurrentUser
      .mockResolvedValueOnce({
        user: { id: 'user-a', firstName: 'Aarav' },
        stats: { quizzesCompleted: 9, tasksCompleted: 4 },
      })
      .mockResolvedValueOnce({
        user: { id: 'user-a', firstName: 'Aarav' },
        stats: { quizzesCompleted: 10, tasksCompleted: 5 },
      })
      .mockReturnValueOnce(delayedHydration.promise);

    loginUser
      .mockResolvedValueOnce({ token: tokenA, user: { id: 'user-a', firstName: 'Aarav' } })
      .mockResolvedValueOnce({ token: tokenA, user: { id: 'user-a', firstName: 'Aarav' } });
    registerStudent.mockResolvedValueOnce({
      token: tokenB,
      user: { id: 'user-b', firstName: 'Meera' },
    });

    await renderProvider(false);
    await act(async () => {
      await auth.login({ identifier: 'a', password: 'password' });
    });
    expect(auth.stats).toEqual({ quizzesCompleted: 9, tasksCompleted: 4 });

    // Same-token re-login must explicitly refresh stats instead of skipping hydration.
    await act(async () => {
      await auth.login({ identifier: 'a', password: 'password' });
    });
    expect(auth.stats).toEqual({ quizzesCompleted: 10, tasksCompleted: 5 });

    // Registering a different account must clear prior stats before new hydration resolves.
    await act(async () => {
      await auth.register({ email: 'b@school.edu', password: 'password123' });
    });
    expect(auth.user).toEqual({ id: 'user-b', firstName: 'Meera' });
    expect(auth.stats).toBeNull();

    await act(async () => {
      delayedHydration.resolve({
        user: { id: 'user-b', firstName: 'Meera' },
        stats: { quizzesCompleted: 0, tasksCompleted: 0 },
      });
      await delayedHydration.promise;
    });
    expect(auth.stats).toEqual({ quizzesCompleted: 0, tasksCompleted: 0 });
  });

  it('clears an expired session cleanly on boot hydration 401', async () => {
    const expiredToken = makeToken('user-expired');
    setStoredToken(expiredToken);
    getCurrentUser.mockRejectedValueOnce(
      new ApiClientError('Your session has expired. Please sign in again.', { status: 401 })
    );

    await renderProvider(false);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(getStoredToken()).toBeNull();
    expect(auth.token).toBeNull();
    expect(auth.user).toBeNull();
    expect(auth.hydrationError).toBe(false);
    expect(auth.sessionNotice).toBe('Your session has expired. Please sign in again.');
  });
});
