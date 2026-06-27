import { mockApiPost } from "./mockApi";

const MOCK_API = false;

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function withRetry<T>(
  fn: () => Promise<T>,
  signal?: AbortSignal,
  maxRetries = 2,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") throw err;
      if (signal?.aborted) throw err;
      // Client errors (4xx) are caused by the request itself and will fail identically on retry.
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) throw err;
      lastError = err;
      if (attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

export async function apiPost<T>(
  path: string,
  body: unknown,
  signal?: AbortSignal,
): Promise<T> {
  if (MOCK_API) return mockApiPost(path, body) as Promise<T>;
  return withRetry(async () => {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
      signal,
    });
    if (!res.ok) throw new ApiError(res.status, `API error ${res.status}: ${path}`);
    return res.json() as Promise<T>;
  }, signal);
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  return withRetry(async () => {
    const res = await fetch(path, { credentials: "include", signal });
    if (!res.ok) throw new ApiError(res.status, `API error ${res.status}: ${path}`);
    return res.json() as Promise<T>;
  }, signal);
}

export async function apiDelete(path: string): Promise<void> {
  const res = await fetch(path, { method: "DELETE", credentials: "include" });
  if (!res.ok) throw new Error(`API error ${res.status}: ${path}`);
}

export async function apiPatch<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new ApiError(res.status, `API error ${res.status}: ${path}`);
  return res.json() as Promise<T>;
}
