import { useState } from 'react';
import { ConfigProvider } from 'antd';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { RichTextEditor } from '../src/shared/components/RichTextEditor';
import { mediaApi } from '../src/features/media/api';

beforeAll(() => {
  // rc-util repeats "test-id" in test mode. Use normal IDs to test tooltip/dialog labels together.
  vi.stubEnv('NODE_ENV', 'development');
  // JSDOM has no layout; ProseMirror still asks ranges for caret geometry.
  Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect ??= () => new DOMRect();
});
afterAll(() => vi.unstubAllEnvs());
function mount(props: { disabled?: boolean; websiteId?: string; value?: string; onChange?: (html: string) => void } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<ConfigProvider theme={{ token: { motion: false } }}><QueryClientProvider client={client}>
    <RichTextEditor value="<p>Hello editor</p>" {...props} />
  </QueryClientProvider></ConfigProvider>);
}
async function focusToolbar() {
  const editor = await screen.findByRole('textbox', { name: 'Rich text' });
  editor.focus();
  await userEvent.keyboard('{Alt>}{F10}{/Alt}');
  const toolbar = screen.getByRole('toolbar', { name: 'Rich-text formatting' });
  expect(document.activeElement).toBe(within(toolbar).getByRole('combobox', { name: 'Text style' }));
  return toolbar;
}
describe('rich text keyboard access', () => {
  it('provides one tab stop, arrow navigation, Home/End, and Escape back to writing', async () => {
    mount(); const toolbar = await focusToolbar();
    expect(toolbar.querySelectorAll('[data-toolbar-control][tabindex="0"]')).toHaveLength(1);
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(within(toolbar).getByRole('button', { name: 'Bold (Ctrl+B)' }));
    await userEvent.keyboard('{End}');
    expect(document.activeElement).toBe(within(toolbar).getByRole('button', { name: 'Insert or edit link' }));
    await userEvent.keyboard('{Home}');
    expect(document.activeElement).toBe(within(toolbar).getByRole('combobox'));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Rich text' })));
  });

  it.each(['{Enter}', ' '])('activates Bold with %s and exposes its pressed state', async (key) => {
    mount(); const toolbar = await focusToolbar();
    await userEvent.keyboard('{ArrowRight}');
    await userEvent.keyboard(key);
    await waitFor(() => expect(within(toolbar).getByRole('button', { name: 'Bold (Ctrl+B)' }).getAttribute('aria-pressed')).toBe('true'));
  });

  it('runs a mouse command once on click, keeping mouse-down from moving selection', async () => {
    mount(); const button = await screen.findByRole('button', { name: 'Bold (Ctrl+B)' });
    screen.getByRole('textbox', { name: 'Rich text' }).focus();
    await userEvent.keyboard('{Control>}a{/Control}');
    await userEvent.click(button);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Bold (Ctrl+B)' }).getAttribute('aria-pressed')).toBe('true'));
    expect(screen.getByRole('textbox', { name: 'Rich text' }).querySelector('strong')?.textContent).toBe('Hello editor');
    await userEvent.click(screen.getByRole('button', { name: 'Bold (Ctrl+B)' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Bold (Ctrl+B)' }).getAttribute('aria-pressed')).toBe('false'));
  });

  it('changes text style and updates formatting state through the real editor', async () => {
    const onChange = vi.fn(); mount({ onChange });
    const style = await screen.findByRole('combobox', { name: 'Text style' });
    await userEvent.selectOptions(style, '2');
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Rich text' }).querySelector('h2')?.textContent).toBe('Hello editor'));
    expect(onChange).toHaveBeenCalledWith(expect.stringMatching(/<h2[^>]*>Hello editor<\/h2>/));
    expect((style as HTMLSelectElement).value).toBe('2');
  });

  it('does not submit an enclosing form when a toolbar button is activated', async () => {
    const submit = vi.fn((event: React.FormEvent) => event.preventDefault());
    render(<form onSubmit={submit}><RichTextEditor value="<p>Text</p>" /></form>);
    const bold = await screen.findByRole('button', { name: 'Bold (Ctrl+B)' });
    bold.focus(); await userEvent.keyboard('{Enter}');
    expect(submit).not.toHaveBeenCalled();
  });

  it('opens, applies and removes a link using the keyboard', async () => {
    const onChange = vi.fn(); mount({ onChange });
    const editor = await screen.findByRole('textbox', { name: 'Rich text' });
    editor.focus();
    await userEvent.keyboard('{Control>}a{/Control}');
    await focusToolbar();
    await userEvent.keyboard('{ArrowRight}{End}{Enter}');
    const dialog = await screen.findByRole('dialog', { name: 'Insert or edit link' });
    const input = within(dialog).getByRole('textbox', { name: 'Link URL' });
    await userEvent.type(input, 'https://example.com');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(editor.querySelector('a')?.getAttribute('href')).toBe('https://example.com'));
    expect(onChange).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Insert or edit link' }).getAttribute('aria-pressed')).toBe('true'));
    const link = screen.getByRole('button', { name: 'Insert or edit link' });
    link.focus(); await userEvent.keyboard('{Enter}');
    const reopened = await screen.findByRole('dialog', { name: 'Insert or edit link' });
    within(reopened).getByRole('button', { name: 'Remove link' }).focus();
    await userEvent.keyboard(' ');
    await waitFor(() => expect(editor.querySelector('a')).toBeNull());
  });

  it('cancels link editing with Escape and restores the trigger focus', async () => {
    mount(); await focusToolbar(); await userEvent.keyboard('{ArrowRight}{End}{Enter}');
    const dialog = await screen.findByRole('dialog', { name: 'Insert or edit link' });
    within(dialog).getByRole('textbox', { name: 'Link URL' }).focus();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Insert or edit link' }));
  });

  it('opens the image picker with Enter and skips disabled history controls', async () => {
    vi.spyOn(mediaApi, 'getFolders').mockResolvedValue([]);
    vi.spyOn(mediaApi, 'getAll').mockResolvedValue([]);
    mount({ websiteId: 'site' }); const toolbar = await focusToolbar();
    expect((within(toolbar).getByRole('button', { name: 'Undo (Ctrl+Z)' }) as HTMLButtonElement).disabled).toBe(true);
    await userEvent.keyboard('{ArrowRight}{End}');
    expect(document.activeElement).toBe(within(toolbar).getByRole('button', { name: 'Insert Image' }));
    await userEvent.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(within(toolbar).getByRole('button', { name: 'Insert or edit link' }));
    await userEvent.keyboard('{ArrowRight}{Enter}');
    const dialog = await screen.findByRole('dialog', { name: /Insert Image from Media Library/ });
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' });
    cancel.focus(); await userEvent.keyboard('{Alt>}{F10}{/Alt}');
    expect(document.activeElement).toBe(cancel);
  });

  it('keeps a read-only editor named and readable without formatting controls', async () => {
    mount({ disabled: true });
    const editor = await screen.findByRole('textbox', { name: 'Rich text' });
    expect(editor.getAttribute('contenteditable')).toBe('false');
    expect(editor.getAttribute('aria-readonly')).toBe('true');
    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(editor.textContent).toBe('Hello editor');
  });

  it('keeps the toolbar keyboard reachable when Undo becomes disabled', async () => {
    mount();
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Text style' }), '2');
    const undo = screen.getByRole('button', { name: 'Undo (Ctrl+Z)' });
    await waitFor(() => expect((undo as HTMLButtonElement).disabled).toBe(false));
    undo.focus(); await userEvent.keyboard('{Enter}');
    await waitFor(() => expect((undo as HTMLButtonElement).disabled).toBe(true));
    const toolbar = screen.getByRole('toolbar');
    expect(toolbar.querySelectorAll('[data-toolbar-control][tabindex="0"]:not(:disabled)')).toHaveLength(1);
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Rich text' }), { key: 'F10', altKey: true });
    expect(document.activeElement).toBe(within(toolbar).getByRole('combobox'));
  });

  it('updates accessible pressed states when external content changes', async () => {
    function Controlled() {
      const [value, setValue] = useState('<p>Text</p>');
      return <><button onClick={() => setValue('<p><strong>Text</strong></p>')}>Load bold content</button><RichTextEditor value={value} /></>;
    }
    render(<Controlled />);
    await screen.findByRole('toolbar');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Load bold content' })));
    expect(screen.getByRole('textbox', { name: 'Rich text' }).querySelector('strong')?.textContent).toBe('Text');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Bold (Ctrl+B)' }).getAttribute('aria-pressed')).toBe('true'));
  });
  it.each([['Bold (Ctrl+B)', 'b', 'strong'], ['Italic (Ctrl+I)', 'i', 'em'], ['Underline (Ctrl+U)', 'u', 'u']])('keeps the %s shortcut working in the editor', async (name, key, tag) => {
    mount(); const editor = await screen.findByRole('textbox', { name: 'Rich text' });
    editor.focus(); await userEvent.keyboard(`{Control>}a{/Control}{Control>}${key}{/Control}`);
    await waitFor(() => expect(screen.getByRole('button', { name }).getAttribute('aria-pressed')).toBe('true'));
    expect(editor.querySelector(tag)?.textContent).toBe('Hello editor');
  });

  it('forwards field names, validation descriptions and required state to the editor', async () => {
    render(<><p id="body-error">Body is required</p><RichTextEditor id="body" aria-label="Article body" aria-describedby="body-error" aria-required="true" aria-invalid="true" /></>);
    const editor = await screen.findByRole('textbox', { name: 'Article body' });
    expect(editor.id).toBe('body');
    expect(editor.getAttribute('aria-describedby')).toBe('body-error');
    expect(editor.getAttribute('aria-invalid')).toBe('true');
    expect(editor.getAttribute('aria-required')).toBe('true');
  });

  it('updates text-style state when selecting mixed blocks without changing content', async () => {
    mount({ value: '<h2>Heading</h2><p>Plain text</p>' });
    const editor = await screen.findByRole('textbox', { name: 'Rich text' });
    editor.focus();
    const style = screen.getByRole('combobox', { name: 'Text style' }) as HTMLSelectElement;
    await waitFor(() => expect(style.value).toBe('2'));
    await userEvent.keyboard('{Control>}a{/Control}');
    await waitFor(() => expect(style.value).toBe('0'));
    expect(editor.querySelector('h2')?.textContent).toBe('Heading');
    expect(editor.querySelector('p')?.textContent).toBe('Plain text');
  });

});
