import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../../context/AuthContext';
import AppLayout from './AppLayout';

vi.mock('../../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

describe('AppLayout session notices', () => {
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

  it('renders sessionNotice inside the authenticated shell and dismisses it on click', async () => {
    const clearSessionNotice = vi.fn();
    useAuth.mockReturnValue({
      user: { firstName: 'Aarav', lastName: 'Patil', role: 'student', schoolName: 'Pune School', classStandard: 7, totalPoints: 100 },
      sessionNotice: 'Storage could not be cleared.',
      clearSessionNotice,
      logout: vi.fn(),
    });

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ['/dashboard'] },
          createElement(
            Routes,
            null,
            createElement(
              Route,
              { element: createElement(AppLayout) },
              createElement(Route, { path: '/dashboard', element: createElement('div', null, 'Dashboard body') })
            )
          )
        )
      );
    });

    const alert = container.querySelector('[role="status"]');
    expect(alert).not.toBeNull();
    expect(alert.textContent).toContain('Storage could not be cleared.');

    const dismissButton = Array.from(alert.querySelectorAll('button')).find(
      (btn) => btn.textContent === 'Dismiss'
    );
    expect(dismissButton).not.toBeUndefined();

    await act(async () => {
      dismissButton.click();
    });
    expect(clearSessionNotice).toHaveBeenCalledOnce();
  });
});
