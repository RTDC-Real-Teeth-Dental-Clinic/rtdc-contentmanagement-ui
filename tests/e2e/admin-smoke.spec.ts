import { expect, test, type Page } from '@playwright/test';

const website = {
  id: 'site-1',
  name: 'RTDC Demonstration Website With A Long Name',
  slug: 'rtdc-demo',
  apiKey: 'rtdc_live_1234567890abcdef',
  defaultLocale: 'en',
  supportedLocales: ['en', 'km'],
  createdAt: '2026-08-01T00:00:00Z',
};

const schema = {
  id: 'schema-1',
  websiteId: website.id,
  name: 'Articles With Very Long Editorial Names',
  slug: 'articles',
  createdAt: '2026-08-01T00:00:00Z',
  definition: [
    { name: 'title', type: 'string', required: true },
    { name: 'slug', type: 'slug', required: true },
    { name: 'body', type: 'richtext', required: false },
  ],
};

const entry = {
  id: 'entry-1',
  schemaId: schema.id,
  websiteId: website.id,
  slug: 'hello-world',
  status: 'draft',
  locale: 'en',
  localizationGroupId: 'group-1',
  createdAt: '2026-08-01T00:00:00Z',
  updatedAt: '2026-08-01T00:00:00Z',
  data: {
    title: 'Hello from RTDC',
    slug: 'hello-world',
    body: '<p>Safe editorial preview text.</p>',
  },
};

function makeJwt() {
  const payload = {
    sub: 'admin-1',
    name: 'Smoke Tester',
    role: 'Super Admin',
  };
  return `header.${Buffer.from(JSON.stringify(payload)).toString('base64')}.signature`;
}

async function signIn(page: Page) {
  await page.addInitScript((token) => {
    window.localStorage.setItem('jwt', token);
  }, makeJwt());
}

async function mockApi(page: Page) {
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    if (path === '/api/admin/websites') {
      await route.fulfill({ json: [website] });
      return;
    }

    if (path === `/api/admin/websites/${website.id}`) {
      await route.fulfill({ json: website });
      return;
    }

    if (path === `/api/admin/websites/${website.id}/summary`) {
      await route.fulfill({
        json: {
          publishedEntries: 12,
          draftEntries: 3,
          lastAuditAction: 'Entry updated',
          lastAuditActor: 'Smoke Tester',
          lastAuditAt: '2026-08-01T08:00:00Z',
          mediaCount: 0,
          mediaSizeBytes: 0,
        },
      });
      return;
    }

    if (path === `/api/admin/websites/${website.id}/schemas`) {
      await route.fulfill({ json: [schema] });
      return;
    }

    if (path === `/api/admin/websites/${website.id}/schemas/${schema.id}`) {
      await route.fulfill({ json: schema });
      return;
    }

    if (path === `/api/admin/websites/${website.id}/schemas/${schema.id}/entries`) {
      await route.fulfill({
        json: {
          page: 1,
          pageSize: 20,
          total: 1,
          totalPages: 1,
          data: [entry],
        },
      });
      return;
    }

    if (path === `/api/admin/websites/${website.id}/media/folders/all`) {
      await route.fulfill({
        json: [
          {
            id: 'folder-1',
            websiteId: website.id,
            name: 'Campaign Assets',
            parentFolderId: null,
            assetCount: 0,
            subFolderCount: 0,
            createdAt: '2026-08-01T00:00:00Z',
          },
        ],
      });
      return;
    }

    if (path === `/api/admin/websites/${website.id}/media`) {
      await route.fulfill({ json: [] });
      return;
    }

    if (path === `/api/${website.slug}/${schema.slug}/${entry.id}/localizations`) {
      await route.fulfill({ json: [entry] });
      return;
    }

    if (path === `/api/${website.slug}/${schema.slug}/${entry.id}`) {
      await route.fulfill({ json: entry });
      return;
    }

    if (path === `/api/${website.slug}/${schema.slug}` && method === 'GET') {
      await route.fulfill({
        json: {
          page: 1,
          pageSize: 20,
          total: 1,
          totalPages: 1,
          data: [entry],
        },
      });
      return;
    }

    await route.fulfill({ status: 404, json: { message: `No mock for ${method} ${path}` } });
  });
}

async function expectNoHorizontalOverflow(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2),
    )
    .toBe(true);
}

async function openEndpointCatalog(page: Page) {
  const viewport = page.viewportSize();
  if (viewport && viewport.width < 1024) {
    const mobileCatalogButton = page.getByRole('button', { name: /Browse and search endpoints|Endpoints/ }).first();
    await mobileCatalogButton.click();
    await expect(page.getByRole('dialog', { name: 'Endpoint Catalog' })).toBeVisible();
  }
}

async function selectEndpoint(page: Page, search: string, buttonText: string) {
  await openEndpointCatalog(page);
  const viewport = page.viewportSize();
  const catalog = viewport && viewport.width < 1024
    ? page.getByRole('dialog', { name: 'Endpoint Catalog' })
    : page.locator('aside').filter({ hasText: 'Endpoint Catalog' }).first();

  await catalog.locator('input[placeholder="Search endpoints or paths"]').fill(search);
  await catalog.locator('button').filter({ hasText: buttonText }).first().click();
}

test.describe('admin UI smoke', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
    await mockApi(page);
  });

  test('login page renders correctly', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByText('Content Management')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
    await expect(page.getByLabel('Username')).toBeVisible();
  });

  test('websites list cards stay usable', async ({ page }) => {
    await page.goto('/websites');
    await expect(page.getByRole('heading', { name: 'Websites' })).toBeVisible();
    await expect(page.getByText(website.name)).toBeVisible();
    await expect(page.getByText('rtdc-demo')).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });

  test('schema table and entry editor render on the current viewport', async ({ page }) => {
    await page.goto(`/websites/${website.id}/schemas`);
    await expect(page.getByRole('heading', { name: 'Content Types' })).toBeVisible();
    await expect(page.getByRole('button', { name: schema.name, exact: true })).toBeVisible();

    await page.goto(`/websites/${website.id}/schemas/${schema.id}/entries/${entry.id}`);
    await expect(page.getByText('Edit Entry')).toBeVisible();
    await expect(page.locator('input[value="Hello from RTDC"]')).toBeVisible();
    await expect(page.getByRole('button', { name: /Save Draft|Update/ }).first()).toBeVisible();
  });

  test('api explorer can select an endpoint, edit params, and show response', async ({ page }) => {
    await page.goto(`/websites/${website.id}/api-explorer`);
    await expect(page.getByRole('heading', { name: 'API Explorer' })).toBeVisible();

    await selectEndpoint(page, 'List Articles', `List ${schema.name}`);
    await expect(page.getByRole('heading', { name: `List ${schema.name}` })).toBeVisible();
    await page.getByPlaceholder('Enter page', { exact: true }).fill('2');
    await page.getByRole('button', { name: 'Send' }).click();

    await expect(page.locator('strong:visible').filter({ hasText: '200 OK' })).toBeVisible();
    await expect(page.locator('pre:visible').filter({ hasText: 'Hello from RTDC' })).toBeVisible();
    await expect(page.locator('button:visible').filter({ hasText: 'Headers' })).toBeVisible();
  });

  test('api explorer blocks missing required path params', async ({ page }) => {
    await page.goto(`/websites/${website.id}/api-explorer`);
    await selectEndpoint(page, 'by ID', `Get ${schema.name} by ID`);

    await expect(page.getByText(/Missing required path parameter: id/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  test('api explorer blocks invalid JSON bodies', async ({ page }) => {
    await page.goto(`/websites/${website.id}/api-explorer`);
    await selectEndpoint(page, 'Create Articles', `Create ${schema.name}`);

    await page.getByRole('button', { name: 'Body' }).click();
    await page.locator('textarea').fill('{ invalid json');

    await expect(page.locator('.ant-alert-title').filter({ hasText: 'Request body must be valid JSON before sending.' }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  test('media page shows upload UI, folder navigation, and empty states', async ({ page }) => {
    await page.goto(`/websites/${website.id}/media`);
    await expect(page.getByText('Folders').first()).toBeVisible();
    await expect(page.getByText('Click or drag files to upload')).toBeVisible();
    await expect(page.getByText('Campaign Assets').first()).toBeVisible();

    await page.getByText('Campaign Assets').first().click();
    await expect(page.getByRole('heading', { name: 'Campaign Assets' })).toBeVisible();
    await expect(page.getByText(/This folder is empty/)).toBeVisible();
  });
});
