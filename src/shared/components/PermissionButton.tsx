import { Button, Tooltip, type ButtonProps } from 'antd';
import { usePermissions, type Operation, type Requirements } from '../../core/auth/usePermissions';

type Props = ButtonProps & Requirements & { permission?: Operation };
export function PermissionButton({ permission, module, websiteId, superAdmin, published, restricted, disabled, onClick, ...props }: Props) {
  const overrides = Object.fromEntries(Object.entries({ module, websiteId, superAdmin, published, restricted }).filter(([, value]) => value !== undefined)) as Requirements;
  const { can, reason } = usePermissions(overrides);
  const denied = permission !== undefined && !can(permission);
  const description = denied ? reason(permission) : undefined;
  const button = <Button {...props} disabled={denied ? true : disabled} aria-description={description}
    onClick={(event) => { if (!denied) onClick?.(event); }} />;
  return denied ? <Tooltip title={description} trigger={['hover', 'focus']}><span tabIndex={0} role="note" aria-label={description}>{button}</span></Tooltip> : button;
}
