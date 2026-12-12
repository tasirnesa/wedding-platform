import type { ValidationErrorResponse } from '@wedora/shared';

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
}

/** Calls the API and returns the parsed JSON body. Throws ApiError when the call fails. */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    });
  } catch {
    // fetch only rejects when the request never got a response, for example when the server is down.
    throw new ApiError(0, null);
  }

  if (!response.ok) {
    throw new ApiError(response.status, await response.json().catch(() => null));
  }
  return (await response.json()) as T;
}
