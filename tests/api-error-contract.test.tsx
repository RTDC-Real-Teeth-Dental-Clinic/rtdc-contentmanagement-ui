import { readFileSync } from 'node:fs';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { apiErrorMessage, apiFieldErrors, readApiError, type ApiErrorResponse } from '../src/core/api/apiError';
import { apiErrorCodes } from '../src/core/api/generated/api';
import { QueryBoundary } from '../src/shared/components/QueryBoundary';
import type { QueryState } from '../src/core/api/queryState';

const payload: ApiErrorResponse = { code: 'validation_failed', error: 'Content validation failed.',
    errors: { 'data.title': ['Required.'], 'data.gallery[1]': ['Not in this website.'] }, traceId: 'server-trace-123' };
const responseError = (data: unknown, status = 422) => ({ response: { status, data } });

describe('generated API error contract', () => {
    it('reads stable codes, field paths, and trace IDs from the generated wire type', () => {
        expect(readApiError(responseError(payload))).toEqual(payload);
        expect(apiFieldErrors(responseError(payload))).toEqual(payload.errors);
        expect(apiErrorMessage(responseError(payload), 'Fallback')).toBe(payload.error);
    });

    it('keeps legacy readable messages and field errors during an API/UI rolling upgrade', () => {
        const legacy = responseError({ error: 'Old validation message.', errors: payload.errors });
        expect(readApiError(legacy)).toBeUndefined();
        expect(apiErrorMessage(legacy, 'Fallback')).toBe('Old validation message.');
        expect(apiFieldErrors(legacy)).toEqual(payload.errors);
    });

    it.each([undefined, null, 'Gateway HTML', [], {}, { error: 42 }, { errors: { field: 'invalid' } },
        { ...payload, errors: { field: [42] } }, { ...payload, code: 'unknown_future_code' }])(
        'handles malformed, unrecognized, and proxy responses safely (%j)', (body) => {
            expect(readApiError(responseError(body))).toBeUndefined();
            expect(() => apiFieldErrors(responseError(body))).not.toThrow();
            expect(typeof apiErrorMessage(responseError(body), 'Fallback')).toBe('string');
        });

    it('does not expose network exception messages as server errors', () => {
        expect(apiErrorMessage(new Error('PRIVATE INTERNAL DETAILS'), 'Connection error')).toBe('Connection error');
        expect(apiFieldErrors(new Error('offline'))).toEqual({});
    });

    it('shows the server trace reference and preserves retry behavior', async () => {
        const refetch = vi.fn(async () => undefined);
        const query: QueryState = { data: undefined, error: responseError({ ...payload, code: 'internal_error', errors: {} }, 500),
            isPending: false, isError: true, isFetching: false, fetchStatus: 'idle', refetch };
        render(<QueryBoundary queries={[query]} resource="content"><p>Content</p></QueryBoundary>);
        expect(screen.getByText('Reference: server-trace-123')).toBeTruthy();
        expect(screen.queryByText('Content')).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
        expect(refetch).toHaveBeenCalledOnce();
    });

    it('documents the generated error schema on every operation and keeps dynamic content types', () => {
        const contract = JSON.parse(readFileSync('contracts/openapi.json', 'utf8'));
        expect(contract.components.schemas.ApiErrorResponse.properties.code.enum).toEqual([...apiErrorCodes]);
        expect(contract.components.schemas.ApiErrorResponse.required).toEqual(['code', 'error', 'errors', 'traceId']);
        expect(contract.components.schemas.JsonElement.additionalProperties).toEqual({});
        expect(contract.components.schemas.WebsiteResponseDto.properties.apiKey).toBeUndefined();
        for (const path of Object.values(contract.paths) as Record<string, unknown>[]) {
            for (const [method, operation] of Object.entries(path)) {
                if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) continue;
                const responses = (operation as { responses: Record<string, { content: Record<string, { schema: { $ref: string } }> }> }).responses;
                for (const status of ['400', '401', '403', '404', '409', '422', '500']) {
                    expect(responses[status].content['application/json'].schema.$ref).toBe('#/components/schemas/ApiErrorResponse');
                }
            }
        }
    });
});
