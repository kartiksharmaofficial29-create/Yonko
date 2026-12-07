import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from 'axios';
import { Toaster, toast } from 'sonner';
import { AuthProvider } from '@/store/authStore';
import { normalizeApiError } from '@/api/client';
import { TooltipProvider } from '@/components/ui/Tooltip';
import { AppErrorBoundary } from '@/components/common/AppErrorBoundary';
import { AppRouter } from '@/routes/AppRouter';

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      if (axios.isCancel(error)) return;
      if (query.meta?.suppressErrorToast) return;
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (status === 401) return;
      const normalized = normalizeApiError(error);
      toast.error(normalized.title || 'Request failed', {
        id: `query-err-${normalized.status || 'net'}`,
        description: normalized.message,
      });
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      retry: (failureCount, error: unknown) => {
        const status = (error as { response?: { status?: number } })?.response?.status;
        if (status && status >= 400 && status < 500) {
          return false;
        }
        return failureCount < 1;
      },
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider>
            <AppRouter />
            <Toaster
              position="bottom-right"
              toastOptions={{
                style: {
                  background: '#FFFFFF',
                  color: '#111613',
                  border: '1px solid #E5E7EB',
                  borderRadius: '10px',
                  boxShadow: '0 4px 16px rgba(17, 22, 19, 0.08)',
                  fontFamily: '"Inter", system-ui, -apple-system, sans-serif',
                },
              }}
            />
          </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}

export default App;
