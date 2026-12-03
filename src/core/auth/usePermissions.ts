import { createContext, useContext } from 'react';
import { useQuery } from '@tanstack/react-query';
import { accessApi, type AdminAccess } from './accessApi';
import { parseJwtPayload } from './AuthContext';
import type { ModuleKey, ModulePermissionsDto } from '../../features/roles/types';

export type Operation = keyof ModulePermissionsDto;
export interface Requirements {
  module?: ModuleKey;
  websiteId?: string | null;
  published?: boolean;
  superAdmin?: boolean;
  restricted?: boolean;
}
export const PermissionContext = createContext<Requirements>({});

export function allows(access: AdminAccess | undefined, operation: Operation, requirements: Requirements): boolean {
  if (!access || requirements.restricted) return false;
  if (access.isSuperAdmin) return true;
  if (requirements.superAdmin || !access.websiteId || requirements.websiteId && requirements.websiteId !== access.websiteId) return false;
  const permissions = requirements.module ? access.permissions[requirements.module] : undefined;
  return permissions?.[operation] === true && (!requirements.published || permissions.publish);
}

export function usePermissions(overrides: Requirements = {}) {
  const scope = useContext(PermissionContext);
  // Claims identify the cache only. Authority always comes from the authenticated API.
  const token = localStorage.getItem('jwt');
  const claims = token ? parseJwtPayload(token) : {};
  const query = useQuery({
    queryKey: ['admin-access', claims.userId, claims.userVersion, claims.roleVersion],
    queryFn: accessApi.get, staleTime: 30_000, gcTime: 0, retry: false,
    refetchOnWindowFocus: 'always',
  });
  const requirements = { ...scope, ...overrides };
  const can = (operation: Operation, extra: Requirements = {}) =>
    !query.isError && allows(query.data, operation, { ...requirements, ...extra });
  const reason = (operation: Operation, extra: Requirements = {}) => {
    const required = { ...requirements, ...extra };
    if (query.isPending) return 'Checking your permissions…';
    if (query.isError) return 'Permissions could not be verified. Retry the permission check.';
    if (required.restricted) return 'This item is protected or outside your management scope.';
    if (required.superAdmin && !query.data?.isSuperAdmin) return 'Only Super Admins can perform this action.';
    if (required.published && !can('publish', extra)) return 'Publish permission is required to change live content.';
    return `${operation[0].toUpperCase() + operation.slice(1)} permission for ${required.module ?? 'this area'} is required. Contact an administrator.`;
  };
  const canGrant = (permissions: Record<string, ModulePermissionsDto>) => Object.entries(permissions).every(([module, actions]) =>
    Object.entries(actions).every(([operation, enabled]) => !enabled || can(operation as Operation, { module: module as ModuleKey })));
  return { query, access: query.isError ? undefined : query.data, can, reason, canGrant };
}
