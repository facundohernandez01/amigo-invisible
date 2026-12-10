// La UI usa esta clase para forzar un nuevo login cuando el ID token falla.
export class ApiUnauthorizedError extends Error {}

interface ApiFetchOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH';
  body?: unknown;
  token?: string | null;
}

export async function apiFetch<T>(url: string, options: ApiFetchOptions = {}): Promise<T> {
  const response = await fetch(url, {
    method: options.method ?? 'GET',
    headers: {
      ...(options.body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) {
    const message = data?.error ?? 'No pudimos completar la operación. Probá de nuevo.';
    if (response.status === 401) throw new ApiUnauthorizedError(message);
    throw new Error(message);
  }
  return data as T;
}
