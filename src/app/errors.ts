import { ApiError } from '@cnewbywa/web-common';

/** The message for a failed call, by what the status means to the person. */
export function errorKey(error: unknown): string {
  const status = error instanceof ApiError ? error.status : 0;
  if (status === 400) return 'error.invalid';
  if (status === 401) return 'error.signedOut';
  if (status === 409) return 'error.conflict';
  return 'error.unavailable';
}
