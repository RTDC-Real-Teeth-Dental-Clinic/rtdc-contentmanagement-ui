import { Modal } from 'antd';
import { HomeOutlined } from '@ant-design/icons';
import type { MediaFolderResponseDto } from '../types';
import type { MediaDialogs } from './useMediaDialogs';
import type { MediaOperations } from './useMediaOperations';
import type { MediaPermissions } from './useMediaPermissions';
import { MovePickerRow, MovePickerFolderTree } from './MoveFolderPicker';

interface Props { allFolders: MediaFolderResponseDto[]; dialogs: MediaDialogs;
    operations: Pick<MediaOperations, 'moveAssetMutation'>; permissions: MediaPermissions }

export function MoveAssetDialog({ allFolders, dialogs, operations, permissions }: Props) {
    const { moveAssetTarget, setMoveAssetTarget, moveDestId, setMoveDestId } = dialogs;
    const { moveAssetMutation } = operations;
    const { can } = permissions;
    return (
        <Modal
            title={`Move "${moveAssetTarget?.fileName}"`}
            open={!!moveAssetTarget}
            onOk={() => {
                if (moveAssetTarget && moveDestId !== undefined)
                    moveAssetMutation.mutate({ id: moveAssetTarget.id, folderId: moveDestId });
            }}
            onCancel={() => setMoveAssetTarget(null)}
            confirmLoading={moveAssetMutation.isPending}
            okText="Move"
            okButtonProps={{ disabled: !can('update') || moveDestId === undefined }}
        >
            <p className="text-xs text-muted mb-3">Select destination folder:</p>
            <div className="flex flex-col gap-1.5 max-h-64 overflow-y-auto">
                <MovePickerRow
                    icon={<HomeOutlined />}
                    label="Root"
                    isSelected={moveDestId === null}
                    depth={0}
                    onClick={() => setMoveDestId(null)}
                />
                <MovePickerFolderTree
                    folders={allFolders}
                    parentId={null}
                    depth={1}
                    selectedId={moveDestId ?? undefined}
                    onSelect={setMoveDestId}
                />
            </div>
        </Modal>
    );
}
