import axios, { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { adminClient } from '../src/core/api/adminClient';
import { mediaApi } from '../src/features/media/api';

const originalAdapter = adminClient.defaults.adapter;
afterEach(() => {
  adminClient.defaults.adapter = originalAdapter;
  delete adminClient.defaults.headers.common.Authorization;
  localStorage.clear();
});
describe('recoverable request errors', () => {
  it.each([undefined, 500, 503])('keeps the session when renewal fails temporarily (%s) and allows a retry', async (status) => {
    localStorage.setItem('jwt', 'expired-token');
    let authenticated = false;
    adminClient.defaults.adapter = async (config) => {
      if (authenticated) return { data: ['Recovered'], status: 200, statusText: 'OK', headers: {}, config };
      throw new AxiosError('expired', 'ERR_BAD_REQUEST', config, undefined,
        { data: {}, status: 401, statusText: 'Unauthorized', headers: {}, config });
    };
    const config = { headers: new AxiosHeaders() };
    const outage = new AxiosError('outage', status ? 'ERR_BAD_RESPONSE' : 'ERR_NETWORK', config, undefined,
      status ? { data: {}, status, statusText: 'Unavailable', headers: {}, config } : undefined);
    const refresh = vi.spyOn(axios, 'post').mockRejectedValueOnce(outage).mockImplementationOnce(async () => {
      authenticated = true;
      return { data: { accessToken: 'renewed-token' } };
    });
    await expect(adminClient.get('/api/auth/me')).rejects.toBe(outage);
    expect(localStorage.getItem('jwt')).toBe('expired-token');
    expect((await adminClient.get('/api/auth/me')).data).toEqual(['Recovered']);
    expect(localStorage.getItem('jwt')).toBe('renewed-token');
    expect(refresh).toHaveBeenCalledWith('/api/auth/refresh', null, { withCredentials: true, timeout: 30_000 });
  });

  it.each([403, 404, 500, undefined])('preserves the actual media lookup failure (%s)', async (status) => {
    const error = status ? { response: { status } } : new Error('disconnected');
    vi.spyOn(adminClient, 'get').mockRejectedValueOnce(error);
    await expect(mediaApi.getById('site', 'asset')).rejects.toBe(error);
  });

});
