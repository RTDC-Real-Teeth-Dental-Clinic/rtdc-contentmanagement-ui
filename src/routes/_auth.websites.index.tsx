// Websites gallery — list, create, edit, delete sites
import { createFileRoute, useNavigate, redirect } from '@tanstack/react-router';
import {
    useQuery,
    useQueries,
    useMutation,
    useQueryClient,
} from '@tanstack/react-query';
import {
    Button,
    Form,
    Input,
    Select,
    Tag,
    Tooltip,
} from 'antd';
import { PageHeader } from '../shared/components/PageHeader';
import { PageShell } from '../shared/components/PageShell';
import { EmptyBlock } from '../shared/components/StateBlock';
import { ActionModal } from '../shared/components/ActionModal';
import { LoadingScreen } from '../shared/components/LoadingScreen';
import {
    PlusOutlined,
    EditOutlined,
    DeleteOutlined,
    KeyOutlined,
    GlobalOutlined,
    AppstoreOutlined,
    CopyOutlined,
    CheckCircleOutlined,
    ClockCircleOutlined,
    FileOutlined,
    AuditOutlined,
    EyeOutlined,
    EyeInvisibleOutlined,
} from '@ant-design/icons';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { websitesApi } from '../features/websites/api';
import type { WebsiteResponseDto, WebsiteSummaryDto } from '../features/websites/types';
import { useLocales } from '../core/locales';
import { useAppToast } from '../shared/hooks/useAppToast';
import { useDeleteConfirm } from '../shared/hooks/useDeleteConfirm';
import { parseJwtPayload, useJwtClaims } from '../core/auth/authState';
import { copyToClipboard } from '../shared/utils/clipboard';


export const Route = createFileRoute('/_auth/websites/')({
    beforeLoad: () => {
        const token = localStorage.getItem('jwt');
        if (!token) return;
        const claims = parseJwtPayload(token);
        const websiteId = claims['websiteId'];
        if (websiteId) throw redirect({ to: '/websites/$websiteId', params: { websiteId } });
    },
    component: WebsitesPage,
});

function WebsitesPage() {
    const navigate = useNavigate();
    const qc = useQueryClient();
    const toast = useAppToast();
    const deleteConfirm = useDeleteConfirm();
    const claims = useJwtClaims();
    const isSuperAdmin = claims['role'] === 'Super Admin';

    const [createOpen, setCreateOpen] = useState(false);
    const [editSite, setEditSite] = useState<WebsiteResponseDto | null>(null);
    const [form] = Form.useForm();
    const [editForm] = Form.useForm();

    const { data: websites, isPending } = useQuery({
        queryKey: ['websites'],
        queryFn: websitesApi.getAll,
    });

    const summaryResults = useQueries({
        queries: (websites ?? []).map((site) => ({
            queryKey: ['website-summary', site.id],
            queryFn: () => websitesApi.getSummary(site.id),
            staleTime: 60_000,
        })),
    });

    const summaryBySiteId = Object.fromEntries(
        (websites ?? []).map((site, i) => [site.id, summaryResults[i]?.data ?? null]),
    );

    const { data: localeData = [] } = useLocales();
    const localeSelectOptions = localeData.map((l) => ({ value: l.code, label: l.label }));

    const createMutation = useMutation({
        mutationFn: websitesApi.create,
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['websites'] });
            setCreateOpen(false);
            form.resetFields();
            toast.success('Your new website has been created successfully.');
        },
        onError: () => toast.error('Something went wrong while creating the website. Please try again.'),
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, dto }: { id: string; dto: Parameters<typeof websitesApi.update>[1] }) =>
            websitesApi.update(id, dto),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['websites'] });
            setEditSite(null);
            toast.success('Website details have been updated successfully.');
        },
        onError: () => toast.error('Something went wrong while updating the website. Please try again.'),
    });

    const deleteMutation = useMutation({
        mutationFn: websitesApi.delete,
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['websites'] });
            toast.success('The website has been permanently deleted.');
        },
        onError: () => toast.error('Something went wrong while deleting the website. Please try again.'),
    });

    const regenMutation = useMutation({
        mutationFn: websitesApi.regenerateKey,
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['websites'] });
            toast.success('A new API key has been generated for this website.');
        },
        onError: () => toast.error('Something went wrong while regenerating the API key. Please try again.'),
    });

    return (
        <PageShell>

            <PageHeader
                title="Websites"
                subtitle="Manage your sites and their API keys"
                actions={
                    isSuperAdmin && (
                        <Button
                            type="primary"
                            icon={<PlusOutlined />}
                            size="large"
                            onClick={() => setCreateOpen(true)}
                        >
                            New Website
                        </Button>
                    )
                }
            />

            {/* ── Content ───────────────────────────────────────────── */}
            {isPending ? (
                <LoadingScreen />
            ) : !websites?.length ? (
                <EmptyBlock
                    description={
                        <span className="text-muted">
                            No websites yet. Create your first one to get started.
                        </span>
                    }
                    action={
                        isSuperAdmin ? (
                            <Button
                                type="primary"
                                icon={<PlusOutlined />}
                                onClick={() => setCreateOpen(true)}
                            >
                                Create Website
                            </Button>
                        ) : undefined
                    }
                />
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {websites.map((site) => (
                        <SiteCard
                            key={site.id}
                            site={site}
                            summary={summaryBySiteId[site.id]}
                            onOpen={() =>
                                navigate({
                                    to: '/websites/$websiteId',
                                    params: { websiteId: site.id },
                                })
                            }
                            onEdit={() => {
                                setEditSite(site);
                                editForm.setFieldsValue({
                                    name: site.name,
                                    slug: site.slug,
                                    defaultLocale: site.defaultLocale,
                                    supportedLocales: site.supportedLocales,
                                });
                            }}
                            onDelete={() =>
                                deleteConfirm({
                                    title: 'Delete this website?',
                                    description: 'All schemas and content will be permanently deleted.',
                                    onConfirm: () => deleteMutation.mutateAsync(site.id)
                                })
                            }
                            onRegen={() => regenMutation.mutate(site.id)}
                            regenLoading={regenMutation.isPending && regenMutation.variables === site.id}
                            onCopyKey={async () => {
                                try {
                                    await copyToClipboard(site.apiKey);
                                    toast.success('The API key has been copied to your clipboard.');
                                } catch {
                                    toast.error('Clipboard access was blocked. Copy the key manually.');
                                }
                            }}
                        />
                    ))}
                </div>
            )}

            {/* ── Create Modal ──────────────────────────────────────── */}
            <ActionModal
                title="Create New Website"
                open={createOpen}
                onCancel={() => { setCreateOpen(false); form.resetFields(); }}
                onOk={() => form.submit()}
                okText="Create Website"
                confirmLoading={createMutation.isPending}
                width={520}
            >
                <Form
                    form={form}
                    layout="vertical"
                    onFinish={(v) => createMutation.mutate(v)}
                >
                    <Form.Item
                        name="name"
                        label="Site Name"
                        rules={[{ required: true, message: 'Enter a site name' }]}
                    >
                        <Input placeholder="My Awesome Site" />
                    </Form.Item>
                    <Form.Item
                        name="slug"
                        label="Slug"
                        rules={[
                            { required: true },
                            {
                                pattern: /^[a-z0-9-]+$/,
                                message: 'Lowercase letters, numbers, and hyphens only',
                            },
                        ]}
                        extra="Used in API URLs — cannot be changed later"
                    >
                        <Input placeholder="my-awesome-site" />
                    </Form.Item>
                    <Form.Item
                        name="supportedLocales"
                        label="Supported Locales"
                        initialValue={['en']}
                        rules={[
                            { required: true, type: 'array', min: 1, message: 'Select at least one locale' },
                        ]}
                    >
                        <Select
                            mode="multiple"
                            options={localeSelectOptions}
                            placeholder="Select locales…"
                        />
                    </Form.Item>
                    <Form.Item name="defaultLocale" label="Default Locale" initialValue="en">
                        <Select options={localeSelectOptions} />
                    </Form.Item>
                </Form>
            </ActionModal>

            {/* ── Edit Modal ────────────────────────────────────────── */}
            <ActionModal
                title="Edit Website"
                open={!!editSite}
                onCancel={() => setEditSite(null)}
                onOk={() => editForm.submit()}
                okText="Save Changes"
                confirmLoading={updateMutation.isPending}
                width={520}
            >
                <Form
                    form={editForm}
                    layout="vertical"
                    onFinish={(v) => {
                        if (!editSite) return;
                        updateMutation.mutate({ id: editSite.id, dto: v });
                    }}
                >
                    <Form.Item name="name" label="Site Name" rules={[{ required: true }]}>
                        <Input />
                    </Form.Item>
                    <Form.Item
                        name="slug"
                        label="Slug"
                        rules={[
                            { required: true },
                            {
                                pattern: /^[a-z0-9-]+$/,
                                message: 'Lowercase letters, numbers, and hyphens only',
                            },
                        ]}
                    >
                        <Input />
                    </Form.Item>
                    <Form.Item
                        name="supportedLocales"
                        label="Supported Locales"
                        rules={[{ required: true, type: 'array', min: 1 }]}
                    >
                        <Select
                            mode="multiple"
                            options={localeSelectOptions}
                            placeholder="Select locales…"
                        />
                    </Form.Item>
                    <Form.Item name="defaultLocale" label="Default Locale">
                        <Select options={localeSelectOptions} />
                    </Form.Item>
                </Form>
            </ActionModal>
        </PageShell>
    );
}

// ── Site card ──────────────────────────────────────────────────────────────────
function SiteCard({
    site,
    summary,
    onOpen,
    onEdit,
    onDelete,
    onRegen,
    regenLoading,
    onCopyKey,
}: {
    site: WebsiteResponseDto;
    summary: WebsiteSummaryDto | null;
    onOpen: () => void;
    onEdit: () => void;
    onDelete: () => void;
    onRegen: () => void;
    regenLoading: boolean;
    onCopyKey: () => void;
}) {
    const [keyVisible, setKeyVisible] = useState(false);
    const maskedKey = site.apiKey.length > 8
        ? `${site.apiKey.slice(0, 4)}********${site.apiKey.slice(-4)}`
        : '********';

    return (
        <div
            className="bg-white rounded-xl border border-surface-border shadow-sm p-5 cursor-pointer group transition-all duration-150 hover:shadow-md hover:border-primary/25"
            onClick={onOpen}
        >
            {/* Header row */}
            <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-primary-light flex items-center justify-center shrink-0">
                    <GlobalOutlined className="text-[#213E9A] text-lg" />
                </div>
                <div
                    className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => e.stopPropagation()}
                >
                    <Tooltip title="Open">
                        <Button type="text" size="small" icon={<AppstoreOutlined />} onClick={onOpen} />
                    </Tooltip>
                    <Tooltip title="Edit">
                        <Button type="text" size="small" icon={<EditOutlined />} onClick={onEdit} />
                    </Tooltip>
                    <Tooltip title="Delete">
                        <Button
                            type="text"
                            size="small"
                            danger
                            icon={<DeleteOutlined />}
                            onClick={onDelete}
                        />
                    </Tooltip>
                </div>
            </div>

            {/* Name + slug */}
            <h3 className="text-sm font-semibold text-gray-900 mb-2 leading-snug">
                {site.name}
            </h3>
            <Tag color="blue" className="mb-3! text-xs">
                {site.slug}
            </Tag>

            {/* Metrics grid */}
            <div className="grid grid-cols-2 gap-2 mb-3">
                <MetricCell
                    icon={<CheckCircleOutlined className="text-emerald-500" />}
                    label="Published"
                    value={summary?.publishedEntries ?? '—'}
                />
                <MetricCell
                    icon={<ClockCircleOutlined className="text-amber-500" />}
                    label="Drafts"
                    value={summary?.draftEntries ?? '—'}
                />
                <MetricCell
                    icon={<FileOutlined className="text-blue-400" />}
                    label="Media"
                    value={summary ? formatMediaSize(summary.mediaSizeBytes, summary.mediaCount) : '—'}
                />
                <MetricCell
                    icon={<AuditOutlined className="text-purple-400" />}
                    label="Last event"
                    value={summary?.lastAuditAt ? formatRelativeTime(summary.lastAuditAt) : '—'}
                    title={summary?.lastAuditAction && summary?.lastAuditActor
                        ? `${summary.lastAuditAction} by ${summary.lastAuditActor}`
                        : undefined}
                />
            </div>

            {/* API key section */}
            <div
                className="border-t border-surface-border pt-3"
                onClick={(e) => e.stopPropagation()}
            >
                <p className="text-[11px] text-muted font-medium mb-1.5">API Key</p>
                <div className="flex items-center gap-1.5">
                    <code className="text-[11px] bg-app-bg rounded-md px-2 py-1 flex-1 truncate text-muted font-mono">
                        {keyVisible ? site.apiKey : maskedKey}
                    </code>
                    <Tooltip title={keyVisible ? 'Hide key' : 'Reveal key'}>
                        <Button
                            size="small"
                            icon={keyVisible ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                            onClick={() => setKeyVisible((v) => !v)}
                            className="shrink-0"
                        />
                    </Tooltip>
                    <Tooltip title="Copy key">
                        <Button
                            size="small"
                            icon={<CopyOutlined />}
                            onClick={onCopyKey}
                            className="shrink-0"
                        />
                    </Tooltip>
                    <Tooltip title="Regenerate key">
                        <Button
                            size="small"
                            icon={<KeyOutlined />}
                            onClick={onRegen}
                            loading={regenLoading}
                            className="shrink-0"
                        />
                    </Tooltip>
                </div>
            </div>

            <p className="text-[11px] text-muted mt-3">
                Created {new Date(site.createdAt).toLocaleDateString()}
            </p>
        </div>
    );
}

// ── Metric cell ────────────────────────────────────────────────────────────────
function MetricCell({
    icon,
    label,
    value,
    title,
}: {
    icon: ReactNode;
    label: string;
    value: ReactNode;
    title?: string;
}) {
    return (
        <div className="bg-app-bg rounded-lg px-2.5 py-2" title={title}>
            <div className="flex items-center gap-1.5 mb-0.5">
                <span className="text-[11px]">{icon}</span>
                <span className="text-[10px] font-medium text-muted uppercase tracking-wide">{label}</span>
            </div>
            <span className="text-xs font-semibold text-gray-800 truncate block">{value}</span>
        </div>
    );
}

// ── Helpers ────────────────────────────────────────────────────────────────────
function formatMediaSize(bytes: number, count: number): string {
    const label = count === 1 ? '1 file' : `${count} files`;
    if (bytes === 0) return label;
    const units = ['B', 'KB', 'MB', 'GB'];
    let val = bytes;
    let unit = 0;
    while (val >= 1024 && unit < units.length - 1) { val /= 1024; unit++; }
    return `${label} · ${val.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
}

function formatRelativeTime(iso: string): string {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60_000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 30) return `${days}d ago`;
    return new Date(iso).toLocaleDateString();
}
