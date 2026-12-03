import type { AriaAttributes, KeyboardEvent } from 'react';
import { QueryBoundary } from './QueryBoundary';
import { useEditor, useEditorState, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import TextAlign from '@tiptap/extension-text-align';
import Image from '@tiptap/extension-image';
import { Button, Input as AntInput, Modal, Popover, Spin, Empty, Breadcrumb, Tooltip } from 'antd';
import { createContext, useContext, useCallback, useEffect, useId, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { mediaApi } from '../../features/media/api';
import type { MediaAssetResponseDto, MediaFolderResponseDto } from '../../features/media/types';
import { publicMediaUrl } from '../../features/media/publicUrl';
import {
    AlignCenterOutlined,
    AlignLeftOutlined,
    AlignRightOutlined,
    BoldOutlined,
    CheckCircleFilled,
    CheckOutlined,
    CodeOutlined,
    FileOutlined,
    FolderOpenOutlined,
    FolderOutlined,
    HomeOutlined,
    ItalicOutlined,
    LinkOutlined,
    MinusOutlined,
    OrderedListOutlined,
    PictureOutlined,
    RedoOutlined,
    SnippetsOutlined,
    StrikethroughOutlined,
    UnderlineOutlined,
    UnorderedListOutlined,
    UndoOutlined,
} from '@ant-design/icons';

// ── Custom blockquote icon (no Ant Design equivalent) ─────────────────────────
const BlockquoteIcon = () => (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor">
        <path d="M4.583 17.321C3.553 16.227 3 15 3 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179zm10 0C13.553 16.227 13 15 13 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179z" />
    </svg>
);

const ToolbarFocusContext = createContext('Text style');
const toolbarButtonClass = (active?: boolean) => `inline-flex items-center justify-center w-7 h-7 shrink-0 rounded-lg border-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${active ? 'bg-primary text-white shadow-sm' : 'bg-transparent text-gray-600 hover:bg-gray-200 hover:text-gray-900'}`;

// ── Reusable toolbar primitives ───────────────────────────────────────────────
function Sep() {
    return <div className="w-px h-4 bg-gray-300 mx-0.5 self-center shrink-0" />;
}

interface TBtnProps {
    active?: boolean;
    disabled?: boolean;
    icon: React.ReactNode;
    tooltip: string;
    onPress: () => void;
}
function TBtn({ active, disabled, icon, tooltip, onPress }: TBtnProps) {
    const tabStop = useContext(ToolbarFocusContext);
    return (
        <Tooltip title={tooltip} trigger={['hover', 'focus']} mouseEnterDelay={0.6}>
            <button type="button"
                aria-label={tooltip}
                aria-pressed={active}
                aria-keyshortcuts={{ 'Bold (Ctrl+B)': 'Control+b Meta+b', 'Italic (Ctrl+I)': 'Control+i Meta+i',
                    'Underline (Ctrl+U)': 'Control+u Meta+u', 'Undo (Ctrl+Z)': 'Control+z Meta+z', 'Redo (Ctrl+Y)': 'Control+y Meta+y' }[tooltip]}
                data-toolbar-control={tooltip}
                tabIndex={tabStop === tooltip ? 0 : -1}
                disabled={disabled}
                className={toolbarButtonClass(active)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={onPress}
            ><span aria-hidden="true">{icon}</span></button>
        </Tooltip>
    );
}

// ── Heading options ───────────────────────────────────────────────────────────
const HEADING_OPTIONS = [
    { value: '0', label: 'Paragraph' },
    { value: '1', label: 'Heading 1' },
    { value: '2', label: 'Heading 2' },
    { value: '3', label: 'Heading 3' },
    { value: '4', label: 'Heading 4' },
];

// ── Inline image picker (reuses the media library) ────────────────────────────
interface ImagePickerProps {
    websiteId: string;
    open: boolean;
    onClose: () => void;
    onInsert: (url: string, alt: string) => void;
}

function isImg(asset: MediaAssetResponseDto) {
    return asset.contentType.startsWith('image/');
}

interface BreadcrumbEntry { id: string | null; name: string; }

function ImagePicker({ websiteId, open, onClose, onInsert }: ImagePickerProps) {
    const [breadcrumb, setBreadcrumb] = useState<BreadcrumbEntry[]>([{ id: null, name: 'Root' }]);
    const [selected, setSelected] = useState<MediaAssetResponseDto | null>(null);
    const [altText, setAltText] = useState('');
    const currentFolderId = breadcrumb[breadcrumb.length - 1].id;

    const foldersQuery = useQuery({
        queryKey: ['media-folders', websiteId, currentFolderId],
        queryFn: () => mediaApi.getFolders(websiteId, currentFolderId),
        enabled: open,
        staleTime: 30_000,
    });
    const { data: folders = [], isPending: foldersLoading } = foldersQuery;
    const assetsQuery = useQuery({
        queryKey: ['media', websiteId, currentFolderId],
        queryFn: () => mediaApi.getAll(websiteId, currentFolderId),
        enabled: open,
        staleTime: 30_000,
    });
    const { data: assets = [], isPending: assetsLoading } = assetsQuery;

    const loading = foldersLoading || assetsLoading;
    const imageAssets = assets.filter(isImg);

    const handleNavigateInto = (f: MediaFolderResponseDto) =>
        setBreadcrumb((prev) => [...prev, { id: f.id, name: f.name }]);
    const handleNavigateTo = (i: number) =>
        setBreadcrumb((prev) => prev.slice(0, i + 1));

    const handleConfirm = () => {
        if (!selected) return;
        onInsert(publicMediaUrl(selected.id), altText || selected.fileName);
        setSelected(null);
        setAltText('');
        setBreadcrumb([{ id: null, name: 'Root' }]);
    };

    const handleCancel = () => {
        setSelected(null);
        setAltText('');
        setBreadcrumb([{ id: null, name: 'Root' }]);
        onClose();
    };

    return (
        <Modal
            title={<span className="flex items-center gap-2"><PictureOutlined /> Insert Image from Media Library</span>}
            open={open}
            onCancel={handleCancel}
            onOk={handleConfirm}
            okText="Insert Image"
            okButtonProps={{ disabled: !selected }}
            width={820}
            styles={{ body: { maxHeight: '65vh', overflowY: 'auto', paddingTop: 8 } }}
            destroyOnClose
        >
            <QueryBoundary queries={open ? [foldersQuery, assetsQuery] : []} resource="media library">
            {/* Breadcrumb */}
            <Breadcrumb
                className="mb-4"
                items={breadcrumb.map((crumb, index) => ({
                    title: index < breadcrumb.length - 1 ? (
                        <button type="button" className="text-primary hover:underline text-xs cursor-pointer"
                            onClick={() => handleNavigateTo(index)}>
                            {index === 0 ? <HomeOutlined aria-hidden="true" className="mr-1" /> : null}{crumb.name}
                        </button>
                    ) : <span aria-current="location" className="text-gray-700 font-medium text-xs">{crumb.name}</span>,
                }))}
            />

            {loading ? (
                <div className="flex items-center justify-center py-16"><Spin /></div>
            ) : (
                <div className="space-y-5">
                    {/* Folders */}
                    {folders.length > 0 && (
                        <div>
                            <p className="text-[11px] font-semibold text-muted uppercase tracking-wide mb-2">Folders</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {folders.map((f) => (
                                    <button key={f.id} type="button" onClick={() => handleNavigateInto(f)}
                                        className="group flex items-center gap-3 w-full bg-white rounded-xl border border-surface-border px-4 py-3 shadow-sm hover:shadow-md hover:border-primary/40 transition-all cursor-pointer text-left">
                                        <div className="shrink-0 w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
                                            <FolderOpenOutlined className="text-xl text-blue-400" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-semibold text-gray-800 truncate leading-tight">{f.name}</p>
                                            <p className="text-[11px] text-muted mt-0.5">{f.assetCount} files</p>
                                        </div>
                                        <FolderOutlined className="text-gray-300 group-hover:text-primary transition-colors" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Images */}
                    {imageAssets.length > 0 ? (
                        <div>
                            <p className="text-[11px] font-semibold text-muted uppercase tracking-wide mb-2">Images</p>
                            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                                {imageAssets.map((asset) => (
                                    <button key={asset.id} type="button" aria-label={`Select ${asset.fileName}`} aria-pressed={selected?.id === asset.id} onClick={() => setSelected(asset)}
                                        className={[
                                            'relative group rounded-xl border-2 overflow-hidden transition-all duration-150 cursor-pointer bg-gray-50 focus:outline-none w-full',
                                            selected?.id === asset.id ? 'border-blue-500 shadow-md shadow-blue-100' : 'border-transparent hover:border-blue-300',
                                        ].join(' ')}
                                        style={{ aspectRatio: '1 / 1' }}
                                    >
                                        <img src={publicMediaUrl(asset.id)} alt={asset.fileName} className="w-full h-full object-cover" loading="lazy" />
                                        {selected?.id === asset.id && (
                                            <div className="absolute inset-0 bg-blue-500/10 flex items-start justify-end p-1">
                                                <CheckCircleFilled className="text-blue-500 text-base drop-shadow" />
                                            </div>
                                        )}
                                        <div className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[10px] px-1 py-0.5 truncate opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                                            {asset.fileName}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        !loading && folders.length === 0 && (
                            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No images in this folder" />
                        )
                    )}

                    {/* Non-image files notice */}
                    {assets.filter((a) => !isImg(a)).length > 0 && imageAssets.length === 0 && (
                        <div className="flex items-center gap-2 text-muted text-xs">
                            <FileOutlined /> This folder contains files but no images.
                        </div>
                    )}
                </div>
            )}

            {/* Alt text */}
            {selected && (
                <div className="mt-5 pt-4 border-t border-surface-border">
                    <p className="text-xs font-semibold text-gray-600 mb-1">Alt text (optional)</p>
                    <AntInput
                        size="small"
                        aria-label="Image alternative text"
                        placeholder={selected.fileName}
                        value={altText}
                        onChange={(e) => setAltText(e.target.value)}
                    />
                    <p className="text-[11px] text-muted mt-1">Describes the image for screen readers and SEO.</p>
                </div>
            )}
            </QueryBoundary>
        </Modal>
    );
}

// ── Component ─────────────────────────────────────────────────────────────────
interface RichTextEditorProps extends Pick<AriaAttributes, 'aria-label' | 'aria-labelledby' | 'aria-describedby' | 'aria-invalid' | 'aria-required'> {
    id?: string;
    value?: string;
    onChange?: (html: string) => void;
    placeholder?: string;
    disabled?: boolean;
    websiteId?: string;
}

export function RichTextEditor({ value, onChange, placeholder, disabled, websiteId, id,
    'aria-label': accessibleLabel = 'Rich text', 'aria-labelledby': labelledBy, 'aria-describedby': describedBy,
    'aria-invalid': invalid, 'aria-required': required }: RichTextEditorProps) {
    const toolbarRef = useRef<HTMLDivElement>(null);
    const linkButtonRef = useRef<HTMLButtonElement>(null);
    const instructionsId = useId();
    const [tabStop, setTabStop] = useState('Text style');
    const [linkOpen, setLinkOpen] = useState(false);
    const [linkUrl, setLinkUrl] = useState('');
    const [imagePickerOpen, setImagePickerOpen] = useState(false);
    // Track the last value emitted via onChange so we don't re-set content unnecessarily
    const lastEmitted = useRef<string | undefined>(undefined);

    const editor = useEditor({
        immediatelyRender: false,
        extensions: [
            StarterKit.configure({ heading: { levels: [1, 2, 3, 4] }, link: false, underline: false }),
            Placeholder.configure({ placeholder: placeholder ?? 'Start typing…' }),
            Underline,
            Link.configure({ openOnClick: false, autolink: true }),
            TextAlign.configure({ types: ['heading', 'paragraph'] }),
            Image.configure({ inline: false, allowBase64: false }),
        ],
        editorProps: { attributes: {
            ...(id ? { id } : {}), role: 'textbox', 'aria-multiline': 'true',
            'aria-label': accessibleLabel, 'aria-readonly': String(!!disabled),
            ...(labelledBy ? { 'aria-labelledby': labelledBy } : {}),
            ...(describedBy ? { 'aria-describedby': describedBy } : {}),
            ...(invalid !== undefined ? { 'aria-invalid': String(invalid) } : {}),
            ...(required !== undefined ? { 'aria-required': String(required) } : {}),
        } },
        content: value ?? '',
        editable: !disabled,
        onUpdate: ({ editor }) => {
            const html = editor.getHTML();
            lastEmitted.current = html;
            onChange?.(html);
        },
    });

    // Tiptap 3 does not re-render on transactions by default. Subscribe to the
    // toolbar state so pressed states and history availability follow selection.
    const toolbarState = useEditorState({ editor, selector: ({ editor: current }) => current ? {
        bold: current.isActive('bold'), italic: current.isActive('italic'), underline: current.isActive('underline'),
        strike: current.isActive('strike'), code: current.isActive('code'), link: current.isActive('link'),
        bullet: current.isActive('bulletList'), ordered: current.isActive('orderedList'),
        quote: current.isActive('blockquote'), block: current.isActive('codeBlock'),
        left: current.isActive({ textAlign: 'left' }), center: current.isActive({ textAlign: 'center' }),
        right: current.isActive({ textAlign: 'right' }),
        heading: [1, 2, 3, 4].find((level) => current.isActive('heading', { level })) ?? 0,
        undo: current.can().undo(), redo: current.can().redo(),
    } : null });

    const toolbarControls = useCallback(() => Array.from(toolbarRef.current?.querySelectorAll<HTMLButtonElement | HTMLSelectElement>('[data-toolbar-control]:not(:disabled)') ?? []), []);
    useEffect(() => {
        const controls = toolbarControls();
        const current = controls.find((control) => control.dataset.toolbarControl === tabStop) ?? controls[0];
        // Disabled history controls must never strand the toolbar's only tab stop.
        controls.forEach((control) => { control.tabIndex = control === current ? 0 : -1; });
    }, [tabStop, toolbarState, disabled, toolbarControls]);

    const handleToolbarKeys = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === 'Escape') {
            event.preventDefault(); setLinkOpen(false); editor?.commands.focus(); return;
        }
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        if (event.target instanceof HTMLSelectElement && ['Home', 'End'].includes(event.key)) return;
        const controls = toolbarControls();
        const index = controls.indexOf(event.target as HTMLButtonElement | HTMLSelectElement);
        if (index < 0) return;
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? controls.length - 1 :
            (index + (event.key === 'ArrowRight' ? 1 : -1) + controls.length) % controls.length;
        controls[next]?.focus();
    };

    // Sync external value changes (e.g. switching locale tab resets form fields)
    useEffect(() => {
        if (!editor || value === undefined) return;
        if (value !== lastEmitted.current && value !== editor.getHTML()) {
            editor.commands.setContent(value, { emitUpdate: false });
            lastEmitted.current = value;
        }
    }, [value, editor]);

    // Keep editable flag in sync
    useEffect(() => {
        editor?.setEditable(!disabled, false);
    }, [disabled, editor]);

    const openLinkPopover = useCallback(() => {
        if (!editor) return;
        setLinkUrl((editor.getAttributes('link').href as string) ?? '');
        setLinkOpen(true);
    }, [editor]);

    const applyLink = useCallback(() => {
        if (!editor || disabled) return;
        if (!linkUrl.trim()) {
            editor.chain().focus().unsetLink().run();
        } else {
            const href = /^https?:\/\//i.test(linkUrl) ? linkUrl : `https://${linkUrl}`;
            editor.chain().focus().setLink({ href, target: '_blank' }).run();
        }
        setLinkOpen(false);
    }, [editor, linkUrl, disabled]);

    const getHeadingValue = () => {
        if (!editor) return '0';
        for (let i = 1; i <= 4; i++) {
            if (editor.isActive('heading', { level: i })) return String(i);
        }
        return '0';
    };

    const setHeading = (val: string) => {
        if (!editor) return;
        if (val === '0') {
            editor.chain().focus().setParagraph().run();
        } else {
            editor.chain().focus().setHeading({ level: parseInt(val) as 1 | 2 | 3 | 4 }).run();
        }
    };

    if (!editor) return null;

    const linkPopoverContent = (
        <div role="dialog" aria-label="Insert or edit link" className="flex items-center gap-2" style={{ width: 280 }}
            onKeyDown={(event) => { if (event.key === 'Escape') {
                event.preventDefault(); event.stopPropagation(); setLinkOpen(false); linkButtonRef.current?.focus();
            } }}>
            <AntInput
                size="small"
                aria-label="Link URL"
                placeholder="https://example.com"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                onPressEnter={applyLink}
                autoFocus
            />
            <Button htmlType="button" aria-label="Apply link" size="small" type="primary" icon={<CheckOutlined />} onClick={applyLink} />
            {editor.isActive('link') && (
                <Button htmlType="button" aria-label="Remove link" size="small" danger onClick={() => {
                    editor.chain().focus().unsetLink().run();
                    setLinkOpen(false);
                }}>
                    Remove
                </Button>
            )}
        </div>
    );

    return (
        <div onKeyDown={(event) => {
            if (event.altKey && event.key === 'F10' && !disabled &&
                (editor.view.dom.contains(event.target as Node) || toolbarRef.current?.contains(event.target as Node))) {
                event.preventDefault();
                (toolbarControls().find((control) => control.tabIndex === 0) ?? toolbarControls()[0])?.focus();
            }
        }} className="border border-surface-border rounded-lg overflow-hidden transition-all duration-200 focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/10 shadow-sm bg-white">

            {/* ── Toolbar ──────────────────────────────────────────────────── */}
            {!disabled && (
                <ToolbarFocusContext.Provider value={tabStop}>
                <div ref={toolbarRef} role="toolbar" aria-label="Rich-text formatting" aria-describedby={instructionsId}
                    onKeyDown={handleToolbarKeys} onFocusCapture={(event) => {
                        const name = (event.target as HTMLElement).dataset.toolbarControl;
                        if (name) setTabStop(name);
                    }} className="flex flex-wrap items-center gap-1 px-3 py-2 border-b border-surface-border bg-gray-50/80 backdrop-blur-sm">

                    {/* Heading selector */}
                    <select aria-label="Text style" data-toolbar-control="Text style" tabIndex={tabStop === 'Text style' ? 0 : -1}
                        value={getHeadingValue()} onChange={(event) => setHeading(event.target.value)}
                        className="border border-surface-border rounded px-2 py-1 text-xs bg-white">
                        {HEADING_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                    <Sep />

                    {/* Inline formatting */}
                    <TBtn active={editor.isActive('bold')} icon={<BoldOutlined />} tooltip="Bold (Ctrl+B)" onPress={() => editor.chain().focus().toggleBold().run()} />
                    <TBtn active={editor.isActive('italic')} icon={<ItalicOutlined />} tooltip="Italic (Ctrl+I)" onPress={() => editor.chain().focus().toggleItalic().run()} />
                    <TBtn active={editor.isActive('underline')} icon={<UnderlineOutlined />} tooltip="Underline (Ctrl+U)" onPress={() => editor.chain().focus().toggleUnderline().run()} />
                    <TBtn active={editor.isActive('strike')} icon={<StrikethroughOutlined />} tooltip="Strikethrough" onPress={() => editor.chain().focus().toggleStrike().run()} />
                    <TBtn active={editor.isActive('code')} icon={<CodeOutlined />} tooltip="Inline Code" onPress={() => editor.chain().focus().toggleCode().run()} />
                    <Sep />

                    {/* Alignment */}
                    <TBtn active={editor.isActive({ textAlign: 'left' })} icon={<AlignLeftOutlined />} tooltip="Align Left" onPress={() => editor.chain().focus().setTextAlign('left').run()} />
                    <TBtn active={editor.isActive({ textAlign: 'center' })} icon={<AlignCenterOutlined />} tooltip="Align Centre" onPress={() => editor.chain().focus().setTextAlign('center').run()} />
                    <TBtn active={editor.isActive({ textAlign: 'right' })} icon={<AlignRightOutlined />} tooltip="Align Right" onPress={() => editor.chain().focus().setTextAlign('right').run()} />
                    <Sep />

                    {/* Lists */}
                    <TBtn active={editor.isActive('bulletList')} icon={<UnorderedListOutlined />} tooltip="Bullet List" onPress={() => editor.chain().focus().toggleBulletList().run()} />
                    <TBtn active={editor.isActive('orderedList')} icon={<OrderedListOutlined />} tooltip="Numbered List" onPress={() => editor.chain().focus().toggleOrderedList().run()} />
                    <Sep />

                    {/* Blocks */}
                    <TBtn active={editor.isActive('blockquote')} icon={<BlockquoteIcon />} tooltip="Blockquote" onPress={() => editor.chain().focus().toggleBlockquote().run()} />
                    <TBtn active={editor.isActive('codeBlock')} icon={<SnippetsOutlined />} tooltip="Code Block" onPress={() => editor.chain().focus().toggleCodeBlock().run()} />
                    <TBtn icon={<MinusOutlined />} tooltip="Horizontal Rule" onPress={() => editor.chain().focus().setHorizontalRule().run()} />
                    <Sep />

                    {/* Link */}
                    <Popover
                        open={linkOpen}
                        onOpenChange={(open) => { if (open) openLinkPopover(); else setLinkOpen(false); }}
                        destroyOnHidden
                        content={linkPopoverContent}
                        title="Insert / Edit Link"
                        trigger="click"
                        placement="bottomLeft"
                    >
                        <Tooltip title="Link" mouseEnterDelay={0.6}>
                            <button ref={linkButtonRef} type="button" aria-label="Insert or edit link"
                                aria-pressed={editor.isActive('link')} aria-expanded={linkOpen} aria-haspopup="dialog"
                                data-toolbar-control="Insert or edit link" tabIndex={tabStop === 'Insert or edit link' ? 0 : -1}
                                className={toolbarButtonClass(editor.isActive('link'))}
                                onMouseDown={(event) => event.preventDefault()}>
                                <LinkOutlined aria-hidden="true" />
                            </button>
                        </Tooltip>
                    </Popover>
                    <Sep />

                    {/* History */}
                    <TBtn disabled={!editor.can().undo()} icon={<UndoOutlined />} tooltip="Undo (Ctrl+Z)" onPress={() => editor.chain().focus().undo().run()} />
                    <TBtn disabled={!editor.can().redo()} icon={<RedoOutlined />} tooltip="Redo (Ctrl+Y)" onPress={() => editor.chain().focus().redo().run()} />

                    {websiteId && (
                        <>
                            <Sep />
                            <TBtn icon={<PictureOutlined />} tooltip="Insert Image" onPress={() => setImagePickerOpen(true)} />
                        </>
                    )}
                </div>
                <p id={instructionsId} className="sr-only">Use Left and Right arrows to move between controls, Up and Down to choose text style, and Escape to return to the editor. Alt+F10 focuses the toolbar.</p>
                </ToolbarFocusContext.Provider>
            )}

            {/* ── Editor area ───────────────────────────────────────────────── */}
            <EditorContent
                editor={editor}
                className="
                    prose prose-sm max-w-none p-4 min-h-48 focus:outline-none
                    [&_.ProseMirror]:outline-none
                    [&_.ProseMirror_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)]
                    [&_.ProseMirror_p.is-editor-empty:first-child::before]:text-gray-400
                    [&_.ProseMirror_p.is-editor-empty:first-child::before]:pointer-events-none
                    [&_.ProseMirror_p.is-editor-empty:first-child::before]:float-left
                    [&_.ProseMirror_p.is-editor-empty:first-child::before]:h-0
                    [&_.ProseMirror_a]:text-blue-600 [&_.ProseMirror_a]:underline [&_.ProseMirror_a:hover]:text-blue-800
                    [&_.ProseMirror_blockquote]:border-l-4 [&_.ProseMirror_blockquote]:border-gray-300 [&_.ProseMirror_blockquote]:pl-4 [&_.ProseMirror_blockquote]:italic [&_.ProseMirror_blockquote]:text-gray-500
                    [&_.ProseMirror_pre]:bg-gray-100 [&_.ProseMirror_pre]:rounded-md [&_.ProseMirror_pre]:p-3 [&_.ProseMirror_pre]:overflow-x-auto [&_.ProseMirror_pre]:font-mono [&_.ProseMirror_pre]:text-sm
                    [&_.ProseMirror_code:not(pre_code)]:bg-gray-100 [&_.ProseMirror_code:not(pre_code)]:rounded [&_.ProseMirror_code:not(pre_code)]:px-1 [&_.ProseMirror_code:not(pre_code)]:text-sm [&_.ProseMirror_code:not(pre_code)]:font-mono
                    [&_.ProseMirror_hr]:border-gray-300 [&_.ProseMirror_hr]:my-4
                    [&_.ProseMirror_img]:max-w-full [&_.ProseMirror_img]:rounded-lg [&_.ProseMirror_img]:my-2
                "
            />

            {/* Image picker modal */}
            {websiteId && (
                <ImagePicker
                    websiteId={websiteId}
                    open={imagePickerOpen && !disabled}
                    onClose={() => setImagePickerOpen(false)}
                    onInsert={(url, alt) => {
                        if (disabled) return;
                        editor?.chain().focus().setImage({ src: url, alt }).run();
                        setImagePickerOpen(false);
                    }}
                />
            )}
        </div>
    );
}
