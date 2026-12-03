import { useEffect, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { accessApi, type AdminAccess } from '../src/core/auth/accessApi';
import { usePermissions } from '../src/core/auth/usePermissions';
import { usePermissionMutation } from '../src/core/auth/usePermissionMutation';
import { PermissionScope } from '../src/shared/components/PermissionScope';
import { PermissionButton } from '../src/shared/components/PermissionButton';

const readOnly: AdminAccess = { userId: 'reader', websiteId: 'site', isSuperAdmin: false,
  permissions: { content: { read: true, create: false, update: false, delete: false, publish: false } } };
const editor: AdminAccess = { ...readOnly, permissions: { content: { ...readOnly.permissions.content, create: true, update: true, delete: true } } };
function mount(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}>{children}</QueryClientProvider>);
  return client;
}
afterEach(() => localStorage.clear());

describe('permission-aware controls', () => {
  it('waits for verified permissions before mounting protected controls', async () => {
    let resolve!: (access: AdminAccess) => void;
    vi.mocked(accessApi.get).mockImplementation(() => new Promise((done) => { resolve = done; }));
    mount(<PermissionScope module="content" websiteId="site"><PermissionButton permission="update">Save</PermissionButton></PermissionScope>);
    expect(screen.getByRole('status').textContent).toContain('Loading permissions');
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    await act(async () => resolve(readOnly));
    expect((await screen.findByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Read-only access')).toBeTruthy();
  });

  it('explains denied actions and prevents a click from calling a write', async () => {
    vi.mocked(accessApi.get).mockResolvedValue(readOnly);
    const write = vi.fn();
    mount(<PermissionScope module="content" websiteId="site"><PermissionButton permission="update" onClick={write}>Save</PermissionButton></PermissionScope>);
    const save = await screen.findByRole('button', { name: 'Save' });
    expect(save.getAttribute('aria-description')).toContain('Update permission for content');
    fireEvent.click(save);
    expect(write).not.toHaveBeenCalled();
  });

  it('requires Publish for every change to live content, including deletion', async () => {
    vi.mocked(accessApi.get).mockResolvedValue(editor);
    const write = vi.fn();
    mount(<PermissionScope module="content" websiteId="site">
      <PermissionButton permission="update" onClick={write}>Save draft</PermissionButton>
      <PermissionButton permission="update" published onClick={write}>Update live</PermissionButton>
      <PermissionButton permission="delete" published onClick={write}>Delete live</PermissionButton>
    </PermissionScope>);
    fireEvent.click(await screen.findByRole('button', { name: 'Save draft' }));
    for (const name of ['Update live', 'Delete live']) {
      const button = screen.getByRole('button', { name });
      expect((button as HTMLButtonElement).disabled).toBe(true);
      expect(button.getAttribute('aria-description')).toContain('Publish permission');
      fireEvent.click(button);
    }
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('does not grant global access from a Super Admin name in the token', async () => {
    localStorage.setItem('jwt', `header.${btoa(JSON.stringify({ userId: 'reader', role: 'Super Admin' }))}.signature`);
    vi.mocked(accessApi.get).mockResolvedValue(editor);
    mount(<PermissionScope module="content" websiteId="site"><PermissionButton permission="create" superAdmin>Global action</PermissionButton></PermissionScope>);
    const button = await screen.findByRole('button', { name: 'Global action' });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(button.getAttribute('aria-description')).toContain('Only Super Admins');
  });

  it('blocks another website before mounting its data or write controls', async () => {
    vi.mocked(accessApi.get).mockResolvedValue(editor);
    mount(<PermissionScope module="content" websiteId="other-site"><p>Private site content</p></PermissionScope>);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText('Private site content')).toBeNull();
  });

  it('fails closed on a permission lookup outage and recovers on retry', async () => {
    vi.mocked(accessApi.get).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(editor);
    mount(<PermissionScope module="content" websiteId="site"><PermissionButton permission="update">Save</PermissionButton></PermissionScope>);
    await screen.findByRole('alert', { name: 'Connection error' });
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect((await screen.findByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('removes write access when current permissions change', async () => {
    vi.mocked(accessApi.get).mockResolvedValueOnce(editor).mockResolvedValueOnce(readOnly);
    const client = mount(<PermissionScope module="content" websiteId="site"><PermissionButton permission="update">Save</PermissionButton></PermissionScope>);
    expect((await screen.findByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(false);
    await act(async () => { await client.invalidateQueries({ queryKey: ['admin-access'] }); });
    await waitFor(() => expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true));
  });

  it('keeps work mounted but disables writes after a failed permission revalidation', async () => {
    vi.mocked(accessApi.get).mockResolvedValueOnce(editor).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(editor);
    const client = mount(<PermissionScope module="content" websiteId="site">
      <input aria-label="Unsaved draft" defaultValue="My draft" />
      <PermissionButton permission="update">Save</PermissionButton>
    </PermissionScope>);
    await screen.findByRole('button', { name: 'Save' });
    const input = screen.getByRole('textbox', { name: 'Unsaved draft' });
    await act(async () => { await client.invalidateQueries({ queryKey: ['admin-access'] }); });
    await screen.findByRole('alert', { name: 'Connection error' });
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('textbox', { name: 'Unsaved draft' })).toBe(input);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(false));
    expect(screen.getByRole('textbox', { name: 'Unsaved draft' })).toBe(input);
    expect((input as HTMLInputElement).value).toBe('My draft');
  });

  it('checks permission when keyboard or other non-button handlers attempt mutations', async () => {
    vi.mocked(accessApi.get).mockResolvedValue(readOnly);
    const write = vi.fn(async () => 'saved');
    const denied = vi.fn();
    function KeyboardEditor() {
      const { can } = usePermissions();
      const mutation = usePermissionMutation('update', { mutationFn: write, onError: denied });
      useEffect(() => {
        const save = () => mutation.mutate(undefined);
        window.addEventListener('keydown', save);
        return () => window.removeEventListener('keydown', save);
      }, [mutation]);
      return <p>{can('update') ? 'Editable' : 'Read-only editor'}</p>;
    }
    mount(<PermissionScope module="content" websiteId="site"><KeyboardEditor /></PermissionScope>);
    await screen.findByText('Read-only editor');
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    await waitFor(() => expect(denied).toHaveBeenCalled());
    expect(write).not.toHaveBeenCalled();
  });
});
