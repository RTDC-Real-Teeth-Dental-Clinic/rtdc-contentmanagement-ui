import { Tooltip } from 'antd';
import { FolderAddOutlined, HomeOutlined } from '@ant-design/icons';
import { ResponsiveSidebar } from '../../../shared/components/ResponsiveSidebar';
import { PermissionButton } from '../../../shared/components/PermissionButton';
import { FolderTreeNode } from './FolderTreeNode';
import type { MediaLibraryData } from './useMediaLibraryData';
import type { MediaFolderNavigation } from './useMediaFolderNavigation';
import type { MediaDragDrop } from './useMediaDragDrop';
import type { MediaDialogs } from './useMediaDialogs';
import type { MediaOperations } from './useMediaOperations';
import type { MediaPermissions } from './useMediaPermissions';

interface Props { data: MediaLibraryData; navigation: MediaFolderNavigation; dragDrop: MediaDragDrop;
    dialogs: MediaDialogs; operations: MediaOperations; permissions: MediaPermissions }

export function MediaFolderSidebar({ data, navigation, dragDrop, dialogs, operations, permissions }: Props) {
    const { allFolders, foldersLoading } = data;
    const { selectedFolderId, expandedIds, navigateToFolder, toggleExpand } = navigation;
    const { dragItem, dropOverFolderId, isDropTarget, dropZoneProps, handleDragStart, handleDragEnd, handleDragEnter, handleDrop } = dragDrop;
    const { setCreateFolderParentId, setRenameFolderTarget, setRenameValue } = dialogs;
    return (
        <ResponsiveSidebar label="Media folders" triggerLabel="Browse folders" className="w-56 shrink-0 bg-white border-r border-surface-border flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2.5 border-b border-surface-border">
                <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">Folders</span>
                <Tooltip title="New root folder">
                    <PermissionButton
                        type="text"
                        size="small"
                        permission="create" aria-label="New root folder" icon={<FolderAddOutlined />}
                        onClick={() => setCreateFolderParentId(null)}
                    />
                </Tooltip>
            </div>

            <div className="flex-1 overflow-y-auto py-1">
                {/* Root node */}
                <button type="button" data-inset-focus
                    className={`text-left group flex items-center gap-1 py-1.5 pr-1 rounded-lg mx-1 cursor-pointer transition-colors
                        ${selectedFolderId === null ? 'bg-primary/10 text-primary font-semibold' : 'hover:bg-app-bg text-gray-700'}
                        ${isDropTarget(null) ? 'ring-2 ring-inset ring-primary bg-primary/5' : ''}`}
                    style={{ paddingLeft: '4px', width: 'calc(100% - 0.5rem)' }}
                    aria-current={selectedFolderId === null ? 'location' : undefined}
                    data-sidebar-close onClick={() => navigateToFolder(null)}
                    {...dropZoneProps(null)}
                >
                    <span className="w-4 h-4 shrink-0" />
                    <HomeOutlined className={`shrink-0 text-[13px] ${selectedFolderId === null ? 'text-primary' : 'text-[#213E9A]'}`} />
                    <span className="flex-1 text-xs truncate">All Media</span>
                </button>

                {/* Loading / error states */}
                {foldersLoading && (
                    <div className="flex items-center gap-2 px-4 py-3 text-xs text-muted">
                        <span className="animate-spin inline-block w-3 h-3 border-2 border-primary/30 border-t-primary rounded-full" />
                        Loading folders…
                    </div>
                )}


                {/* Root-level folder tree */}
                {allFolders
                    .filter(f => f.parentFolderId === null)
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map(folder => (
                        <FolderTreeNode
                            key={folder.id}
                            permissions={permissions}
                            folder={folder}
                            depth={1}
                            allFolders={allFolders}
                            selectedFolderId={selectedFolderId}
                            expandedIds={expandedIds}
                            dragItem={dragItem}
                            dropOverFolderId={dropOverFolderId}
                            onSelect={navigateToFolder}
                            onToggleExpand={toggleExpand}
                            onDragStart={handleDragStart}
                            onDragEnd={handleDragEnd}
                            onDragEnter={handleDragEnter}
                            onDrop={handleDrop}
                            onNewSubfolder={(pid) => setCreateFolderParentId(pid)}
                            onRename={(f) => { setRenameFolderTarget(f); setRenameValue(f.name); }}
                            onDelete={operations.deleteFolder}
                        />
                    ))}
            </div>
        </ResponsiveSidebar>
    );
}
