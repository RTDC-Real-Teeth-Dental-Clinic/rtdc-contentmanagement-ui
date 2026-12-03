import type { ReactNode } from 'react';
import { Alert } from 'antd';
import { allows, PermissionContext, usePermissions, type Operation, type Requirements } from '../../core/auth/usePermissions';
import { QueryBoundary } from './QueryBoundary';

export function PermissionScope({ children, operation = 'read', showReadOnlyNotice = true, ...requirements }: Requirements & { children: ReactNode; operation?: Operation; showReadOnlyNotice?: boolean }) {
  const { query, can, reason } = usePermissions(requirements);
  // Keep existing work mounted during temporary outages; can() disables every write.
  // Explicit 401/403/404 responses still hide cached content in QueryBoundary.
  const readable = can(operation) || query.isError && allows(query.data, operation, requirements);
  return <PermissionContext.Provider value={requirements}>
    <QueryBoundary queries={[query]} resource="permissions">
      {!readable ? <Alert role="alert" type="warning" showIcon title="Access denied" description={reason(operation)} /> : <>
        {showReadOnlyNotice && !can('update') && !can('create') && !can('delete') && <Alert className="mb-4" type="info" showIcon title="Read-only access"
          description={`You can view this content. ${reason('update')}`} />}
        {children}
      </>}
    </QueryBoundary>
  </PermissionContext.Provider>;
}
