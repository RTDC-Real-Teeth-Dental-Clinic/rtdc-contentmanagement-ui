import type { ReactNode } from 'react';
import { App, ConfigProvider } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MediaPickerField } from '../src/shared/components/MediaPickerField';
import { RichTextEditor } from '../src/shared/components/RichTextEditor';
import { AppNavbar } from '../src/shared/components/AppNavbar';
import { Route as Media } from '../src/routes/_auth.websites.$websiteId.media';
import { Route as Websites } from '../src/routes/_auth.websites.index';
import { mediaApi } from '../src/features/media/api';
import { websitesApi } from '../src/features/websites/api';
import { localesApi } from '../src/features/locales/api';

const navigate = vi.hoisted(() => vi.fn());
vi.mock('@tanstack/react-router', async (original) => ({
  ...await original<typeof import('@tanstack/react-router')>(),
  useParams: () => ({ websiteId: 'site' }), useNavigate: () => navigate,
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
vi.mock('../src/core/auth/AuthContext', async (original) => ({
  ...await original<typeof import('../src/core/auth/AuthContext')>(),
  useAuth: () => ({ logout: vi.fn() }), useJwtClaims: () => ({ sub: 'Alice' }),
}));
const photo = { id: 'asset', websiteId: 'site', folderId: 'photos', fileName: 'photo.png', contentType: 'image/png', sizeBytes: 32, url: '/media/asset', uploadedAt: '2026-01-01T00:00:00Z' };
const photos = { id: 'photos', websiteId: 'site', parentFolderId: null, name: 'Photos', createdAt: photo.uploadedAt, assetCount: 1, subFolderCount: 0 };
function mount(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<ConfigProvider theme={{ token: { motion: false } }}><App>
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  </App></ConfigProvider>);
}
async function activate(element: HTMLElement, key = '{Enter}') {
  element.focus(); await userEvent.keyboard(key);
}
// Exercise rc-util's real unique IDs; its test IDs collide between focused tooltips and dialogs.
beforeAll(() => vi.stubEnv('NODE_ENV', 'development'));
afterAll(() => vi.unstubAllEnvs());
beforeEach(() => {
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
    matches: query === '(min-width: 1024px)', media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
  }));
  navigate.mockClear();
  vi.spyOn(mediaApi, 'getFolders').mockImplementation(async (_site, folderId) => folderId ? [] : [photos]);
  vi.spyOn(mediaApi, 'getAll').mockImplementation(async (_site, folderId) => folderId ? [photo] : []);
  vi.spyOn(mediaApi, 'getAllFolders').mockResolvedValue([photos]);
  vi.spyOn(mediaApi, 'getById').mockResolvedValue(photo);
  vi.spyOn(websitesApi, 'getAll').mockResolvedValue([{ id: 'site', slug: 'site', name: 'My website', defaultLocale: 'en', supportedLocales: ['en'], createdAt: photo.uploadedAt }]);
  vi.spyOn(websitesApi, 'getSummary').mockResolvedValue({ publishedEntries: 0, draftEntries: 0, mediaCount: 0, mediaSizeBytes: 0, lastAuditAt: null, lastAuditAction: null, lastAuditActor: null });
  vi.spyOn(localesApi, 'getAll').mockResolvedValue([]);
});

describe('keyboard navigation', () => {
  it('opens the media picker by Tab and Enter, selects with Space, and navigates breadcrumbs with Enter', async () => {
    const change = vi.fn(); mount(<MediaPickerField websiteId="site" onChange={change} />);
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /Choose from Media Library/ }));
    await userEvent.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog');
    await activate(await within(dialog).findByRole('button', { name: /Photos/ }));
    const selected = await within(dialog).findByRole('button', { name: 'Select photo.png' });
    await activate(selected, ' ');
    expect(selected.getAttribute('aria-pressed')).toBe('true');
    await activate(within(dialog).getByRole('button', { name: 'Root' }));
    expect(await within(dialog).findByRole('button', { name: /Photos/ })).toBeTruthy();
    await activate(within(dialog).getByRole('button', { name: 'Confirm' }));
    expect(change).toHaveBeenCalledWith('asset');
    expect(mediaApi.getFolders).toHaveBeenCalledWith('site', 'photos');
  });

  it('removes selected media by its accessible name without a mouse', async () => {
    const change = vi.fn(); mount(<MediaPickerField websiteId="site" value="asset" onChange={change} />);
    await activate(await screen.findByRole('button', { name: 'Remove photo.png' }));
    expect(change).toHaveBeenCalledExactlyOnceWith(undefined);
  });

  it('navigates the rich-text image browser and its Root breadcrumb with the keyboard', async () => {
    mount(<RichTextEditor websiteId="site" value="<p>Text</p>" />);
    await activate(await screen.findByRole('button', { name: 'Insert Image' }));
    const dialog = await screen.findByRole('dialog', { name: /Insert Image from Media Library/ });
    await activate(await within(dialog).findByRole('button', { name: /Photos/ }));
    await activate(await within(dialog).findByRole('button', { name: 'Select photo.png' }), ' ');
    expect(within(dialog).getByRole('button', { name: 'Select photo.png' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(dialog).getByRole('textbox', { name: 'Image alternative text' })).toBeTruthy();
    await activate(within(dialog).getByRole('button', { name: 'Root' }));
    expect(await within(dialog).findByRole('button', { name: /Photos/ })).toBeTruthy();
  });

  it('opens media folders and returns to All Media with Enter and Space', async () => {
    const Page = Media.options.component!; mount(<Page />);
    const folders = await screen.findAllByRole('button', { name: 'Open folder Photos' });
    await activate(folders[0]);
    await screen.findByText('photo.png');
    expect(mediaApi.getAll).toHaveBeenCalledWith('site', 'photos');
    await activate(within(screen.getByRole('complementary', { name: 'Media folders' })).getByRole('button', { name: /All Media/ }), ' ');
    await waitFor(() => expect(screen.queryByText('photo.png')).toBeNull());
    expect(mediaApi.getAll).toHaveBeenCalledWith('site', null);
  });

  it('expands folders without navigating or leaving empty disclosure buttons in the tab order', async () => {
    vi.mocked(mediaApi.getAllFolders).mockResolvedValue([{ ...photos, subFolderCount: 1 }, { ...photos, id: 'child', parentFolderId: 'photos', name: 'Nested' }]);
    const Page = Media.options.component!; mount(<Page />);
    const expand = await screen.findByRole('button', { name: 'Expand Photos' });
    await activate(expand, ' ');
    expect(await screen.findByRole('button', { name: 'Open folder Nested' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Collapse Photos' }).getAttribute('aria-expanded')).toBe('true');
    expect(mediaApi.getAll).not.toHaveBeenCalledWith('site', 'photos');
    expect(screen.queryByRole('button', { name: 'Expand Nested' })).toBeNull();
  });

  it('chooses a move destination and completes the move entirely by keyboard', async () => {
    vi.mocked(mediaApi.getAll).mockResolvedValue([{ ...photo, folderId: null }]);
    const move = vi.spyOn(mediaApi, 'move').mockResolvedValue(photo);
    const Page = Media.options.component!; mount(<Page />);
    await activate(await screen.findByRole('button', { name: 'Move to folder' }));
    const dialog = await screen.findByRole('dialog', { name: 'Move "photo.png"' });
    await activate(within(dialog).getByRole('button', { name: 'Photos' }), ' ');
    expect(within(dialog).getByRole('button', { name: 'Photos' }).getAttribute('aria-pressed')).toBe('true');
    await activate(within(dialog).getByRole('button', { name: 'Move' }));
    await waitFor(() => expect(move).toHaveBeenCalledWith('site', 'asset', { folderId: 'photos' }));
  });

  it('opens a website from a named button once, without relying on a clickable card', async () => {
    const Page = Websites.options.component!; mount(<Page />);
    await activate((await screen.findAllByRole('button', { name: 'Open website My website' }))[0]);
    expect(navigate).toHaveBeenCalledExactlyOnceWith({ to: '/websites/$websiteId', params: { websiteId: 'site' } });
  });

  it('opens the account menu using Space and follows My Profile with Enter', async () => {
    mount(<AppNavbar />);
    await activate(await screen.findByRole('button', { name: 'Account menu for Alice' }), ' ');
    const profile = await screen.findByRole('menuitem', { name: /My Profile/ });
    profile.focus();
    // rc-menu uses legacy key codes, which real browsers set but user-event does not.
    fireEvent.keyDown(profile, { key: 'Enter', code: 'Enter', which: 13, keyCode: 13 });
    expect(navigate).toHaveBeenCalledWith({ to: '/profile' });
  });
});
