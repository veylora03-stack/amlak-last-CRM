'use client';

import React, { Component, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  module?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class CRMErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // Log error for debugging
    console.error(`[CRM Error Boundary${this.props.module ? ` - ${this.props.module}` : ''}]`, error, errorInfo);
    // Also send error to server for debugging
    try {
      fetch('/api/audit-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ERROR_BOUNDARY',
          entityType: this.props.module || 'Unknown',
          entityId: 'client-error',
          newValue: JSON.stringify({
            message: error.message,
            stack: error.stack?.substring(0, 500),
            componentStack: errorInfo.componentStack?.substring(0, 500),
          }),
        }),
      }).catch(() => {});
    } catch {}
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="crm-error-boundary" dir="rtl">
          <div className="crm-error-boundary-icon">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h3 className="crm-error-boundary-title">
            خطای غیرمنتظره
          </h3>
          <p className="crm-error-boundary-message">
            {this.props.module
              ? `در بخش «${this.props.module}» مشکلی پیش آمده. لطفاً دوباره تلاش کنید.`
              : 'مشکلی در نمایش اطلاعات پیش آمده. لطفاً دوباره تلاش کنید.'
            }
          </p>
          <div className="crm-error-boundary-actions">
            <Button
              onClick={this.handleRetry}
              className="crm-btn-primary text-sm px-4 py-2 flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              تلاش دوباره
            </Button>
          </div>
          {/* Show error details for debugging (always show in preview) */}
          {this.state.error && (
            <details className="mt-4 text-xs text-muted-foreground bg-crm-surface border border-crm-border rounded-lg p-4 max-w-lg" open>
              <summary className="cursor-pointer font-medium mb-2">جزئیات خطا</summary>
              <pre className="whitespace-pre-wrap break-words leading-relaxed" dir="ltr">
                {this.state.error.message}
                {'\n'}
                {this.state.error.stack?.substring(0, 1000)}
              </pre>
            </details>
          )}
        </div>
      );
    }

    return this.props.children;
  }
}
