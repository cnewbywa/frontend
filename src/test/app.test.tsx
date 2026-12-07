import { pickLanguage, resources } from '@cnewbywa/web-common';
import { createMemoryHistory } from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { App, createApp } from '../app/App.tsx';
import { server } from './server.ts';

const profile = {
  id: '01a2514a-8415-7de2-87d0-8bf3a9e3321f',
  handle: 'anne',
  displayName: 'Anne',
  bio: null,
  language: 'en',
  timeZone: 'Europe/Helsinki',
  visibility: 'public',
  createdAt: '2026-12-01T22:30:00Z',
  updatedAt: '2026-12-01T22:30:00Z',
};

const url = (path: string) => `${window.location.origin}${path}`;

function signedOut() {
  server.use(http.get(url('/api/session'), () => new HttpResponse(null, { status: 401 })));
}

function signedIn(overrides: Partial<Record<keyof typeof profile, unknown>> = {}) {
  server.use(
    http.get(url('/api/session'), () => HttpResponse.json({ username: 'anne' })),
    http.get(url('/api/accounts/me'), () => HttpResponse.json({ ...profile, ...overrides })),
  );
}

function open(path: string) {
  return render(<App {...createApp(createMemoryHistory({ initialEntries: [path] }))} />);
}

// Contrast needs a real layout; Playwright checks it in the browser.
async function expectAccessible() {
  const result = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } });
  expect(result.violations.map((violation) => violation.id)).toEqual([]);
}

describe('signed out', () => {
  it('offers sign-in through the BFF and no navigation', async () => {
    signedOut();
    open('/');

    const link = await screen.findByRole('link', { name: 'Sign in or register' });
    expect(link.getAttribute('href')).toBe('/oauth/login/keycloak');
    expect(screen.queryByRole('navigation')).toBeNull();
    await expectAccessible();
  });

  it('asks to sign in on the profile page', async () => {
    signedOut();
    open('/profile');

    expect(await screen.findByText('Sign in to see your profile.')).toBeDefined();
  });

  it('changes language and remembers it', async () => {
    signedOut();
    open('/');
    await screen.findByRole('link', { name: 'Sign in or register' });

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'fi');

    expect(await screen.findByRole('heading', { name: 'Tervetuloa' })).toBeDefined();
    expect(document.documentElement.lang).toBe('fi');
    expect(window.localStorage.getItem('language')).toBe('fi');
  });

  it('says so when a page does not exist', async () => {
    signedOut();
    open('/nowhere');

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeDefined();
  });
});

describe('signed in', () => {
  it('shows the profile, accessibly, in the language it names', async () => {
    signedIn({ language: 'sv' });
    open('/profile');

    expect(await screen.findByText('@anne')).toBeDefined();
    expect(await screen.findByRole('heading', { name: 'Din profil' })).toBeDefined();
    // 22:30 UTC is the next day in Helsinki.
    expect(screen.getByText(/2 december 2026/)).toBeDefined();
    await expectAccessible();
  });

  it('saves the profile with the CSRF header', async () => {
    signedIn();
    const sent: { csrf: string | null; body: unknown }[] = [];
    server.use(
      http.put(url('/api/accounts/me'), async ({ request }) => {
        const body = (await request.json()) as object;
        sent.push({ csrf: request.headers.get('X-CSRF'), body });
        return HttpResponse.json({ ...profile, ...body, updatedAt: '2026-12-07T10:00:00Z' });
      }),
    );
    open('/profile');

    const name = await screen.findByRole('textbox', { name: 'Display name' });
    await userEvent.clear(name);
    await userEvent.type(name, 'Anne B');
    await userEvent.click(screen.getByRole('radio', { name: /Private/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Profile saved.')).toBeDefined();
    expect(sent).toEqual([
      {
        csrf: '1',
        body: {
          displayName: 'Anne B',
          bio: '',
          language: 'en',
          timeZone: 'Europe/Helsinki',
          visibility: 'private',
        },
      },
    ]);
  });

  it.each([
    [400, 'Check the fields and try again.'],
    [401, 'Your session has ended. Sign in again.'],
    [409, 'That handle is already taken.'],
    [503, 'Something went wrong. Try again in a moment.'],
  ])('keeps what was typed and explains a %i answer', async (status, message) => {
    signedIn();
    server.use(http.put(url('/api/accounts/me'), () => new HttpResponse(null, { status })));
    open('/profile');

    const name = await screen.findByRole('textbox', { name: 'Display name' });
    await userEvent.clear(name);
    await userEvent.type(name, 'Typed');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText(message)).toBeDefined();
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Display name' }).value).toBe(
      'Typed',
    );
  });

  it('does not send a blank name', async () => {
    signedIn();
    open('/profile');

    const name = await screen.findByRole('textbox', { name: 'Display name' });
    await userEvent.clear(name);
    await userEvent.type(name, '   ');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Check the fields and try again.')).toBeDefined();
  });

  it('saves a language chosen in the footer', async () => {
    signedIn();
    const sent: unknown[] = [];
    server.use(
      http.put(url('/api/accounts/me'), async ({ request }) => {
        const body = (await request.json()) as object;
        sent.push(body);
        return HttpResponse.json({ ...profile, ...body });
      }),
    );
    open('/profile');
    await screen.findByText('@anne');

    const footer = screen.getByRole('contentinfo');
    const select = footer.querySelector('select');
    await userEvent.selectOptions(select as HTMLSelectElement, 'fi');

    await vi.waitFor(() => expect(sent).toMatchObject([{ language: 'fi' }]));
  });

  it('moves focus to the content after navigating', async () => {
    signedIn();
    open('/');

    await userEvent.click(await screen.findByRole('link', { name: 'Your profile' }));

    await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByRole('main')));
  });

  it('signs out with a POST and reloads', async () => {
    signedIn();
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, origin: window.location.origin, assign });
    let csrf: string | null = null;
    server.use(
      http.post(url('/logout'), ({ request }) => {
        csrf = request.headers.get('X-CSRF');
        return new HttpResponse(null, { status: 200 });
      }),
    );
    open('/');

    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/'));
    expect(csrf).toBe('1');
    vi.unstubAllGlobals();
  });

  it('says when signing out failed', async () => {
    signedIn();
    server.use(http.post(url('/logout'), () => new HttpResponse(null, { status: 503 })));
    open('/');

    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect(await screen.findByText(/You are still signed in/)).toBeDefined();
  });
});

describe('languages', () => {
  it('has the same messages in every language', () => {
    const keys = (value: object): string[] =>
      Object.entries(value).flatMap(([key, inner]) =>
        typeof inner === 'string' ? [key] : keys(inner as object).map((k) => `${key}.${k}`),
      );
    expect(keys(resources.fi.translation)).toEqual(keys(resources.en.translation));
    expect(keys(resources.sv.translation)).toEqual(keys(resources.en.translation));
  });

  it('picks the first wanted language the app has', () => {
    expect(pickLanguage([null, 'de-DE', 'sv-FI', 'fi'])).toBe('sv');
    expect(pickLanguage(['de'])).toBe('en');
  });
});
