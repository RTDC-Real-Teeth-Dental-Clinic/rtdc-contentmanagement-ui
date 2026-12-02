import { useState } from 'react';
import { QueryClient, QueryClientProvider, onlineManager, useQuery } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryBoundary } from '../src/shared/components/QueryBoundary';

const failure = (status?: number) => status ? { response: { status, data: 'private server details' } } : new Error('network disconnected');
function Harness({ load }: { load: () => Promise<string[]> }) {
  const query = useQuery({ queryKey: ['items'], queryFn: load });
  const [draft, setDraft] = useState('');
  return <QueryBoundary queries={[query]} resource="items">
    <input aria-label="Draft" value={draft} onChange={(event) => setDraft(event.target.value)} />
    {query.data?.length ? <p>{query.data.join(', ')}</p> : <p>No items yet</p>}
  </QueryBoundary>;
}
function mount(load: () => Promise<string[]>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><Harness load={load} /></QueryClientProvider>);
  return client;
}
afterEach(() => onlineManager.setOnline(true));

describe('request states', () => {
  it('shows loading until an empty response succeeds', async () => {
    let resolve!: (data: string[]) => void;
    mount(() => new Promise((done) => { resolve = done; }));
    expect(screen.getByRole('status').textContent).toContain('Loading items');
    expect(screen.queryByText('No items yet')).toBeNull();
    await act(async () => resolve([]));
    expect(await screen.findByText('No items yet')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    [401, 'Sign in required'], [403, 'Access denied'], [404, 'Not found'],
    [500, 'Unable to load items'], [undefined, 'Connection error'], [504, 'Connection error'],
  ])('explains failed status %s without showing empty content or a spinner', async (status, title) => {
    mount(vi.fn().mockRejectedValue(failure(status)));
    expect(await screen.findByRole('alert', { name: title })).toBeTruthy();
    expect(screen.queryByText('No items yet')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText(/private server details/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
    if (status === 401) expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/login');
  });

  it('retries a failed request and returns to the real content', async () => {
    let resolve!: (data: string[]) => void;
    const load = vi.fn().mockRejectedValueOnce(failure()).mockImplementationOnce(() => new Promise<string[]>((done) => { resolve = done; }));
    mount(load);
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('status').textContent).toContain('Loading items');
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    await act(async () => resolve(['Recovered content']));
    expect(await screen.findByText('Recovered content')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('keeps the error visible if a retry fails again', async () => {
    const load = vi.fn().mockRejectedValue(failure(500));
    mount(load);
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    await waitFor(() => expect((screen.getByRole('button', { name: 'Retry' }) as HTMLButtonElement).disabled).toBe(false));
    expect(screen.getByRole('alert', { name: 'Unable to load items' })).toBeTruthy();
    expect(screen.queryByText('No items yet')).toBeNull();
  });

  it('keeps cached content and unsaved input mounted through a failed refresh and retry', async () => {
    const load = vi.fn().mockResolvedValueOnce(['Cached content']).mockRejectedValueOnce(failure()).mockResolvedValueOnce(['Fresh content']);
    const client = mount(load);
    await screen.findByText('Cached content');
    const input = screen.getByRole('textbox', { name: 'Draft' });
    fireEvent.change(input, { target: { value: 'Unsaved work' } });
    await act(async () => { await client.invalidateQueries({ queryKey: ['items'] }); });
    expect(await screen.findByRole('alert', { name: 'Connection error' })).toBeTruthy();
    expect(screen.getByText('Cached content')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Draft' })).toBe(input);
    expect((input as HTMLInputElement).value).toBe('Unsaved work');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('Fresh content');
    expect((input as HTMLInputElement).value).toBe('Unsaved work');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([401, 403, 404])('hides cached content after status %s', async (status) => {
    const load = vi.fn().mockResolvedValueOnce(['Sensitive cached content']).mockRejectedValueOnce(failure(status));
    const client = mount(load);
    await screen.findByText('Sensitive cached content');
    await act(async () => { await client.invalidateQueries({ queryKey: ['items'] }); });
    await screen.findByRole('alert');
    expect(screen.queryByText('Sensitive cached content')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('explains offline requests instead of showing an endless initial spinner', async () => {
    onlineManager.setOnline(false);
    const load = vi.fn().mockResolvedValue(['Online again']);
    mount(load);
    expect(await screen.findByRole('alert', { name: 'Connection error' })).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText('No items yet')).toBeNull();
    expect(load).not.toHaveBeenCalled();
    await act(async () => onlineManager.setOnline(true));
    expect(await screen.findByText('Online again')).toBeTruthy();
  });

  it('retries a failed prerequisite without running its disabled dependent request early', async () => {
    let resolve!: (data: string) => void;
    const parent = vi.fn().mockRejectedValueOnce(failure(403)).mockImplementationOnce(() => new Promise<string>((done) => { resolve = done; }));
    const child = vi.fn(async (id: string) => `Content for ${id}`);
    function Dependent() {
      const first = useQuery({ queryKey: ['parent'], queryFn: parent });
      const second = useQuery({ queryKey: ['child', first.data], queryFn: () => child(first.data!), enabled: !!first.data });
      return <QueryBoundary queries={[first, second]} resource="dependent content"><p>{second.data}</p></QueryBoundary>;
    }
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    render(<QueryClientProvider client={client}><Dependent /></QueryClientProvider>);
    await screen.findByRole('alert', { name: 'Access denied' });
    expect(child).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(parent).toHaveBeenCalledTimes(2));
    expect(child).not.toHaveBeenCalled();
    await act(async () => resolve('allowed-site'));
    expect(await screen.findByText('Content for allowed-site')).toBeTruthy();
    expect(child).toHaveBeenCalledExactlyOnceWith('allowed-site');
  });
});
