import type { MediaFolderResponseDto } from '../types';

export function formatBytes(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isImage(contentType: string) {
    return contentType.startsWith('image/');
}

/** Returns true if targetId is a descendant of ancestorId in the flat folder list. */
export function isDescendant(
    allFolders: MediaFolderResponseDto[],
    ancestorId: string,
    targetId: string,
): boolean {
    let current: string | null = targetId;
    const visited = new Set<string>();
    while (current !== null) {
        if (visited.has(current)) return false;
        visited.add(current);
        if (current === ancestorId) return true;
        current = allFolders.find(f => f.id === current)?.parentFolderId ?? null;
    }
    return false;
}

export function isValidFolderDrop(
    allFolders: MediaFolderResponseDto[],
    draggedFolderId: string,
    targetId: string | null,
): boolean {
    if (targetId === draggedFolderId) return false;
    if (targetId === null) return true;
    return !isDescendant(allFolders, draggedFolderId, targetId);
}

