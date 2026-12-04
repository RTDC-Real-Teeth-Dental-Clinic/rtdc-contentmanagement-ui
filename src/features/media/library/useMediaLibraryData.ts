import { useQuery } from '@tanstack/react-query';
import { mediaApi } from '../api';
import { mediaKeys } from '../queries';
import type { MediaFolderResponseDto } from '../types';

export function useMediaLibraryData(websiteId: string, selectedFolderId: string | null) {
    const foldersQuery = useQuery({
        queryKey: mediaKeys.folders(websiteId),
        queryFn: () => mediaApi.getAllFolders(websiteId),
    });
    const { data: allFolders = [], isLoading: foldersLoading } = foldersQuery;
    const assetsQuery = useQuery({
        queryKey: mediaKeys.assets(websiteId, selectedFolderId),
        queryFn: () => mediaApi.getAll(websiteId, selectedFolderId),
    });
    const { data: assets = [] } = assetsQuery;
    const subFolders = allFolders.filter(f => f.parentFolderId === selectedFolderId)
        .sort((a, b) => a.name.localeCompare(b.name));
    const selectedFolder = allFolders.find(f => f.id === selectedFolderId) ?? null;
    const breadcrumbPath: Array<{ id: string | null; name: string }> = [{ id: null, name: 'All Media' }];
    if (selectedFolder) {
        const chain: MediaFolderResponseDto[] = [];
        let cur: MediaFolderResponseDto | undefined = selectedFolder;
        while (cur) {
            chain.unshift(cur);
            cur = allFolders.find(f => f.id === cur!.parentFolderId);
        }
        chain.forEach(f => breadcrumbPath.push({ id: f.id, name: f.name }));
    }
    return { foldersQuery, assetsQuery, allFolders, foldersLoading, assets, subFolders, selectedFolder, breadcrumbPath };
}

export type MediaLibraryData = ReturnType<typeof useMediaLibraryData>;
