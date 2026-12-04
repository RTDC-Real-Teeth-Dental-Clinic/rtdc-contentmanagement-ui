import { Form, Select, Spin, Typography, Tag, Alert } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { useNavigate } from '@tanstack/react-router';
import { usePermissions } from '../../../core/auth/usePermissions';
import { QueryBoundary } from '../../../shared/components/QueryBoundary';
import { SchemaForm } from '../../../shared/components/SchemaForm';
import type { EntryEditorScope } from '../queries';
import { useEntryEditorData } from './useEntryEditorData';
import { useEntryEditorSession } from './useEntryEditorSession';
import { useEntryTranslation } from './useEntryTranslation';
import { useEntryPublishing } from './useEntryPublishing';
import { EntryPublishingControls } from './EntryPublishingControls';
import { EntryTranslationTabs } from './EntryTranslationTabs';
import { EntryMetadata } from './EntryMetadata';
import { EntryRelations } from './EntryRelations';
import { UnsavedChangesDialog } from './UnsavedChangesDialog';

const { Title } = Typography;

export function EntryEditor(scope: EntryEditorScope) {
    const { websiteId, schemaId } = scope;
    const permissions = usePermissions();
    const navigate = useNavigate();
    const [form] = Form.useForm();
    const session = useEntryEditorSession();
    const data = useEntryEditorData(scope);
    const translation = useEntryTranslation(scope, data, session, form);
    const publishing = useEntryPublishing(scope, data, translation, session, form, permissions);
    const { website, schema, isNew, editorReady, requiredQueries } = data;
    const { activeLocale, currentLocaleEntry, localeOptions, language, isPublished, handleTabChange } = translation;
    const { canEdit, writeOperation, actionsDisabled, interactionLocked } = publishing;
    const { isDirty, isDirtyRef, setDirty } = session;
    const { reason } = permissions;

    if (!website || !schema) return <QueryBoundary queries={requiredQueries} resource="entry translations" />;

    return (
        <QueryBoundary queries={requiredQueries} resource="entry translations">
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

                    <div className="hidden md:flex flex-wrap gap-2"><EntryPublishingControls isPublished={isPublished} publishing={publishing} /></div>
                </div>

                <div className="px-4 sm:px-8 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* ── Main content (Form) ─────────────────────────────── */}
                    <div className="min-w-0 lg:col-span-8 xl:col-span-9">
                        {/* Locale Tabs */}
                        {!isNew && (
                            <EntryTranslationTabs translation={translation} editorReady={editorReady} interactionLocked={interactionLocked} />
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
                                        <Form.Item name="_locale" label="Initial Locale" initialValue={website.defaultLocale ?? 'en'} className="mb-0 pt-4 border-t border-surface-border">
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
                        {!isNew && currentLocaleEntry && <EntryRelations schema={schema} siteSlug={website.slug}
                            entry={currentLocaleEntry} locale={activeLocale} language={language} disabled={actionsDisabled} />}
                    </div>

                    {/* ── Publishing metadata ────────── */}
                    <div className="min-w-0 lg:col-span-4 xl:col-span-3">
                        <div className="space-y-6 lg:sticky lg:top-32">
                            <EntryMetadata isNew={isNew} language={language} entry={currentLocaleEntry} />
                        </div>
                    </div>
                </div>

                <section aria-label="Publishing actions" className="mobile-publish-actions fixed inset-x-0 bottom-0 z-30 border-t border-surface-border bg-white/95 px-3 pt-3 shadow-lg md:hidden">
                    <p className="mb-1 text-xs font-medium text-gray-700">Language: {language}</p>
                    <div className="flex flex-wrap gap-2 [&>button]:flex-1 [&>span]:flex-1 [&_.ant-btn]:w-full"><EntryPublishingControls isPublished={isPublished} publishing={publishing} /></div>
                </section>

                {/* ── Unsaved Changes Navigation Blocker Modal ──────── */}
                <UnsavedChangesDialog session={session} language={language} interactionLocked={interactionLocked} />
            </div>
        </QueryBoundary>
    );
}
