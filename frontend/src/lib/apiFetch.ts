const serverless = process.env.NEXT_PUBLIC_TELAL_SERVERLESS === 'true';
const BASE = serverless ? '/api/v1' : process.env.NEXT_PUBLIC_API_URL || '/api/v1';

let refreshInFlight: Promise<boolean> | undefined;

export function refreshSession() {
  refreshInFlight ??= fetch(BASE + '/auth/refresh', { method: 'POST', credentials: 'include' })
    .then((response) => response.ok, () => false)
    .finally(() => { refreshInFlight = undefined; });
  return refreshInFlight;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  let cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (cleanPath.startsWith('/api/v1/')) {
    cleanPath = cleanPath.replace(/^\/api\/v1/, '');
  }
  const cleanBase = BASE.replace(/\/$/, '');
  const url = `${cleanBase}${cleanPath}`;

  const send = () => fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  let res = await send();
  if (res.status === 401) {
    if (!await refreshSession()) {
      if (typeof window !== 'undefined') {
        fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).finally(() => {
          window.location.replace('/login');
        });
      }
      throw new Error('Unauthenticated');
    }
    res = await send();
  }

  if (!res.ok) {
    let errorDetail = 'Request failed';
    try {
      const err = await res.json();
      errorDetail = err.detail ?? err.message ?? errorDetail;
    } catch {
      // ignore parse error
    }
    throw new Error(errorDetail);
  }

  // Handle empty responses (204 No Content)
  if (res.status === 204) {
    return undefined as T;
  }

  const json = await res.json();
  return (json.data ?? json) as T;
}

// Convenience methods
export const api = {
  get: <T>(path: string, options?: RequestInit) => apiFetch<T>(path, options),
  post: <T>(path: string, body: unknown) =>
    apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) =>
    apiFetch<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  patch: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string) => apiFetch<T>(path, { method: 'DELETE' }),
};

// Multipart form upload (no Content-Type header — browser sets it with boundary)
export async function apiUpload<T>(path: string, formData: FormData): Promise<T> {
  if (serverless) {
    const file = formData.get('file');
    if (!(file instanceof File)) throw new Error('Select a file first');
    const fields = Object.fromEntries([...formData].filter(([, value]) => typeof value === 'string'));
    const intent = await api.post<{ id: string; uploadUrl: string; headers: Record<string, string> }>('/storage/sign-upload', {
      target: path, filename: file.name, size: file.size, fields,
    });
    const uploaded = await fetch(intent.uploadUrl, { method: 'PUT', headers: intent.headers, body: file });
    if (!uploaded.ok) throw new Error('Upload to file storage failed');
    return api.post<T>('/storage/complete-upload/' + intent.id, {});
  }

  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    credentials: 'include',
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail ?? 'Upload failed');
  }

  const json = await res.json();
  return (json.data ?? json) as T;
}
