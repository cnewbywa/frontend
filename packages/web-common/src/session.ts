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

const signedOutSchema = z.object({ endSessionUrl: z.url({ protocol: /^https?$/ }) });

/**
 * Signs out and says where the browser goes next. That is the app's start page, unless the BFF could
 * not end the identity provider's session itself (its own had already expired): then it names the
 * provider's sign-out page, where the person confirms.
 */
export async function signOut(): Promise<string> {
  const response = await api('/logout', { method: 'POST', body: {} });
  if (response.status !== 200) {
    return '/';
  }
  const body: unknown = await response.json().catch(() => null);
  const signedOut = signedOutSchema.safeParse(body);
  return signedOut.success ? signedOut.data.endSessionUrl : '/';
}
