import { Upload, Empty } from 'antd';
import { FolderAddOutlined, HomeOutlined } from '@ant-design/icons';
import { PermissionButton } from '../../../shared/components/PermissionButton';
import { FolderCard } from './FolderCard';
import { AssetCard } from './AssetCard';
import type { MediaLibraryData } from './useMediaLibraryData';
import type { MediaFolderNavigation } from './useMediaFolderNavigation';
import type { MediaDragDrop } from './useMediaDragDrop';
import type { MediaDialogs } from './useMediaDialogs';
import type { MediaOperations } from './useMediaOperations';
import type { MediaPermissions } from './useMediaPermissions';
const { Dragger } = Upload;

interface Props { data: MediaLibraryData; navigation: MediaFolderNavigation; dragDrop: MediaDragDrop;
    dialogs: MediaDialogs; operations: MediaOperations; permissions: MediaPermissions }

export function MediaLibraryContent({ data, navigation, dragDrop, dialogs, operations, permissions }: Props) {
    const { selectedFolder, breadcrumbPath, subFolders, assets } = data;
    const { selectedFolderId, setExpandedIds, navigateToFolder } = navigation;
    const { dragItem, isDropTarget, handleDragStart, handleDragEnd, dropZoneProps } = dragDrop;
    const { setCreateFolderParentId, setRenameFolderTarget, setRenameValue, setMoveAssetTarget, setMoveDestId } = dialogs;
    const { uploadMutation } = operations;
    const { can, reason } = permissions;
    return (
        <div className="min-w-0 flex-1 lg:overflow-y-auto">
            <div className="p-4 sm:p-8">

                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-1">
                            {selectedFolder?.name ?? 'All Media'}
                        </h2>
                        <div className="flex items-center gap-1 text-xs text-muted flex-wrap">
                            {breadcrumbPath.map((crumb, i) => (
                                <span key={crumb.id ?? '__root'} className="flex items-center gap-1">
                                    {i > 0 && <span className="text-surface-border">/</span>}
                                    {i < breadcrumbPath.length - 1 ? <button type="button"
                                        className="hover:text-primary transition-colors cursor-pointer"
                                        onClick={() => navigateToFolder(crumb.id)}>
                                        {i === 0 && <HomeOutlined aria-hidden="true" className="mr-0.5" />}{crumb.name}
                                    </button> : <span aria-current="location" className="text-gray-700 font-medium">{crumb.name}</span>}
                                </span>
                            ))}
                        </div>
                    </div>
                    <PermissionButton
                        permission="create" icon={<FolderAddOutlined />}
                        onClick={() => setCreateFolderParentId(selectedFolderId ?? null)}
                    >
                        New Folder
                    </PermissionButton>
                </div>

                {/* Upload zone */}
                <div className="rounded-xl border border-dashed border-primary/30 bg-primary-light/40 mb-6">
                    <Dragger
                        multiple disabled={!can('create')}
                        showUploadList={false}
                        beforeUpload={(file) => { uploadMutation.mutate({ file }); return false; }}
                        accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,.mp4,.webm"
                        className="bg-transparent! border-0!"
                    >
                        <div className="py-6">
                            <p className="text-3xl mb-2">📁</p>
                            <p className="font-semibold text-gray-700 text-sm">
                                {can('create') ? 'Click or drag files to upload' : reason('create')}
                                {selectedFolder && <span className="text-primary"> into {selectedFolder.name}</span>}
                            </p>
                            <p className="text-muted text-xs mt-1">JPEG, PNG, WebP, GIF, PDF, MP4, WebM · Max 20 MB</p>
                            {uploadMutation.isPending && (
                                <div className="mt-3 flex items-center justify-center gap-2 text-xs text-muted">
                                    <span className="animate-spin inline-block w-3.5 h-3.5 border-2 border-primary/30 border-t-primary rounded-full" />
                                    Uploading…
                                </div>
                            )}
                        </div>
                    </Dragger>
                </div>

                {/* Empty state */}
                {subFolders.length === 0 && assets.length === 0 && (
                    <Empty
                        description={<span className="text-muted">{can('create') ? 'This folder is empty — drop files here or click to upload.' : 'This folder is empty.'}</span>}
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                    />
                )}

                {/* Sub-folders */}
                {subFolders.length > 0 && (
                    <section className="mb-6">
                        <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">Folders</p>
                        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,240px),1fr))] gap-2">
                            {subFolders.map(folder => (
                                <FolderCard
                                    key={folder.id}
                                    permissions={permissions}
                                    folder={folder}
                                    isDragging={dragItem?.type === 'folder' && dragItem.id === folder.id}
                                    isDropTarget={isDropTarget(folder.id)}
                                    onOpen={() => {
                                        navigateToFolder(folder.id);
                                        setExpandedIds(prev => new Set([...prev, folder.id]));
                                    }}
                                    onRename={() => { setRenameFolderTarget(folder); setRenameValue(folder.name); }}
                                    onDelete={() => operations.deleteFolder(folder)}
                                    onNewSubfolder={() => setCreateFolderParentId(folder.id)}
                                    onDragStart={() => handleDragStart({ type: 'folder', id: folder.id })}
                                    onDragEnd={handleDragEnd}
                                    {...dropZoneProps(folder.id)}
                                />
                            ))}
                        </div>
                    </section>
                )}

                {/* Assets */}
                {assets.length > 0 && (
                    <section>
                        <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">Files</p>
                        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,168px),1fr))] gap-4">
                            {assets.map(asset => (
                                <AssetCard
                                    key={asset.id}
                                    permissions={permissions}
                                    asset={asset}
                                    isDragging={dragItem?.type === 'asset' && dragItem.id === asset.id}
                                    onDelete={() => operations.deleteAsset(asset)}
                                    onCopy={() => operations.copyAssetUrl(asset)}
                                    onMove={() => { setMoveAssetTarget(asset); setMoveDestId(undefined); }}
                                    onDragStart={() => handleDragStart({ type: 'asset', id: asset.id })}
                                    onDragEnd={handleDragEnd}
                                />
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </div>

    );
}
