/** A call to the BFF that did not succeed. The UI translates by status; there is no server text. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`request failed with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** Required by the BFF on anything that changes something (request forgery protection). */
const csrf = { 'X-CSRF': '1' };

export async function api(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PUT'; body?: unknown } = {},
): Promise<Response> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (method !== 'GET') {
    Object.assign(headers, csrf, { 'Content-Type': 'application/json' });
  }
  const response = await fetch(new URL(path, window.location.origin), {
    method,
    headers,
    credentials: 'same-origin',
    // The BFF usually answers a logout with a redirect, which there is no need to follow.
    redirect: 'manual',
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
  });
  if (!response.ok && response.type !== 'opaqueredirect') {
    throw new ApiError(response.status);
  }
  return response;
}
