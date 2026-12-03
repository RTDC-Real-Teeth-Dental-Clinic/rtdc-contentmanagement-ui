import type { Page } from '@playwright/test';

export const editorPath = '/websites/site/schemas/articles/entries/english';
export const website = { id: 'site', slug: 'site', name: 'Regional tourism and destination content management', defaultLocale: 'en', supportedLocales: ['en', 'fr', 'de', 'km'], createdAt: '2026-01-01T00:00:00Z' };
export const schema = { id: 'articles', websiteId: 'site', slug: 'articles', name: 'Articles and visitor information', createdAt: website.createdAt, definition: [
  { name: 'title', type: 'string', required: true }, { name: 'body', type: 'richtext', required: false },
  { name: 'image', type: 'media', mediaAssetType: 'single', required: false },
  { name: 'related_articles', type: 'relation', targetSchemaSlug: 'articles', relationType: 'one-to-many', required: false },
] };
const photo = { id: 'photo', websiteId: 'site', folderId: null, fileName: 'regional-visitor-photography.png', contentType: 'image/png', sizeBytes: 100, url: '/api/media/photo', uploadedAt: website.createdAt };
const folder = { id: 'photos', websiteId: 'site', parentFolderId: null, name: 'Visitor photography and regional galleries', createdAt: website.createdAt, assetCount: 1, subFolderCount: 0 };
const role = { id: 'editor', name: 'Regional content editor', description: 'Maintains visitor information for the regional website', permissions: {}, websiteId: null, websiteName: null, isSystem: false, userCount: 2, createdAt: website.createdAt };
export async function mockCms(page: Page) {
  const entries = [
    { id: 'english', locale: 'en', status: 'published', data: { title: 'English visitor guide', body: '<p>Explore regional destinations and plan your visit.</p>', image: 'photo' } },
    { id: 'french', locale: 'fr', status: 'draft', data: { title: 'French visitor guide', body: '<p>Découvrez les destinations régionales.</p>', image: 'photo' } },
  ].map((entry) => ({ ...entry, websiteId: 'site', schemaId: 'articles', slug: `${entry.locale}-visitor-information-and-regional-destination-guide`, createdAt: website.createdAt, updatedAt: website.createdAt }));
  const writes: { method: string; path: string; body: Record<string, unknown> }[] = [];
  await page.addInitScript(() => {
    const payload = btoa(JSON.stringify({ userId: 'test-admin', sub: 'Test editor', role: 'Super Admin' }));
    localStorage.setItem('jwt', `header.${payload}.test-signature`);
  });
  // Keep layout checks deterministic when Google Fonts is unavailable.
  await page.route((url) => url.hostname !== '127.0.0.1', (route) => route.abort());
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const request = route.request(); const url = new URL(request.url()); const path = url.pathname;
    const method = request.method();
    const json = (value: unknown) => route.fulfill({ status: 200, json: value });
    if (method !== 'GET') {
      const body = request.postDataJSON() as Record<string, unknown> | null;
      writes.push({ method, path, body: body ?? {} });
      const entry = entries.find((item) => path.endsWith(`/${item.id}`));
      if (entry && method === 'PUT') { Object.assign(entry, body); return json(entry); }
      if (method === 'POST' && path.endsWith('/schemas')) return json({ ...schema, ...body });
      if (method === 'POST' && path.endsWith('/folders')) return json({ ...folder, ...body });
      return json({ id: 'created', ...body });
    }
    if (path === '/api/auth/access') return json({ userId: 'test-admin', websiteId: null, isSuperAdmin: true, permissions: {} });
    if (path === '/api/auth/me') return json({ id: 'admin', username: 'Test editor', email: 'editor@example.test', roleId: 'editor', roleName: 'Super Admin', websiteId: null, websiteName: null, isActive: true, avatarUrl: null, createdAt: website.createdAt });
    if (path === '/api/locales') return json(['en', 'fr', 'de', 'km'].map((code, index) => ({ id: code, code, label: ['English', 'French', 'German', 'Khmer'][index], isActive: true })));
    if (path === '/api/admin/websites') return json([website]);
    if (path === '/api/admin/websites/site') return json(website);
    if (path.endsWith('/summary')) return json({ publishedEntries: 12, draftEntries: 4, mediaCount: 7, mediaSizeBytes: 12345, lastAuditAt: website.createdAt, lastAuditAction: 'Update', lastAuditActor: 'Test editor' });
    if (path === '/api/admin/websites/site/schemas') return json([schema]);
    if (path === '/api/admin/websites/site/schemas/articles') return json(schema);
    if (path.endsWith('/entries') || path === '/api/admin/content/site/articles') return json({ data: entries, total: entries.length, page: 1, pageSize: 20, totalPages: 1 });
    if (path.endsWith('/localizations')) return json(entries);
    if (path.endsWith('/relations')) return json([]);
    if (path.startsWith('/api/admin/content/site/articles/')) return json(entries.find((entry) => path.endsWith(`/${entry.id}`)));
    if (path.endsWith('/media/folders/all')) return json([folder]);
    if (path.endsWith('/media/folders')) return json(url.searchParams.get('parentFolderId') ? [] : [folder]);
    if (path.endsWith('/media')) return json([photo]);
    if (path === '/api/admin/websites/site/media/photo') return json(photo);
    if (path === '/api/media/photo') return route.fulfill({ contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX7sAAAAASUVORK5CYII=', 'base64') });
    if (path === '/api/admin/roles') return json([role]);
    if (path.startsWith('/api/admin/roles/')) return json(role);
    if (path === '/api/admin/users') return json([{ id: 'author', username: 'Regional visitor information editor', email: 'regional-editor@example.test', roleId: role.id, roleName: role.name, websiteId: website.id, websiteName: website.name, isActive: true, createdAt: website.createdAt }]);
    if (path === '/api/admin/translations') return json([{ id: 'translation', locale: 'en', key: 'navigation.regional.visitorInformation', value: 'Regional visitor information and destination guides' }]);
    if (path === '/api/admin/audit-logs') return json({ items: [{ id: 'audit', actorId: 'admin', actorName: 'Test editor', action: 'Update', entityType: 'ContentEntry', entityId: 'english', websiteId: 'site', timestamp: website.createdAt }], total: 1, page: 1, pageSize: 50 });
    return route.fulfill({ status: 404, json: { error: `Unmocked test endpoint: ${path}` } });
  });
  return { entries, writes };
}
