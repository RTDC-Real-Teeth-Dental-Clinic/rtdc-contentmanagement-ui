import { useState } from 'react';
import type { DragEvent } from 'react';
import type { MediaFolderResponseDto, MediaAssetResponseDto } from '../types';
import type { MediaPermissions } from './useMediaPermissions';
import type { MediaOperations } from './useMediaOperations';
import { isValidFolderDrop } from './helpers';

export interface MediaDragItem { type: 'folder' | 'asset'; id: string }

export function useMediaDragDrop(allFolders: MediaFolderResponseDto[], assets: MediaAssetResponseDto[],
    permissions: MediaPermissions, operations: Pick<MediaOperations, 'moveFolderMutation' | 'moveAssetMutation'>) {
    const { can } = permissions;
    const { moveFolderMutation, moveAssetMutation } = operations;
    // ── Drag-and-drop state ────────────────────────────────────────────────
    const [dragItem, setDragItem] = useState<MediaDragItem | null>(null);
    // dropOverFolderId: undefined = no target, null = root, string = folder id
    const [dropOverFolderId, setDropOverFolderId] = useState<string | null | undefined>(undefined);

    const handleDragStart = (item: MediaDragItem) => { if (can('update')) setDragItem(item); };

    const handleDragEnd = () => {
        setDragItem(null);
        setDropOverFolderId(undefined);
    };

    const handleDragEnter = (targetFolderId: string | null) => {
        if (!can('update') || !dragItem) return;
        if (dragItem.type === 'folder' && !isValidFolderDrop(allFolders, dragItem.id, targetFolderId)) return;
        setDropOverFolderId(targetFolderId);
    };

    const handleDrop = (targetFolderId: string | null) => {
        setDropOverFolderId(undefined);
        if (!can('update') || !dragItem) return;

        if (dragItem.type === 'folder') {
            if (!isValidFolderDrop(allFolders, dragItem.id, targetFolderId)) return;
            const f = allFolders.find(x => x.id === dragItem.id);
            if (f?.parentFolderId === targetFolderId) return; // no-op
            moveFolderMutation.mutate({ id: dragItem.id, parentFolderId: targetFolderId });
        } else {
            const a = assets.find(x => x.id === dragItem.id);
            if (a?.folderId === targetFolderId) return; // no-op
            moveAssetMutation.mutate({ id: dragItem.id, folderId: targetFolderId });
        }
        setDragItem(null);
    };

    const dropZoneProps = (targetId: string | null) => ({
        onDragEnter: (e: DragEvent) => { e.preventDefault(); handleDragEnter(targetId); },
        onDragOver: (e: DragEvent) => e.preventDefault(),
        onDrop: (e: DragEvent) => { e.preventDefault(); handleDrop(targetId); },
    });

    const isDropTarget = (id: string | null) => dragItem !== null && dropOverFolderId === id;

    return { dragItem, dropOverFolderId, handleDragStart, handleDragEnd, handleDragEnter,
        handleDrop, dropZoneProps, isDropTarget };
}

export type MediaDragDrop = ReturnType<typeof useMediaDragDrop>;
