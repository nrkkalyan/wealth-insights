// Thin fetch wrapper for the Spring Boot API. In development Vite proxies /api to http://localhost:8080.

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function send(path: string, init: RequestInit | undefined, accept: string): Promise<Response> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { Accept: accept, ...(init?.body ? { 'Content-Type': 'application/json' } : {}), ...init?.headers },
  });
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      if (body?.detail || body?.message) message = body.detail ?? body.message;
    } catch {
      // not JSON: keep the status text
    }
    throw new ApiError(res.status, message);
  }
  return res;
}

/** JSON in, JSON out. A 204 (No Content) answer resolves to undefined. */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await send(path, init, 'application/json');
  return (res.status === 204 ? undefined : res.json()) as Promise<T>;
}

/** For endpoints that answer plain text. */
export async function apiFetchText(path: string, init?: RequestInit): Promise<string> {
  return (await send(path, init, 'text/plain, application/json')).text();
}
