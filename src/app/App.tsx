import { ApiError } from '@cnewbywa/web-common';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, type RouterHistory } from '@tanstack/react-router';
import { I18nextProvider } from 'react-i18next';
import { createI18n } from './i18n.ts';
import { createAppRouter } from './router.tsx';

export function createApp(history?: RouterHistory) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // An answer such as 401 or 404 will not change by asking again.
        retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
        staleTime: 30_000,
      },
    },
  });
  return { queryClient, i18n: createI18n(), router: createAppRouter(history) };
}

export function App({ queryClient, i18n, router }: ReturnType<typeof createApp>) {
  return (
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </I18nextProvider>
  );
}
