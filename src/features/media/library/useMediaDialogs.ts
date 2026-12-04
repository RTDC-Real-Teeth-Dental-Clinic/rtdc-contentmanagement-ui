import { useState } from 'react';
import type { MediaAssetResponseDto, MediaFolderResponseDto } from '../types';

export function useMediaDialogs() {
    // createFolderParentId: undefined = closed; null/string = open with parent
    const [createFolderParentId, setCreateFolderParentId] = useState<string | null | undefined>(undefined);
    const [newFolderName, setNewFolderName] = useState('');
    const [renameFolderTarget, setRenameFolderTarget] = useState<MediaFolderResponseDto | null>(null);
    const [renameValue, setRenameValue] = useState('');
    const [moveAssetTarget, setMoveAssetTarget] = useState<MediaAssetResponseDto | null>(null);
    const [moveDestId, setMoveDestId] = useState<string | null | undefined>(undefined);

    return { createFolderParentId, setCreateFolderParentId, newFolderName, setNewFolderName,
        renameFolderTarget, setRenameFolderTarget, renameValue, setRenameValue,
        moveAssetTarget, setMoveAssetTarget, moveDestId, setMoveDestId };
}

export type MediaDialogs = ReturnType<typeof useMediaDialogs>;
