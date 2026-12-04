import type { QueryClient } from '@tanstack/react-query';

// Preserve key shapes shared with existing media pickers and website summaries.
export const mediaKeys = {
    folders: (websiteId: string) => ['media-folders-all', websiteId] as const,
    assetsRoot: (websiteId: string) => ['media', websiteId] as const,
    assets: (websiteId: string, folderId: string | null) => [...mediaKeys.assetsRoot(websiteId), folderId] as const,
};

export function invalidateMediaFolders(client: QueryClient, websiteId: string) {
    void client.invalidateQueries({ queryKey: mediaKeys.folders(websiteId) });
    void client.invalidateQueries({ queryKey: ['website-summary'] });
}
