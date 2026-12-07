import * as React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { logClientError } from '@/lib/errorLogger';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    logClientError({
      category: 'runtime',
      code: 'ERR_UI_RENDER',
      severity: 'fatal',
      summary: `${error.name || 'Error'}: ${info.componentStack ? 'UI render failure' : 'Unhandled exception'}`,
    });
  }

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F8F6] px-4 py-12 font-sans antialiased text-[#111613]">
        <div className="w-full max-w-[460px] rounded-[12px] border border-[#E5E7EB] bg-white p-6 sm:p-8 shadow-[0_8px_24px_rgba(17,22,19,0.06)]">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#E5E7EB] bg-[#FAFAFB] text-[#C9252B]">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-[16px] font-semibold tracking-tight text-[#111827]">
                Something went wrong
              </h1>
              <p className="mt-1 text-[13px] leading-relaxed text-[#4B5563]">
                An unexpected interface error prevented this view from loading. Reloading the page
                usually resolves the issue.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
            <a
              href="/"
              className="inline-flex h-9 items-center justify-center rounded-[6px] border border-[#D1D5DB] bg-white px-4 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB]"
            >
              Return Home
            </a>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[6px] bg-[#111613] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#2B302D] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reload Page</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
