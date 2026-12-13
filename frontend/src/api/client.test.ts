import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest, configureApiClient } from './client';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('apiRequest', () => {
  const onUnauthorized = vi.fn();
  const fetchMock = vi.fn();
  let token: string | null;

  beforeEach(() => {
    token = 'jwt-token';
    onUnauthorized.mockReset();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    configureApiClient({ getToken: () => token, onUnauthorized });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('sends the bearer token and returns parsed JSON', async () => {
    fetchMock.mockResolvedValueOnce(json({ ok: true }));

    const result = await apiRequest<{ ok: boolean }>('/events/1');

    expect(result).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/api/events/1');
    expect(init.method).toBe('GET');
    expect(init.headers.Authorization).toBe('Bearer jwt-token');
  });

  it('omits Authorization when there is no token', async () => {
    token = null;
    fetchMock.mockResolvedValueOnce(json({}));
    await apiRequest('/events');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it('omits Authorization when auth is false', async () => {
    fetchMock.mockResolvedValueOnce(json({}));
    await apiRequest('/auth/login', { method: 'POST', body: {}, auth: false });
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it('serialises a JSON body', async () => {
    fetchMock.mockResolvedValueOnce(json({}));
    await apiRequest('/auth/login', { method: 'POST', body: { email: 'a@b.co' }, auth: false });
    const init = fetchMock.mock.calls[0][1];
    expect(init.body).toBe('{"email":"a@b.co"}');
    expect(init.headers['Content-Type']).toBe('application/json');
  });

  it('builds a query string and skips empty values', async () => {
    fetchMock.mockResolvedValueOnce(json({}));
    await apiRequest('/events/search', { query: { q: 'anime', page: 2, category: undefined, venue: '' } });
    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toContain('q=anime');
    expect(url).toContain('page=2');
    expect(url).not.toContain('category');
    expect(url).not.toContain('venue');
  });

  it('returns undefined for 204 No Content', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    expect(await apiRequest('/events/1', { method: 'DELETE' })).toBeUndefined();
  });

  it('throws an ApiError built from the server error contract', async () => {
    fetchMock.mockResolvedValueOnce(
      json({ error: { code: 'SOLD_OUT', message: 'This event is sold out', details: { seatsAvailable: 0 } } }, 409),
    );

    const error = await apiRequest('/events/1/book', { method: 'POST', body: { tickets: 1 } }).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      code: 'SOLD_OUT',
      message: 'This event is sold out',
      details: { seatsAvailable: 0 },
    });
  });

  it('falls back to UNKNOWN_ERROR when the body is not the error contract', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html>Bad gateway</html>', { status: 502 }));
    await expect(apiRequest('/events')).rejects.toMatchObject({ status: 502, code: 'UNKNOWN_ERROR' });
  });

  it('maps network failures to NETWORK_ERROR', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    await expect(apiRequest('/events')).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });

  it('signals an expired session on 401 when a token was sent', async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { code: 'INVALID_TOKEN', message: 'Invalid or expired token' } }, 401));
    await expect(apiRequest('/bookings/me')).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('does not signal an expired session on 401 when auth is false', async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } }, 401));
    await expect(apiRequest('/auth/login', { method: 'POST', body: {}, auth: false })).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});