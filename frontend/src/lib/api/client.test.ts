import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from './client';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('api', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('calls the API under /api and returns the parsed body', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(jsonResponse(200, { hello: 'world' }));
    vi.stubGlobal('fetch', fetchSpy);

    await expect(api<{ hello: string }>('/weddings')).resolves.toEqual({ hello: 'world' });
    expect(fetchSpy).toHaveBeenCalledWith('/api/weddings', expect.any(Object));
  });

  it('lets a form that carries a file name its own content type', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(jsonResponse(201, {}));
    vi.stubGlobal('fetch', fetchSpy);

    await api('/weddings', { method: 'POST', body: new FormData() });

    const init = fetchSpy.mock.calls[0][1] as RequestInit;
    expect(init.body).toBeInstanceOf(FormData);
    // The form names its own content type, so the client must leave it unset.
    expect(init.headers).toBeInstanceOf(Headers);
    expect((init.headers as Headers).get('Content-Type')).toBeNull();
  });

  it('reports a server that cannot be reached with status 0', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    const error = await api('/weddings').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(0);
  });

  it('carries the response body of a rejected call', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(404, { message: 'nope' })));

    const error = await api('/weddings').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({ message: 'nope' });
  });
});

describe('ApiError.fieldErrors', () => {
  const errors = [{ path: 'ceremonyDate', message: 'Expected a date as YYYY-MM-DD' }];

  it('returns the per-field messages of a 400 response', () => {
    expect(new ApiError(400, { message: 'Validation failed', errors }).fieldErrors()).toEqual(
      errors,
    );
  });

  it('returns null for any other status or body', () => {
    expect(new ApiError(500, { errors }).fieldErrors()).toBeNull();
    expect(new ApiError(400, { message: 'Something else' }).fieldErrors()).toBeNull();
    expect(new ApiError(0, null).fieldErrors()).toBeNull();
  });
});
