import { usePermissions } from '../core/auth/usePermissions';
import { PermissionButton } from '../shared/components/PermissionButton';
import { usePermissionMutation } from '../core/auth/usePermissionMutation';
import { PermissionScope } from '../shared/components/PermissionScope';
import { QueryBoundary } from '../shared/components/QueryBoundary';
// Edit Schema — full-page editor matching the Entry editor layout
import { createFileRoute, useParams, useNavigate } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
    Form,
    Input,
    Typography,
    Tag,
} from 'antd';
import {
    SaveOutlined,
    ArrowLeftOutlined,
    PlusOutlined,
    CodeOutlined,
} from '@ant-design/icons';
import { useEffect } from 'react';
import { schemasApi } from '../features/schemas/api';
import { useAppToast } from '../shared/hooks/useAppToast';
import { SchemaFieldRow } from '../shared/components/SchemaFieldRow';
import type { SchemaFieldDto } from '../features/schemas/types';

const { Title, Text } = Typography;

export const Route = createFileRoute('/_auth/websites/$websiteId/schemas/$schemaId/edit')({
    component: EditSchemaPage,
});

interface SchemaFormValues {
    name: string;
    definition: SchemaFieldDto[];
}

function EditSchemaPageContent() {
    const { can } = usePermissions();
    const { websiteId, schemaId } = useParams({
        from: '/_auth/websites/$websiteId/schemas/$schemaId/edit',
    });
    const navigate = useNavigate();
    const qc = useQueryClient();
    const toast = useAppToast();
    const [form] = Form.useForm<SchemaFormValues>();

    const schemaQuery = useQuery({
        queryKey: ['schemas', websiteId, schemaId],
        queryFn: () => schemasApi.getById(websiteId, schemaId),
    });
    const { data: schema } = schemaQuery;

    // Pre-populate form when schema loads
    useEffect(() => {
        if (schema) {
            form.setFieldsValue({
                name: schema.name,
                definition: schema.definition,
            });
        }
    }, [schema, form]);

    const updateMutation = usePermissionMutation('update', {
        mutationFn: (values: SchemaFormValues) =>
            schemasApi.update(websiteId, schemaId, {
                name: values.name,
                definition: values.definition ?? [],
            }),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['schemas', websiteId] });
            qc.invalidateQueries({ queryKey: ['schemas', websiteId, schemaId] });
            toast.success('Schema settings have been updated successfully.');
            navigate({
                to: '/websites/$websiteId/schemas',
                params: { websiteId },
            });
        },
        onError: () => toast.error('Something went wrong while updating the schema. Please try again.'),
    });

    const handleSave = async () => {
        try {
            const values = await form.validateFields();
            updateMutation.mutate(values);
        } catch {
            // validation errors shown inline
        }
    };

    if (!schema) return <QueryBoundary queries={[schemaQuery]} resource="content type" />;

    return (
        <QueryBoundary queries={[schemaQuery]} resource="content type">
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
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                        <Title level={2} className="mb-0! font-bold! text-gray-900! tracking-tight">
                            Edit: {schema.name}
                        </Title>
                        <Tag color="blue" className="m-0 rounded-full px-3 py-0.5 border-transparent shadow-sm font-semibold">
                            {schema.slug}
                        </Tag>
                    </div>
                </div>

                <PermissionButton permission="update"
                    type="primary"
                    size="large"
                    icon={<SaveOutlined />}
                    onClick={handleSave}
                    loading={updateMutation.isPending}
                    className="font-semibold"
                >
                    Save Changes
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
                                Update the display name. The API slug is immutable after creation.
                            </p>
                        </div>

                        <Form disabled={!can('update')}
                            form={form}
                            layout="vertical"
                            size="large"
                            className="@container space-y-2"
                        >
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                                <Form.Item
                                    name="name"
                                    label="Display Name"
                                    rules={[{ required: true, message: 'Name is required' }]}
                                    className="mb-0"
                                >
                                    <Input placeholder="e.g. Blog Posts" />
                                </Form.Item>

                                {/* Slug — read-only */}
                                <Form.Item label="API Slug" className="mb-0">
                                    <div className="flex items-center gap-2 h-10 px-3 bg-gray-50 border border-surface-border rounded-lg">
                                        <CodeOutlined className="text-muted" />
                                        <Text className="font-mono text-sm text-gray-700">{schema.slug}</Text>
                                        <Tag color="gold" className="ml-auto text-xs font-medium">Immutable</Tag>
                                    </div>
                                </Form.Item>
                            </div>

                            {/* Fields Section */}
                            <div className="mb-4 pt-4 pb-4 border-t border-b border-surface-border">
                                <h3 className="text-lg font-semibold text-gray-800 m-0">Fields</h3>
                                <p className="text-muted text-sm mt-1 mb-0">
                                    Add, remove, or change field types. Existing entry data may be affected.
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

                                            <PermissionButton permission="update"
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

                        {/* Schema Metadata Card */}
                        <div className="bg-white rounded-2xl border border-surface-border shadow-sm p-6">
                            <h3 className="text-base font-semibold text-gray-800 mb-4 pb-3 border-b border-surface-border">
                                Schema Info
                            </h3>

                            <div className="space-y-4">
                                <div>
                                    <Text type="secondary" className="text-xs uppercase font-bold tracking-wider mb-1 block">
                                        API Slug
                                    </Text>
                                    <Text className="text-sm font-mono bg-gray-50 p-1.5 rounded border border-gray-100">
                                        {schema.slug}
                                    </Text>
                                </div>

                                <div>
                                    <Text type="secondary" className="text-xs uppercase font-bold tracking-wider mb-1 block">
                                        Field Count
                                    </Text>
                                    <Text className="text-sm font-medium text-gray-700">
                                        {schema.definition.length} {schema.definition.length === 1 ? 'field' : 'fields'}
                                    </Text>
                                </div>

                                <div>
                                    <Text type="secondary" className="text-xs uppercase font-bold tracking-wider mb-1 block">
                                        Created
                                    </Text>
                                    <Text className="text-sm font-medium text-gray-700">
                                        {new Date(schema.createdAt).toLocaleDateString('en-US', {
                                            year: 'numeric',
                                            month: 'short',
                                            day: 'numeric',
                                        })}
                                    </Text>
                                </div>

                                <div>
                                    <Text type="secondary" className="text-xs uppercase font-bold tracking-wider mb-1 block">
                                        Schema ID
                                    </Text>
                                    <Text className="text-xs font-mono bg-gray-50 p-1.5 rounded border border-gray-100 break-all">
                                        {schemaId}
                                    </Text>
                                </div>
                            </div>
                        </div>

                        {/* Danger Zone Card */}
                        <div className="bg-white rounded-2xl border border-red-100 shadow-sm p-6">
                            <h3 className="text-base font-semibold text-red-600 mb-3 pb-3 border-b border-red-100">
                                Danger Zone
                            </h3>
                            <p className="text-xs text-muted mb-3">
                                Removing fields from the schema will not delete existing entry data, but
                                those fields will no longer appear in the editor.
                            </p>
                            <p className="text-xs text-muted m-0">
                                To fully delete this schema and all its entries, return to the{' '}
                                <button
                                    onClick={() =>
                                        navigate({
                                            to: '/websites/$websiteId/schemas',
                                            params: { websiteId },
                                        })
                                    }
                                    className="text-primary font-medium hover:underline bg-transparent border-0 p-0 cursor-pointer"
                                >
                                    Content Types list
                                </button>
                                .
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        </QueryBoundary>
    );
}

function EditSchemaPage() {
    const { websiteId } = useParams({ strict: false });
    return <PermissionScope module="schemas" websiteId={websiteId}><EditSchemaPageContent /></PermissionScope>;
}
