'use client';

import { CRMApp } from '@/components/crm/crm-app';
import { CRMErrorBoundary } from '@/components/crm/error-boundary';

export default function Home() {
  return (
    <CRMErrorBoundary module="CRMApp">
      <CRMApp />
    </CRMErrorBoundary>
  );
}
