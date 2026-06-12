'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';

/**
 * Legacy redirect page for hoarding-permission renewal flow
 * Redirects from /hoarding-permission/[id]/edit to the actual apply form edit route
 */
export default function EditRedirectPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Extract locale from pathname (e.g., /en/investor/hoarding-permission/10886/edit → 'en')
    const localeMatch = pathname.match(/^\/([a-z]{2})(?:\/|$)/);
    const locale = localeMatch ? localeMatch[1] : 'en';

    // Extract service info - default to hoarding service 12224.0
    const serviceId = '12224.0';
    const formTypeId = 1;
    const submissionId = params.id;

    // Build renewal-aware query params
    const queryParams = new URLSearchParams();
    queryParams.set('submissionId', submissionId);
    queryParams.set('mode', 'edit');

    if (searchParams.mode) {
      queryParams.set('originalMode', String(searchParams.mode));
    }
    if (searchParams.renewalStartDate) {
      queryParams.set('renewalStartDate', String(searchParams.renewalStartDate));
    }
    if (searchParams.renewalEndDate) {
      queryParams.set('renewalEndDate', String(searchParams.renewalEndDate));
    }

    // Redirect to apply form in edit mode
    const redirectUrl = `/${locale}/investor/services/${serviceId}/apply/${formTypeId}?${queryParams.toString()}`;
    router.push(redirectUrl);
  }, [router, params, pathname, searchParams]);

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
      <p>Redirecting to application form...</p>
    </div>
  );
}
