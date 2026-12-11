import { pickLanguage, resources, signOut } from '@cnewbywa/web-common';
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

function open(path: string, queries?: { retry: false }) {
  const app = createApp(createMemoryHistory({ initialEntries: [path] }));
  if (queries) {
    app.queryClient.setDefaultOptions({ queries });
  }
  return render(<App {...app} />);
}

/** Answers saves as the service would and records what was sent. */
function recordSaves() {
  const sent: object[] = [];
  server.use(
    http.put(url('/api/accounts/me'), async ({ request }) => {
      const body = (await request.json()) as object;
      sent.push(body);
      return HttpResponse.json({ ...profile, ...body, updatedAt: '2026-12-07T10:00:00Z' });
    }),
  );
  return sent;
}

function footerLanguage() {
  return screen.getByRole('contentinfo').querySelector('select') as HTMLSelectElement;
}

// Contrast needs a real layout; Playwright checks it in the browser.
async function expectAccessible() {
  const result = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } });
  expect(result.violations.map((violation) => violation.id)).toEqual([]);
}

describe('signed out', () => {
  it('changes language without saving a profile', async () => {
    signedOut();
    const sent = recordSaves();
    open('/');
    await screen.findByRole('link', { name: 'Sign in or register' });

    await userEvent.selectOptions(footerLanguage(), 'sv');

    expect(await screen.findByRole('heading', { name: 'Välkommen' })).toBeDefined();
    expect(sent).toEqual([]);
  });

  it('offers sign-in through the BFF and no navigation', async () => {
    signedOut();
    open('/');

    const link = await screen.findByRole('link', { name: 'Sign in or register' });
    expect(link.getAttribute('href')).toBe('/sign-in');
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
          bio: null,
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
    await userEvent.type(screen.getByRole('textbox', { name: 'About you' }), 'Bio');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Time zone' }), 'UTC');
    await userEvent.click(screen.getByRole('radio', { name: /Private/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText(message)).toBeDefined();
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Display name' }).value).toBe(
      'Typed',
    );
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'About you' }).value).toBe(
      'Bio',
    );
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Time zone' }).value).toBe(
      'UTC',
    );
    expect(screen.getByRole<HTMLInputElement>('radio', { name: /Private/ }).checked).toBe(true);
  });

  it('points at a blank name and does not send it', async () => {
    signedIn();
    const sent = recordSaves();
    open('/profile');

    const name = await screen.findByRole('textbox', { name: 'Display name' });
    await userEvent.clear(name);
    await userEvent.type(name, '   ');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Enter a name of 1 to 50 characters.')).toBeDefined();
    expect(name.getAttribute('aria-invalid')).toBe('true');
    expect(name.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.activeElement).toBe(name);
    expect(sent).toEqual([]);
    await expectAccessible();
  });

  it('keeps focus and the announcement area through a save', async () => {
    signedIn();
    recordSaves();
    open('/profile');
    await screen.findByText('@anne');
    const status = screen.getByTestId('save-status');
    const button = screen.getByRole('button', { name: 'Save' });

    await userEvent.click(button);

    await vi.waitFor(() => expect(status.textContent).toBe('Profile saved.'));
    expect(screen.getByTestId('save-status')).toBe(status);
    expect(document.activeElement).toBe(button);
  });

  it('keeps unsaved edits when the language changes in the footer', async () => {
    signedIn();
    const sent = recordSaves();
    open('/profile');
    const name = await screen.findByRole('textbox', { name: 'Display name' });
    await userEvent.clear(name);
    await userEvent.type(name, 'Not saved yet');

    await userEvent.selectOptions(footerLanguage(), 'fi');

    expect(await screen.findByRole('heading', { name: 'Oma profiili' })).toBeDefined();
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Näyttönimi' }).value).toBe(
      'Not saved yet',
    );
    // Only the language was sent, over what the server has.
    expect(sent).toMatchObject([{ displayName: 'Anne', language: 'fi' }]);
  });

  it('says when the language could not be saved, and keeps the old one', async () => {
    signedIn();
    server.use(http.put(url('/api/accounts/me'), () => new HttpResponse(null, { status: 503 })));
    open('/profile');
    await screen.findByText('@anne');

    await userEvent.selectOptions(footerLanguage(), 'fi');

    expect(await screen.findByText('Something went wrong. Try again in a moment.')).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Your profile' })).toBeDefined();
    expect(footerLanguage().value).toBe('en');
  });

  it('names the page in the title, in the chosen language', async () => {
    signedIn({ language: 'sv' });
    open('/profile');

    await vi.waitFor(() => expect(document.title).toBe('Din profil – Unnamed'));
  });

  it.each(['/api/session', '/api/accounts/me'])('says when %s fails', async (path) => {
    signedIn();
    server.use(http.get(url(path), () => new HttpResponse(null, { status: 500 })));
    open('/profile', { retry: false });

    expect(await screen.findByRole('alert')).toBeDefined();
  });

  it('says when the session answer can not be understood', async () => {
    server.use(http.get(url('/api/session'), () => HttpResponse.json({})));
    open('/profile', { retry: false });

    expect(await screen.findByRole('alert')).toBeDefined();
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('does not show a profile it can not understand', async () => {
    signedIn({ language: 'xx' });
    open('/profile', { retry: false });

    expect(await screen.findByRole('alert')).toBeDefined();
  });

  it('saves a language chosen in the footer with the rest unchanged', async () => {
    signedIn();
    const sent = recordSaves();
    open('/profile');
    await screen.findByText('@anne');

    await userEvent.selectOptions(footerLanguage(), 'fi');

    await vi.waitFor(() =>
      expect(sent).toEqual([
        {
          displayName: 'Anne',
          bio: null,
          language: 'fi',
          timeZone: 'Europe/Helsinki',
          visibility: 'public',
        },
      ]),
    );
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

  it("goes to the identity provider's sign-out page when the BFF names one", async () => {
    signedIn();
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, origin: window.location.origin, assign });
    const endSessionUrl = 'https://auth.example.org/logout?client_id=platform-bff';
    server.use(http.post(url('/logout'), () => HttpResponse.json({ endSessionUrl })));
    open('/');

    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith(endSessionUrl));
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

describe('calls to the BFF', () => {
  it.each([{ endSessionUrl: 'javascript:alert(1)' }, { endSessionUrl: '/elsewhere' }, {}])(
    'goes to the start page when the logout answer is %j',
    async (body) => {
      server.use(http.post(url('/logout'), () => HttpResponse.json(body)));

      await expect(signOut()).resolves.toBe('/');
    },
  );

  it('accepts the redirect a browser hides after a logout', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 0, type: 'opaqueredirect' })),
    );

    await expect(signOut()).resolves.toBe('/');

    vi.unstubAllGlobals();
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
    expect(pickLanguage(['fil-PH', 'SV'])).toBe('sv');
  });
});
