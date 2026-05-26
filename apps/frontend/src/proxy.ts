import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  buildNmcRegisterPath,
  resolveNmcCitizenLoginUrl,
  shouldUseExternalNmcLogin,
  shouldUseNmcTenant,
} from "@/lib/nmc-routing";

const intlMiddleware = createMiddleware({
  locales: ["en", "hi"],
  defaultLocale: "en",
});

const LOCALE_PATTERN = "(en|hi)";
const ROOT_LOCALE_REGEX = new RegExp(`^(/nmc)?/${LOCALE_PATTERN}/?$`, "i");
const LOGIN_REGEX = new RegExp(`^(/nmc)?/${LOCALE_PATTERN}/login/?$`, "i");
const REGISTER_REGEX = new RegExp(
  `^(/nmc)?/${LOCALE_PATTERN}/register/?$`,
  "i",
);

export default function proxy(request: NextRequest) {
  const { nextUrl } = request;
  const pathname = nextUrl.pathname;
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const forwardedPrefix = request.headers.get("x-forwarded-prefix");
  const protocol =
    request.headers.get("x-forwarded-proto") ?? nextUrl.protocol.replace(":", "");
  const rootMatch = pathname.match(ROOT_LOCALE_REGEX);

  if (rootMatch) {
    const locale = rootMatch[2]?.toLowerCase() || "en";
    const redirectUrl = new URL(
      buildNmcRegisterPath(locale, {
        host,
        pathname,
        forwardedPrefix,
      }),
      request.url,
    );

    return NextResponse.redirect(redirectUrl);
  }

  const loginMatch = pathname.match(LOGIN_REGEX);

  if (loginMatch) {
    const locale = loginMatch[2]?.toLowerCase() || "en";
    const tenant = nextUrl.searchParams.get("tenant");

    if (
      shouldUseExternalNmcLogin({
        forwardedPrefix,
        host,
        locale,
        origin: nextUrl.origin,
        pathname,
        protocol,
        tenant,
      })
    ) {
      return NextResponse.redirect(
        resolveNmcCitizenLoginUrl({
          forwardedPrefix,
          host,
          locale,
          origin: nextUrl.origin,
          pathname,
          protocol,
          tenant,
        }),
      );
    }
  }

  const registerMatch = pathname.match(REGISTER_REGEX);

  if (registerMatch) {
    if (
      shouldUseNmcTenant({
        tenant: nextUrl.searchParams.get("tenant"),
        host,
        pathname,
        forwardedPrefix,
      }) &&
      nextUrl.searchParams.get("tenant") !== "nmc"
    ) {
      const redirectUrl = nextUrl.clone();
      redirectUrl.pathname = buildNmcRegisterPath(
        registerMatch[2]?.toLowerCase() || "en",
        {
          host,
          pathname,
          forwardedPrefix,
        },
      ).replace(/\?.*$/, "");
      redirectUrl.searchParams.set("tenant", "nmc");

      return NextResponse.redirect(redirectUrl);
    }
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};


// frontend build command: export NEXT_PUBLIC_BASE_PATH=/nmc && npm run build
// frontend serve command: export NEXT_PUBLIC_BASE_PATH=/nmc && npm run start 