import { adminClient } from '../api/adminClient';
import type { ModulePermissionsDto } from '../../features/roles/types';

export interface AdminAccess {
  userId: string;
  websiteId: string | null;
  isSuperAdmin: boolean;
  permissions: Record<string, ModulePermissionsDto>;
}
export const accessApi = {
  get: () => adminClient.get<AdminAccess>('/api/auth/access').then((response) => response.data),
};
