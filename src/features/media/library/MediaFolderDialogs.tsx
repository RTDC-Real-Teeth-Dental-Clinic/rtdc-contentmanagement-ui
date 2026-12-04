import { Input, Modal } from 'antd';
import type { MediaFolderResponseDto } from '../types';
import type { MediaDialogs } from './useMediaDialogs';
import type { MediaOperations } from './useMediaOperations';
import type { MediaPermissions } from './useMediaPermissions';

interface Props { allFolders: MediaFolderResponseDto[]; dialogs: MediaDialogs;
    operations: Pick<MediaOperations, 'createFolderMutation' | 'renameFolderMutation'>; permissions: MediaPermissions }

export function MediaFolderDialogs({ allFolders, dialogs, operations, permissions }: Props) {
    const { createFolderParentId, setCreateFolderParentId, newFolderName, setNewFolderName,
        renameFolderTarget, setRenameFolderTarget, renameValue, setRenameValue } = dialogs;
    const { createFolderMutation, renameFolderMutation } = operations;
    const { can } = permissions;
    return <>
        <Modal
            title={
                createFolderParentId != null
                    ? `New folder inside "${allFolders.find(f => f.id === createFolderParentId)?.name ?? '…'}"`
                    : 'New folder at root'
            }
            open={createFolderParentId !== undefined}
            onOk={() => {
                if (newFolderName.trim())
                    createFolderMutation.mutate({ name: newFolderName, parentFolderId: createFolderParentId });
            }}
            onCancel={() => { setCreateFolderParentId(undefined); setNewFolderName(''); }}
            confirmLoading={createFolderMutation.isPending}
            okText="Create"
            okButtonProps={{ disabled: !can('create') }}
        >
            <Input
                disabled={!can('create')} placeholder="Folder name"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onPressEnter={() => {
                    if (newFolderName.trim())
                        createFolderMutation.mutate({ name: newFolderName, parentFolderId: createFolderParentId });
                }}
                autoFocus
                className="mt-2"
            />
        </Modal>

        {/* ── Rename folder modal ─────────────────────────────────── */}
        <Modal
            title="Rename Folder"
            open={!!renameFolderTarget}
            onOk={() => {
                if (renameFolderTarget && renameValue.trim())
                    renameFolderMutation.mutate({ id: renameFolderTarget.id, name: renameValue });
            }}
            onCancel={() => { setRenameFolderTarget(null); setRenameValue(''); }}
            confirmLoading={renameFolderMutation.isPending}
            okText="Rename"
            okButtonProps={{ disabled: !can('update') }}
        >
            <Input
                disabled={!can('update')} value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onPressEnter={() => {
                    if (renameFolderTarget && renameValue.trim())
                        renameFolderMutation.mutate({ id: renameFolderTarget.id, name: renameValue });
                }}
                autoFocus
                className="mt-2"
            />
        </Modal>

    </>;
}
