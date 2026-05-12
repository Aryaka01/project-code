import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { buildNmcRegisterPath } from "@/lib/nmc-routing";

export default async function HomePageRedirect({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const forwardedPrefix = requestHeaders.get("x-forwarded-prefix");

  redirect(buildNmcRegisterPath(locale, { host, forwardedPrefix }));
}
