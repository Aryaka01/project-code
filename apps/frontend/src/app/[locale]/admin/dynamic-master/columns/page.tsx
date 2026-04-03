'use client';
import { Suspense } from 'react';
import { DynamicMasterColumn } from '@/components/admin/master/DynamicMasterColumn';
export default function MasterColumnsPage() {
  return <Suspense><DynamicMasterColumn /></Suspense>;
}
