export interface QueryState {
  data: unknown;
  error: unknown;
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  fetchStatus?: "fetching" | "paused" | "idle";
  refetch: () => Promise<unknown>;
}

export function responseStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('response' in error)) return undefined;
  const response = error.response;
  if (typeof response !== 'object' || response === null || !('status' in response)) return undefined;
  return typeof response.status === 'number' ? response.status : undefined;
}

export function isQueryBlocked(queries: QueryState[]): boolean {
  return queries.some((query) => {
    const status = responseStatus(query.error);
    return (query.isError && (query.data === undefined || status === 401 || status === 403 || status === 404)) ||
      (query.isPending && query.data === undefined) || (!query.isPending && !query.isError && query.data === null);
  });
}
