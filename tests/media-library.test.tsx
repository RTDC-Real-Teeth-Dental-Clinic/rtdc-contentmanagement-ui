import { App, ConfigProvider } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route } from '../src/routes/_auth.websites.$websiteId.media';
import { accessApi } from '../src/core/auth/accessApi';
import { mediaApi } from '../src/features/media/api';
import type { MediaAssetResponseDto, MediaFolderResponseDto } from '../src/features/media/types';
import { mediaKeys } from '../src/features/media/queries';

vi.mock('@tanstack/react-router', async (original) => ({
    ...await original<typeof import('@tanstack/react-router')>(),
    useParams: () => ({ websiteId: 'site' }),
}));

const timestamp = '2026-01-01T00:00:00Z';
const folder = (id: string, name: string, parentFolderId: string | null = null): MediaFolderResponseDto =>
    ({ id, name, parentFolderId, websiteId: 'site', createdAt: timestamp, assetCount: 1, subFolderCount: id === 'photos' ? 1 : 0 });
const asset = (id: string, folderId: string | null): MediaAssetResponseDto =>
    ({ id, folderId, websiteId: 'site', fileName: `${id}.pdf`, contentType: 'application/pdf', sizeBytes: 1024,
        url: `/api/media/${id}`, uploadedAt: timestamp });
let folders: MediaFolderResponseDto[];
let assets: MediaAssetResponseDto[];

beforeEach(() => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
        matches: query === '(min-width: 1024px)', media: query, onchange: null,
        addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
    }));
    folders = [folder('photos', 'Photos'), folder('nested', 'Nested', 'photos'), folder('archive', 'Archive')];
    assets = [asset('root', null), asset('photo', 'photos')];
    vi.spyOn(mediaApi, 'getAllFolders').mockImplementation(async () => folders);
    vi.spyOn(mediaApi, 'getAll').mockImplementation(async (_site, folderId) => assets.filter(a => a.folderId === folderId));
    vi.spyOn(mediaApi, 'createFolder').mockImplementation(async (_site, dto) => {
        const created = folder('created', dto.name, dto.parentFolderId ?? null);
        folders = [...folders, created]; return created;
    });
    vi.spyOn(mediaApi, 'renameFolder').mockImplementation(async (_site, id, dto) => {
        const renamed = { ...folders.find(f => f.id === id)!, name: dto.name };
        folders = folders.map(f => f.id === id ? renamed : f); return renamed;
    });
    vi.spyOn(mediaApi, 'deleteFolder').mockImplementation(async (_site, id) => {
        folders = folders.filter(f => f.id !== id); return {} as Awaited<ReturnType<typeof mediaApi.deleteFolder>>;
    });
    vi.spyOn(mediaApi, 'moveFolder').mockImplementation(async (_site, id, dto) => {
        const moved = { ...folders.find(f => f.id === id)!, ...dto };
        folders = folders.map(f => f.id === id ? moved : f); return moved;
    });
    vi.spyOn(mediaApi, 'move').mockImplementation(async (_site, id, dto) => {
        const moved = { ...assets.find(a => a.id === id)!, ...dto };
        assets = assets.map(a => a.id === id ? moved : a); return moved;
    });
    vi.spyOn(mediaApi, 'delete').mockImplementation(async (_site, id) => {
        assets = assets.filter(a => a.id !== id); return {} as Awaited<ReturnType<typeof mediaApi.delete>>;
    });
    vi.spyOn(mediaApi, 'upload').mockImplementation(async (_site, file, folderId) => {
        const uploaded = { ...asset('uploaded', folderId ?? null), fileName: file.name };
        assets = [...assets, uploaded]; return uploaded;
    });
});

function mount({ retainCache = false } = {}) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: retainCache ? Infinity : 0 }, mutations: { retry: false } } });
    const Page = Route.options.component!;
    const view = render(<ConfigProvider theme={{ token: { motion: false } }}><App>
        <QueryClientProvider client={client}><Page /></QueryClientProvider>
    </App></ConfigProvider>);
    return { ...view, client };
}
const sidebar = () => within(screen.getByRole('complementary', { name: 'Media folders' }));
async function openFolder(name: string) {
    fireEvent.click(await sidebar().findByRole('button', { name: `Open folder ${name}` }));
    await screen.findByRole('heading', { name });
}
async function folderMenu(name: string, action: string) {
    await userEvent.click(sidebar().getByRole('button', { name: `Actions for folder ${name}` }));
    await userEvent.click(await screen.findByRole('menuitem', { name: new RegExp(action) }));
}
const folderNode = (name: string) => sidebar().getByRole('button', { name: `Open folder ${name}` }).closest('[draggable]')!;
const dragStart = (element: Element) => fireEvent.dragStart(element, { dataTransfer: { effectAllowed: '' } });

describe('media library operations', () => {
    it('creates inside the selected folder, refreshes its tree, and clears the dialog on success', async () => {
        mount(); await screen.findByText('root.pdf'); await openFolder('Photos');
        fireEvent.click(screen.getByRole('button', { name: /New Folder$/ }));
        const dialog = await screen.findByRole('dialog', { name: 'New folder inside "Photos"' });
        fireEvent.change(within(dialog).getByPlaceholderText('Folder name'), { target: { value: 'New collection' } });
        fireEvent.keyDown(within(dialog).getByPlaceholderText('Folder name'), { key: 'Enter', code: 'Enter', keyCode: 13 });
        await waitFor(() => expect(mediaApi.createFolder).toHaveBeenCalledWith('site', { name: 'New collection', parentFolderId: 'photos' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        expect((await sidebar().findAllByRole('button', { name: 'Open folder New collection' })).length).toBe(1);
        fireEvent.click(screen.getByRole('button', { name: /New Folder$/ }));
        expect((within(await screen.findByRole('dialog')).getByPlaceholderText('Folder name') as HTMLInputElement).value).toBe('');
    });

    it('retains a failed rename for retry and closes only after a successful response', async () => {
        vi.mocked(mediaApi.renameFolder).mockRejectedValueOnce({ response: { data: { error: 'Name already used.' } } });
        mount(); await screen.findByText('root.pdf'); await folderMenu('Photos', 'Rename');
        const dialog = await screen.findByRole('dialog', { name: 'Rename Folder' });
        fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'Travel photos' } });
        fireEvent.click(within(dialog).getByRole('button', { name: 'Rename' }));
        await screen.findByText('Name already used.');
        expect((within(dialog).getByRole('textbox') as HTMLInputElement).value).toBe('Travel photos');
        await waitFor(() => expect((within(dialog).getByRole('button', { name: 'Rename' }) as HTMLButtonElement).disabled).toBe(false));
        fireEvent.click(within(dialog).getByRole('button', { name: 'Rename' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        expect(await sidebar().findByRole('button', { name: 'Open folder Travel photos' })).toBeTruthy();
        expect(mediaApi.renameFolder).toHaveBeenCalledTimes(2);
    });

    it('distinguishes no move destination from root and refreshes source and destination views', async () => {
        // Retain the inactive destination cache to exercise invalidation as well as the visible move.
        const { client } = mount({ retainCache: true }); await screen.findByText('root.pdf'); await openFolder('Photos');
        client.setQueryData(mediaKeys.assets('site', null), [asset('root', null)]);
        fireEvent.click(await screen.findByRole('button', { name: 'Move to folder' }));
        const dialog = await screen.findByRole('dialog', { name: 'Move "photo.pdf"' });
        expect((within(dialog).getByRole('button', { name: 'Move' }) as HTMLButtonElement).disabled).toBe(true);
        fireEvent.click(within(dialog).getByRole('button', { name: 'Root' }));
        expect(within(dialog).getByRole('button', { name: 'Root' }).getAttribute('aria-pressed')).toBe('true');
        fireEvent.click(within(dialog).getByRole('button', { name: 'Move' }));
        await waitFor(() => expect(mediaApi.move).toHaveBeenCalledWith('site', 'photo', { folderId: null }));
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        expect(client.getQueryState(mediaKeys.assets('site', null))?.isInvalidated).toBe(true);
        fireEvent.click(sidebar().getByRole('button', { name: /All Media/ }));
        expect(await screen.findByText('photo.pdf')).toBeTruthy();
        client.clear();
    });

    it('cancels deletion safely and returns to root after deleting the selected folder', async () => {
        mount(); await screen.findByText('root.pdf'); await openFolder('Photos');
        await folderMenu('Photos', 'Delete');
        fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        expect(mediaApi.deleteFolder).not.toHaveBeenCalled();
        await folderMenu('Photos', 'Delete');
        fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }));
        await waitFor(() => expect(mediaApi.deleteFolder).toHaveBeenCalledWith('site', 'photos'));
        expect(await screen.findByRole('heading', { name: 'All Media' })).toBeTruthy();
        expect(await screen.findByText('root.pdf')).toBeTruthy();
    });

    it('uploads into the selected folder and displays the returned asset', async () => {
        const { container } = mount(); await screen.findByText('root.pdf'); await openFolder('Photos');
        const file = new File(['PDF fixture'], 'new-document.pdf', { type: 'application/pdf' });
        fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });
        await waitFor(() => expect(mediaApi.upload).toHaveBeenCalledWith('site', file, 'photos'));
        expect(await screen.findByText('new-document.pdf')).toBeTruthy();
    });

    it('prevents folder drops into self, descendants, and the current parent', async () => {
        mount(); await screen.findByText('root.pdf');
        fireEvent.click(sidebar().getByRole('button', { name: 'Expand Photos' }));
        for (const target of [folderNode('Photos'), folderNode('Nested'), sidebar().getByRole('button', { name: /All Media/ })]) {
            dragStart(folderNode('Photos')); fireEvent.dragEnter(target); fireEvent.drop(target); fireEvent.dragEnd(folderNode('Photos'));
        }
        expect(mediaApi.moveFolder).not.toHaveBeenCalled();
    });

    it('moves folders and assets to valid drop targets', async () => {
        mount(); await screen.findByText('root.pdf');
        dragStart(folderNode('Photos')); fireEvent.drop(folderNode('Archive'));
        await waitFor(() => expect(mediaApi.moveFolder).toHaveBeenCalledWith('site', 'photos', { parentFolderId: 'archive' }));
        const rootAsset = screen.getByText('root.pdf').closest('[draggable]')!;
        dragStart(rootAsset); fireEvent.drop(folderNode('Archive'));
        await waitFor(() => expect(mediaApi.move).toHaveBeenCalledWith('site', 'root', { folderId: 'archive' }));
    });

    it('blocks a pending folder dialog after permissions are revoked, including Enter submission', async () => {
        const { client } = mount(); await screen.findByText('root.pdf');
        fireEvent.click(screen.getByRole('button', { name: /New Folder$/ }));
        const dialog = await screen.findByRole('dialog');
        const input = within(dialog).getByPlaceholderText('Folder name');
        fireEvent.change(input, { target: { value: 'Unauthorized' } });
        vi.mocked(accessApi.get).mockResolvedValue({ userId: 'reader', websiteId: 'site', isSuperAdmin: false,
            permissions: { media: { read: true, create: false, update: false, delete: false, publish: false } } });
        await act(async () => { await client.invalidateQueries({ queryKey: ['admin-access'] }); });
        await waitFor(() => expect((within(dialog).getByRole('button', { name: 'Create' }) as HTMLButtonElement).disabled).toBe(true));
        fireEvent.keyDown(input, { key: 'Enter', code: 'Enter', keyCode: 13 });
        await waitFor(() => expect(screen.getByText('Failed to create folder.')).toBeTruthy());
        expect(mediaApi.createFolder).not.toHaveBeenCalled();
    });
});
