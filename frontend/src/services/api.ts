import { useAuth } from '@/stores/auth';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
  }
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageCount: number;
}

const headers = { 'Content-Type': 'application/json', 'X-Requested-With': 'ProjectEstima' };
let refreshing: Promise<boolean> | null = null;

async function doRefresh() {
  const res = await fetch('/api/auth/refresh', { method: 'POST', headers });
  if (!res.ok) return false;
  useAuth.getState().set({ token: (await res.json()).data.accessToken });
  return true;
}

/** One refresh at a time, across tabs too: a rotated token used twice ends the session. */
export function refresh() {
  refreshing ??= (
    typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request('pe-refresh', doRefresh)
      : doRefresh()
  ).finally(() => {
    refreshing = null;
  }) as Promise<boolean>;
  return refreshing;
}

async function send(path: string, init: RequestInit, retry = true): Promise<Response> {
  const token = useAuth.getState().token;
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { ...headers, ...(token && { Authorization: `Bearer ${token}` }) },
  });
  if (res.status === 401 && retry && !path.startsWith('/auth/login')) {
    if (await refresh()) return send(path, init, false);
    useAuth.getState().set({ token: null, user: null });
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const details: unknown = body?.error?.details;
    const message = body?.error?.message ?? 'The server could not be reached';
    throw new ApiError(Array.isArray(details) ? details.join(', ') : message, res.status, details);
  }
  return res;
}

export const query = (params: Record<string, string | number | undefined>) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== '');
  return entries.length ? `?${new URLSearchParams(entries.map(([k, v]) => [k, String(v)]))}` : '';
};

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await send(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  return (await res.json()).data as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T = unknown>(path: string, body: unknown = {}) => request<T>('POST', path, body),
  patch: <T = unknown>(path: string, body: unknown) => request<T>('PATCH', path, body),
  put: <T = unknown>(path: string, body: unknown) => request<T>('PUT', path, body),
  delete: <T = unknown>(path: string) => request<T>('DELETE', path),
  async page<T>(path: string): Promise<Page<T>> {
    const body = await (await send(path, { method: 'GET' })).json();
    return { items: body.data, total: body.meta.total, page: body.meta.page, pageCount: body.meta.pageCount };
  },
  async download(path: string) {
    const res = await send(path, { method: 'GET' });
    const name = res.headers.get('content-disposition')?.match(/filename="(.+?)"/)?.[1] ?? 'report';
    const url = URL.createObjectURL(await res.blob());
    const link = Object.assign(document.createElement('a'), { href: url, download: name });
    link.click();
    URL.revokeObjectURL(url);
  },
};
