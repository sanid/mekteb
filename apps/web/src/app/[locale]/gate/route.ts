import { NextRequest, NextResponse } from "next/server";

import { checkRateLimit } from "@/lib/rate-limit";
import { checkGatePassword, GATE_COOKIE } from "@/lib/site-gate";

/**
 * Where to go after the gate: a path on this site only. `new URL()` would
 * happily follow an absolute or protocol-relative value (`https://evil.example`,
 * `//evil.example`, `/\evil.example`) off the site.
 */
function safeRedirectPath(value: FormDataEntryValue | null): string {
  const path = String(value ?? "/");
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return "/";
  return path;
}

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const password = String(formData.get("password") ?? "");
  const redirectTo = safeRedirectPath(formData.get("redirect"));

  const url = new URL(redirectTo, request.url);
  if (url.origin !== new URL(request.url).origin) url.href = new URL("/", request.url).href;

  // Ten guesses per quarter hour per address: the gate guards nothing
  // sensitive, but an unthrottled password form invites brute force.
  const limit = await checkRateLimit({ bucket: "site-gate", windowMs: 15 * 60 * 1000, maxRequests: 10 });
  const token = limit.allowed ? checkGatePassword(password) : null;

  if (token) {
    const response = NextResponse.redirect(url);
    response.cookies.set(GATE_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: "/",
    });
    return response;
  }

  url.searchParams.set("gate_error", "1");
  return NextResponse.redirect(url);
}
