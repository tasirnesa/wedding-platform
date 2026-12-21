import type { ValidationErrorResponse } from '@wedora/shared';
import { getAccessToken } from './token-storage';

/** A call that failed with a response from the API. `status` is 0 when the server could not be reached. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`API request failed with status ${status}`);
    this.name = 'ApiError';
  }

  /** The per-field messages of a 400 response, or null for any other failure. */
  fieldErrors(): ValidationErrorResponse['errors'] | null {
    if (this.status !== 400 || typeof this.body !== 'object' || this.body === null) {
      return null;
    }
    const errors = (this.body as Partial<ValidationErrorResponse>).errors;
    return Array.isArray(errors) ? errors : null;
  }

  /** Extracts the server's human-readable error message when available. */
  errorMessage(): string | null {
    if (typeof this.body !== 'object' || this.body === null) {
      return null;
    }
    const message = (this.body as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim().length > 0) {
      return message;
    }
    if (Array.isArray(message) && typeof message[0] === 'string') {
      return message[0];
    }
    return null;
  }
}

/** Calls the API and returns the parsed JSON body. Throws ApiError when the call fails. */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  // A form that carries a file names its own content type, including a boundary the API needs.
  // Setting it here would leave that boundary out.
  const isForm = init?.body instanceof FormData;
  const headers = new Headers(init?.headers);
  if (!isForm && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getAccessToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      headers,
    });
  } catch {
    // fetch only rejects when the request never got a response, for example when the server is down.
    throw new ApiError(0, null);
  }

  if (!response.ok) {
    throw new ApiError(response.status, await response.json().catch(() => null));
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}
