import { ResponsiveSidebar } from '../shared/components/ResponsiveSidebar';
import { PermissionScope } from '../shared/components/PermissionScope';
import { QueryBoundary } from '../shared/components/QueryBoundary';
// Website layout: sidebar with schemas as nav items
import {
    createFileRoute,
    Outlet,
    useNavigate,
    useParams,
    useMatchRoute,
} from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Spin, Tag, Typography, Tooltip } from 'antd';
import {
    DatabaseOutlined,
    PictureOutlined,
    ArrowLeftOutlined,
    PlusOutlined,
    SettingOutlined,
    ApiOutlined,
} from '@ant-design/icons';
import type { ReactNode } from 'react';
import { websitesApi } from '../features/websites/api';
import { schemasApi } from '../features/schemas/api';

const { Text } = Typography;

export const Route = createFileRoute('/_auth/websites/$websiteId')({
    component: WebsiteLayout,
});

// ── Pill nav item ─────────────────────────────────────────────────────────────
function NavItem({
    icon,
    label,
    active,
    onClick,
}: {
    icon: ReactNode;
    label: string;
    active?: boolean;
    onClick: () => void;
}) {
    return (
        <button type="button" data-sidebar-close aria-current={active ? 'page' : undefined}
            onClick={onClick}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer border-0 text-left ${active
                ? 'bg-[#213E9A]/10 text-[#213E9A]'
                : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 bg-transparent'
                }`}
        >
            <span className={`text-base leading-none ${active ? 'text-[#213E9A]' : 'text-gray-400'}`}>
                {icon}
            </span>
            <span className="truncate leading-none">{label}</span>
        </button>
    );
}

function WebsiteLayoutContent() {
    const { websiteId } = useParams({ from: '/_auth/websites/$websiteId' });
    const navigate = useNavigate();
    const matchRoute = useMatchRoute();

    const websiteQuery = useQuery({
        queryKey: ['websites', websiteId],
        queryFn: () => websitesApi.getById(websiteId),
    });
    const { data: website } = websiteQuery;

    const schemasQuery = useQuery({
        queryKey: ['schemas', websiteId],
        queryFn: () => schemasApi.getAll(websiteId),
    });
    const { data: schemas, isPending: schemasLoading } = schemasQuery;

    const isMedia = !!matchRoute({
        to: '/websites/$websiteId/media',
        params: { websiteId },
        fuzzy: true,
    });

    const isApiExplorer = !!matchRoute({
        to: '/websites/$websiteId/api-explorer',
        params: { websiteId },
        fuzzy: true,
    });

    // Activates only on the exact schemas list page, not on schema detail children
    const isSchemasManage =
        !!matchRoute({ to: '/websites/$websiteId/schemas', params: { websiteId } }) &&
        !(schemas ?? []).some((s) =>
            matchRoute({
                to: '/websites/$websiteId/schemas/$schemaId',
                params: { websiteId, schemaId: s.id },
                fuzzy: true,
            }),
        );

    const activeSchemaId = (() => {
        for (const s of schemas ?? []) {
            if (
                matchRoute({
                    to: '/websites/$websiteId/schemas/$schemaId',
                    params: { websiteId, schemaId: s.id },
                    fuzzy: true,
                })
            )
                return s.id;
        }
        return null;
    })();

    return (
        <QueryBoundary queries={[websiteQuery]} resource="website">
        <div className="flex min-w-0 flex-col lg:flex-row min-h-[calc(100dvh-64px)]">
            {/* ── Sidebar ───────────────────────────────────────────────── */}
            <ResponsiveSidebar label="Website navigation" triggerLabel="Website menu" className="w-60 shrink-0 bg-white border-r border-surface-border flex flex-col overflow-hidden">
                {/* Site identity */}
                <div className="p-4 border-b border-surface-border">
                    <button
                        data-sidebar-close onClick={() => navigate({ to: '/websites' })}
                        className="flex items-center gap-1.5 text-muted text-xs hover:text-gray-800 transition-colors mb-3 bg-transparent border-0 cursor-pointer px-0 font-medium"
                    >
                        <ArrowLeftOutlined />
                        <span>All websites</span>
                    </button>
                    {website ? (
                        <div>
                            <Text strong className="block text-sm text-gray-900 leading-tight">
                                {website.name}
                            </Text>
                            <Tag color="blue" className="mt-1.5 text-xs">
                                {website.slug}
                            </Tag>
                        </div>
                    ) : (
                        <div className="h-10 animate-pulse bg-gray-100 rounded-lg" />
                    )}
                </div>

                {/* Navigation */}
                <div className="flex-1 overflow-y-auto py-3 px-2">
                    {/* Content Types section */}
                    <div className="flex items-center justify-between px-2 mb-2">
                        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted">
                            Content Types
                        </span>
                        <Tooltip title="Manage Schemas">
                            <button type="button" data-sidebar-close aria-label="Manage schemas"
                                onClick={() =>
                                    navigate({
                                        to: '/websites/$websiteId/schemas',
                                        params: { websiteId },
                                    })
                                }
                                className="w-5 h-5 flex items-center justify-center rounded text-muted hover:bg-gray-100 hover:text-gray-700 bg-transparent border-0 cursor-pointer"
                            >
                                <PlusOutlined className="text-[10px]" />
                            </button>
                        </Tooltip>
                    </div>

                    <div className="space-y-0.5">
                        <QueryBoundary queries={[schemasQuery]} resource="content types">
                        {schemasLoading ? (
                            <div className="flex justify-center py-4">
                                <Spin size="small" />
                            </div>
                        ) : (
                            (schemas ?? []).map((s) => (
                                <NavItem
                                    key={s.id}
                                    icon={<DatabaseOutlined />}
                                    label={s.name}
                                    active={activeSchemaId === s.id}
                                    onClick={() =>
                                        navigate({
                                            to: '/websites/$websiteId/schemas/$schemaId',
                                            params: { websiteId, schemaId: s.id },
                                        })
                                    }
                                />
                            ))
                        )}
                        </QueryBoundary>
                    </div>

                    <div className="border-t border-surface-border my-3 mx-1" />

                    {/* System nav */}
                    <div className="space-y-0.5">
                        <NavItem
                            icon={<SettingOutlined />}
                            label="Manage Schemas"
                            active={isSchemasManage}
                            onClick={() =>
                                navigate({
                                    to: '/websites/$websiteId/schemas',
                                    params: { websiteId },
                                })
                            }
                        />
                        <NavItem
                            icon={<PictureOutlined />}
                            label="Media Library"
                            active={isMedia}
                            onClick={() =>
                                navigate({
                                    to: '/websites/$websiteId/media',
                                    params: { websiteId },
                                })
                            }
                        />
                        <NavItem
                            icon={<ApiOutlined />}
                            label="API Explorer"
                            active={isApiExplorer}
                            onClick={() =>
                                navigate({
                                    to: '/websites/$websiteId/api-explorer',
                                    params: { websiteId },
                                })
                            }
                        />
                    </div>
                </div>
            </ResponsiveSidebar>

            {/* ── Main content ─────────────────────────────────────────── */}
            <main className="flex-1 bg-app-bg min-w-0 lg:overflow-auto">
                <Outlet />
            </main>
        </div>
        </QueryBoundary>
    );
}

function WebsiteLayout() {
    const { websiteId } = useParams({ strict: false });
    return <PermissionScope showReadOnlyNotice={false} module="websites" websiteId={websiteId}><WebsiteLayoutContent /></PermissionScope>;
}
