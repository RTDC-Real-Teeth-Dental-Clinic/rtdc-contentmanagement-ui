import { isAxiosError } from 'axios';

export function getApiErrorMessage(error: unknown, fallback: string) {
    if (isAxiosError<{ error?: string; message?: string }>(error)) {
        return error.response?.data?.error ?? error.response?.data?.message ?? fallback;
    }

    return fallback;
}
