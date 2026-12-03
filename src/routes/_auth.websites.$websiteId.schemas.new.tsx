import { usePermissions } from '../core/auth/usePermissions';
import { PermissionButton } from '../shared/components/PermissionButton';
import { usePermissionMutation } from '../core/auth/usePermissionMutation';
import { PermissionScope } from '../shared/components/PermissionScope';
// Create Schema — full-page editor matching the Entry editor layout
import { createFileRoute, useParams, useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import {
    Form,
    Input,
    Typography,
    Alert,
} from 'antd';
import {
    SaveOutlined,
    ArrowLeftOutlined,
    PlusOutlined,
    InfoCircleOutlined,
} from '@ant-design/icons';
import { schemasApi } from '../features/schemas/api';
import { useAppToast } from '../shared/hooks/useAppToast';
import { SchemaFieldRow } from '../shared/components/SchemaFieldRow';
import type { SchemaFieldDto } from '../features/schemas/types';

const { Title, Text } = Typography;

export const Route = createFileRoute('/_auth/websites/$websiteId/schemas/new')({
    component: CreateSchemaPage,
});

interface SchemaFormValues {
    name: string;
    slug: string;
    definition: SchemaFieldDto[];
}

function CreateSchemaPageContent() {
    const { can } = usePermissions();
    const { websiteId } = useParams({ from: '/_auth/websites/$websiteId/schemas/new' });
    const navigate = useNavigate();
    const qc = useQueryClient();
    const toast = useAppToast();
    const [form] = Form.useForm<SchemaFormValues>();

    const createMutation = usePermissionMutation('create', {
        mutationFn: (values: SchemaFormValues) =>
            schemasApi.create(websiteId, {
                name: values.name,
                slug: values.slug,
                definition: values.definition ?? [],
            }),
        onSuccess: (created) => {
            qc.invalidateQueries({ queryKey: ['schemas', websiteId] });
            toast.success('Your new schema has been created successfully.');
            navigate({
                to: '/websites/$websiteId/schemas/$schemaId',
                params: { websiteId, schemaId: created.id },
            });
        },
        onError: () => toast.error('Something went wrong while creating the schema. Please try again.'),
    });

    const handleSave = async () => {
        try {
            const values = await form.validateFields();
            createMutation.mutate(values);
        } catch {
            // validation errors shown inline
        }
    };

    // Auto-generate slug from name
    const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const slug = e.target.value
            .toLowerCase()
            .replace(/\s+/g, '-')
            .replace(/[^a-z0-9-]/g, '');
        form.setFieldValue('slug', slug);
    };

    return (
        <div className="min-h-screen bg-app-bg pb-12">

            {/* ── Sticky Header ───────────────────────────────────── */}
            <div className="sticky top-0 z-20 backdrop-blur-md bg-white/80 border-b border-surface-border shadow-sm px-4 sm:px-8 py-4 mb-5 sm:mb-8 flex flex-wrap items-center justify-between gap-3 transition-all duration-300">
                <div>
                    <button
                        onClick={() =>
                            navigate({
                                to: '/websites/$websiteId/schemas',
                                params: { websiteId },
                            })
                        }
                        className="flex items-center gap-1.5 text-muted hover:text-primary transition-colors mb-2 bg-transparent border-0 cursor-pointer px-0 font-medium text-sm group"
                    >
                        <ArrowLeftOutlined className="group-hover:-translate-x-1 transition-transform" />
                        <span>Back to Content Types</span>
                    </button>
                    <Title level={2} className="mb-0! font-bold! text-gray-900! tracking-tight">
                        New Content Type
                    </Title>
                </div>

                <PermissionButton permission="create"
                    type="primary"
                    size="large"
                    icon={<SaveOutlined />}
                    onClick={handleSave}
                    loading={createMutation.isPending}
                    className="font-semibold"
                >
                    Create Schema
                </PermissionButton>
            </div>

            <div className="px-4 sm:px-8 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* ── Main content (Form) ─────────────────────────────── */}
                <div className="min-w-0 lg:col-span-8 xl:col-span-9">
                    <div className="bg-white rounded-2xl border border-surface-border shadow-sm p-4 sm:p-8 transition-shadow hover:shadow-md duration-300">

                        {/* Identity Section */}
                        <div className="mb-6 pb-4 border-b border-surface-border">
                            <h3 className="text-lg font-semibold text-gray-800 m-0">Identity</h3>
                            <p className="text-muted text-sm mt-1 mb-0">
                                Give your content type a name and a unique API identifier.
                            </p>
                        </div>

                        <Form disabled={!can('create')}
                            form={form}
                            layout="vertical"
                            size="large"
                            className="@container space-y-2"
                            initialValues={{ definition: [{ name: '', type: 'string', required: false }] }}
                        >
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                                <Form.Item
                                    name="name"
                                    label="Display Name"
                                    rules={[{ required: true, message: 'Name is required' }]}
                                    className="mb-0"
                                >
                                    <Input
                                        placeholder="e.g. Blog Posts"
                                        onChange={handleNameChange}
                                    />
                                </Form.Item>
                                <Form.Item
                                    name="slug"
                                    label="API Slug"
                                    rules={[
                                        { required: true, message: 'Slug is required' },
                                        {
                                            pattern: /^[a-z0-9-]+$/,
                                            message: 'Lowercase letters, numbers, and hyphens only',
                                        },
                                    ]}
                                    className="mb-0"
                                >
                                    <Input placeholder="e.g. blog-posts" />
                                </Form.Item>
                            </div>

                            {/* Fields Section */}
                            <div className="mb-4 pt-4 pb-4 border-t border-b border-surface-border">
                                <h3 className="text-lg font-semibold text-gray-800 m-0">Fields</h3>
                                <p className="text-muted text-sm mt-1 mb-0">
                                    Define the data structure for entries of this content type.
                                </p>
                            </div>

                            <Form.Item className="mb-0">
                                <Form.List name="definition">
                                    {(fields, { add, remove }) => (
                                        <div className="space-y-2">
                                            {/* Column Labels */}
                                            {fields.length > 0 && (
                                                <div className="hidden @[512px]:grid @[512px]:grid-cols-[minmax(0,1fr)_160px_80px_44px] gap-2 px-3 pb-1">
                                                    <Text className="text-xs uppercase font-bold tracking-wider text-muted">Field Name</Text>
                                                    <Text className="text-xs uppercase font-bold tracking-wider text-muted">Type</Text>
                                                    <Text className="text-xs uppercase font-bold tracking-wider text-muted text-center">Required</Text>
                                                    <span />
                                                </div>
                                            )}

                                            {fields.map(({ key, name, ...restField }) => (
                                                <SchemaFieldRow
                                                    key={key}
                                                    name={name}
                                                    restField={restField}
                                                    onRemove={() => remove(name)}
                                                    websiteId={websiteId}
                                                />
                                            ))}

                                            <PermissionButton permission="create"
                                                type="dashed"
                                                onClick={() => add({ name: '', type: 'string', required: false })}
                                                block
                                                icon={<PlusOutlined />}
                                                size="large"
                                                className="mt-2 rounded-xl border-surface-border hover:border-primary/60 transition-colors"
                                            >
                                                Add Field
                                            </PermissionButton>
                                        </div>
                                    )}
                                </Form.List>
                            </Form.Item>
                        </Form>
                    </div>
                </div>

                {/* ── Right Sidebar ────────────────────────────────── */}
                <div className="min-w-0 lg:col-span-4 xl:col-span-3">
                    <div className="space-y-6 lg:sticky lg:top-32">

                        {/* Tips Card */}
                        <div className="bg-white rounded-2xl border border-surface-border shadow-sm p-6">
                            <h3 className="text-base font-semibold text-gray-800 mb-4 pb-3 border-b border-surface-border flex items-center gap-2">
                                <InfoCircleOutlined className="text-primary" />
                                Tips
                            </h3>
                            <div className="space-y-3 text-sm text-gray-600">
                                <div>
                                    <Alert
                                        type="info"
                                        showIcon={false}
                                        className="rounded-xl border-blue-100 bg-blue-50/60 text-xs!"
                                        title={
                                            <span>
                                                The <strong>API Slug</strong> is auto-generated from the name and
                                                cannot be changed after creation. It is used in all API routes.
                                            </span>
                                        }
                                    />
                                </div>

                                <div>
                                    <p className="text-muted text-xs m-0">
                                        <strong className="text-gray-700">Field names</strong> should use{' '}
                                        <code className="bg-gray-100 px-1 rounded text-xs">snake_case</code> or{' '}
                                        <code className="bg-gray-100 px-1 rounded text-xs">camelCase</code> — they
                                        map directly to JSON keys in your API responses.
                                    </p>
                                    <p className="text-muted text-xs m-0">
                                        Mark fields as <strong className="text-gray-700">Required</strong> to enforce
                                        validation when publishing entries.
                                    </p>
                                </div>

                            </div>
                        </div>

                        {/* Status Card */}
                        <div className="bg-white rounded-2xl border border-surface-border shadow-sm p-6">
                            <h3 className="text-base font-semibold text-gray-800 mb-4 pb-3 border-b border-surface-border">
                                Schema Info
                            </h3>
                            <div className="space-y-3">
                                <div>
                                    <Text type="secondary" className="text-xs uppercase font-bold tracking-wider mb-1 block">
                                        Status
                                    </Text>
                                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-600 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-0.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" />
                                        Draft
                                    </span>
                                </div>
                                <div>
                                    <Text type="secondary" className="text-xs uppercase font-bold tracking-wider mb-1 block">
                                        Website ID
                                    </Text>
                                    <Text className="text-xs font-mono bg-gray-50 p-1.5 rounded border border-gray-100 break-all">
                                        {websiteId}
                                    </Text>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function CreateSchemaPage() {
    const { websiteId } = useParams({ strict: false });
    return <PermissionScope module="schemas" websiteId={websiteId} operation="create"><CreateSchemaPageContent /></PermissionScope>;
}
