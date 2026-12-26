export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public data: Record<string, unknown> = {}) { super(message); }
}

export async function api<T = void>(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  let r: Response;
  try {
    r = await fetch(`/api${path}`, { method, body: form ? body : body === undefined ? undefined : JSON.stringify(body), headers: form || body === undefined ? {} : { "Content-Type": "application/json" } });
  } catch {
    throw new ApiError(0, "network", "اینترنت وصل نیست.");
  }
  if (r.status === 204) return undefined as T;
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    // Laravel's validation errors: show the first one.
    const first = data.errors && (Object.values(data.errors)[0] as string[])?.[0];
    const fallback = r.status === 429 ? "تعداد درخواست‌ها زیاد بود. کمی صبر کن." : r.status === 401 ? "دوباره وارد شو." : "مشکلی پیش آمد. دوباره امتحان کن.";
    throw new ApiError(r.status, data.code ?? "error", first ?? (data.code ? data.message : fallback), data);
  }
  return data as T;
}

export const errorText = (e: unknown) => (e instanceof ApiError ? e.message : "مشکلی پیش آمد. دوباره امتحان کن.");

/** Pictures come from the API as signed relative links; the browser reaches them through our own /api. */
export const media = (url: string) => url.replace(/^\/api\/v1/, "/api");
