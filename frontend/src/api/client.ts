import type { Booking, EventInput, EventItem, SearchFilters, User } from './types';

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';
const TOKEN_KEY = 'tickethive.token';

/** Error carrying the HTTP status and the backend's message. */
export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/** Fired when the server rejects our token, so the auth layer can log out. */
export const SESSION_EXPIRED_EVENT = 'tickethive:session-expired';

async function request<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = tokenStore.get();
  const res = await fetch(`${BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      ...(options.body !== undefined && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status);
  }
  return data as T;
}

/** Converts UI filters to query parameters, turning date-only values into a full-day range. */
function toSearchParams(filters: SearchFilters): string {
  const params = new URLSearchParams();
  const set = (key: string, value?: string) => value && value.trim() && params.set(key, value.trim());
  set('name', filters.name);
  set('venue', filters.venue);
  set('category', filters.category || undefined);
  if (filters.from) params.set('from', new Date(`${filters.from}T00:00:00`).toISOString());
  if (filters.to) params.set('to', new Date(`${filters.to}T23:59:59.999`).toISOString());
  set('minPrice', filters.minPrice);
  set('maxPrice', filters.maxPrice);
  return params.toString();
}

type AuthResponse = { token: string; user: User };

/** Typed wrappers for every backend endpoint. */
export const api = {
  register: (body: { name: string; email: string; password: string }) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body }),
  login: (body: { email: string; password: string }) => request<AuthResponse>('/auth/login', { method: 'POST', body }),
  me: () => request<{ user: User }>('/auth/me'),

  listEvents: () => request<EventItem[]>('/events'),
  searchEvents: (filters: SearchFilters) => request<EventItem[]>(`/events/search?${toSearchParams(filters)}`),
  createEvent: (body: EventInput) => request<EventItem>('/events', { method: 'POST', body }),
  updateEvent: (id: string, body: Partial<EventInput>) => request<EventItem>(`/events/${id}`, { method: 'PUT', body }),
  deleteEvent: (id: string) => request<void>(`/events/${id}`, { method: 'DELETE' }),
  addSeats: (id: string, seats: number) =>
    request<EventItem>(`/events/${id}/add-seats`, { method: 'POST', body: { seats } }),

  book: (eventId: string, tickets: number) =>
    request<Booking>(`/events/${eventId}/book`, { method: 'POST', body: { tickets } }),
  myBookings: () => request<Booking[]>('/bookings/me'),
  cancelBooking: (id: string) => request<Booking>(`/bookings/${id}/cancel`, { method: 'POST' }),
};

export { toSearchParams };
