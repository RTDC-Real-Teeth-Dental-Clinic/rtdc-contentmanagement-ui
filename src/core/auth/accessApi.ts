import { adminClient } from '../api/adminClient';
import type { components } from '../api/generated/api';

export type AdminAccess = components['schemas']['AdminAccess'];
export const accessApi = {
  get: () => adminClient.get<AdminAccess>('/api/auth/access').then((response) => response.data),
};
