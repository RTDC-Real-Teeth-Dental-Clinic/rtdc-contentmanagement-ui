// API Explorer page — compact API workbench scoped to the active website
import { createFileRoute, useParams } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
    Alert,
    Button,
    Collapse,
    Drawer,
    Empty,
    Input,
    Select,
    Spin,
    Tag,
    Tooltip,
    Typography,
} from 'antd';
import {
    CheckCircleOutlined,
    CloseCircleOutlined,
    CopyOutlined,
    DeleteOutlined,
    EyeInvisibleOutlined,
    EyeOutlined,
    FilterOutlined,
    KeyOutlined,
    LockOutlined,
    MenuOutlined,
    PlusOutlined,
    ReloadOutlined,
    SearchOutlined,
    SendOutlined,
} from '@ant-design/icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { websitesApi } from '../features/websites/api';
import { schemasApi } from '../features/schemas/api';
import { appendQueryParams, buildEndpointGroups, resolvePathParams } from '../features/api-explorer/buildEndpoints';
import type { Endpoint, EndpointGroup, HttpMethod, ParamValue, RequestState, ResponseState } from '../features/api-explorer/types';
import { PageHeader } from '../shared/components/PageHeader';
import { copyToClipboard as writeClipboard } from '../shared/utils/clipboard';
import { useAppToast } from '../shared/hooks/useAppToast';

const { Text, Title } = Typography;
const { TextArea } = Input;

export const Route = createFileRoute('/_auth/websites/$websiteId/api-explorer')({
    component: ApiExplorerPage,
});

const METHOD_COLORS: Record<HttpMethod, string> = {
    GET: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    POST: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    PUT: 'bg-amber-50 text-amber-700 border-amber-200',
    DELETE: 'bg-rose-50 text-rose-700 border-rose-200',
    PATCH: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
};

const ALL_METHODS: Array<'ALL' | HttpMethod> = ['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const ALL_AUTH: Array<'all' | Endpoint['auth']> = ['all', 'none', 'bearer', 'apikey', 'bearer-or-apikey'];

const STATUS_OK = (status: number) => status >= 200 && status < 300;
const hasBody = (method: HttpMethod) => ['POST', 'PUT', 'PATCH'].includes(method);

function ApiExplorerPage() {
    const { websiteId } = useParams({ from: '/_auth/websites/$websiteId/api-explorer' });
    const toast = useAppToast();

    const { data: website } = useQuery({
        queryKey: ['websites', websiteId],
        queryFn: () => websitesApi.getById(websiteId),
    });

    const { data: schemas, isPending: schemasLoading } = useQuery({
        queryKey: ['schemas', websiteId],
        queryFn: () => schemasApi.getAll(websiteId),
    });

    const groups = useMemo<EndpointGroup[]>(() => {
        if (!website || !schemas) return [];
        return buildEndpointGroups(website.id, website.slug, schemas);
    }, [website, schemas]);

    const [bearerToken, setBearerToken] = useState(() => localStorage.getItem('jwt') ?? '');
    const [apiKey, setApiKey] = useState('');
    const [apiKeyVisible, setApiKeyVisible] = useState(false);
    const [catalogOpen, setCatalogOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [methodFilter, setMethodFilter] = useState<'ALL' | HttpMethod>('ALL');
    const [authFilter, setAuthFilter] = useState<'all' | Endpoint['auth']>('all');
    const [activeEndpoint, setActiveEndpoint] = useState<Endpoint | null>(null);
    const [request, setRequest] = useState<RequestState>({ pathParams: [], queryParams: [], bodyJson: '' });
    const [requestTab, setRequestTab] = useState<'params' | 'body' | 'auth'>('params');
    const [responseTab, setResponseTab] = useState<'body' | 'headers' | 'raw'>('body');
    const [response, setResponse] = useState<ResponseState | null>(null);
    const [sending, setSending] = useState(false);

    useEffect(() => {
        if (website) setApiKey(website.apiKey);
    }, [website]);

    const endpointStats = useMemo(() => {
        const endpoints = groups.flatMap((group) => group.endpoints);
        return {
            total: endpoints.length,
            public: endpoints.filter((endpoint) => endpoint.auth === 'none').length,
            secured: endpoints.filter((endpoint) => endpoint.auth !== 'none').length,
        };
    }, [groups]);

    const filteredGroups = useMemo(() => {
        const needle = search.trim().toLowerCase();
        return groups
            .map((group) => ({
                ...group,
                endpoints: group.endpoints.filter((endpoint) => {
                    const matchesSearch =
                        !needle ||
                        endpoint.summary.toLowerCase().includes(needle) ||
                        endpoint.path.toLowerCase().includes(needle) ||
                        group.label.toLowerCase().includes(needle);
                    const matchesMethod = methodFilter === 'ALL' || endpoint.method === methodFilter;
                    const matchesAuth = authFilter === 'all' || endpoint.auth === authFilter;
                    return matchesSearch && matchesMethod && matchesAuth;
                }),
            }))
            .filter((group) => group.endpoints.length > 0);
    }, [groups, search, methodFilter, authFilter]);

    const resolvedUrl = useMemo(() => {
        if (!activeEndpoint) return '';
        const withPath = resolvePathParams(activeEndpoint.path, request.pathParams);
        return appendQueryParams(withPath, request.queryParams);
    }, [activeEndpoint, request.pathParams, request.queryParams]);

    const bodyValidation = useMemo(() => {
        if (!activeEndpoint || !hasBody(activeEndpoint.method) || !request.bodyJson.trim()) return null;
        try {
            JSON.parse(request.bodyJson);
            return null;
        } catch {
            return 'Request body must be valid JSON before sending.';
        }
    }, [activeEndpoint, request.bodyJson]);

    const missingRequiredPathParams = useMemo(() => {
        if (!activeEndpoint) return [];
        const requiredPathParams = activeEndpoint.params.filter((param) => param.in === 'path' && param.required);
        return requiredPathParams.filter((param) => {
            const value = request.pathParams.find((item) => item.name === param.name)?.value ?? '';
            return value.trim() === '';
        });
    }, [activeEndpoint, request.pathParams]);

    const canSend = !!activeEndpoint && missingRequiredPathParams.length === 0 && !bodyValidation;

    const selectEndpoint = useCallback((endpoint: Endpoint) => {
        const pathParams = endpoint.params
            .filter((param) => param.in === 'path')
            .map((param) => ({ name: param.name, value: param.defaultValue ?? '' }));
        const queryParams = endpoint.params
            .filter((param) => param.in === 'query' && param.defaultValue !== undefined && param.defaultValue !== '')
            .map((param) => ({ name: param.name, value: param.defaultValue! }));

        setActiveEndpoint(endpoint);
        setRequest({
            pathParams,
            queryParams,
            bodyJson: endpoint.body?.exampleJson ?? '',
        });
        setRequestTab('params');
        setCatalogOpen(false);
    }, []);

    const copyToClipboard = async (text: string, label = 'Copied to clipboard.') => {
        try {
            await writeClipboard(text);
            toast.success(label);
        } catch {
            toast.error('Clipboard access was blocked. Copy manually.');
        }
    };

    const sendRequest = useCallback(async () => {
        if (!activeEndpoint || !canSend) {
            if (missingRequiredPathParams.length > 0) {
                toast.error(`Fill required path parameter: ${missingRequiredPathParams[0].name}`);
            } else if (bodyValidation) {
                toast.error(bodyValidation);
            }
            return;
        }

        setSending(true);
        setResponse(null);

        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if ((activeEndpoint.auth === 'bearer' || activeEndpoint.auth === 'bearer-or-apikey') && bearerToken) {
            headers.Authorization = `Bearer ${bearerToken}`;
        }
        if ((activeEndpoint.auth === 'apikey' || activeEndpoint.auth === 'bearer-or-apikey') && apiKey) {
            headers['X-API-Key'] = apiKey;
        }

        const start = Date.now();
        try {
            const fetchResponse = await fetch(resolvedUrl, {
                method: activeEndpoint.method,
                headers,
                body: hasBody(activeEndpoint.method) && request.bodyJson.trim() ? request.bodyJson : undefined,
            });
            const body = await fetchResponse.text();
            const responseHeaders: Record<string, string> = {};
            fetchResponse.headers.forEach((value, key) => { responseHeaders[key] = value; });

            setResponse({
                status: fetchResponse.status,
                statusText: fetchResponse.statusText,
                durationMs: Date.now() - start,
                body,
                headers: responseHeaders,
            });
            setResponseTab('body');
        } catch (error) {
            setResponse({
                status: 0,
                statusText: 'Network Error',
                durationMs: Date.now() - start,
                body: '',
                headers: {},
                error: error instanceof Error ? error.message : String(error),
            });
            setResponseTab('body');
        } finally {
            setSending(false);
        }
    }, [
        activeEndpoint,
        apiKey,
        bearerToken,
        bodyValidation,
        canSend,
        missingRequiredPathParams,
        request.bodyJson,
        resolvedUrl,
        toast,
    ]);

    function updateParam(kind: 'pathParams' | 'queryParams', index: number, field: 'name' | 'value', value: string) {
        setRequest((previous) => ({
            ...previous,
            [kind]: previous[kind].map((param, currentIndex) =>
                currentIndex === index ? { ...param, [field]: value } : param,
            ),
        }));
    }

    function addQueryParam() {
        setRequest((previous) => ({
            ...previous,
            queryParams: [...previous.queryParams, { name: '', value: '' }],
        }));
    }

    function removeQueryParam(index: number) {
        setRequest((previous) => ({
            ...previous,
            queryParams: previous.queryParams.filter((_, currentIndex) => currentIndex !== index),
        }));
    }

    function formatBody() {
        try {
            setRequest((previous) => ({
                ...previous,
                bodyJson: JSON.stringify(JSON.parse(previous.bodyJson), null, 2),
            }));
        } catch {
            toast.error('Body is not valid JSON yet.');
        }
    }

    function resetBodyExample() {
        setRequest((previous) => ({
            ...previous,
            bodyJson: activeEndpoint?.body?.exampleJson ?? '',
        }));
    }

    if (schemasLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Spin size="large" />
            </div>
        );
    }

    const catalog = (
        <EndpointCatalog
            groups={filteredGroups}
            activeEndpointId={activeEndpoint?.id}
            search={search}
            methodFilter={methodFilter}
            authFilter={authFilter}
            totalCount={endpointStats.total}
            filteredCount={filteredGroups.reduce((sum, group) => sum + group.endpoints.length, 0)}
            onSearchChange={setSearch}
            onMethodChange={setMethodFilter}
            onAuthChange={setAuthFilter}
            onSelect={selectEndpoint}
        />
    );

    return (
        <div className="min-h-[calc(100vh-64px)] bg-app-bg">
            <div className="bg-white border-b border-surface-border px-4 md:px-6 py-3">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                    <PageHeader
                        title="API Explorer"
                        subtitle={website ? `Workbench for ${website.name}` : 'API request workbench'}
                    />
                    <div className="flex items-center gap-2 flex-wrap">
                        <MetricPill label="Endpoints" value={endpointStats.total} />
                        <MetricPill label="Public" value={endpointStats.public} />
                        <MetricPill label="Secured" value={endpointStats.secured} />
                        <Button icon={<MenuOutlined />} className="lg:hidden" onClick={() => setCatalogOpen(true)}>
                            Endpoints
                        </Button>
                    </div>
                </div>
            </div>

            <div className="lg:hidden px-4 pt-4">
                <Button block icon={<SearchOutlined />} onClick={() => setCatalogOpen(true)}>
                    Browse and search endpoints
                </Button>
            </div>

            <Drawer
                title="Endpoint Catalog"
                open={catalogOpen}
                onClose={() => setCatalogOpen(false)}
                width={360}
                styles={{ body: { padding: 0 } }}
            >
                {catalog}
            </Drawer>

            <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)_minmax(360px,420px)] gap-0 lg:h-[calc(100vh-145px)]">
                <aside className="hidden lg:block bg-white border-r border-surface-border overflow-hidden">
                    {catalog}
                </aside>

                <main className="min-w-0 overflow-y-auto p-4 md:p-6 space-y-4">
                    {!activeEndpoint ? (
                        <EmptyWorkbench />
                    ) : (
                        <>
                            <EndpointHeader
                                endpoint={activeEndpoint}
                                resolvedUrl={resolvedUrl}
                                canSend={canSend}
                                sending={sending}
                                missingParamNames={missingRequiredPathParams.map((param) => param.name)}
                                bodyValidation={bodyValidation}
                                onCopyUrl={() => copyToClipboard(resolvedUrl, 'Request URL copied.')}
                                onSend={sendRequest}
                            />

                            <RequestBuilder
                                endpoint={activeEndpoint}
                                request={request}
                                requestTab={requestTab}
                                bodyValidation={bodyValidation}
                                missingParamNames={missingRequiredPathParams.map((param) => param.name)}
                                bearerToken={bearerToken}
                                apiKey={apiKey}
                                apiKeyVisible={apiKeyVisible}
                                onTabChange={setRequestTab}
                                onUpdateParam={updateParam}
                                onAddQueryParam={addQueryParam}
                                onRemoveQueryParam={removeQueryParam}
                                onBodyChange={(bodyJson) => setRequest((previous) => ({ ...previous, bodyJson }))}
                                onFormatBody={formatBody}
                                onResetBody={resetBodyExample}
                                onCopyBody={() => copyToClipboard(request.bodyJson, 'Request body copied.')}
                                onBearerTokenChange={setBearerToken}
                                onApiKeyChange={setApiKey}
                                onToggleApiKey={() => setApiKeyVisible((visible) => !visible)}
                                onCopyApiKey={() => copyToClipboard(apiKey, 'API key copied.')}
                            />

                            <div className="xl:hidden">
                                <ResponseViewer
                                    response={response}
                                    responseTab={responseTab}
                                    onTabChange={setResponseTab}
                                    onCopyBody={() => copyToClipboard(response?.body ?? '', 'Response body copied.')}
                                />
                            </div>
                        </>
                    )}
                </main>

                <aside className="hidden xl:block bg-white border-l border-surface-border overflow-y-auto">
                    <ResponseViewer
                        response={response}
                        responseTab={responseTab}
                        onTabChange={setResponseTab}
                        onCopyBody={() => copyToClipboard(response?.body ?? '', 'Response body copied.')}
                    />
                </aside>
            </div>
        </div>
    );
}

function EndpointCatalog({
    groups,
    activeEndpointId,
    search,
    methodFilter,
    authFilter,
    totalCount,
    filteredCount,
    onSearchChange,
    onMethodChange,
    onAuthChange,
    onSelect,
}: {
    groups: EndpointGroup[];
    activeEndpointId?: string;
    search: string;
    methodFilter: 'ALL' | HttpMethod;
    authFilter: 'all' | Endpoint['auth'];
    totalCount: number;
    filteredCount: number;
    onSearchChange: (value: string) => void;
    onMethodChange: (value: 'ALL' | HttpMethod) => void;
    onAuthChange: (value: 'all' | Endpoint['auth']) => void;
    onSelect: (endpoint: Endpoint) => void;
}) {
    return (
        <div className="h-full flex flex-col">
            <div className="p-4 border-b border-surface-border space-y-3">
                <div className="flex items-center justify-between gap-3">
                    <div>
                        <Text strong className="text-sm text-gray-900">Endpoint Catalog</Text>
                        <p className="text-xs text-muted m-0">{filteredCount} of {totalCount} endpoints</p>
                    </div>
                    <FilterOutlined className="text-muted" />
                </div>
                <Input
                    allowClear
                    prefix={<SearchOutlined className="text-muted" />}
                    placeholder="Search endpoints or paths"
                    value={search}
                    onChange={(event) => onSearchChange(event.target.value)}
                />
                <div className="grid grid-cols-2 gap-2">
                    <Select
                        aria-label="Method filter"
                        value={methodFilter}
                        onChange={onMethodChange}
                        options={ALL_METHODS.map((method) => ({ value: method, label: method === 'ALL' ? 'All methods' : method }))}
                    />
                    <Select
                        aria-label="Auth filter"
                        value={authFilter}
                        onChange={onAuthChange}
                        options={ALL_AUTH.map((auth) => ({ value: auth, label: authLabel(auth) }))}
                    />
                </div>
            </div>

            <div className="flex-1 overflow-y-auto">
                {groups.length === 0 ? (
                    <div className="p-6">
                        <Empty description="No endpoints match your filters" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                    </div>
                ) : (
                    <Collapse
                        ghost
                        defaultActiveKey={groups.slice(0, 5).map((group) => group.slug)}
                        items={groups.map((group) => ({
                            key: group.slug,
                            label: (
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold uppercase tracking-wide text-muted truncate">
                                        {group.label}
                                    </span>
                                    <Tag className="text-[10px] mr-0">{group.endpoints.length}</Tag>
                                </div>
                            ),
                            children: (
                                <div className="space-y-1 -mx-3 pb-1">
                                    {group.endpoints.map((endpoint) => (
                                        <EndpointButton
                                            key={endpoint.id}
                                            endpoint={endpoint}
                                            active={endpoint.id === activeEndpointId}
                                            onClick={() => onSelect(endpoint)}
                                        />
                                    ))}
                                </div>
                            ),
                        }))}
                    />
                )}
            </div>
        </div>
    );
}

function EndpointButton({ endpoint, active, onClick }: { endpoint: Endpoint; active: boolean; onClick: () => void }) {
    return (
        <button
            onClick={onClick}
            className={`w-full border-0 cursor-pointer text-left px-4 py-2.5 transition-colors ${active ? 'bg-primary-light' : 'bg-transparent hover:bg-gray-50'}`}
        >
            <div className="flex items-center gap-2 min-w-0">
                <MethodBadge method={endpoint.method} />
                <span className={`text-xs font-medium truncate ${active ? 'text-primary' : 'text-gray-800'}`}>
                    {endpoint.summary}
                </span>
            </div>
            <div className="mt-1 flex items-center gap-1.5 min-w-0">
                <AuthDot auth={endpoint.auth} />
                <code className="text-[10px] text-muted truncate">{endpoint.path}</code>
            </div>
        </button>
    );
}

function EndpointHeader({
    endpoint,
    resolvedUrl,
    canSend,
    sending,
    missingParamNames,
    bodyValidation,
    onCopyUrl,
    onSend,
}: {
    endpoint: Endpoint;
    resolvedUrl: string;
    canSend: boolean;
    sending: boolean;
    missingParamNames: string[];
    bodyValidation: string | null;
    onCopyUrl: () => void;
    onSend: () => void;
}) {
    return (
        <div className="bg-white rounded-xl border border-surface-border shadow-sm overflow-hidden">
            <div className="p-4 border-b border-surface-border">
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-2">
                            <MethodBadge method={endpoint.method} />
                            <AuthBadge auth={endpoint.auth} />
                            <Tag className="text-xs">{endpoint.path.startsWith('/api/admin') ? 'Admin' : 'Content API'}</Tag>
                        </div>
                        <Title level={4} className="mb-1! text-gray-900!">{endpoint.summary}</Title>
                        {endpoint.description && <Text className="text-sm text-muted">{endpoint.description}</Text>}
                    </div>
                    <Button
                        type="primary"
                        size="large"
                        icon={<SendOutlined />}
                        disabled={!canSend}
                        loading={sending}
                        onClick={onSend}
                        className="shrink-0"
                    >
                        Send
                    </Button>
                </div>
            </div>

            <div className="p-3 md:p-4">
                <div className="flex items-stretch bg-gray-50 border border-surface-border rounded-lg overflow-hidden">
                    <span className="hidden sm:flex items-center px-3 border-r border-surface-border">
                        <MethodBadge method={endpoint.method} />
                    </span>
                    <code className="flex-1 min-w-0 px-3 py-2.5 text-xs font-mono text-gray-800 break-all">
                        {resolvedUrl}
                    </code>
                    <Tooltip title="Copy URL">
                        <button
                            onClick={onCopyUrl}
                            className="px-3 text-muted hover:text-gray-800 bg-transparent border-0 border-l border-surface-border cursor-pointer"
                        >
                            <CopyOutlined />
                        </button>
                    </Tooltip>
                </div>

                {(missingParamNames.length > 0 || bodyValidation) && (
                    <Alert
                        className="mt-3 rounded-lg"
                        type="warning"
                        showIcon
                        message={
                            missingParamNames.length > 0
                                ? `Missing required path parameter: ${missingParamNames.join(', ')}`
                                : bodyValidation
                        }
                    />
                )}
            </div>
        </div>
    );
}

function RequestBuilder({
    endpoint,
    request,
    requestTab,
    bodyValidation,
    missingParamNames,
    bearerToken,
    apiKey,
    apiKeyVisible,
    onTabChange,
    onUpdateParam,
    onAddQueryParam,
    onRemoveQueryParam,
    onBodyChange,
    onFormatBody,
    onResetBody,
    onCopyBody,
    onBearerTokenChange,
    onApiKeyChange,
    onToggleApiKey,
    onCopyApiKey,
}: {
    endpoint: Endpoint;
    request: RequestState;
    requestTab: 'params' | 'body' | 'auth';
    bodyValidation: string | null;
    missingParamNames: string[];
    bearerToken: string;
    apiKey: string;
    apiKeyVisible: boolean;
    onTabChange: (tab: 'params' | 'body' | 'auth') => void;
    onUpdateParam: (kind: 'pathParams' | 'queryParams', index: number, field: 'name' | 'value', value: string) => void;
    onAddQueryParam: () => void;
    onRemoveQueryParam: (index: number) => void;
    onBodyChange: (body: string) => void;
    onFormatBody: () => void;
    onResetBody: () => void;
    onCopyBody: () => void;
    onBearerTokenChange: (value: string) => void;
    onApiKeyChange: (value: string) => void;
    onToggleApiKey: () => void;
    onCopyApiKey: () => void;
}) {
    return (
        <div className="bg-white rounded-xl border border-surface-border shadow-sm overflow-hidden">
            <div className="flex items-center gap-1 px-3 md:px-4 pt-3 pb-2 border-b border-surface-border overflow-x-auto">
                {[
                    { key: 'params', label: `Params (${request.pathParams.length + request.queryParams.length})` },
                    ...(hasBody(endpoint.method) ? [{ key: 'body', label: 'Body' }] : []),
                    { key: 'auth', label: 'Auth' },
                ].map((tab) => (
                    <button
                        key={tab.key}
                        onClick={() => onTabChange(tab.key as 'params' | 'body' | 'auth')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium border-0 cursor-pointer whitespace-nowrap ${requestTab === tab.key
                            ? 'bg-gray-100 text-gray-900'
                            : 'bg-transparent text-muted hover:text-gray-800 hover:bg-gray-50'
                            }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            <div className="p-4">
                {requestTab === 'params' && (
                    <div className="space-y-5">
                        <ParamTable
                            title="Path Params"
                            params={request.pathParams}
                            definitions={endpoint.params.filter((param) => param.in === 'path')}
                            missingParamNames={missingParamNames}
                            kind="pathParams"
                            onUpdate={onUpdateParam}
                        />
                        <ParamTable
                            title="Query Params"
                            params={request.queryParams}
                            definitions={endpoint.params.filter((param) => param.in === 'query')}
                            missingParamNames={[]}
                            kind="queryParams"
                            onUpdate={onUpdateParam}
                            onAdd={onAddQueryParam}
                            onRemove={onRemoveQueryParam}
                        />
                    </div>
                )}

                {requestTab === 'body' && (
                    <JsonEditorPanel
                        description={endpoint.body?.description}
                        value={request.bodyJson}
                        error={bodyValidation}
                        onChange={onBodyChange}
                        onFormat={onFormatBody}
                        onReset={onResetBody}
                        onCopy={onCopyBody}
                    />
                )}

                {requestTab === 'auth' && (
                    <AuthPanel
                        auth={endpoint.auth}
                        bearerToken={bearerToken}
                        apiKey={apiKey}
                        apiKeyVisible={apiKeyVisible}
                        onBearerTokenChange={onBearerTokenChange}
                        onApiKeyChange={onApiKeyChange}
                        onToggleApiKey={onToggleApiKey}
                        onCopyApiKey={onCopyApiKey}
                    />
                )}
            </div>
        </div>
    );
}

function ParamTable({
    title,
    params,
    definitions,
    missingParamNames,
    kind,
    onUpdate,
    onAdd,
    onRemove,
}: {
    title: string;
    params: ParamValue[];
    definitions: Endpoint['params'];
    missingParamNames: string[];
    kind: 'pathParams' | 'queryParams';
    onUpdate: (kind: 'pathParams' | 'queryParams', index: number, field: 'name' | 'value', value: string) => void;
    onAdd?: () => void;
    onRemove?: (index: number) => void;
}) {
    const descriptionFor = (name: string) => definitions.find((definition) => definition.name === name);

    return (
        <section>
            <div className="flex items-center justify-between gap-3 mb-2">
                <Text strong className="text-xs uppercase tracking-wide text-muted">{title}</Text>
                {onAdd && (
                    <Button size="small" type="dashed" icon={<PlusOutlined />} onClick={onAdd}>
                        Add param
                    </Button>
                )}
            </div>

            {params.length === 0 ? (
                <div className="rounded-lg border border-dashed border-surface-border p-4 text-center text-xs text-muted">
                    No {title.toLowerCase()} configured.
                </div>
            ) : (
                <div className="overflow-x-auto rounded-lg border border-surface-border">
                    <table className="w-full text-xs">
                        <thead className="bg-gray-50 text-muted">
                            <tr>
                                <th className="text-left font-semibold px-3 py-2 w-[34%]">Name</th>
                                <th className="text-left font-semibold px-3 py-2">Value</th>
                                <th className="text-left font-semibold px-3 py-2 hidden md:table-cell">Notes</th>
                                {onRemove && <th className="w-10" />}
                            </tr>
                        </thead>
                        <tbody>
                            {params.map((param, index) => {
                                const definition = descriptionFor(param.name);
                                const missing = missingParamNames.includes(param.name);
                                return (
                                    <tr key={`${kind}-${index}`} className="border-t border-surface-border">
                                        <td className="px-3 py-2 align-top">
                                            <Input
                                                value={param.name}
                                                disabled={kind === 'pathParams'}
                                                onChange={(event) => onUpdate(kind, index, 'name', event.target.value)}
                                                className="text-xs font-mono"
                                            />
                                        </td>
                                        <td className="px-3 py-2 align-top">
                                            <Input
                                                value={param.value}
                                                status={missing ? 'error' : undefined}
                                                placeholder={`Enter ${param.name || 'value'}`}
                                                onChange={(event) => onUpdate(kind, index, 'value', event.target.value)}
                                                className="text-xs font-mono"
                                            />
                                        </td>
                                        <td className="px-3 py-2 align-top hidden md:table-cell">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                {definition?.required && <Tag color="red" className="text-[10px]">Required</Tag>}
                                                {definition?.description && <span className="text-muted">{definition.description}</span>}
                                            </div>
                                        </td>
                                        {onRemove && (
                                            <td className="px-2 py-2 align-top">
                                                <Button
                                                    type="text"
                                                    size="small"
                                                    danger
                                                    icon={<DeleteOutlined />}
                                                    onClick={() => onRemove(index)}
                                                />
                                            </td>
                                        )}
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}

function JsonEditorPanel({
    description,
    value,
    error,
    onChange,
    onFormat,
    onReset,
    onCopy,
}: {
    description?: string;
    value: string;
    error: string | null;
    onChange: (value: string) => void;
    onFormat: () => void;
    onReset: () => void;
    onCopy: () => void;
}) {
    return (
        <div className="space-y-3">
            {description && <Text className="text-xs text-muted">{description}</Text>}
            <div className="rounded-lg overflow-hidden border border-gray-800">
                <div className="flex items-center justify-between gap-3 bg-gray-800 px-3 py-2">
                    <span className="text-[10px] font-mono text-gray-400 tracking-widest">JSON</span>
                    <div className="flex items-center gap-2">
                        <Button size="small" type="text" className="text-gray-300!" onClick={onFormat}>Format</Button>
                        <Button size="small" type="text" className="text-gray-300!" icon={<ReloadOutlined />} onClick={onReset}>Reset Example</Button>
                        <Button size="small" type="text" className="text-gray-300!" icon={<CopyOutlined />} onClick={onCopy}>Copy</Button>
                    </div>
                </div>
                <TextArea
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    rows={14}
                    placeholder='{ "data": { ... } }'
                    style={{
                        backgroundColor: '#111827',
                        border: 'none',
                        borderRadius: 0,
                        color: '#d1fae5',
                        fontFamily: 'monospace',
                        fontSize: 12,
                        resize: 'vertical',
                    }}
                />
            </div>
            {error && <Alert type="error" showIcon className="rounded-lg" message={error} />}
        </div>
    );
}

function AuthPanel({
    auth,
    bearerToken,
    apiKey,
    apiKeyVisible,
    onBearerTokenChange,
    onApiKeyChange,
    onToggleApiKey,
    onCopyApiKey,
}: {
    auth: Endpoint['auth'];
    bearerToken: string;
    apiKey: string;
    apiKeyVisible: boolean;
    onBearerTokenChange: (value: string) => void;
    onApiKeyChange: (value: string) => void;
    onToggleApiKey: () => void;
    onCopyApiKey: () => void;
}) {
    return (
        <div className="space-y-4">
            <Alert
                type="info"
                showIcon
                className="rounded-lg"
                message={`Selected endpoint auth: ${authLabel(auth)}`}
                description="Tokens and API keys stay hidden unless you deliberately reveal or copy them."
            />

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <div className="rounded-lg border border-surface-border p-4 space-y-2">
                    <div className="flex items-center gap-2">
                        <LockOutlined className="text-muted" />
                        <Text strong className="text-sm">Bearer JWT</Text>
                    </div>
                    <Input.Password
                        value={bearerToken}
                        onChange={(event) => onBearerTokenChange(event.target.value)}
                        placeholder="Paste JWT or use current session"
                        className="font-mono text-xs"
                        visibilityToggle
                    />
                </div>

                <div className="rounded-lg border border-surface-border p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <KeyOutlined className="text-muted" />
                            <Text strong className="text-sm">X-API-Key</Text>
                        </div>
                        <div className="flex items-center gap-1">
                            <Tooltip title={apiKeyVisible ? 'Hide key' : 'Reveal key'}>
                                <Button
                                    size="small"
                                    icon={apiKeyVisible ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                                    onClick={onToggleApiKey}
                                />
                            </Tooltip>
                            <Tooltip title="Copy key">
                                <Button size="small" icon={<CopyOutlined />} onClick={onCopyApiKey} />
                            </Tooltip>
                        </div>
                    </div>
                    <Input.Password
                        value={apiKey}
                        onChange={(event) => onApiKeyChange(event.target.value)}
                        placeholder="Site API key"
                        className="font-mono text-xs"
                        visibilityToggle={{ visible: apiKeyVisible, onVisibleChange: onToggleApiKey }}
                    />
                </div>
            </div>
        </div>
    );
}

function ResponseViewer({
    response,
    responseTab,
    onTabChange,
    onCopyBody,
}: {
    response: ResponseState | null;
    responseTab: 'body' | 'headers' | 'raw';
    onTabChange: (tab: 'body' | 'headers' | 'raw') => void;
    onCopyBody: () => void;
}) {
    if (!response) {
        return (
            <div className="bg-white rounded-xl xl:rounded-none border xl:border-0 border-surface-border min-h-72 xl:min-h-full p-8 flex items-center justify-center text-center">
                <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={<span className="text-muted">Send a request to inspect the response.</span>}
                />
            </div>
        );
    }

    const responseSize = new Blob([response.body]).size;
    const ok = !response.error && STATUS_OK(response.status);

    return (
        <div className="bg-white rounded-xl xl:rounded-none border xl:border-0 border-surface-border min-h-72 xl:min-h-full overflow-hidden">
            <div className={`px-4 py-3 border-b border-surface-border ${ok ? 'bg-emerald-50' : 'bg-red-50'}`}>
                <div className="flex items-center gap-3">
                    {ok ? (
                        <CheckCircleOutlined className="text-emerald-600 text-lg" />
                    ) : (
                        <CloseCircleOutlined className="text-red-600 text-lg" />
                    )}
                    <div className="min-w-0">
                        <Text strong className={ok ? 'text-emerald-800' : 'text-red-800'}>
                            {response.error ? 'Network Error' : `${response.status} ${response.statusText}`}
                        </Text>
                        <div className="flex items-center gap-2 text-[11px] text-muted mt-0.5">
                            <span>{response.durationMs} ms</span>
                            <span>{formatBytes(responseSize)}</span>
                        </div>
                    </div>
                    <Button size="small" icon={<CopyOutlined />} onClick={onCopyBody} className="ml-auto">
                        Copy
                    </Button>
                </div>
            </div>

            <div className="flex items-center gap-1 px-4 pt-3 pb-2 border-b border-surface-border overflow-x-auto">
                {[
                    { key: 'body', label: 'Body' },
                    { key: 'headers', label: `Headers (${Object.keys(response.headers).length})` },
                    { key: 'raw', label: 'Raw' },
                ].map((tab) => (
                    <button
                        key={tab.key}
                        onClick={() => onTabChange(tab.key as 'body' | 'headers' | 'raw')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium border-0 cursor-pointer whitespace-nowrap ${responseTab === tab.key
                            ? 'bg-gray-100 text-gray-900'
                            : 'bg-transparent text-muted hover:bg-gray-50 hover:text-gray-800'
                            }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            <div className="p-4">
                {response.error ? (
                    <Alert type="error" showIcon className="rounded-lg" message={response.error} />
                ) : responseTab === 'body' ? (
                    <CodePanel text={formatJson(response.body)} tone="dark" />
                ) : responseTab === 'headers' ? (
                    <HeaderList headers={response.headers} />
                ) : (
                    <CodePanel text={response.body} tone="light" />
                )}
            </div>
        </div>
    );
}

function HeaderList({ headers }: { headers: Record<string, string> }) {
    const entries = Object.entries(headers);
    if (entries.length === 0) {
        return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No response headers captured" />;
    }
    return (
        <div className="rounded-lg border border-surface-border overflow-hidden">
            {entries.map(([key, value]) => (
                <div key={key} className="grid grid-cols-[140px_minmax(0,1fr)] gap-3 px-3 py-2 border-b last:border-b-0 border-surface-border text-xs">
                    <code className="text-muted font-semibold truncate">{key}</code>
                    <code className="text-gray-800 break-all">{value}</code>
                </div>
            ))}
        </div>
    );
}

function CodePanel({ text, tone }: { text: string; tone: 'dark' | 'light' }) {
    const dark = tone === 'dark';
    return (
        <pre className={`m-0 rounded-lg p-4 text-xs font-mono leading-relaxed whitespace-pre-wrap break-all max-h-[56vh] overflow-auto ${dark ? 'bg-gray-900 text-emerald-300' : 'bg-gray-50 text-gray-800 border border-surface-border'}`}>
            {text || ' '}
        </pre>
    );
}

function EmptyWorkbench() {
    return (
        <div className="bg-white rounded-xl border border-surface-border min-h-[460px] flex items-center justify-center text-center p-8">
            <div>
                <Title level={4} className="text-gray-600! mb-2!">Select an endpoint to start</Title>
                <Text className="text-muted max-w-sm block">
                    Search the catalog, choose a method, review params and auth, then send a request from the workbench.
                </Text>
            </div>
        </div>
    );
}

function MethodBadge({ method }: { method: HttpMethod }) {
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold tracking-wide border ${METHOD_COLORS[method]}`}>
            {method}
        </span>
    );
}

function AuthBadge({ auth }: { auth: Endpoint['auth'] }) {
    const color: Record<Endpoint['auth'], string> = {
        none: 'default',
        bearer: 'blue',
        apikey: 'gold',
        'bearer-or-apikey': 'purple',
    };
    return <Tag color={color[auth]} className="text-xs">{authLabel(auth)}</Tag>;
}

function AuthDot({ auth }: { auth: Endpoint['auth'] }) {
    const classes: Record<Endpoint['auth'], string> = {
        none: 'bg-gray-300',
        bearer: 'bg-blue-500',
        apikey: 'bg-amber-500',
        'bearer-or-apikey': 'bg-purple-500',
    };
    return <span title={authLabel(auth)} className={`w-1.5 h-1.5 rounded-full shrink-0 ${classes[auth]}`} />;
}

function MetricPill({ label, value }: { label: string; value: number }) {
    return (
        <div className="rounded-lg border border-surface-border bg-white px-3 py-1.5">
            <span className="text-[10px] uppercase tracking-wide text-muted font-semibold mr-2">{label}</span>
            <span className="text-sm font-bold text-gray-900 tabular-nums">{value}</span>
        </div>
    );
}

function authLabel(auth: 'all' | Endpoint['auth']) {
    const labels: Record<'all' | Endpoint['auth'], string> = {
        all: 'All auth',
        none: 'Public',
        bearer: 'Bearer JWT',
        apikey: 'X-API-Key',
        'bearer-or-apikey': 'Bearer / API key',
    };
    return labels[auth];
}

function formatJson(text: string) {
    try {
        return JSON.stringify(JSON.parse(text), null, 2);
    } catch {
        return text;
    }
}

function formatBytes(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
