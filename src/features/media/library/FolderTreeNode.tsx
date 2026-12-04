import { Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, DownOutlined, RightOutlined, FolderOutlined, MoreOutlined } from '@ant-design/icons';
import type { MediaFolderResponseDto } from '../types';
import type { MediaDragItem } from './useMediaDragDrop';
import type { MediaPermissions } from './useMediaPermissions';

interface FolderTreeNodeProps {
    permissions: MediaPermissions;
    folder: MediaFolderResponseDto;
    depth: number;
    allFolders: MediaFolderResponseDto[];
    selectedFolderId: string | null;
    expandedIds: Set<string>;
    dragItem: MediaDragItem | null;
    dropOverFolderId: string | null | undefined;
    onSelect: (id: string) => void;
    onToggleExpand: (id: string) => void;
    onDragStart: (item: MediaDragItem) => void;
    onDragEnd: () => void;
    onDragEnter: (targetId: string | null) => void;
    onDrop: (targetId: string | null) => void;
    onNewSubfolder: (parentId: string) => void;
    onRename: (folder: MediaFolderResponseDto) => void;
    onDelete: (folder: MediaFolderResponseDto) => void;
}

export function FolderTreeNode({
    permissions,
    folder,
    depth,
    allFolders,
    selectedFolderId,
    expandedIds,
    dragItem,
    dropOverFolderId,
    onSelect,
    onToggleExpand,
    onDragStart,
    onDragEnd,
    onDragEnter,
    onDrop,
    onNewSubfolder,
    onRename,
    onDelete,
}: FolderTreeNodeProps) {
    const { can, reason } = permissions;
    const children = allFolders
        .filter(f => f.parentFolderId === folder.id)
        .sort((a, b) => a.name.localeCompare(b.name));

    const isExpanded = expandedIds.has(folder.id);
    const isSelected = selectedFolderId === folder.id;
    const isDropTarget = dropOverFolderId === folder.id && dragItem !== null;
    const isDraggingThis = dragItem?.type === 'folder' && dragItem.id === folder.id;
    const hasChildren = children.length > 0 || folder.subFolderCount > 0;

    const menuItems: MenuProps['items'] = [
        {
            key: 'new',
            disabled: !can('create'),
            title: !can('create') ? reason('create') : undefined,
            icon: <PlusOutlined />,
            label: 'New sub-folder',
            onClick: (e) => { e.domEvent.stopPropagation(); onNewSubfolder(folder.id); },
        },
        {
            key: 'rename',
            disabled: !can('update'),
            title: !can('update') ? reason('update') : undefined,
            icon: <EditOutlined />,
            label: 'Rename',
            onClick: (e) => { e.domEvent.stopPropagation(); onRename(folder); },
        },
        { type: 'divider' },
        {
            key: 'delete',
            disabled: !can('delete'),
            title: !can('delete') ? reason('delete') : undefined,
            icon: <DeleteOutlined />,
            label: 'Delete',
            danger: true,
            onClick: (e) => { e.domEvent.stopPropagation(); onDelete(folder); },
        },
    ];

    return (
        <div>
            <div
                draggable={can('update')}
            title={!can('update') ? reason('update') : undefined}
                onDragStart={(e) => { if (!can('update')) { e.preventDefault(); return; } e.dataTransfer.effectAllowed = 'move'; onDragStart({ type: 'folder', id: folder.id }); }}
                onDragEnd={onDragEnd}
                onDragEnter={(e) => { e.preventDefault(); e.stopPropagation(); onDragEnter(folder.id); }}
                onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                onDrop={(e) => { e.preventDefault(); e.stopPropagation(); onDrop(folder.id); }}
                className={`group flex items-center gap-1 py-1.5 pr-1 rounded-lg mx-1 cursor-pointer transition-colors
                    ${isSelected ? 'bg-primary/10 text-primary font-semibold' : 'hover:bg-app-bg text-gray-700'}
                    ${isDropTarget ? 'ring-2 ring-inset ring-primary bg-primary/5' : ''}
                    ${isDraggingThis ? 'opacity-40' : ''}`}
                style={{ paddingLeft: `${depth * 12 + 4}px` }}
            >
                {hasChildren ? <button type="button" aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${folder.name}`} aria-expanded={isExpanded}
                    className="w-4 h-4 flex items-center justify-center shrink-0 text-muted hover:text-gray-700 rounded"
                    onClick={() => onToggleExpand(folder.id)}>
                    {isExpanded ? <DownOutlined aria-hidden="true" className="text-[9px]" /> : <RightOutlined aria-hidden="true" className="text-[9px]" />}
                </button> : <span className="w-4 h-4 shrink-0" />}
                <button type="button" aria-label={`Open folder ${folder.name}`} aria-current={isSelected ? 'location' : undefined}
                    data-sidebar-close onClick={() => onSelect(folder.id)} className="min-w-0 flex flex-1 items-center gap-1 text-left py-1 cursor-pointer">
                    <FolderOutlined aria-hidden="true" className={`shrink-0 text-[13px] ${isSelected ? 'text-primary' : 'text-amber-400'}`} />
                    <span className="flex-1 text-xs truncate">{folder.name}</span>
                    {folder.assetCount > 0 && <span className="text-[10px] text-muted tabular-nums shrink-0">{folder.assetCount}</span>}
                </button>
                <Dropdown menu={{ items: menuItems }} trigger={['click']}>
                    <button type="button" aria-label={`Actions for folder ${folder.name}`}
                        className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity p-0.5 rounded hover:bg-black/5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <MoreOutlined className="text-[11px] text-muted" />
                    </button>
                </Dropdown>
            </div>

            {isExpanded && children.map(child => (
                <FolderTreeNode
                    key={child.id}
                    permissions={permissions}
                    folder={child}
                    depth={depth + 1}
                    allFolders={allFolders}
                    selectedFolderId={selectedFolderId}
                    expandedIds={expandedIds}
                    dragItem={dragItem}
                    dropOverFolderId={dropOverFolderId}
                    onSelect={onSelect}
                    onToggleExpand={onToggleExpand}
                    onDragStart={onDragStart}
                    onDragEnd={onDragEnd}
                    onDragEnter={onDragEnter}
                    onDrop={onDrop}
                    onNewSubfolder={onNewSubfolder}
                    onRename={onRename}
                    onDelete={onDelete}
                />
            ))}
        </div>
    );
}

