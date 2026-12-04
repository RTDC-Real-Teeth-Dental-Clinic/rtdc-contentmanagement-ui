import { useState } from 'react';

export function useMediaFolderNavigation() {
    const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
    const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
    const navigateToFolder = (id: string | null) => setSelectedFolderId(id);
    const toggleExpand = (id: string) => setExpandedIds(prev => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
    });
    return { selectedFolderId, setSelectedFolderId, expandedIds, setExpandedIds, navigateToFolder, toggleExpand };
}

export type MediaFolderNavigation = ReturnType<typeof useMediaFolderNavigation>;
