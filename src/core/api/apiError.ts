import { apiErrorCodes, type components } from './generated/api';

export type ApiErrorResponse = components['schemas']['ApiErrorResponse'];
export type ApiErrorCode = ApiErrorResponse['code'];

const record = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === 'object' && !Array.isArray(value);

function responseData(error: unknown): unknown {
    return record(error) && record(error.response) ? error.response.data : undefined;
}

/** Includes the legacy fields-only payload during rolling API/UI upgrades. */
export function apiFieldErrors(error: unknown): Record<string, string[]> {
    const data = responseData(error);
    if (!record(data) || !record(data.errors)) return {};
    return Object.fromEntries(Object.entries(data.errors).filter((entry): entry is [string, string[]] =>
        Array.isArray(entry[1]) && entry[1].every((message: unknown) => typeof message === 'string')));
}

export function readApiError(error: unknown): ApiErrorResponse | undefined {
    const data = responseData(error);
    if (!record(data) || typeof data.code !== 'string' || !apiErrorCodes.some(code => code === data.code) ||
        typeof data.error !== 'string' || typeof data.traceId !== 'string' || !record(data.errors)) return undefined;
    const errors = apiFieldErrors(error);
    if (Object.keys(errors).length !== Object.keys(data.errors).length) return undefined;
    return { code: data.code as ApiErrorCode, error: data.error, errors, traceId: data.traceId };
}

/** Retain readable legacy messages; never surface arbitrary exception messages or HTML. */
export function apiErrorMessage(error: unknown, fallback: string): string {
    const data = responseData(error);
    return record(data) && typeof data.error === 'string' && data.error.length > 0 ? data.error : fallback;
}
