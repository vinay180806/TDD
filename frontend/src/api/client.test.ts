import { api, ApiError, tokenStore, toSearchParams } from './client';

describe('toSearchParams', () => {
  it('drops empty filters and trims values', () => {
    expect(toSearchParams({ name: '  jazz ', venue: '', category: '', minPrice: '' })).toBe('name=jazz');
  });

  it('expands date-only values to a full-day range', () => {
    const params = new URLSearchParams(toSearchParams({ from: '2030-01-05', to: '2030-01-06' }));
    expect(new Date(params.get('from')!).getTime()).toBe(new Date('2030-01-05T00:00:00').getTime());
    expect(new Date(params.get('to')!).getTime()).toBe(new Date('2030-01-06T23:59:59.999').getTime());
  });
});

describe('api client', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the bearer token and JSON body', async () => {
    tokenStore.set('abc');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'b1' }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);

    await api.book('e1', 2);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/events/e1/book');
    expect(init.headers.Authorization).toBe('Bearer abc');
    expect(JSON.parse(init.body)).toEqual({ tickets: 2 });
  });

  it('turns error responses into ApiError with the server message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'Only 2 seats available' }), { status: 409 })));
    await expect(api.book('e1', 5)).rejects.toEqual(new ApiError('Only 2 seats available', 409));
  });

  it('signals session expiry on 401 when a token was sent', async () => {
    tokenStore.set('stale');
    const listener = vi.fn();
    window.addEventListener('tickethive:session-expired', listener);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: 'Invalid token' }), { status: 401 })));
    await expect(api.myBookings()).rejects.toBeInstanceOf(ApiError);
    expect(listener).toHaveBeenCalled();
  });
});
