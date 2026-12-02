import type { ReactNode } from 'react';
import { ConfigProvider } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MediaPickerField } from '../src/shared/components/MediaPickerField';
import { MediaThumbnail } from '../src/shared/components/MediaThumbnail';
import { RichTextEditor } from '../src/shared/components/RichTextEditor';
import { mediaApi } from '../src/features/media/api';

const asset = { id: 'asset', websiteId: 'site', folderId: null, fileName: 'photo.png', contentType: 'image/png', sizeBytes: 32, url: '/media/asset', uploadedAt: '2026-01-01T00:00:00Z' };
function mount(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<ConfigProvider theme={{ token: { motion: false } }}><QueryClientProvider client={client}>{children}</QueryClientProvider></ConfigProvider>);
}
beforeEach(() => {
  vi.spyOn(mediaApi, 'getFolders').mockResolvedValue([]);
  vi.spyOn(mediaApi, 'getAll').mockResolvedValue([]);
  vi.spyOn(mediaApi, 'getById').mockResolvedValue(asset);
});
describe('media request states', () => {
  it('keeps a failed selected media lookup from looking like an unset field', async () => {
    const onChange = vi.fn();
    vi.mocked(mediaApi.getById).mockRejectedValueOnce(new Error('disconnected'));
    mount(<MediaPickerField websiteId="site" value="asset" onChange={onChange} />);
    expect(await screen.findByRole('alert', { name: 'Connection error' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Choose from Media Library/ })).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByAltText('photo.png')).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('retries a denied media browser request without showing an empty folder', async () => {
    vi.mocked(mediaApi.getFolders).mockRejectedValueOnce({ response: { status: 403 } });
    mount(<MediaPickerField websiteId="site" />);
    fireEvent.click(screen.getByRole('button', { name: /Choose from Media Library/ }));
    expect(await screen.findByRole('alert', { name: 'Access denied' })).toBeTruthy();
    expect(screen.queryByText('This folder is empty')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('This folder is empty')).toBeTruthy();
  });

  it('waits for browser assets before showing an empty folder', async () => {
    let resolve!: (assets: []) => void;
    vi.mocked(mediaApi.getAll).mockImplementationOnce(() => new Promise((done) => { resolve = done; }));
    mount(<MediaPickerField websiteId="site" />);
    fireEvent.click(screen.getByRole('button', { name: /Choose from Media Library/ }));
    expect((await screen.findByRole('status')).textContent).toContain('Loading media library');
    expect(screen.queryByText('This folder is empty')).toBeNull();
    await act(async () => resolve([]));
    expect(await screen.findByText('This folder is empty')).toBeTruthy();
  });

  it.each([[403, 'Access denied'], [404, 'Not found'], [undefined, 'Connection error']] as const)('labels and retries failed thumbnails (%s)', async (status, title) => {
    vi.mocked(mediaApi.getById).mockRejectedValueOnce(status ? { response: { status } } : new Error('disconnected'));
    mount(<MediaThumbnail websiteId="site" value="asset" />);
    fireEvent.click(await screen.findByRole('button', { name: `${title}. Retry media preview` }));
    expect(await screen.findByAltText('photo.png')).toBeTruthy();
  });

  it('shows a recoverable error inside the rich text image browser', async () => {
    vi.mocked(mediaApi.getAll).mockRejectedValueOnce(new Error('disconnected'));
    mount(<RichTextEditor websiteId="site" value="<p>Existing text</p>" />);
    fireEvent.mouseDown(await screen.findByRole('button', { name: 'Insert Image' }));
    expect(await screen.findByRole('alert', { name: 'Connection error' })).toBeTruthy();
    expect(screen.queryByText('No images in this folder')).toBeNull();
    expect(screen.getByText('Existing text')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No images in this folder')).toBeTruthy();
  });
});
