import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { AppButton } from '@/components/ui/AppButton';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Route Not Found');

  return (
    <div className="theme-light flex min-h-screen flex-col items-center justify-center bg-[#F8F8F6] px-6 text-center text-[#111613]">
      <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#1C5D43]">
        ERROR // 404
      </span>
      <h1 className="mt-3 font-editorial text-4xl font-bold tracking-tight sm:text-5xl">
        Route not found
      </h1>
      <p className="mt-3 max-w-md text-sm text-[#646B66]">
        The requested RepairRadar path does not exist or has been relocated.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <AppButton asChild variant="primary">
          <Link to="/">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Return to Homepage
          </Link>
        </AppButton>
        <AppButton asChild variant="outline">
          <Link to="/dashboard">Operations Home</Link>
        </AppButton>
      </div>
    </div>
  );
}
