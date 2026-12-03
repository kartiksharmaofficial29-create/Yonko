import { describe, it, expect, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LandingPage } from '@/pages/public/LandingPage';

vi.mock('@/store/authStore', () => ({
  useAuth: () => ({
    user: null,
    isAuthenticated: false,
    isInitializing: false,
    login: vi.fn(),
    loginWithGoogle: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    hasRole: () => false,
  }),
}));

function renderLandingAt(initialPath = '/') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/" element={<LandingPage />}>
          <Route index element={null} />
          <Route path="login" element={null} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

describe('WAPOL Landing-to-Login Transition', () => {
  it('keeps the robot mounted and toggles inert/hidden states between / and /login', () => {
    const { container } = renderLandingAt('/');

    const pageEl = container.querySelector('.wapol-page') as HTMLElement;
    const robotEl = container.querySelector('.wapol-robot') as HTMLImageElement;
    const copyEl = container.querySelector('.wapol-copy') as HTMLElement;
    const asideEl = container.querySelector('.wapol-aside') as HTMLElement;
    const loginPanelEl = container.querySelector('.wapol-login-panel') as HTMLElement;

    expect(pageEl).not.toHaveClass('wapol-login-open');
    expect(robotEl).toBeInTheDocument();
    expect(robotEl.getAttribute('src')).toBe('/wapol-robot.webp');
    expect(copyEl).not.toHaveAttribute('inert');
    expect(asideEl).not.toHaveAttribute('inert');
    expect(loginPanelEl).toHaveAttribute('inert');
    expect(loginPanelEl).toHaveAttribute('aria-hidden', 'true');

    fireEvent.click(screen.getByRole('link', { name: /log in/i }));

    expect(pageEl).toHaveClass('wapol-login-open');
    expect(container.querySelector('.wapol-robot')).toBe(robotEl);
    expect(copyEl).toHaveAttribute('inert');
    expect(copyEl).toHaveAttribute('aria-hidden', 'true');
    expect(asideEl).toHaveAttribute('inert');
    expect(asideEl).toHaveAttribute('aria-hidden', 'true');
    expect(loginPanelEl).not.toHaveAttribute('inert');
    expect(loginPanelEl).toHaveAttribute('aria-hidden', 'false');

    const loginCard = container.querySelector('.wapol-login-card') as HTMLElement;
    expect(screen.getByLabelText('Email address')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /show password/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    expect(loginCard.textContent).not.toMatch(/repairradar|demo|supervisor|technician/i);

    fireEvent.click(screen.getByRole('button', { name: /show password/i }));
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');

    fireEvent.click(screen.getByRole('link', { name: /back to home/i }));

    expect(pageEl).not.toHaveClass('wapol-login-open');
    expect(container.querySelector('.wapol-robot')).toBe(robotEl);
    expect(loginPanelEl).toHaveAttribute('inert');
    expect(copyEl).not.toHaveAttribute('inert');
  });

  it('supports opening directly on /login and excludes Search, Stack, and dollar pricing', () => {
    const { container, unmount } = renderLandingAt('/login');

    const pageEl = container.querySelector('.wapol-page') as HTMLElement;
    const loginPanelEl = container.querySelector('.wapol-login-panel') as HTMLElement;

    expect(pageEl).toHaveClass('wapol-login-open');
    expect(loginPanelEl).not.toHaveAttribute('inert');
    expect(screen.getByRole('link', { name: /back to home/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    unmount();

    const landing = renderLandingAt('/');
    expect(screen.queryByRole('button', { name: /search/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /stack/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin portal/i })).not.toBeInTheDocument();
    expect(landing.container.textContent).not.toMatch(/\$|\bUSD\b|Bill of Materials|Downtime Loss/i);
    expect(landing.container.querySelector('img[src="/problem-stoppages.webp"]')).toBeInTheDocument();
    expect(landing.container.querySelector('img[src="/problem-spindle.webp"]')).toBeInTheDocument();
    expect(landing.container.querySelector('img[src="/problem-logs.webp"]')).toBeInTheDocument();
  });
});
