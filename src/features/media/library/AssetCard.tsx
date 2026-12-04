import { Image, Tooltip, Typography } from 'antd';
import { FileOutlined, CopyOutlined, DragOutlined, DeleteOutlined } from '@ant-design/icons';
import { PermissionButton } from '../../../shared/components/PermissionButton';
import { publicMediaUrl } from '../publicUrl';
import type { MediaAssetResponseDto } from '../types';
import type { MediaPermissions } from './useMediaPermissions';
import { formatBytes, isImage } from './helpers';
const { Text } = Typography;

export function AssetCard({
    permissions,
    asset,
    isDragging,
    onDelete,
    onCopy,
    onMove,
    onDragStart,
    onDragEnd,
}: {
    permissions: MediaPermissions;
    asset: MediaAssetResponseDto;
    isDragging: boolean;
    onDelete: () => void;
    onCopy: () => void;
    onMove: () => void;
    onDragStart: () => void;
    onDragEnd: () => void;
}) {
    const { can, reason } = permissions;
    return (
        <div
            draggable={can('update')}
            title={!can('update') ? reason('update') : undefined}
            onDragStart={(e) => { if (!can('update')) { e.preventDefault(); return; } e.dataTransfer.effectAllowed = 'move'; onDragStart(); }}
            onDragEnd={onDragEnd}
            className={`bg-white rounded-xl overflow-hidden border border-surface-border shadow-sm
                group hover:shadow-md transition-shadow cursor-grab active:cursor-grabbing select-none
                ${isDragging ? 'opacity-40' : ''}`}
        >
            {isImage(asset.contentType) ? (
                <div className="h-32 overflow-hidden bg-app-bg flex items-center justify-center">
                    <Image
                        src={publicMediaUrl(asset.id)}
                        alt={asset.fileName}
                        preview={{ src: publicMediaUrl(asset.id) }}
                        height={128}
                        style={{ objectFit: 'cover', width: '100%' }}
                    />
                </div>
            ) : (
                <div className="h-32 flex flex-col items-center justify-center bg-app-bg">
                    <FileOutlined className="text-4xl text-muted" />
                    <Text className="text-muted! text-xs mt-1 uppercase">
                        {asset.contentType.split('/')[1]}
                    </Text>
                </div>
            )}
            <div className="p-3">
                <p className="text-xs font-medium text-gray-800 truncate mb-1">{asset.fileName}</p>
                <p className="text-[11px] text-muted mb-2">{formatBytes(asset.sizeBytes)}</p>
                <div className="flex gap-1">
                    <Tooltip title="Copy URL">
                        <PermissionButton size="small" type="text" aria-label="Copy URL" icon={<CopyOutlined />} onClick={onCopy} className="flex-1" />
                    </Tooltip>
                    <Tooltip title="Move to folder">
                        <PermissionButton size="small" type="text" permission="update" aria-label="Move to folder" icon={<DragOutlined />} onClick={onMove} className="flex-1" />
                    </Tooltip>
                    <Tooltip title="Delete">
                        <PermissionButton size="small" type="text" danger permission="delete" aria-label="Delete asset" icon={<DeleteOutlined />} onClick={onDelete} className="flex-1" />
                    </Tooltip>
                </div>
            </div>
        </div>
    );
}

