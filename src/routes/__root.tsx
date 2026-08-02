import { createRootRoute, Outlet } from '@tanstack/react-router';
import { App, ConfigProvider } from 'antd';
import { lazy, Suspense } from 'react';
import { AuthProvider } from '../core/auth/AuthContext';

const TanStackRouterDevtools =
    import.meta.env.DEV
        ? lazy(() =>
            import('@tanstack/router-devtools').then((mod) => ({
                default: mod.TanStackRouterDevtools,
            })),
        )
        : null;

const ReactQueryDevtools =
    import.meta.env.DEV
        ? lazy(() =>
            import('@tanstack/react-query-devtools').then((mod) => ({
                default: mod.ReactQueryDevtools,
            })),
        )
        : null;

const antdTheme = {
    token: {
        colorPrimary: '#213E9A',
        borderRadius: 8,
        fontFamily:
            'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
    },
};

export const Route = createRootRoute({
    component: () => (
        <ConfigProvider theme={antdTheme}>
            <App>
                <AuthProvider>
                    <Outlet />
                    {TanStackRouterDevtools && ReactQueryDevtools && (
                        <Suspense fallback={null}>
                            <TanStackRouterDevtools position="bottom-right" />
                            <ReactQueryDevtools initialIsOpen={false} />
                        </Suspense>
                    )}
                </AuthProvider>
            </App>
        </ConfigProvider>
    ),
});
