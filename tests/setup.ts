import { accessApi } from '../src/core/auth/accessApi';
import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(cleanup);
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn((query: string) => ({
    matches: false, media: query, onchange: null,
    addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
  })),
});
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', ResizeObserverStub);
window.HTMLElement.prototype.scrollIntoView = vi.fn();
const getComputedStyle = window.getComputedStyle;
window.getComputedStyle = (element) => getComputedStyle(element);

vi.mock('../src/core/auth/accessApi', () => ({ accessApi: { get: vi.fn() } }));
beforeEach(() => {
  vi.mocked(accessApi.get).mockReset().mockResolvedValue({ userId: 'test-admin', websiteId: null, isSuperAdmin: true, permissions: {} });
});
