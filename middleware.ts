import { NextRequest, NextResponse } from "next/server";
import { isLocale } from "@/lib/i18n/locales";
import { updateSession } from "@/lib/supabase/middleware";

function copyRefreshCookies(source: NextResponse, destination: NextResponse) {
  source.cookies.getAll().forEach((cookie) => {
    destination.cookies.set(cookie);
  });
  return destination;
}

export async function middleware(request: NextRequest) {
  let sessionResponse: NextResponse | null = null;
  let authConfigurationAvailable = true;
  try {
    sessionResponse = await updateSession(request);
  } catch {
    authConfigurationAvailable = false;
    sessionResponse = null;
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";

  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // style-src must keep unsafe-inline — Next.js injects inline styles
    // and CSS injection is not an XSS vector.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://res.cloudinary.com https://*.cloudinary.com https://image.mux.com https://*.supabase.co https://maps.googleapis.com https://api.mapbox.com",
    "font-src 'self'",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
    "frame-src 'none'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const { pathname } = request.nextUrl;
  requestHeaders.set("x-buildcore-pathname", pathname);
  if (!authConfigurationAvailable) {
    requestHeaders.set("x-buildcore-auth-state", "unavailable");
  }
  const segments = pathname.split("/");
  const firstSegment = segments[1];
  const cookieLocale = request.cookies.get("buildcore_locale")?.value;
  const locale =
    isLocale(firstSegment)
      ? firstSegment
      : isLocale(cookieLocale)
        ? cookieLocale
        : "en";

  requestHeaders.set("x-buildcore-locale", locale);

  if (
    !isLocale(firstSegment) &&
    !pathname.startsWith("/api") &&
    !pathname.startsWith("/_next") &&
    !pathname.startsWith("/favicon") &&
    !pathname.startsWith("/login") &&
    !pathname.startsWith("/register") &&
    !pathname.startsWith("/forgot-password") &&
    !pathname.startsWith("/reset-password") &&
    !pathname.startsWith("/auth")
  ) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = pathname === "/" ? `/${locale}` : `/${locale}${pathname}`;
    const redirectResponse = NextResponse.redirect(redirectUrl);
    redirectResponse.cookies.set("buildcore_locale", locale, {
      path: "/",
      maxAge: 31536000,
      sameSite: "lax",
    });
    return sessionResponse
      ? copyRefreshCookies(sessionResponse, redirectResponse)
      : redirectResponse;
  }

  if (isLocale(firstSegment)) {
    const rewritenPath = segments.length === 2 ? "/" : `/${segments.slice(2).join("/")}`;
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = rewritenPath;
    const response = NextResponse.rewrite(rewriteUrl, { request: { headers: requestHeaders } });
    response.headers.set("Content-Security-Policy", csp);
    response.cookies.set("buildcore_locale", locale, { path: "/", maxAge: 31536000, sameSite: "lax" });
    return sessionResponse
      ? copyRefreshCookies(sessionResponse, response)
      : response;
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return sessionResponse
    ? copyRefreshCookies(sessionResponse, response)
    : response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};