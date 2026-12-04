import { notifyManager, type QueryClient } from '@tanstack/react-query';
import type { ContentEntryResponseDto } from './types';

// Keep the existing key shapes shared by the editor and content table.
export const entryKeys = {
    website: (websiteId: string) => ['websites', websiteId] as const,
    schema: (websiteId: string, schemaId: string) => ['schemas', websiteId, schemaId] as const,
    lists: (websiteId: string, schemaId: string) => ['content', websiteId, schemaId] as const,
    list: (websiteId: string, schemaId: string, locale: string, page: number) =>
        [...entryKeys.lists(websiteId, schemaId), locale, page] as const,
    detail: (entryId: string) => ['entry', entryId] as const,
    localizations: (entryId: string) => ['localizations', entryId] as const,
};

export interface EntryEditorScope {
    websiteId: string;
    schemaId: string;
    entryId: string;
}

/** Update selected-translation metadata immediately, then refresh server-derived views. */
export function cacheSavedEntry(client: QueryClient, scope: EntryEditorScope,
    saved: ContentEntryResponseDto, creating: boolean) {
    notifyManager.batch(() => {
        if (saved.id === scope.entryId || creating) client.setQueryData(entryKeys.detail(saved.id), saved);
        client.setQueryData<ContentEntryResponseDto[]>(entryKeys.localizations(scope.entryId), (old = []) =>
            [...old.filter((localized) => localized.id !== saved.id), saved]);
        void client.invalidateQueries({ queryKey: entryKeys.lists(scope.websiteId, scope.schemaId) });
        void client.invalidateQueries({ queryKey: entryKeys.detail(scope.entryId) });
        void client.invalidateQueries({ queryKey: entryKeys.localizations(scope.entryId) });
    });
}
