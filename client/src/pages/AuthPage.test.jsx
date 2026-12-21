import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../context/AuthContext';
import AuthPage from './AuthPage';

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

function setInputValue(input, value) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('AuthPage recovery and signup password feedback', () => {
  let container;
  let root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    if (root) {
      await act(async () => root.unmount());
    }
    container?.remove();
    vi.clearAllMocks();
  });

  it('preserves hydration notice across tab switches and navigates after successful retry', async () => {
    const refreshUser = vi.fn().mockResolvedValue({ user: { id: 'u1', firstName: 'Aarav' } });
    const clearSessionNotice = vi.fn();

    useAuth.mockReturnValue({
      isAuthenticated: false,
      token: 'stored-token',
      user: null,
      hydrationError: true,
      sessionNotice: 'Unable to verify your session right now. Please try again.',
      login: vi.fn(),
      register: vi.fn(),
      refreshUser,
      clearSessionNotice,
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: [{ pathname: '/login', state: { from: '/profile' } }] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: '/login', element: createElement(AuthPage) }),
            createElement(Route, { path: '/profile', element: createElement('div', null, 'Profile Page') })
          )
        )
      );
    });

    const signupTab = Array.from(container.querySelectorAll('button[role="tab"]')).find(
      (btn) => btn.textContent === 'Student Sign Up'
    );
    await act(async () => {
      signupTab.click();
    });

    expect(clearSessionNotice).not.toHaveBeenCalled();
    expect(container.querySelector('[role="status"]').textContent).toContain(
      'Unable to verify your session right now.'
    );

    const retryButton = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === 'Retry verification'
    );
    expect(retryButton).not.toBeUndefined();

    await act(async () => {
      retryButton.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(refreshUser).toHaveBeenCalledOnce();
    expect(container.textContent).toContain('Profile Page');
  });

  it('clears the signup password error once the password reaches 8 characters', async () => {
    useAuth.mockReturnValue({
      isAuthenticated: false,
      token: null,
      user: null,
      hydrationError: false,
      sessionNotice: '',
      login: vi.fn(),
      register: vi.fn(),
      refreshUser: vi.fn(),
      clearSessionNotice: vi.fn(),
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ['/login'] },
          createElement(AuthPage)
        )
      );
    });

    const signupTab = Array.from(container.querySelectorAll('button[role="tab"]')).find(
      (btn) => btn.textContent === 'Student Sign Up'
    );
    await act(async () => {
      signupTab.click();
    });

    const form = container.querySelector('form');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Password must be at least 8 characters.');

    const passwordInput = container.querySelector('#su-password');
    await act(async () => {
      setInputValue(passwordInput, 'Abc123!@');
    });

    expect(container.textContent).toContain('Password strength: Strong');
    expect(container.textContent).not.toContain('Password must be at least 8 characters.');
  });
});
