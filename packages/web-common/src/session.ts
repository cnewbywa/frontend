import { z } from 'zod';
import { ApiError, api } from './api.ts';
import './zod.ts';

/**
 * Sign-in and registration happen on the identity provider's pages. The web server in front of the
 * app sends this path to wherever the implementation starts a sign-in.
 */
export const signInPath = '/sign-in';

const sessionSchema = z.object({ username: z.string() });

export type Session = z.infer<typeof sessionSchema>;

/** The signed-in person, or null. The browser holds a session cookie and never a token. */
export async function fetchSession(): Promise<Session | null> {
  try {
    const response = await api('/api/session');
    return sessionSchema.parse(await response.json());
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

export async function signOut(): Promise<void> {
  await api('/logout', { method: 'POST', body: {} });
}
