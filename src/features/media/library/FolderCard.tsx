import { Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, FolderOpenOutlined, MoreOutlined } from '@ant-design/icons';
import { PermissionButton } from '../../../shared/components/PermissionButton';
import type { MediaFolderResponseDto } from '../types';
import type { MediaPermissions } from './useMediaPermissions';

export function FolderCard({
    permissions,
    folder,
    isDragging,
    isDropTarget,
    onOpen,
    onRename,
    onDelete,
    onNewSubfolder,
    onDragStart,
    onDragEnd,
    onDragEnter,
    onDragOver,
    onDrop,
}: {
    permissions: MediaPermissions;
    folder: MediaFolderResponseDto;
    isDragging: boolean;
    isDropTarget: boolean;
    onOpen: () => void;
    onRename: () => void;
    onDelete: () => void;
    onNewSubfolder: () => void;
    onDragStart: () => void;
    onDragEnd: () => void;
    onDragEnter: (e: React.DragEvent) => void;
    onDragOver: (e: React.DragEvent) => void;
    onDrop: (e: React.DragEvent) => void;
}) {
    const { can, reason } = permissions;
    const menuItems: MenuProps['items'] = [
        {
            key: 'new',
            disabled: !can('create'),
            title: !can('create') ? reason('create') : undefined,
            icon: <PlusOutlined />,
            label: 'New sub-folder',
            onClick: (e) => { e.domEvent.stopPropagation(); onNewSubfolder(); },
        },
        {
            key: 'rename',
            disabled: !can('update'),
            title: !can('update') ? reason('update') : undefined,
            icon: <EditOutlined />,
            label: 'Rename',
            onClick: (e) => { e.domEvent.stopPropagation(); onRename(); },
        },
        { type: 'divider' },
        {
            key: 'delete',
            disabled: !can('delete'),
            title: !can('delete') ? reason('delete') : undefined,
            icon: <DeleteOutlined />,
            label: 'Delete',
            danger: true,
            onClick: (e) => { e.domEvent.stopPropagation(); onDelete(); },
        },
    ];

    return (
        <div
            draggable={can('update')}
            title={!can('update') ? reason('update') : undefined}
            onDragStart={(e) => { if (!can('update')) { e.preventDefault(); return; } e.dataTransfer.effectAllowed = 'move'; onDragStart(); }}
            onDragEnd={onDragEnd}
            onDragEnter={onDragEnter}
            onDragOver={onDragOver}
            onDrop={onDrop}
            className={`group relative flex items-center gap-3 bg-white rounded-xl border px-4 py-3 shadow-sm
                hover:shadow-md transition-all cursor-pointer select-none
                ${isDropTarget ? 'border-primary ring-2 ring-primary/30 bg-primary/5' : 'border-surface-border hover:border-primary/40'}
                ${isDragging ? 'opacity-40' : ''}`}
        >
            <button type="button" aria-label={`Open folder ${folder.name}`} onClick={onOpen}
                className="flex flex-1 min-w-0 items-center gap-3 text-left cursor-pointer">
            <div className="shrink-0 w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                <FolderOpenOutlined className="text-2xl text-blue-400" />
            </div>
            <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-800 truncate leading-tight">{folder.name}</p>
                <p className="text-[11px] text-muted mt-0.5">
                    {folder.assetCount} {folder.assetCount === 1 ? 'file' : 'files'}
                    {folder.subFolderCount > 0 && (
                        <span className="ml-1 text-gray-400">
                            · {folder.subFolderCount} {folder.subFolderCount === 1 ? 'subfolder' : 'subfolders'}
                        </span>
                    )}
                </p>
            </div>
            </button>
            <Dropdown menu={{ items: menuItems }} trigger={['click']}>
                <PermissionButton aria-label={`Actions for folder ${folder.name}`}
                    size="small"
                    type="text"
                    icon={<MoreOutlined />}
                    className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity shrink-0"
                    onClick={(e) => e.stopPropagation()}
                />
            </Dropdown>
        </div>
    );
}

