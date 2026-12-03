import { usePermissions, type Operation } from '../../core/auth/usePermissions';
// Standard create/edit modal that submits a connected Ant Design Form.
import { Modal } from 'antd';
import type { ReactNode } from 'react';

interface ActionModalProps {
    title: string;
    open: boolean;
    onCancel: () => void;
    onOk: () => void;
    okText?: string;
    confirmLoading?: boolean;
    okDisabled?: boolean;
    permission?: Operation;
    width?: number;
    children: ReactNode;
}

export function ActionModal({
    title,
    open,
    onCancel,
    onOk,
    okText = 'Save',
    confirmLoading = false,
    okDisabled = false,
    permission,
    width = 520,
    children,
}: ActionModalProps) {
    const { can, reason } = usePermissions();
    const denied = permission !== undefined && !can(permission);
    return (
        <Modal
            title={title}
            open={open}
            onCancel={onCancel}
            onOk={() => { if (!denied && !okDisabled) onOk(); }}
            okText={okText}
            confirmLoading={confirmLoading}
            okButtonProps={{ disabled: okDisabled || denied, 'aria-description': denied ? reason(permission) : undefined }}
            destroyOnHidden
            width={width}
        >
            <div className="mt-4">{children}</div>
        </Modal>
    );
}
