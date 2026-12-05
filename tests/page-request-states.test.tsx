import { accessApi } from '../src/core/auth/accessApi';
import { Route as NewSchema } from '../src/routes/_auth.websites.$websiteId.schemas.new';
import type { ComponentType } from 'react';
import { App, ConfigProvider } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route as Websites } from '../src/routes/_auth.websites.index';
import { Route as WebsiteLayout } from '../src/routes/_auth.websites.$websiteId';
import { Route as Schemas } from '../src/routes/_auth.websites.$websiteId.schemas.index';
import { Route as Entries } from '../src/routes/_auth.websites.$websiteId.schemas.$schemaId.index';
import { Route as SchemaEdit } from '../src/routes/_auth.websites.$websiteId.schemas.$schemaId.edit';
import { Route as Editor } from '../src/routes/_auth.websites.$websiteId.schemas.$schemaId.entries.$entryId';
import { Route as Media } from '../src/routes/_auth.websites.$websiteId.media';
import { Route as Profile } from '../src/routes/_auth.profile';
import { Route as Roles } from '../src/routes/_auth.roles.index';
import { Route as RoleEdit } from '../src/routes/_auth.roles.$roleId.edit';
import { Route as Translations } from '../src/routes/_auth.translations';
import { Route as Audit } from '../src/routes/_auth.audit-logs';
import { Route as Explorer } from '../src/routes/_auth.websites.$websiteId.api-explorer';
import { websitesApi } from '../src/features/websites/api';
import { schemasApi } from '../src/features/schemas/api';
import { contentApi } from '../src/features/entries/api';
import { mediaApi } from '../src/features/media/api';
import { authApi } from '../src/features/auth/api';
import { rolesApi } from '../src/features/roles/api';
import { adminUsersApi } from '../src/features/admin-users/api';
import { translationsApi } from '../src/features/translations/api';
import { localesApi } from '../src/features/locales/api';
import { auditLogsApi } from '../src/features/audit-logs/api';

const navigate = vi.hoisted(() => vi.fn());
vi.mock('@tanstack/react-router', async (original) => ({
  ...await original<typeof import('@tanstack/react-router')>(),
  useParams: () => ({ websiteId: 'site', schemaId: 'articles', entryId: 'entry', roleId: 'role' }),
  useNavigate: () => navigate, useMatchRoute: () => () => false,
  useBlocker: () => ({ status: 'idle' }), Outlet: () => <p>Website content</p>,
}));
vi.mock('../src/core/auth/AuthContext', async (original) => ({
  ...await original<typeof import('../src/core/auth/AuthContext')>(),
  useAuth: () => ({ logout: vi.fn() }), useJwtClaims: () => ({ role: 'Super Admin' }),
}));
const website = { id: 'site', name: 'Test site', slug: 'site', defaultLocale: 'en', supportedLocales: ['en'], createdAt: '2026-01-01T00:00:00Z' };
const schema = { id: 'articles', websiteId: 'site', name: 'Articles', slug: 'articles', definition: [], createdAt: website.createdAt };
const entry = { id: 'entry', localizationGroupId: null, websiteId: 'site', schemaId: 'articles', locale: 'en', slug: 'example', status: 'draft' as const, data: {}, createdAt: website.createdAt, updatedAt: website.createdAt };
const role = { id: 'role', description: null, name: 'Editor', permissions: {}, isSystem: false, websiteId: null, websiteName: null, userCount: 0, createdAt: website.createdAt };
const failure = (status?: number) => status ? { response: { status } } : new Error('network disconnected');
function mount(Page: ComponentType) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  render(<ConfigProvider theme={{ token: { motion: false } }}><App>
    <QueryClientProvider client={client}><Page /></QueryClientProvider>
  </App></ConfigProvider>);
  return client;
}
beforeEach(() => {
  navigate.mockClear();
  vi.spyOn(RoleEdit, 'useParams').mockReturnValue({ roleId: 'role' });
  vi.spyOn(websitesApi, 'getAll').mockResolvedValue([website]);
  vi.spyOn(websitesApi, 'getById').mockResolvedValue(website);
  vi.spyOn(websitesApi, 'getSummary').mockResolvedValue({ publishedEntries: 0, draftEntries: 0, mediaCount: 0, mediaSizeBytes: 0, lastAuditAt: null, lastAuditAction: null, lastAuditActor: null });
  vi.spyOn(schemasApi, 'getAll').mockResolvedValue([schema]);
  vi.spyOn(schemasApi, 'getById').mockResolvedValue(schema);
  vi.spyOn(schemasApi, 'getEntries').mockResolvedValue({ data: [], total: 0, page: 1, pageSize: 20, totalPages: 0 });
  vi.spyOn(contentApi, 'getEntry').mockResolvedValue(entry);
  vi.spyOn(contentApi, 'getLocalizations').mockResolvedValue([entry]);
  vi.spyOn(mediaApi, 'getAllFolders').mockResolvedValue([]);
  vi.spyOn(mediaApi, 'getAll').mockResolvedValue([]);
  vi.spyOn(rolesApi, 'getAll').mockResolvedValue([role]);
  vi.spyOn(rolesApi, 'getById').mockResolvedValue(role);
  vi.spyOn(adminUsersApi, 'getAll').mockResolvedValue([]);
  vi.spyOn(translationsApi, 'getAll').mockResolvedValue([]);
  vi.spyOn(localesApi, 'getAll').mockResolvedValue([]);
  vi.spyOn(auditLogsApi, 'getAll').mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 50 });
  vi.spyOn(authApi, 'getMe').mockResolvedValue({ id: 'user', username: 'Alice', email: 'a@example.com', isActive: true, roleId: 'role', roleName: 'Editor', websiteId: 'site', websiteName: 'Test site', createdAt: website.createdAt, avatarUrl: null });
});

const cases: [string, ComponentType, () => void][] = [
  ['websites', Websites.options.component!, () => vi.mocked(websitesApi.getAll).mockRejectedValue(failure(403))],
  ['website layout', WebsiteLayout.options.component!, () => vi.mocked(websitesApi.getById).mockRejectedValue(failure(403))],
  ['schema list', Schemas.options.component!, () => vi.mocked(schemasApi.getAll).mockRejectedValue(failure(403))],
  ['content list', Entries.options.component!, () => vi.mocked(schemasApi.getEntries).mockRejectedValue(failure(403))],
  ['schema editor', SchemaEdit.options.component!, () => vi.mocked(schemasApi.getById).mockRejectedValue(failure(403))],
  ['entry editor', Editor.options.component!, () => vi.mocked(contentApi.getEntry).mockRejectedValue(failure(403))],
  ['entry localizations', Editor.options.component!, () => vi.mocked(contentApi.getLocalizations).mockRejectedValue(failure(403))],
  ['media assets', Media.options.component!, () => vi.mocked(mediaApi.getAll).mockRejectedValue(failure(403))],
  ['media folders', Media.options.component!, () => vi.mocked(mediaApi.getAllFolders).mockRejectedValue(failure(403))],
  ['profile', Profile.options.component!, () => vi.mocked(authApi.getMe).mockRejectedValue(failure(403))],
  ['roles', Roles.options.component!, () => vi.mocked(rolesApi.getAll).mockRejectedValue(failure(403))],
  ['role editor', RoleEdit.options.component!, () => vi.mocked(rolesApi.getById).mockRejectedValue(failure(403))],
  ['translation keys', Translations.options.component!, () => vi.mocked(translationsApi.getAll).mockRejectedValue(failure(403))],
  ['translation languages', Translations.options.component!, () => vi.mocked(localesApi.getAll).mockRejectedValue(failure(403))],
  ['audit logs', Audit.options.component!, () => vi.mocked(auditLogsApi.getAll).mockRejectedValue(failure(403))],
  ['API explorer', Explorer.options.component!, () => vi.mocked(websitesApi.getById).mockRejectedValue(failure(403))],
];
describe('page request failures', () => {
  it.each(cases)('shows access denied for %s instead of empty content or endless loading', async (_name, Page, reject) => {
    reject(); mount(Page);
    expect(await screen.findByRole('alert', { name: 'Access denied' })).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText(/No entries yet|No content types yet|This folder is empty/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });

  it.each([[404, 'Not found'], [undefined, 'Connection error']] as const)('distinguishes a failed schema lookup (%s)', async (status, title) => {
    vi.mocked(schemasApi.getById).mockRejectedValue(failure(status));
    mount(SchemaEdit.options.component!);
    expect(await screen.findByRole('alert', { name: title })).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('retries the websites page and shows real empty content only after a successful response', async () => {
    vi.mocked(websitesApi.getAll).mockRejectedValueOnce(failure()).mockResolvedValueOnce([]);
    mount(Websites.options.component!);
    await screen.findByRole('alert', { name: 'Connection error' });
    expect(screen.queryByText(/No websites/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(screen.getByText(/No websites/)).toBeTruthy();
  });

  it('waits for media assets before declaring a folder empty', async () => {
    let resolve!: (assets: []) => void;
    vi.mocked(mediaApi.getAll).mockImplementationOnce(() => new Promise((done) => { resolve = done; }));
    mount(Media.options.component!);
    expect((await screen.findByText('Loading media library…')).textContent).toContain('Loading media library');
    expect(screen.queryByText(/This folder is empty/)).toBeNull();
    await act(async () => resolve([]));
    expect(await screen.findByText(/This folder is empty/)).toBeTruthy();
  });

  it('does not call dependent entry requests while the website is unavailable', async () => {
    vi.mocked(websitesApi.getById).mockRejectedValueOnce(failure());
    mount(Editor.options.component!);
    await screen.findByRole('alert', { name: 'Connection error' });
    expect(contentApi.getEntry).not.toHaveBeenCalled();
    expect(contentApi.getLocalizations).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('heading', { name: 'Entry Content' })).toBeTruthy();
    expect(contentApi.getEntry).toHaveBeenCalledExactlyOnceWith('site', 'articles', 'entry');
  });

  it('shows user access denied independently of the roles table', async () => {
    vi.mocked(adminUsersApi.getAll).mockRejectedValue(failure(403));
    mount(Roles.options.component!);
    fireEvent.click(screen.getByRole('tab', { name: /Admin Users/ }));
    expect(await screen.findByRole('alert', { name: 'Access denied' })).toBeTruthy();
    expect(screen.queryByText('No data')).toBeNull();
  });

  it('shows language access denied in the language tab', async () => {
    vi.mocked(localesApi.getAll).mockRejectedValue(failure(403));
    mount(Translations.options.component!);
    fireEvent.click(await screen.findByRole('tab', { name: /Languages/ }));
    expect(await screen.findByRole('alert', { name: 'Access denied' })).toBeTruthy();
    expect(screen.queryByText('No data')).toBeNull();
  });

  it('keeps a site usable when its summary fails, and retries without opening the site', async () => {
    vi.mocked(websitesApi.getSummary).mockRejectedValueOnce(failure());
    mount(Websites.options.component!);
    expect(await screen.findByText('Test site')).toBeTruthy();
    await screen.findByRole('alert', { name: 'Connection error' });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Published')).toBeTruthy();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('blocks website creation until language choices can load, then recovers on retry', async () => {
    vi.mocked(localesApi.getAll).mockRejectedValueOnce(failure());
    mount(Websites.options.component!);
    fireEvent.click(await screen.findByRole('button', { name: /New Website/ }));
    await screen.findByRole('alert', { name: 'Connection error' });
    expect((screen.getByRole('button', { name: 'Create Website' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect((screen.getByRole('button', { name: 'Create Website' }) as HTMLButtonElement).disabled).toBe(false));
  });

});


describe('page permissions', () => {
  const read = { read: true, create: false, update: false, delete: false, publish: false };
  function reader() {
    vi.mocked(accessApi.get).mockResolvedValue({ userId: 'reader', websiteId: 'site', isSuperAdmin: false,
      permissions: { schemas: read, websites: read, media: read, roles: read, users: read, content: read } });
  }
  it('shows schema fields as read-only and prevents rejected saves', async () => {
    reader(); const save = vi.spyOn(schemasApi, 'update'); mount(SchemaEdit.options.component!);
    expect((await screen.findByDisplayValue('Articles') as HTMLInputElement).disabled).toBe(true);
    const button = screen.getByRole('button', { name: /Save Changes/ });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(button); expect(save).not.toHaveBeenCalled();
  });
  it('blocks direct navigation to schema creation without Create permission', async () => {
    reader(); const create = vi.spyOn(schemasApi, 'create'); mount(NewSchema.options.component!);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Create Schema/ })).toBeNull();
    expect(create).not.toHaveBeenCalled();
  });
  it('keeps role permissions inspectable but disables changes for readers', async () => {
    reader(); const save = vi.spyOn(rolesApi, 'update'); mount(RoleEdit.options.component!);
    expect((await screen.findByDisplayValue('Editor') as HTMLInputElement).disabled).toBe(true);
    for (const checkbox of screen.getAllByRole('checkbox')) expect((checkbox as HTMLInputElement).disabled).toBe(true);
    for (const button of screen.getAllByRole('button', { name: /Save/ })) expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(save).not.toHaveBeenCalled();
  });
  it('does not expose global controls or keys to an ordinary website reader', async () => {
    reader(); mount(Websites.options.component!);
    await screen.findByText('Test site');
    expect(screen.queryByRole('button', { name: /New Website/ })).toBeNull();
    expect(screen.queryByText('API Key')).toBeNull();
    expect((screen.getByRole('button', { name: 'Edit website' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Delete website' }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('disables uploads, moves, deletes and drag operations in the read-only media library', async () => {
    reader();
    vi.mocked(mediaApi.getAll).mockResolvedValue([{ id: 'asset', websiteId: 'site', folderId: null, fileName: 'photo.png', contentType: 'image/png', sizeBytes: 32, url: '/media/asset', uploadedAt: website.createdAt }]);
    const remove = vi.spyOn(mediaApi, 'delete'); const move = vi.spyOn(mediaApi, 'move'); const upload = vi.spyOn(mediaApi, 'upload');
    mount(Media.options.component!); await screen.findByText('photo.png');
    expect((document.querySelector('input[type="file"]') as HTMLInputElement).disabled).toBe(true);
    expect(document.querySelector('[draggable="true"]')).toBeNull();
    for (const name of ['Move to folder', 'Delete asset']) {
      const button = screen.getByRole('button', { name });
      expect((button as HTMLButtonElement).disabled).toBe(true); fireEvent.click(button);
    }
    expect((screen.getByRole('button', { name: /New Folder$/ }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Copy URL' }) as HTMLButtonElement).disabled).toBe(false);
    expect(remove).not.toHaveBeenCalled(); expect(move).not.toHaveBeenCalled(); expect(upload).not.toHaveBeenCalled();
  });
  it('prevents role managers from granting permissions they do not hold', async () => {
    vi.mocked(accessApi.get).mockResolvedValue({ userId: 'manager', websiteId: 'site', isSuperAdmin: false,
      permissions: { roles: { ...read, update: true }, content: read } });
    vi.mocked(rolesApi.getById).mockResolvedValue({ ...role, websiteId: 'site', permissions: { content: read } });
    mount(RoleEdit.options.component!); await screen.findByDisplayValue('Editor');
    const content = within(screen.getByRole('row', { name: /^Content/ }));
    const boxes = content.getAllByRole('checkbox') as HTMLInputElement[];
    expect(boxes[1].disabled).toBe(false);
    for (const index of [0, 2, 3, 4]) expect(boxes[index].disabled).toBe(true);
    fireEvent.click(content.getByRole('switch'));
    expect(boxes[4].checked).toBe(false);
    expect(screen.getByText('You can grant only permissions that you have.')).toBeTruthy();
  });

  it('creates permitted roles within the manager’s verified website', async () => {
    vi.mocked(accessApi.get).mockResolvedValue({ userId: 'manager', websiteId: 'site', isSuperAdmin: false,
      permissions: { roles: { ...read, create: true } } });
    const create = vi.spyOn(rolesApi, 'create').mockResolvedValue({ ...role, name: 'Reviewer', websiteId: 'site' });
    mount(Roles.options.component!);
    fireEvent.click(await screen.findByRole('button', { name: /New Role/ }));
    fireEvent.change(await screen.findByLabelText('Role Name'), { target: { value: 'Reviewer' } });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(create).toHaveBeenCalledWith(expect.objectContaining({ name: 'Reviewer', websiteId: 'site' }), expect.anything()));
  });
  it('keeps user updates within the manager’s verified website when the website field is hidden', async () => {
    vi.mocked(accessApi.get).mockResolvedValue({ userId: 'manager', websiteId: 'site', isSuperAdmin: false,
      permissions: { roles: read, users: { ...read, update: true } } });
    const user = { id: 'user', username: 'Alice', email: 'a@example.com', isActive: true, roleId: 'role', roleName: 'Editor', websiteId: 'site', websiteName: 'Test site', createdAt: website.createdAt, avatarUrl: null };
    vi.mocked(adminUsersApi.getAll).mockResolvedValue([user]);
    const update = vi.spyOn(adminUsersApi, 'update').mockResolvedValue({ ...user, username: 'Updated reader' });
    mount(Roles.options.component!);
    fireEvent.click(await screen.findByRole('tab', { name: /Admin Users/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    fireEvent.change(await screen.findByLabelText('Username'), { target: { value: 'Updated reader' } });
    fireEvent.submit(screen.getByLabelText('Username').closest('form')!);
    await waitFor(() => expect(update).toHaveBeenCalledWith('user', expect.objectContaining({ username: 'Updated reader', websiteId: 'site' })));
  }, 15000);

});
