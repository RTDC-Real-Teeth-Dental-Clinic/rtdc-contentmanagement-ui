import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './tests/browser',
    testMatch: '**/*.spec.ts',
    fullyParallel: true,
    workers: process.env.CI ? 2 : 3,
    retries: process.env.CI ? 1 : 0,
    reporter: 'list',
    use: {
        baseURL: 'http://127.0.0.1:4173',
        channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome',
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    projects: [
        { name: 'phone-320', use: { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true } },
        { name: 'phone-390', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
        { name: 'tablet-768', use: { viewport: { width: 768, height: 1024 }, hasTouch: true } },
        { name: 'tablet-landscape-1024', use: { viewport: { width: 1024, height: 768 }, hasTouch: true } },
        { name: 'desktop-1280', use: { viewport: { width: 1280, height: 900 } } },
    ],
    webServer: {
        command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',
        url: 'http://127.0.0.1:4173',
        env: { VITE_ENABLE_DEVTOOLS: 'false' },
        reuseExistingServer: !process.env.CI,
    },
});
