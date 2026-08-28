'use client';

import { useEffect } from 'react';

/**
 * global-error.tsx — catches errors in the ROOT layout.
 *
 * Unlike error.tsx, this replaces the ENTIRE page (including the layout),
 * so it must define its own <html> and <body> tags.
 *
 * This is the last line of defense for unrecoverable errors
 * (e.g., layout throws during render, or the error boundary itself fails).
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[Global Error Boundary]', error);
  }, [error]);

  return (
    <html lang="fa" dir="rtl">
      <body style={{
        margin: 0,
        padding: 0,
        fontFamily: "'Vazirmatn', system-ui, sans-serif",
        backgroundColor: '#0f172a',
        color: '#e2e8f0',
      }}>
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          gap: '16px',
          padding: '32px',
          textAlign: 'center',
        }}>
          <div style={{
            fontSize: '48px',
            marginBottom: '8px',
          }}>
            ⚠️
          </div>
          <h2 style={{
            fontSize: '20px',
            fontWeight: 600,
            margin: 0,
          }}>
            خطای بحرانی
          </h2>
          <p style={{
            fontSize: '14px',
            color: '#94a3b8',
            maxWidth: '400px',
            margin: 0,
          }}>
            خطای غیرقابل بازیابی در سطح اصلی برنامه رخ داده. لطفاً صفحه را بازگذاری کنید.
          </p>
          <button
            onClick={reset}
            style={{
              marginTop: '16px',
              padding: '8px 24px',
              borderRadius: '8px',
              border: '1px solid #334155',
              backgroundColor: '#1e293b',
              color: '#e2e8f0',
              cursor: 'pointer',
              fontSize: '14px',
            }}
          >
            بازگذاری صفحه
          </button>
          {error.digest && (
            <p style={{ fontSize: '12px', color: '#64748b', direction: 'ltr' }}>
              Error ID: {error.digest}
            </p>
          )}
        </div>
      </body>
    </html>
  );
}
