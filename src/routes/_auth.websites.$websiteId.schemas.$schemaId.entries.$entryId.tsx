import { usePermissions } from '../core/auth/usePermissions';
import { PermissionButton } from '../shared/components/PermissionButton';
import { PermissionScope } from '../shared/components/PermissionScope';
import { QueryBoundary } from '../shared/components/QueryBoundary';
// Entry editor: create or edit a content entry with localization tabs
import { createFileRoute, useParams, useNavigate, useBlocker } from '@tanstack/react-router';
import {
    useQuery,
    useMutation,
    useQueryClient,
} from '@tanstack/react-query';
import {
    Form,
    Select,
    Tabs,
    Spin,
    Typography,
    Tag,
    Alert,
    Modal,
    App,
    Tooltip,
} from 'antd';
import {
    SaveOutlined,
    ArrowLeftOutlined,
    SendOutlined,
    EyeInvisibleOutlined,
    ExclamationCircleFilled,
} from '@ant-design/icons';
import { useEffect, useState, useRef, useCallback } from 'react';
import { schemasApi } from '../features/schemas/api';
import { websitesApi } from '../features/websites/api';
import { contentApi } from '../features/entries/api';
import { toLocaleOptions, useLocales } from '../core/locales';
import { SchemaForm } from '../shared/components/SchemaForm';
import { RelationManager } from '../shared/components/RelationManager';
import type { ContentStatus, ContentEntryResponseDto } from '../features/entries/types';
import { useAppToast } from '../shared/hooks/useAppToast';
import dayjs from 'dayjs';

const { Title, Text } = Typography;



export const Route = createFileRoute('/_auth/websites/$websiteId/schemas/$schemaId/entries/$entryId')({
    component: EntryEditorPage,
});

function EntryEditorPageContent() {
    const { can, reason } = usePermissions();
    const { websiteId, schemaId, entryId } = useParams({
        from: '/_auth/websites/$websiteId/schemas/$schemaId/entries/$entryId',
    });
    const isNew = entryId === 'new';
    const navigate = useNavigate();
    const qc = useQueryClient();
    const toast = useAppToast();
    const { modal } = App.useApp();
    const [selection, setSelection] = useState<{ entryId: string; locale: string } | null>(null);
    const [isValidating, setIsValidating] = useState(false);
    const [confirmationOpen, setConfirmationOpen] = useState(false);
    const busyRef = useRef(false);
    const [form] = Form.useForm();
    const [isDirty, setIsDirty] = useState(false);
    const isDirtyRef = useRef(false);

    const setDirty = useCallback((dirty: boolean) => {
        isDirtyRef.current = dirty;
        setIsDirty(dirty);
    }, []);

    // Blocker for TanStack Router navigation and browser beforeunload
    const blocker = useBlocker({
        shouldBlockFn: () => isDirtyRef.current || busyRef.current,
        enableBeforeUnload: () => isDirtyRef.current || busyRef.current,
        withResolver: true,
    });

    const websiteQuery = useQuery({
        queryKey: ['websites', websiteId],
        queryFn: () => websitesApi.getById(websiteId),
    });
    const { data: website } = websiteQuery;

    const schemaQuery = useQuery({
        queryKey: ['schemas', websiteId, schemaId],
        queryFn: () => schemasApi.getById(websiteId, schemaId),
    });
    const { data: schema } = schemaQuery;

    // Fetch the base entry (only for edit mode)
    const entryQuery = useQuery({
        queryKey: ['entry', entryId],
        queryFn: () =>
            contentApi.getEntry(website!.slug, schema!.slug, entryId),
        enabled: !isNew && !!website && !!schema,
    });
    const { data: entry, isPending: entryLoading, isError: entryError } = entryQuery;

    // Fetch all localizations
    const localizationsQuery = useQuery({
        queryKey: ['localizations', entryId],
        queryFn: () =>
            contentApi.getLocalizations(website!.slug, schema!.slug, entryId),
        enabled: !isNew && !!website && !!schema,
    });
    const { data: localizations, isPending: localizationsLoading, isError: localizationsError } = localizationsQuery;

    const activeLocale = selection?.entryId === entryId ? selection.locale :
        (isNew ? website?.defaultLocale : entry?.locale) ?? website?.defaultLocale ?? 'en';
    const localeMap: Record<string, ContentEntryResponseDto> = {};
    localizations?.forEach((localized) => { localeMap[localized.locale] = localized; });
    if (entry) localeMap[entry.locale] = entry;
    const currentLocaleEntry = isNew ? undefined : localeMap[activeLocale];
    const existingLocales = Object.keys(localeMap);

    const { data: localeData = [] } = useLocales();
    const localeOptions = toLocaleOptions(website?.supportedLocales ?? ['en'], localeData);
    const localeLabel = localeOptions.find((option) => option.value === activeLocale)?.label ?? activeLocale;
    const language = localeLabel === activeLocale ? activeLocale.toUpperCase() : `${localeLabel} (${activeLocale.toUpperCase()})`;
    const editorReady = !!website && !!schema && (isNew ||
        (!!entry && !entryLoading && !localizationsLoading));
    const isPublished = currentLocaleEntry?.status === 'published';

    // Reset first: fields absent in one translation must not retain another language's values.
    useEffect(() => {
        if (!editorReady || isDirtyRef.current) return;
        form.resetFields();
        if (currentLocaleEntry) {
            form.setFieldsValue(normalizeFormValues(currentLocaleEntry.data, schema?.definition ?? []));
        } else if (isNew) {
            form.setFieldsValue({ _locale: activeLocale });
        }
    }, [activeLocale, currentLocaleEntry, schema, form, isNew, editorReady]);

    type SaveRequest = {
        mode: 'create' | 'update' | 'localize';
        action: 'save' | 'unpublish';
        targetId?: string;
        locale: string;
        language: string;
        data: Record<string, unknown>;
        status: ContentStatus;
    };

    const saveMutation = useMutation({
        // Mutation arguments capture the translation at click time, rather than reading mutable tab state.
        mutationFn: (request: SaveRequest) => {
            const operation = request.mode === 'update' ? 'update' : 'create';
            const published = request.status === 'published' || request.mode === 'update' && localeMap[request.locale]?.status === 'published';
            if (!can(operation, { published })) throw new Error(reason(operation, { published }));
            const dto = { data: request.data, status: request.status };
            if (request.mode === 'create')
                return contentApi.create(website!.slug, schema!.slug, { ...dto, locale: request.locale });
            if (request.mode === 'localize')
                return contentApi.createLocalization(website!.slug, schema!.slug, request.targetId!, { ...dto, locale: request.locale });
            return contentApi.update(website!.slug, schema!.slug, request.targetId!, dto);
        },
        onSuccess: (saved, request) => {
            setDirty(false);
            // Update both caches together so the selected translation's status/metadata change immediately.
            if (saved.id === entryId) qc.setQueryData(['entry', entryId], saved);
            qc.setQueryData<ContentEntryResponseDto[]>(['localizations', entryId], (old = []) =>
                [...old.filter((localized) => localized.id !== saved.id), saved]);
            qc.invalidateQueries({ queryKey: ['content', websiteId, schemaId] });
            qc.invalidateQueries({ queryKey: ['entry', entryId] });
            qc.invalidateQueries({ queryKey: ['localizations', entryId] });
            const action = request.action === 'unpublish' ? 'unpublished' : request.status === 'published' ? 'published' : 'saved as a draft';
            toast.success(`${request.language} has been ${action}.`);
            if (request.mode === 'create') {
                qc.setQueryData(['entry', saved.id], saved);
                navigate({
                    to: '/websites/$websiteId/schemas/$schemaId/entries/$entryId',
                    params: { websiteId, schemaId, entryId: saved.id },
                });
            }
        },
        onError: (_error, request) => toast.error(`Could not save ${request.language}. Please try again.`),
        onSettled: () => { busyRef.current = false; },
    });
    const isSaving = saveMutation.isPending && saveMutation.variables?.action === 'save';
    const isUnpublishing = saveMutation.isPending && saveMutation.variables?.action === 'unpublish';
    const interactionLocked = isValidating || confirmationOpen || saveMutation.isPending;
    const writeOperation = isNew || !currentLocaleEntry ? 'create' : 'update';
    const canEdit = can(writeOperation, { published: !!currentLocaleEntry && isPublished });
    const actionsDisabled = !canEdit || !editorReady || interactionLocked || entryError || localizationsError || websiteQuery.isError || schemaQuery.isError;

    const cancelConfirmation = useCallback(() => {
        busyRef.current = false;
        setConfirmationOpen(false);
    }, []);

    const saveConfirmed = useCallback((request: SaveRequest) => {
        busyRef.current = true;
        return saveMutation.mutateAsync(request).then(
            () => { setConfirmationOpen(false); },
            (error: unknown) => {
                // Ant Design leaves failed confirmations open for retry; retain their language lock.
                busyRef.current = true;
                throw error;
            },
        );
    }, [saveMutation]);

    const handleSave = useCallback(async (status: ContentStatus = 'draft') => {
        if (actionsDisabled || status === 'published' && !can('publish') || busyRef.current) return;
        busyRef.current = true;
        setIsValidating(true);
        let submitted = false;
        try {
            // Capture identity before async validation; tab changes are locked until it completes.
            const targetId = currentLocaleEntry?.id ?? entry?.id;
            const mode = isNew ? 'create' : currentLocaleEntry ? 'update' : 'localize';
            const raw = await form.validateFields();
            const request: SaveRequest = {
                mode, action: 'save', targetId, locale: activeLocale, language,
                data: serializeFormValues(raw, schema?.definition ?? []), status,
            };
            submitted = true;
            if (status === 'published') {
                setConfirmationOpen(true);
                // Observe completion so rejected saves remain handled while the dialog stays open for retry.
                void modal.confirm({
                    title: `${isPublished ? 'Update' : 'Publish'} ${language}?`,
                    content: `Only the ${language} translation will be ${isPublished ? 'updated on' : 'published to'} the live site. Other translations will stay unchanged.`,
                    okText: isPublished ? 'Update' : 'Publish',
                    cancelText: 'Cancel',
                    onCancel: cancelConfirmation,
                    onOk: () => saveConfirmed(request),
                }).then(() => undefined, () => undefined);
            } else {
                await saveMutation.mutateAsync(request);
            }
        } catch {
            // Field validation is shown inline; request failures have a language-specific toast.
        } finally {
            setIsValidating(false);
            if (!submitted) busyRef.current = false;
        }
    }, [actionsDisabled, can, currentLocaleEntry, entry, isNew, form, activeLocale, language, schema, isPublished, modal, saveMutation, cancelConfirmation, saveConfirmed]);

    const handleUnpublish = () => {
        if (actionsDisabled || !currentLocaleEntry || !isPublished || busyRef.current) return;
        const request: SaveRequest = {
            mode: 'update', action: 'unpublish', targetId: currentLocaleEntry.id,
            locale: activeLocale, language, data: currentLocaleEntry.data, status: 'draft',
        };
        busyRef.current = true;
        setConfirmationOpen(true);
        void modal.confirm({
            title: `Unpublish ${language}?`,
            content: `${language} will no longer be visible on the live site. Other translations will stay unchanged.${isDirty ? ' Unsaved changes in this translation will be discarded.' : ''}`,
            okText: 'Unpublish', okType: 'danger', cancelText: 'Cancel',
            onCancel: cancelConfirmation,
            onOk: () => saveConfirmed(request),
        }).then(() => undefined, () => undefined);
    };

    const handleSaveRef = useRef(handleSave);
    useEffect(() => { handleSaveRef.current = handleSave; }, [handleSave]);

    const handleTabChange = (nextLocale: string) => {
        if (nextLocale === activeLocale || busyRef.current || !editorReady) return;
        const switchLocale = () => {
            setDirty(false);
            setSelection({ entryId, locale: nextLocale });
        };
        if (isDirtyRef.current) {
            busyRef.current = true;
            setConfirmationOpen(true);
            const nextLabel = localeOptions.find((option) => option.value === nextLocale)?.label ?? nextLocale;
            modal.confirm({
                title: `Unsaved changes in ${language}`,
                content: `Switching from ${language} to ${nextLabel} (${nextLocale.toUpperCase()}) will discard unsaved changes in ${language}.`,
                icon: <ExclamationCircleFilled style={{ color: '#d97706' }} />,
                okText: 'Discard & Switch', okButtonProps: { danger: true }, cancelText: 'Stay on current locale',
                onCancel: () => {
                    cancelConfirmation();
                    if (isNew) form.setFieldValue('_locale', activeLocale);
                },
                onOk: () => { cancelConfirmation(); switchLocale(); },
            });
            return;
        }
        switchLocale();
    };

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
                event.preventDefault();
                handleSaveRef.current(isPublished ? 'published' : 'draft');
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isPublished]);

    const requiredQueries = isNew ? [websiteQuery, schemaQuery] : [websiteQuery, schemaQuery, entryQuery, localizationsQuery];
    if (!website || !schema) return <QueryBoundary queries={requiredQueries} resource="entry translations" />;

    const renderActionButtons = (block = false) => <>
        {isPublished && <PermissionButton permission="update" published size="large" icon={<EyeInvisibleOutlined aria-hidden="true" />} onClick={handleUnpublish}
            loading={isUnpublishing} disabled={actionsDisabled} danger block={block}>Unpublish</PermissionButton>}
        <Tooltip title="Shortcut: ⌘S or Ctrl+S">
            <PermissionButton permission={writeOperation} published={isPublished} size="large" icon={<SaveOutlined aria-hidden="true" />} onClick={() => handleSave(isPublished ? 'published' : 'draft')}
                loading={isSaving} disabled={actionsDisabled} block={block}>{isPublished ? 'Update' : 'Save Draft'}</PermissionButton>
        </Tooltip>
        {!isPublished && <PermissionButton permission={writeOperation} published type="primary" size="large" icon={<SendOutlined aria-hidden="true" />} onClick={() => handleSave('published')}
            loading={isSaving} disabled={actionsDisabled} block={block}>Publish</PermissionButton>}
    </>;

    const tabItems = localeOptions.map((loc) => {
        const exists = existingLocales.includes(loc.value) || (isNew && loc.value === (website?.defaultLocale ?? 'en'));
        return {
            key: loc.value,
            disabled: !editorReady || interactionLocked,
            label: (
                <span className="flex items-center gap-1">
                    {loc.label}
                    {exists ? (
                        <span className="w-2 h-2 rounded-full bg-green-500 inline-block" />
                    ) : (
                        <span className="w-2 h-2 rounded-full bg-surface-border inline-block" />
                    )}
                </span>
            ),
        };
    });

    return (
        <QueryBoundary queries={[...requiredQueries]} resource="entry translations">
        <div className="entry-editor min-w-0 min-h-screen bg-app-bg pb-28 md:pb-12">

            {/* ── Sticky Header ───────────────────────────────────── */}
            <div className="md:sticky top-0 z-20 backdrop-blur-md bg-white/80 border-b border-surface-border shadow-sm px-4 sm:px-8 py-4 mb-5 sm:mb-8 flex flex-wrap items-center justify-between gap-3 transition-all duration-300">
                <div>
                    <button
                        onClick={() =>
                            navigate({
                                to: '/websites/$websiteId/schemas/$schemaId',
                                params: { websiteId, schemaId },
                            })
                        }
                        className="flex items-center gap-1.5 text-muted hover:text-primary transition-colors mb-2 bg-transparent border-0 cursor-pointer px-0 font-medium text-sm group"
                    >
                        <ArrowLeftOutlined className="group-hover:-translate-x-1 transition-transform" />
                        <span>Back to {schema.name}</span>
                    </button>
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                        <Title level={2} className="mb-0! font-bold! text-gray-900! tracking-tight">
                            {isNew ? 'New Entry' : 'Edit Entry'}
                        </Title>
                        {isDirty && (
                            <Tag color="warning" className="m-0 rounded-full px-2.5 py-0.5 border-amber-300 bg-amber-50 text-amber-700 font-semibold text-xs shadow-xs">
                                Unsaved Changes
                            </Tag>
                        )}
                        {!isNew && currentLocaleEntry && (
                            <Tag
                                color={currentLocaleEntry.status === 'published' ? 'success' : 'processing'}
                                className="m-0 rounded-full px-3 py-0.5 border-transparent shadow-sm font-semibold"
                            >
                                {currentLocaleEntry.status.toUpperCase()}
                            </Tag>
                        )}
                    </div>
                </div>

                <div className="hidden md:flex flex-wrap gap-2">{renderActionButtons()}</div>
            </div>

            <div className="px-4 sm:px-8 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* ── Main content (Form) ─────────────────────────────── */}
                <div className="min-w-0 lg:col-span-8 xl:col-span-9">
                    {/* Locale Tabs */}
                    {!isNew && (
                        <Tabs
                            activeKey={activeLocale}
                            onChange={handleTabChange}
                            items={tabItems}
                            type="card"
                            className="[&>.ant-tabs-nav::before]:border-b-0 [&_.ant-tabs-nav]:mb-0"
                        />
                    )}

                    {!canEdit && <Alert className="mb-4" type="info" showIcon title="This translation is read-only"
                        description={reason(writeOperation, { published: !!currentLocaleEntry && isPublished })} />}
                    {/* Form Card */}
                    <div className={`bg-white border border-surface-border shadow-sm p-4 sm:p-8 transition-shadow hover:shadow-md duration-300 ${!isNew ? 'rounded-b-2xl rounded-tr-2xl -mt-px relative z-10' : 'rounded-2xl'}`}>
                        {!currentLocaleEntry && !isNew && editorReady && (
                            <Alert
                                type="info"
                                className="mb-6 rounded-xl border-blue-200 bg-blue-50/50"
                                title={`No ${language} translation yet. Save a draft or publish to create it.`}
                                showIcon
                            />
                        )}

                        <div className="mb-6 pb-4 border-b border-surface-border">
                            <h3 className="text-lg font-semibold text-gray-800 m-0">Entry Content</h3>
                            <p className="text-muted text-sm mt-1 mb-0">Fill out the fields below based on the {schema.name} schema.</p>
                        </div>

                        {!isNew && !editorReady ? (
                            <div className="flex justify-center py-20">
                                <Spin size="large" />
                            </div>
                        ) : (
                            <Form
                                form={form}
                                layout="vertical"
                                disabled={actionsDisabled}
                                size="large"
                                className="space-y-6"
                                onValuesChange={() => {
                                    if (!isDirtyRef.current) setDirty(true);
                                }}
                            >
                                <SchemaForm definition={schema.definition} websiteId={websiteId} disabled={actionsDisabled} />

                                {isNew && (
                                    <Form.Item name="_locale" label="Initial Locale" initialValue={website?.defaultLocale ?? 'en'} className="mb-0 pt-4 border-t border-surface-border">
                                        <Select
                                            options={localeOptions}
                                            onChange={(v) => handleTabChange(v)}
                                            size="large"
                                            className="w-full md:w-1/2"
                                        />
                                    </Form.Item>
                                )}
                            </Form>
                        )}
                    </div>

                    {/* Relations — below entry content */}
                    {!isNew && currentLocaleEntry && (() => {
                        const relationFields = schema.definition.filter(
                            (f) => f.type === 'relation' && f.targetSchemaSlug,
                        );
                        if (relationFields.length === 0) return null;
                        return (
                            <div className="bg-white rounded-2xl border border-surface-border shadow-sm p-6 mt-6">
                                <h3 className="text-base font-semibold text-gray-800 mb-1 pb-3 border-b border-surface-border">
                                    Relations — {language}
                                </h3>
                                <p className="text-muted text-xs mt-3 mb-4">
                                    Select records from the linked Content-Types.
                                    Populate them on fetch with{' '}
                                    <code className="bg-gray-100 px-1 rounded text-xs">
                                        ?include=&lt;fieldName&gt;
                                    </code>.
                                </p>
                                <div className="space-y-6 divide-y divide-surface-border">
                                    {relationFields.map((f, i) => (
                                        <div key={f.name} className={i > 0 ? 'pt-6' : ''}>
                                            <RelationManager
                                                siteSlug={website!.slug}
                                                parentSchemaSlug={schema.slug}
                                                key={`${currentLocaleEntry.id}:${f.name}`}
                                                parentId={currentLocaleEntry.id}
                                                locale={activeLocale}
                                                published={isPublished}
                                                disabled={actionsDisabled}
                                                relationName={f.name}
                                                relationType={f.relationType ?? 'one-to-many'}
                                                targetSchemaSlug={f.targetSchemaSlug!}
                                                labelField={f.labelField}
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })()}
                </div>

                {/* ── Right Sidebar (Metadata & Mobile actions) ────────── */}
                <div className="min-w-0 lg:col-span-4 xl:col-span-3">
                    <div className="space-y-6 lg:sticky lg:top-32">

                        {/* Publishing Meta Card */}
                        <div className="bg-white rounded-2xl border border-surface-border shadow-sm p-6">
                            <h3 className="text-base font-semibold text-gray-800 mb-4 pb-3 border-b border-surface-border">Publishing Info</h3>

                            <div className="space-y-4">
                                <div>
                                    <Text type="secondary" className="text-xs uppercase font-bold tracking-wider mb-1 block">Language</Text>
                                    <Text>{language}</Text>
                                </div>
                                <div>
                                    <Text type="secondary" className="text-xs uppercase font-bold tracking-wider mb-1 block">Current Status</Text>
                                    {isNew ? (
                                        <Tag className="m-0 rounded-md">NEW</Tag>
                                    ) : (
                                        <Tag color={currentLocaleEntry?.status === 'published' ? 'success' : 'processing'} className="m-0 rounded-md py-0.5 px-2 font-medium">
                                            {currentLocaleEntry?.status.toUpperCase() || 'NOT CREATED'}
                                        </Tag>
                                    )}
                                </div>

                                {!isNew && currentLocaleEntry && (
                                    <div>
                                        <Text type="secondary" className="text-xs uppercase font-bold tracking-wider mb-1 block">Last Updated</Text>
                                        <Text className="text-sm font-medium text-gray-700">
                                            {dayjs(currentLocaleEntry.updatedAt).format('MMM D, YYYY • h:mm A')}
                                        </Text>
                                    </div>
                                )}

                                {!isNew && currentLocaleEntry && (
                                    <div>
                                        <Text type="secondary" className="text-xs uppercase font-bold tracking-wider mb-1 block">Slug</Text>
                                        <Text code className="text-xs break-all">
                                            {currentLocaleEntry.slug ?? '—'}
                                        </Text>
                                    </div>
                                )}

                                {!isNew && currentLocaleEntry && (
                                    <div>
                                        <Text type="secondary" className="text-xs uppercase font-bold tracking-wider mb-1 block">Entry ID</Text>
                                        <Text className="text-xs font-mono bg-gray-50 p-1.5 rounded border border-gray-100 break-all">
                                            {currentLocaleEntry.id}
                                        </Text>
                                    </div>
                                )}
                            </div>
                        </div>




                    </div>
                </div>
            </div>

            <section aria-label="Publishing actions" className="mobile-publish-actions fixed inset-x-0 bottom-0 z-30 border-t border-surface-border bg-white/95 px-3 pt-3 shadow-lg md:hidden">
                <p className="mb-1 text-xs font-medium text-gray-700">Language: {language}</p>
                <div className="flex flex-wrap gap-2 [&>button]:flex-1 [&>span]:flex-1 [&_.ant-btn]:w-full">{renderActionButtons()}</div>
            </section>

            {/* ── Unsaved Changes Navigation Blocker Modal ──────── */}
            <Modal
                title={
                    <div className="flex items-center gap-2.5 text-amber-600">
                        <ExclamationCircleFilled className="text-xl" />
                        <span className="font-semibold text-gray-900 text-base">Unsaved Changes</span>
                    </div>
                }
                open={blocker.status === 'blocked'}
                onOk={() => {
                    setDirty(false);
                    blocker.proceed?.();
                }}
                onCancel={() => {
                    blocker.reset?.();
                }}
                okText="Discard changes & leave"
                okButtonProps={{ danger: true, disabled: interactionLocked, className: 'font-semibold' }}
                cancelText="Stay on page"
                cancelButtonProps={{ className: 'font-semibold' }}
                centered
                destroyOnHidden
            >
                <p className="text-gray-600 text-sm my-3 leading-relaxed">
                    You have unsaved changes in {language}. Leaving will discard them. If a save is in progress, wait for it to finish.
                </p>
            </Modal>
        </div>
        </QueryBoundary>
    );
}

// Prepare initial form values from server data (handle dayjs for dates)
function normalizeFormValues(
    data: Record<string, unknown>,
    definition: { name: string; type: string }[]
): Record<string, unknown> {
    const out: Record<string, unknown> = { ...data };
    definition.forEach((f) => {
        if (f.type === 'date' && out[f.name]) {
            out[f.name] = dayjs(out[f.name] as string);
        }
    });
    return out;
}

// Serialize form values back (convert dayjs → ISO, keep booleans, etc.)
function serializeFormValues(
    values: Record<string, unknown>,
    definition: { name: string; type: string }[]
): Record<string, unknown> {
    const out: Record<string, unknown> = { ...values };
    definition.forEach((f) => {
        if (f.type === 'date' && out[f.name] && dayjs.isDayjs(out[f.name])) {
            out[f.name] = (out[f.name] as dayjs.Dayjs).toISOString();
        }
    });
    delete out['_locale'];
    return out;
}

function EntryEditorPage() {
    const { websiteId, entryId } = useParams({ strict: false });
    return <PermissionScope module="content" websiteId={websiteId} operation={entryId === 'new' ? 'create' : 'read'}><EntryEditorPageContent /></PermissionScope>;
}
