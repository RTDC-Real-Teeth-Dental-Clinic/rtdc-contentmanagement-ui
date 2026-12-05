import { accessApi } from '../src/core/auth/accessApi';
import type { ModulePermissionsDto } from '../src/features/roles/types';
import { useState } from 'react';
import { App, ConfigProvider } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContentEntryResponseDto } from '../src/features/entries/types';
import { Route } from '../src/routes/_auth.websites.$websiteId.schemas.$schemaId.entries.$entryId';

const EntryEditorPage = Route.options.component!;
import { contentApi } from '../src/features/entries/api';
import { relationsApi } from '../src/features/relations/api';

const state = vi.hoisted(() => ({
  params: { websiteId: 'site', schemaId: 'articles', entryId: 'english' },
  defaultLocale: 'en',
  navigate: vi.fn(),
  entries: [] as ContentEntryResponseDto[],
  updateGate: null as null | Promise<void>,
  objectField: false,
}));
vi.mock('@tanstack/react-router', async (original) => ({
  ...await original<typeof import('@tanstack/react-router')>(),
  useParams: () => state.params,
  useNavigate: () => state.navigate,
  useBlocker: () => ({ status: 'idle' }),
}));
vi.mock('../src/features/websites/api', () => ({ websitesApi: {
  getById: vi.fn(async () => ({ id: 'site', slug: 'site', name: 'Website',
    defaultLocale: state.defaultLocale, supportedLocales: ['en', 'fr', 'de'] })),
} }));
vi.mock('../src/features/schemas/api', () => ({ schemasApi: {
  getById: vi.fn(async () => ({ id: 'articles', slug: 'articles', name: 'Articles', definition: [
    { name: 'title', type: 'string', required: true },
    { name: 'summary', type: 'string', required: false },
    ...(state.objectField ? [{ name: 'settings', type: 'object', required: false }] : []),
    { name: 'authors', type: 'relation', targetSchemaSlug: 'authors', relationType: 'one-to-many' },
  ] })),
} }));
vi.mock('../src/core/locales', () => ({
  useLocales: () => ({ data: [
    { code: 'en', label: 'English' }, { code: 'fr', label: 'French' }, { code: 'de', label: 'German' },
  ] }),
  toLocaleOptions: (codes: string[], locales: { code: string; label: string }[]) =>
    codes.map((code) => ({ value: code, label: locales.find((locale) => locale.code === code)?.label ?? code })),
}));
vi.mock('../src/features/entries/api', () => ({ contentApi: {
  getEntry: vi.fn(async (_site: string, _schema: string, id: string) => state.entries.find((entry) => entry.id === id)),
  getLocalizations: vi.fn(async () => state.entries),
  getEntries: vi.fn(async (_site: string, _schema: string, params: { locale: string }) => ({
    data: [{ id: `author-${params.locale}`, data: { name: `${params.locale} author` } }], total: 1,
  })),
  update: vi.fn(async (_site: string, _schema: string, id: string, dto: { data: Record<string, unknown>; status: 'draft' | 'published' }) => {
    if (state.updateGate) await state.updateGate;
    const current = state.entries.find((entry) => entry.id === id)!;
    const saved = { ...current, ...dto };
    state.entries = state.entries.map((entry) => entry.id === id ? saved : entry);
    return saved;
  }),
  create: vi.fn(async (_site: string, _schema: string, dto: { locale: string; data: Record<string, unknown>; status: 'draft' | 'published' }) =>
    ({ ...state.entries[0], ...dto, id: `created-${dto.locale}` })),
  createLocalization: vi.fn(async (_site: string, _schema: string, _id: string, dto: { locale: string; data: Record<string, unknown>; status: 'draft' | 'published' }) => {
    const saved = { ...state.entries[0], ...dto, id: `created-${dto.locale}`, slug: 'new-translation' };
    state.entries = [...state.entries, saved];
    return saved;
  }),
} }));
vi.mock('../src/features/relations/api', () => ({ relationsApi: {
  list: vi.fn(async (_site: string, _schema: string, parentId: string) => [
    { id: `relation-${parentId}`, childId: `linked-${parentId}`, relationName: 'authors',
      relationType: 'one-to-many', childData: { name: `Linked to ${parentId}` }, childStatus: 'draft',
      childCreatedAt: '2026-01-01T00:00:00Z' },
  ]),
  create: vi.fn(async () => ({})),
  delete: vi.fn(async () => undefined),
} }));

const english = (): ContentEntryResponseDto => ({
  id: 'english', localizationGroupId: null, websiteId: 'site', schemaId: 'articles', locale: 'en', status: 'published',
  slug: 'english-slug', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-02T10:00:00Z',
  data: { title: 'English title', summary: 'English-only summary' },
});
const french = (): ContentEntryResponseDto => ({
  ...english(), id: 'french', locale: 'fr', status: 'draft', slug: 'french-slug',
  updatedAt: '2026-02-03T11:00:00Z', data: { title: 'French title' },
});

function EditorHarness({ queryClient }: { queryClient?: QueryClient } = {}) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }));
  return <ConfigProvider theme={{ token: { motion: false } }}><App>
    <QueryClientProvider client={queryClient ?? client}><EntryEditorPage /></QueryClientProvider>
  </App></ConfigProvider>;
}
const metadata = () => within(screen.getByRole('heading', { name: 'Publishing Info' }).parentElement!);
const action = (name: string, mobile = false) => {
  const buttons = screen.getAllByRole('button', { name: new RegExp(`${name}$`) });
  return mobile ? buttons.at(-1)! : buttons[0];
};
async function switchTo(locale: string) {
  await userEvent.click(await screen.findByRole('tab', { name: new RegExp(`${locale}$`) }));
}
async function confirm(name: string) {
  const dialog = await screen.findByRole('dialog');
  await userEvent.click(within(dialog).getByRole('button', { name: new RegExp(`${name}$`) }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}
beforeEach(() => {
  vi.clearAllMocks();
  state.params = { websiteId: 'site', schemaId: 'articles', entryId: 'english' };
  state.defaultLocale = 'en'; state.entries = [english(), french()]; state.updateGate = null;
  state.objectField = false;
});

describe('schema validation', () => {
  it('loads object fields as editable JSON and saves JSON objects', async () => {
    state.objectField = true;
    state.entries[1].data.settings = { enabled: true };
    render(<EditorHarness />); await screen.findByDisplayValue('English title'); await switchTo('French');
    const input = screen.getByRole('textbox', { name: /settings/i }) as HTMLTextAreaElement;
    expect(JSON.parse(input.value)).toEqual({ enabled: true });
    fireEvent.change(input, { target: { value: '{"enabled":false,"nested":{"count":2}}' } });
    fireEvent.click(action('Save Draft'));
    await waitFor(() => expect(contentApi.update).toHaveBeenCalledWith('site', 'articles', 'french',
      expect.objectContaining({ data: expect.objectContaining({ settings: { enabled: false, nested: { count: 2 } } }) })));
  });

  it.each(['{invalid', '[]', 'null', '123'])('blocks invalid object input (%s) before sending it', async (value) => {
    state.objectField = true;
    render(<EditorHarness />); await screen.findByDisplayValue('English title'); await switchTo('French');
    fireEvent.change(screen.getByRole('textbox', { name: /settings/i }), { target: { value } });
    fireEvent.click(action('Save Draft'));
    expect(await screen.findByText(/Enter a valid JSON object/)).toBeTruthy();
    expect(contentApi.update).not.toHaveBeenCalled();
    expect((screen.getByRole('textbox', { name: /settings/i }) as HTMLTextAreaElement).value).toBe(value);
  });

  it.each([400, 422])('shows standardized validation errors without losing unsaved text (%s)', async (status) => {
    vi.mocked(contentApi.update).mockRejectedValueOnce({ isAxiosError: true, response: { status, data: {
      code: 'validation_failed', error: 'Content validation failed.', traceId: 'server-trace',
      errors: { 'data.title': ['Use a valid title.'] },
    } } });
    render(<EditorHarness />); await screen.findByDisplayValue('English title'); await switchTo('French');
    fireEvent.change(screen.getByRole('textbox', { name: /title/i }), { target: { value: 'My unsaved title' } });
    fireEvent.click(action('Save Draft'));
    expect(await screen.findByText('Use a valid title.')).toBeTruthy();
    expect(screen.getByDisplayValue('My unsaved title')).toBeTruthy();
    expect(state.entries).toEqual([english(), french()]);
  });

  it.each(['create', 'update', 'localize'])('shows server field errors and preserves unsaved %s values', async (operation) => {
    const method = operation === 'localize' ? contentApi.createLocalization : operation === 'create' ? contentApi.create : contentApi.update;
    vi.mocked(method).mockRejectedValueOnce({ isAxiosError: true, response: { status: 422, data: {
      error: 'Content validation failed.', errors: { 'data.title': ['The title no longer matches this schema.'] },
    } } });
    if (operation === 'create') state.params.entryId = 'new';
    render(<EditorHarness />);
    if (operation === 'create') await screen.findByText('English (EN)');
    else {
      await screen.findByDisplayValue('English title');
      await switchTo(operation === 'localize' ? 'German' : 'French');
    }
    fireEvent.change(screen.getByRole('textbox', { name: /title/i }), { target: { value: 'Keep my unsaved text' } });
    fireEvent.click(action('Save Draft'));
    expect(await screen.findByText('The title no longer matches this schema.')).toBeTruthy();
    expect(screen.getByDisplayValue('Keep my unsaved text')).toBeTruthy();
    expect(state.entries).toEqual([english(), french()]);
  });
});

describe('selected translation', () => {
  it('updates status, slug, ID, date, form and relations when switching languages', async () => {
    render(<EditorHarness />);
    await screen.findByDisplayValue('English title');
    await switchTo('French');
    await screen.findByDisplayValue('French title');
    expect((screen.getByLabelText(/summary/i) as HTMLInputElement).value).toBe('');
    expect(metadata().getByText('French (FR)')).toBeTruthy();
    expect(metadata().getByText('DRAFT')).toBeTruthy();
    expect(metadata().getByText('french-slug')).toBeTruthy();
    expect(metadata().getByText('french')).toBeTruthy();
    expect(metadata().queryByText('english-slug')).toBeNull();
    expect(metadata().getByText(/Feb 3, 2026/)).toBeTruthy();
    await screen.findByText('Linked to french');
    expect(screen.queryByText('Linked to english')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Unpublish' })).toBeNull();
  });

  it.each([false, true])('publishes the French translation from either action area (mobile=%s)', async (mobile) => {
    render(<EditorHarness />); await screen.findByDisplayValue('English title'); await switchTo('French');
    await userEvent.click(action('Publish', mobile));
    expect((await screen.findAllByText('Publish French (FR)?')).length).toBeGreaterThan(0);
    expect(contentApi.update).not.toHaveBeenCalled();
    await confirm('Publish');
    await waitFor(() => expect(contentApi.update).toHaveBeenCalledWith('site', 'articles', 'french', {
      data: { title: 'French title', summary: undefined }, status: 'published',
    }));
    expect(state.entries.find((entry) => entry.id === 'english')).toEqual(english());
    expect(metadata().getByText('PUBLISHED')).toBeTruthy();
  });

  it.each([false, true])('unpublishes only French, preserving its own saved data (mobile=%s)', async (mobile) => {
    state.entries[1].status = 'published';
    render(<EditorHarness />); await screen.findByDisplayValue('English title'); await switchTo('French');
    await userEvent.click(action('Unpublish', mobile));
    expect((await screen.findAllByText('Unpublish French (FR)?')).length).toBeGreaterThan(0);
    await confirm('Unpublish');
    expect(contentApi.update).toHaveBeenCalledWith('site', 'articles', 'french', { data: { title: 'French title' }, status: 'draft' });
    expect(state.entries.find((entry) => entry.id === 'english')).toEqual(english());
    expect(metadata().getByText('DRAFT')).toBeTruthy();
  });

  it('saves French as a draft even when the original English entry is published', async () => {
    render(<EditorHarness />); await screen.findByDisplayValue('English title'); await switchTo('French');
    await userEvent.click(action('Save Draft'));
    await waitFor(() => expect(contentApi.update).toHaveBeenCalledWith('site', 'articles', 'french', expect.objectContaining({ status: 'draft' })));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('uses the selected status and target for the keyboard save shortcut', async () => {
    render(<EditorHarness />); await screen.findByDisplayValue('English title'); await switchTo('French');
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    await waitFor(() => expect(contentApi.update).toHaveBeenCalledWith('site', 'articles', 'french', expect.objectContaining({ status: 'draft' })));
  });

  it('opens a non-English entry in its own language', async () => {
    state.params.entryId = 'french';
    render(<EditorHarness />);
    await screen.findByDisplayValue('French title');
    expect(screen.getByRole('tab', { name: /French$/ }).getAttribute('aria-selected')).toBe('true');
    expect(metadata().getByText('french')).toBeTruthy();
  });

  it('uses the website default language for a new entry', async () => {
    state.params.entryId = 'new'; state.defaultLocale = 'fr';
    render(<EditorHarness />);
    await screen.findByText('French (FR)');
    await userEvent.type(screen.getByLabelText(/title/i), 'New French title');
    await userEvent.click(action('Save Draft'));
    await waitFor(() => expect(contentApi.create).toHaveBeenCalledWith('site', 'articles', expect.objectContaining({ locale: 'fr', status: 'draft' })));
    expect(contentApi.update).not.toHaveBeenCalled();
  });

  it('shows no original metadata or relations for a missing translation and creates the selected locale', async () => {
    render(<EditorHarness />); await screen.findByDisplayValue('English title'); await switchTo('German');
    expect(metadata().getByText('NOT CREATED')).toBeTruthy();
    expect(metadata().queryByText('english')).toBeNull();
    expect(screen.queryByText('Linked to english')).toBeNull();
    await userEvent.type(screen.getByLabelText(/title/i), 'German title');
    await userEvent.click(action('Save Draft'));
    await waitFor(() => expect(contentApi.createLocalization).toHaveBeenCalledWith('site', 'articles', 'english', expect.objectContaining({ locale: 'de', status: 'draft' })));
    expect(contentApi.update).not.toHaveBeenCalled();
    await screen.findByText('Linked to created-de');
    expect(metadata().getByText('created-de')).toBeTruthy();
  });

  it('locks language changes while confirming and saving a captured target', async () => {
    state.entries[1].status = 'published';
    let release!: () => void;
    state.updateGate = new Promise<void>((resolve) => { release = resolve; });
    render(<EditorHarness />); await screen.findByDisplayValue('English title'); await switchTo('French');
    await userEvent.click(action('Unpublish'));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(screen.getByRole('tab', { name: /English$/ }));
    expect(screen.getByRole('tab', { name: /French$/ }).getAttribute('aria-selected')).toBe('true');
    await userEvent.click(within(dialog).getByRole('button', { name: /Unpublish$/ }));
    await waitFor(() => expect(contentApi.update).toHaveBeenCalled());
    await userEvent.click(screen.getByRole('tab', { name: /English$/ }));
    expect(screen.getByRole('tab', { name: /French$/ }).getAttribute('aria-selected')).toBe('true');
    await act(async () => { release(); });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await switchTo('English');
    expect(metadata().getByText('PUBLISHED')).toBeTruthy();
    expect(state.entries.find((entry) => entry.id === 'english')).toEqual(english());
  });

  it('does not publish when the language-specific confirmation is cancelled', async () => {
    render(<EditorHarness />); await screen.findByDisplayValue('English title'); await switchTo('French');
    await userEvent.click(action('Publish'));
    await confirm('Cancel');
    expect(contentApi.update).not.toHaveBeenCalled();
    await switchTo('English');
    expect(metadata().getByText('english')).toBeTruthy();
  });

  it('loads relation candidates and links records for French rather than English', async () => {
    render(<EditorHarness />); await screen.findByDisplayValue('English title'); await switchTo('French');
    await screen.findByText('Linked to french');
    expect(contentApi.getEntries).toHaveBeenCalledWith('site', 'authors', { pageSize: 100, locale: 'fr' });
    const select = screen.getByRole('combobox');
    await userEvent.click(select);
    await userEvent.click(await screen.findByText('fr author'));
    await waitFor(() => expect(relationsApi.create).toHaveBeenCalledWith('site', 'articles', 'french', {
      childId: 'author-fr', relationName: 'authors', relationType: 'one-to-many',
    }));
  });
  it('updates a live French translation with a French-specific confirmation', async () => {
    state.entries[1].status = 'published';
    render(<EditorHarness />); await screen.findByDisplayValue('English title'); await switchTo('French');
    await userEvent.clear(screen.getByLabelText(/title/i));
    await userEvent.type(screen.getByLabelText(/title/i), 'Edited French title');
    await userEvent.click(action('Update'));
    expect((await screen.findAllByText('Update French (FR)?')).length).toBeGreaterThan(0);
    await confirm('Update');
    expect(contentApi.update).toHaveBeenCalledWith('site', 'articles', 'french', expect.objectContaining({
      data: expect.objectContaining({ title: 'Edited French title' }), status: 'published',
    }));
    expect(state.entries.find((entry) => entry.id === 'english')).toEqual(english());
  });

  it('names the dirty language when switching, preserves edits on cancel, and clears them on discard', async () => {
    render(<EditorHarness />); await screen.findByDisplayValue('English title'); await switchTo('French');
    await userEvent.type(screen.getByLabelText(/title/i), ' edited');
    await switchTo('English');
    expect((await screen.findAllByText('Unsaved changes in French (FR)')).length).toBeGreaterThan(0);
    await confirm('Stay on current locale');
    expect((screen.getByLabelText(/title/i) as HTMLInputElement).value).toBe('French title edited');
    await switchTo('English'); await confirm('Discard & Switch');
    await screen.findByDisplayValue('English title');
    expect(metadata().getByText('english')).toBeTruthy();
    expect(contentApi.update).not.toHaveBeenCalled();
  });

  it('unlinks relations from French without touching English', async () => {
    render(<EditorHarness />); await screen.findByDisplayValue('English title'); await switchTo('French');
    const linked = await screen.findByText('Linked to french');
    const row = linked.closest('li')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Unlink Linked to french from FR' }));
    await waitFor(() => expect(relationsApi.delete).toHaveBeenCalledWith('site', 'articles', 'french', 'relation-french'));
    expect(relationsApi.delete).toHaveBeenCalledTimes(1);
  });

  it('keeps a failed publishing confirmation tied to its original translation', async () => {
    vi.mocked(contentApi.update).mockRejectedValueOnce(new Error('network failure'));
    render(<EditorHarness />); await screen.findByDisplayValue('English title'); await switchTo('French');
    await userEvent.click(action('Publish'));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Publish' }));
    await screen.findByText('Could not save French (FR). Please try again.');
    await userEvent.click(screen.getByRole('tab', { name: /English$/ }));
    expect(screen.getByRole('tab', { name: /French$/ }).getAttribute('aria-selected')).toBe('true');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(contentApi.update).toHaveBeenCalledTimes(2);
    expect(vi.mocked(contentApi.update).mock.calls.every((call) => call[2] === 'french')).toBe(true);
    expect(state.entries.find((entry) => entry.id === 'english')).toEqual(english());
  });

});


describe('translation request recovery', () => {
  it('keeps unsaved fields when a background request fails and succeeds on retry', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<EditorHarness queryClient={client} />);
    const input = await screen.findByDisplayValue('English title');
    fireEvent.change(input, { target: { value: 'My unsaved title' } });
    vi.mocked(contentApi.getLocalizations).mockRejectedValueOnce(new Error('disconnected'));
    await act(async () => { await client.invalidateQueries({ queryKey: ['localizations', 'english'] }); });
    expect(await screen.findByRole('alert', { name: 'Connection error' })).toBeTruthy();
    expect(screen.getByDisplayValue('My unsaved title')).toBe(input);
    expect((action('Update') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.queryByRole('alert', { name: 'Connection error' })).toBeNull());
    expect(screen.getByDisplayValue('My unsaved title')).toBe(input);
    expect((action('Update') as HTMLButtonElement).disabled).toBe(false);
  });

  it('keeps a failed relations request separate from an empty linked list', async () => {
    vi.mocked(relationsApi.list).mockRejectedValueOnce({ response: { status: 403 } });
    render(<EditorHarness />);
    expect(await screen.findByRole('alert', { name: 'Access denied' })).toBeTruthy();
    expect(screen.queryByText(/No linked entries/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Linked to english')).toBeTruthy();
  });

  it('shows a connection error for relation candidates and allows retry', async () => {
    vi.mocked(contentApi.getEntries).mockRejectedValueOnce(new Error('disconnected'));
    render(<EditorHarness />);
    expect(await screen.findByRole('alert', { name: 'Connection error' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.queryByRole('alert', { name: 'Connection error' })).toBeNull());
    expect(await screen.findByText('Linked to english')).toBeTruthy();
  });
});


describe('editor permissions', () => {
  function permissions(actions: Partial<ModulePermissionsDto> = {}) {
    vi.mocked(accessApi.get).mockResolvedValue({ userId: 'reader', websiteId: 'site', isSuperAdmin: false,
      permissions: { content: { read: true, create: false, update: false, delete: false, publish: false, ...actions } } });
  }
  it('allows a reader to switch translations while keeping fields and writes disabled', async () => {
    permissions(); render(<EditorHarness />);
    const title = await screen.findByDisplayValue('English title');
    expect((title as HTMLInputElement).disabled).toBe(true);
    await switchTo('French');
    expect((await screen.findByDisplayValue('French title') as HTMLInputElement).disabled).toBe(true);
    for (const name of ['Publish', 'Save Draft']) {
      const button = action(name); expect((button as HTMLButtonElement).disabled).toBe(true); fireEvent.click(button);
    }
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    expect(contentApi.update).not.toHaveBeenCalled();
    expect(contentApi.createLocalization).not.toHaveBeenCalled();
  });
  it('keeps live content read-only without Publish, while allowing draft updates', async () => {
    permissions({ update: true }); render(<EditorHarness />);
    expect((await screen.findByDisplayValue('English title') as HTMLInputElement).disabled).toBe(true);
    expect(screen.getAllByText(/Publish permission is required to change live content/).length).toBeGreaterThan(0);
    await switchTo('French');
    const input = await screen.findByDisplayValue('French title');
    expect((input as HTMLInputElement).disabled).toBe(false);
    expect((action('Publish') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(input, { target: { value: 'Draft update' } });
    fireEvent.click(action('Save Draft'));
    await waitFor(() => expect(contentApi.update).toHaveBeenCalledWith('site', 'articles', 'french', expect.objectContaining({ status: 'draft' })));
  });
  it('requires Create to add a translation even when Update is allowed', async () => {
    permissions({ update: true }); render(<EditorHarness />);
    await screen.findByDisplayValue('English title'); await switchTo('German');
    expect((action('Save Draft') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(action('Save Draft'));
    expect(contentApi.createLocalization).not.toHaveBeenCalled();
  });
  it('allows a creator to add a draft translation without editing existing translations', async () => {
    permissions({ create: true }); render(<EditorHarness />);
    expect((await screen.findByDisplayValue('English title') as HTMLInputElement).disabled).toBe(true);
    await switchTo('German');
    const input = screen.getByLabelText('title');
    expect((input as HTMLInputElement).disabled).toBe(false);
    fireEvent.change(input, { target: { value: 'German draft' } });
    fireEvent.click(action('Save Draft'));
    await waitFor(() => expect(contentApi.createLocalization).toHaveBeenCalledWith('site', 'articles', 'english', expect.objectContaining({ locale: 'de', status: 'draft' })));
    expect(contentApi.update).not.toHaveBeenCalled();
  });
  it('does not allow Publish alone to edit or publish an existing translation', async () => {
    permissions({ publish: true }); render(<EditorHarness />);
    await screen.findByDisplayValue('English title'); await switchTo('French');
    expect((action('Publish') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(action('Publish'));
    expect(contentApi.update).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('blocks relation writes for readers', async () => {
    permissions(); render(<EditorHarness />);
    const unlink = await screen.findByRole('button', { name: /Unlink Linked to english/ });
    expect((unlink as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(unlink);
    expect(relationsApi.delete).not.toHaveBeenCalled();
    expect(relationsApi.create).not.toHaveBeenCalled();
  });
  it('keeps unsaved fields through a permission-check outage while disabling saves', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<EditorHarness queryClient={client} />);
    const input = await screen.findByDisplayValue('English title');
    fireEvent.change(input, { target: { value: 'Keep this draft' } });
    vi.mocked(accessApi.get).mockRejectedValueOnce(new Error('offline'));
    await act(async () => { await client.invalidateQueries({ queryKey: ['admin-access'] }); });
    await screen.findByRole('alert', { name: 'Connection error' });
    expect(screen.getByDisplayValue('Keep this draft')).toBe(input);
    expect((action('Update') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect((action('Update') as HTMLButtonElement).disabled).toBe(false));
    expect(screen.getByDisplayValue('Keep this draft')).toBe(input);
  });

  it('allows an ordinary editor with Publish to publish the selected translation', async () => {
    permissions({ update: true, publish: true }); render(<EditorHarness />);
    await screen.findByDisplayValue('English title'); await switchTo('French');
    await userEvent.click(action('Publish')); await confirm('Publish');
    expect(contentApi.update).toHaveBeenCalledWith('site', 'articles', 'french', expect.objectContaining({ status: 'published' }));
    expect(contentApi.update).not.toHaveBeenCalledWith('site', 'articles', 'english', expect.anything());
  });

});
