import { cookies } from "next/headers";
import type { NextRequest } from "next/server";

/**
 * The browser talks only to this route. The access token lives in an httpOnly cookie and is added here,
 * so no script on the page, ours or injected, can read it.
 */
const COOKIE = "noble_session";
/** The panel has a session of its own: signing in to the app does not open it, and the two do not disturb each other. */
const PANEL = "noble_panel";
const API = process.env.API_URL ?? "http://127.0.0.1:8000";
const options = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1", path: "/" } as const;

async function forward(request: NextRequest, ctx: RouteContext<"/api/[...path]">) {
  const { path } = await ctx.params;
  if (path.some((p) => p === ".." || p === ".")) return new Response(null, { status: 400 });
  // Together with SameSite, this stops other sites from acting in a member's name.
  if (request.method !== "GET" && request.headers.get("sec-fetch-site") && request.headers.get("sec-fetch-site") !== "same-origin") return new Response(null, { status: 403 });

  const jar = await cookies();
  const panel = path[0] === "admin";
  const token = jar.get(panel ? PANEL : COOKIE)?.value;
  const headers = new Headers({ Accept: "application/json" });
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const type = request.headers.get("content-type");
  if (type) headers.set("Content-Type", type);
  // Rate limits need the member's address. Only believed by the API when this server is in TRUSTED_PROXIES.
  const from = request.headers.get("x-forwarded-for");
  if (from) headers.set("X-Forwarded-For", from);

  const target = `${API}/api/v1/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`;
  let answer: Response;
  try {
    answer = await fetch(target, { method: request.method, headers, redirect: "manual", cache: "no-store", body: request.method === "GET" ? undefined : await request.arrayBuffer() });
  } catch {
    return Response.json({ code: "offline", message: "سرور در دسترس نیست. کمی بعد دوباره امتحان کن." }, { status: 503 });
  }

  const route = path.join("/");
  if (route === "auth/verify" && answer.ok) {
    const { token: fresh, ...rest } = await answer.json();
    jar.set(COOKIE, fresh, { ...options, maxAge: 30 * 86400 });
    return Response.json(rest);
  }
  if (route === "admin/login" && answer.ok) {
    jar.set(PANEL, (await answer.json()).token, { ...options, sameSite: "strict", maxAge: 8 * 3600 });
    return new Response(null, { status: 204 });
  }
  if (panel) { if ((answer.status === 401 && token) || route === "admin/logout") jar.delete(PANEL); }
  else if ((answer.status === 401 && token) || route === "auth/logout" || (route === "me" && request.method === "DELETE" && answer.ok)) jar.delete(COOKIE);

  const out = new Headers();
  for (const h of ["content-type", "cache-control", "content-disposition", "retry-after"]) {
    const v = answer.headers.get(h);
    if (v) out.set(h, v);
  }
  return new Response(answer.status === 204 ? null : answer.body, { status: answer.status, headers: out });
}

export { forward as GET, forward as POST, forward as PUT, forward as DELETE };
