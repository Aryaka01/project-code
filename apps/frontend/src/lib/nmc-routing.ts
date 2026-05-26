const NMC_CITIZEN_LOGIN_PATH = "/upyog-ui/citizen/login";
const NMC_DEPARTMENT_LOGIN_PATH = "/upyog-ui/employee/user/login";
const NMC_BASE_PATH = "/nmc";
const NMC_HOST_SUFFIX = ".nmc.gov.in";
const NMC_DEV_UPYOG_ORIGIN = "https://dev-upyog.nmc.gov.in";
const NMC_STAGING_UPYOG_ORIGIN = "https://staging-upyog.nmc.gov.in";
const NMC_PRODUCTION_UPYOG_ORIGIN = "https://mynashik.nmc.gov.in";

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export type NmcRoutingOptions = {
  forwardedPrefix?: string | null;
  host?: string | null;
  locale?: string | null;
  origin?: string | null;
  pathname?: string | null;
  protocol?: string | null;
  tenant?: string | null;
};

function parseUrlLike(value: string): URL | null {
  const input = value.trim();

  if (!input) {
    return null;
  }

  try {
    return new URL(input.includes("://") ? input : `https://${input}`);
  } catch {
    return null;
  }
}

function normalizeLocale(locale?: string | null): string {
  return String(locale || "en").trim().replace(/^\/+|\/+$/g, "") || "en";
}

function normalizeHostname(hostLike?: string | null): string {
  const parsed = parseUrlLike(String(hostLike || ""));

  if (parsed) {
    return parsed.hostname.toLowerCase();
  }

  return String(hostLike || "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .split("/")[0]
    .split(":")[0]
    .toLowerCase();
}

function normalizePrefix(prefix?: string | null): string {
  const trimmed = String(prefix || "").trim();

  if (!trimmed || trimmed === "/") {
    return "";
  }

  const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withLeadingSlash.endsWith("/")
    ? withLeadingSlash.slice(0, -1)
    : withLeadingSlash;
}

function normalizePathname(pathname?: string | null): string {
  const trimmed = String(pathname || "").trim();
  return trimmed || "/";
}

function normalizeProtocol(protocol?: string | null): string {
  const trimmed = String(protocol || "").trim().replace(/:$/, "");
  return trimmed || "https";
}

function normalizeEnvironment(value?: string | null): string {
  return String(value || "").trim().toLowerCase();
}

function resolveOrigin(options: NmcRoutingOptions = {}): string | null {
  const originFromInput = String(options.origin || "").trim();
  const parsedOrigin = parseUrlLike(originFromInput);

  if (parsedOrigin) {
    return parsedOrigin.origin;
  }

  const hostname = normalizeHostname(options.host);
  if (!hostname) {
    return null;
  }

  return `${normalizeProtocol(options.protocol)}://${String(options.host || "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .split("/")[0]}`;
}

export function isLocalHost(hostLike?: string | null): boolean {
  return LOCAL_HOSTNAMES.has(normalizeHostname(hostLike));
}

export function isNmcHost(hostLike?: string | null): boolean {
  const hostname = normalizeHostname(hostLike);
  return hostname === "nmc.gov.in" || hostname.endsWith(NMC_HOST_SUFFIX);
}

export function resolveNmcBasePath(options: NmcRoutingOptions = {}): string {
  const forwardedPrefix = normalizePrefix(options.forwardedPrefix);

  if (forwardedPrefix) {
    return forwardedPrefix;
  }

  const pathname = normalizePathname(options.pathname);
  if (pathname === NMC_BASE_PATH || pathname.startsWith(`${NMC_BASE_PATH}/`)) {
    return NMC_BASE_PATH;
  }

  return isNmcHost(options.host) ? NMC_BASE_PATH : "";
}

export function shouldUseNmcTenant(
  options: NmcRoutingOptions = {},
): boolean {
  const normalizedTenant = String(options.tenant || "").trim().toLowerCase();

  if (normalizedTenant === "nmc") {
    return true;
  }

  return Boolean(resolveNmcBasePath(options));
}

export function buildNmcRegisterPath(
  locale: string,
  options: NmcRoutingOptions = {},
): string {
  const normalizedLocale = normalizeLocale(locale);
  const basePath = resolveNmcBasePath(options);

  return `${basePath}/${normalizedLocale}/register?tenant=nmc`;
}

export function buildNmcLocalLoginPath(
  locale: string,
  options: NmcRoutingOptions = {},
): string {
  const normalizedLocale = normalizeLocale(locale);
  const basePath = resolveNmcBasePath(options);

  return `${basePath}/${normalizedLocale}/login?tenant=nmc`;
}

export function shouldUseExternalNmcLogin(
  options: NmcRoutingOptions = {},
): boolean {
  const origin = resolveOrigin(options);

  if (origin && isLocalHost(origin)) {
    return false;
  }

  if (isLocalHost(options.host)) {
    return false;
  }

  return shouldUseNmcTenant(options);
}

function resolveConfiguredNmcUpyogOrigin(): string | null {
  const configuredValue =
    process.env.NEXT_PUBLIC_NMC_UPYOG_ORIGIN?.trim() ||
    process.env.NEXT_PUBLIC_NMC_UPYOG_LOGIN_URL?.trim() ||
    "";
  const parsed = parseUrlLike(configuredValue);

  return parsed?.origin || null;
}

export function resolveNmcUpyogOrigin(
  options: NmcRoutingOptions = {},
): string | null {
  const configuredOrigin = resolveConfiguredNmcUpyogOrigin();
  if (configuredOrigin) {
    return configuredOrigin;
  }

  const origin = resolveOrigin(options);

  if (origin && isLocalHost(origin)) {
    return null;
  }

  const hostname = normalizeHostname(options.host || origin);
  if (isLocalHost(hostname)) {
    return null;
  }

  if (hostname === "mynashik.nmc.gov.in") {
    return NMC_PRODUCTION_UPYOG_ORIGIN;
  }

  if (hostname === "staging-upyog.nmc.gov.in") {
    return NMC_STAGING_UPYOG_ORIGIN;
  }

  if (hostname === "dev-upyog.nmc.gov.in") {
    return NMC_DEV_UPYOG_ORIGIN;
  }

  const environment = normalizeEnvironment(
    process.env.NEXT_PUBLIC_ENVIRONMENT,
  );

  if (environment === "production" || environment === "prod") {
    return NMC_PRODUCTION_UPYOG_ORIGIN;
  }

  if (environment === "staging" || environment === "stage") {
    return NMC_STAGING_UPYOG_ORIGIN;
  }

  if (isNmcHost(hostname) && origin) {
    return origin;
  }

  return NMC_DEV_UPYOG_ORIGIN;
}

export function resolveNmcCitizenLoginUrl(
  options: NmcRoutingOptions = {},
): string {
  const locale = normalizeLocale(options.locale);

  if (!shouldUseExternalNmcLogin(options)) {
    return buildNmcLocalLoginPath(locale, options);
  }

  const upyogOrigin = resolveNmcUpyogOrigin(options);
  if (!upyogOrigin) {
    return buildNmcLocalLoginPath(locale, options);
  }

  return `${upyogOrigin}${NMC_CITIZEN_LOGIN_PATH}`;
}

export function resolveNmcDepartmentLoginUrl(
  options: NmcRoutingOptions = {},
): string {
  const locale = normalizeLocale(options.locale);

  if (!shouldUseExternalNmcLogin(options)) {
    return buildNmcLocalLoginPath(locale, options);
  }

  const upyogOrigin = resolveNmcUpyogOrigin(options);
  if (!upyogOrigin) {
    return buildNmcLocalLoginPath(locale, options);
  }

  return `${upyogOrigin}${NMC_DEPARTMENT_LOGIN_PATH}`;
}
