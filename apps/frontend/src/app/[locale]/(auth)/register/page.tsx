import type { Metadata } from "next";
import { headers } from "next/headers";
import { shouldUseNmcTenant } from "@/lib/nmc-routing";
import RegisterForm from "./RegisterForm";

type RegisterPageProps = {
  searchParams: Promise<{ tenant?: string }>;
};

const DEFAULT_REGISTER_TITLE = "Single Window Clerance System";
const NMC_REGISTER_TITLE = "Nashik Muncipal Corportation";

export async function generateMetadata({
  searchParams,
}: RegisterPageProps): Promise<Metadata> {
  const { tenant } = await searchParams;
  const normalizedTenant = String(tenant || "").toLowerCase().trim();
  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const forwardedPrefix = requestHeaders.get("x-forwarded-prefix");
  const useNmcBranding = shouldUseNmcTenant({
    tenant: normalizedTenant,
    host,
    forwardedPrefix,
  });

  return {
    title: useNmcBranding ? NMC_REGISTER_TITLE : DEFAULT_REGISTER_TITLE,
  };
}

export default function RegisterPage() {
  return (
    <section className="auth-wrap">
      <div className="auth-box">
        <RegisterForm />
      </div>
    </section>
  );
}
