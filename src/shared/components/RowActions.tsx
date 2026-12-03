import { usePermissions, type Requirements } from '../../core/auth/usePermissions';
// Edit + Delete icon-button pair used in table action columns.
// The delete button now calls onDelete directly — callers use useDeleteConfirm()
// to show the global Modal.confirm before calling onDelete.
import { Button, Space, Tooltip } from 'antd';
import { EditOutlined, DeleteOutlined, EyeOutlined } from '@ant-design/icons';

interface RowActionsProps extends Requirements {
    deleteDisabled?: boolean;
    onEdit: () => void;
    onDelete: () => void;
    deleteLoading?: boolean;
    editTooltip?: string;
    deleteTooltip?: string;
}

export function RowActions({
    onEdit,
    onDelete,
    deleteLoading = false,
    editTooltip = 'Edit',
    deleteTooltip = 'Delete',
    deleteDisabled = false,
    ...requirements
}: RowActionsProps) {
    const { can, reason } = usePermissions(requirements);
    const editable = can('update');
    const deletable = can('delete') && !deleteDisabled;
    return (
        <Space size={4}>
            <Tooltip title={editable ? editTooltip : `View only. ${reason('update')}`}>
                <Button
                    type="text"
                    size="small"
                    aria-label={editable ? editTooltip : 'View'}
                    icon={editable ? <EditOutlined /> : <EyeOutlined />}
                    onClick={onEdit}
                />
            </Tooltip>
            <Tooltip title={deleteDisabled ? deleteTooltip : deletable ? deleteTooltip : reason('delete')}>
                <Button
                    type="text"
                    danger
                    aria-label={deleteTooltip}
                    aria-description={!deletable ? deleteDisabled ? deleteTooltip : reason('delete') : undefined}
                    disabled={!deletable}
                    size="small"
                    icon={<DeleteOutlined />}
                    loading={deleteLoading}
                    onClick={() => { if (deletable) onDelete(); }}
                />
            </Tooltip>
        </Space>
    );
}
