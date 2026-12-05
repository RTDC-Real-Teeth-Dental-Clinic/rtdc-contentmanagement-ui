import type { ReactNode } from 'react';
import { Button, Spin } from 'antd';
import { readApiError } from '../../core/api/apiError';
import { isQueryBlocked, responseStatus, type QueryState } from '../../core/api/queryState';

interface Props {
  queries: QueryState[];
  resource: string;
  children?: ReactNode;
}

/** Resolve errors before pending dependencies. Only successful requests may reach an empty state. */
export function QueryBoundary({ queries, resource, children }: Props) {
  const blocked = isQueryBlocked(queries);
  const failed = queries.find((query) => query.isError &&
    [401, 403, 404].includes(responseStatus(query.error) ?? 0)) ??
    queries.find((query) => query.isError && query.data === undefined) ??
    queries.find((query) => query.isError);
  const missing = queries.some((query) => !query.isPending && !query.isError && query.data === null);
  const status = failed ? responseStatus(failed.error) : missing ? 404 : undefined;
  const paused = queries.some((query) => query.fetchStatus === "paused");
  const fetching = queries.some((query) => query.isFetching);
  const traceId = readApiError(failed?.error)?.traceId;
  const retry = () => {
    // Retry failed prerequisites only; dependent queries resume through their enabled condition.
    void Promise.allSettled(queries.filter((query) => query.isError || query.data === null || query.fetchStatus === "paused").map((query) => query.refetch()));
  };
  let title = `Unable to load ${resource}`;
  let description = 'Something went wrong. Please try again.';
  if (status === 401) {
    title = 'Sign in required'; description = 'Your session has ended. Sign in to continue.';
  } else if (status === 403) {
    title = 'Access denied'; description = `You do not have permission to view ${resource}. Contact an administrator if you need access.`;
  } else if (status === 404) {
    title = 'Not found'; description = `The requested ${resource} could not be found. It may have been removed or the link may be outdated.`;
  } else if (paused || failed && (status === undefined || status === 0 || status === 408 || status === 504)) {
    title = 'Connection error'; description = `We could not connect to load ${resource}. Check your connection and try again.`;
  }
  const notice = failed || missing || paused ? <section role="alert" aria-label={title}
    className="rounded-xl border border-amber-200 bg-amber-50 p-5 my-4">
    <h3 className="text-base font-semibold m-0 mb-2">{title}</h3>
    <p className="text-sm text-gray-700 mb-3">{description}</p>
    {traceId && <p className="text-xs text-gray-500 break-all">Reference: {traceId}</p>}
    {!blocked && <p className="text-sm text-gray-700">Showing previously loaded data. It may be out of date.</p>}
    <div className="flex gap-3 items-center">
      {status === 401 && <a href="/login" onClick={(event) => event.stopPropagation()}>Sign in</a>}
      <Button onClick={(event) => { event.stopPropagation(); retry(); }} disabled={fetching} loading={fetching}>Retry</Button>
    </div>
  </section> : null;

  if (blocked) {
    if (notice) return notice;
    return <div role="status" aria-live="polite" className="flex items-center justify-center gap-3 py-16">
      <Spin /><span>Loading {resource}…</span>
    </div>;
  }
  // Stable child positions retain mounted forms during background failures and retries.
  return <><div>{notice}</div>{children}</>;
}
