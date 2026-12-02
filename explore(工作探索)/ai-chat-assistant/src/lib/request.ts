const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '/api/v1';

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  const config = (window as any).__EMBED_CONFIG__;
  return config?.token || null;
}

function buildUrl(path: string): string {
  if (path.startsWith('http')) return path;
  const prefix = BASE_PATH.endsWith('/') ? BASE_PATH.slice(0, -1) : BASE_PATH;
  const suffix = path.startsWith('/') ? path : `/${path}`;
  return `${prefix}${suffix}`;
}

function buildHeaders(custom?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...custom };
  const token = getToken();
  if (token) headers['Authorization'] = token;
  return headers;
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) { const text = await res.text().catch(() => ''); throw new Error(`HTTP ${res.status}: ${text || res.statusText}`); }
  const data = await res.json();
  if (data.code !== undefined && data.code !== 0) throw new Error(data.message || `Business error: code=${data.code}`);
  return data.data !== undefined ? data.data : data;
}

export async function get<T = any>(path: string, options?: { headers?: Record<string, string>; signal?: AbortSignal }): Promise<T> {
  const res = await fetch(buildUrl(path), { method: 'GET', headers: buildHeaders(options?.headers), signal: options?.signal });
  return handleResponse<T>(res);
}

export async function post<T = any>(path: string, body?: any, options?: { headers?: Record<string, string>; signal?: AbortSignal }): Promise<T> {
  const res = await fetch(buildUrl(path), { method: 'POST', headers: buildHeaders(options?.headers), body: body ? JSON.stringify(body) : undefined, signal: options?.signal });
  return handleResponse<T>(res);
}

export async function put<T = any>(path: string, body?: any, options?: { headers?: Record<string, string>; signal?: AbortSignal }): Promise<T> {
  const res = await fetch(buildUrl(path), { method: 'PUT', headers: buildHeaders(options?.headers), body: body ? JSON.stringify(body) : undefined, signal: options?.signal });
  return handleResponse<T>(res);
}

export async function del<T = any>(path: string, options?: { headers?: Record<string, string>; signal?: AbortSignal }): Promise<T> {
  const res = await fetch(buildUrl(path), { method: 'DELETE', headers: buildHeaders(options?.headers), signal: options?.signal });
  return handleResponse<T>(res);
}

export async function postStream(path: string, body: any, options?: { headers?: Record<string, string>; signal?: AbortSignal }): Promise<Response> {
  const res = await fetch(buildUrl(path), { method: 'POST', headers: buildHeaders(options?.headers), body: JSON.stringify(body), signal: options?.signal });
  if (!res.ok) { const text = await res.text().catch(() => ''); throw new Error(`HTTP ${res.status}: ${text || res.statusText}`); }
  return res;
}
