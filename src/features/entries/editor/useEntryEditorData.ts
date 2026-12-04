import { useQuery } from '@tanstack/react-query';
import { websitesApi } from '../../websites/api';
import { schemasApi } from '../../schemas/api';
import { contentApi } from '../api';
import { entryKeys, type EntryEditorScope } from '../queries';

export function useEntryEditorData({ websiteId, schemaId, entryId }: EntryEditorScope) {
    const isNew = entryId === 'new';
    const websiteQuery = useQuery({
        queryKey: entryKeys.website(websiteId),
        queryFn: () => websitesApi.getById(websiteId),
    });
    const schemaQuery = useQuery({
        queryKey: entryKeys.schema(websiteId, schemaId),
        queryFn: () => schemasApi.getById(websiteId, schemaId),
    });
    const website = websiteQuery.data;
    const schema = schemaQuery.data;
    const entryQuery = useQuery({
        queryKey: entryKeys.detail(entryId),
        queryFn: () => contentApi.getEntry(website!.slug, schema!.slug, entryId),
        enabled: !isNew && !!website && !!schema,
    });
    const localizationsQuery = useQuery({
        queryKey: entryKeys.localizations(entryId),
        queryFn: () => contentApi.getLocalizations(website!.slug, schema!.slug, entryId),
        enabled: !isNew && !!website && !!schema,
    });
    const requiredQueries = isNew ? [websiteQuery, schemaQuery] : [websiteQuery, schemaQuery, entryQuery, localizationsQuery];
    const editorReady = !!website && !!schema && (isNew ||
        (!!entryQuery.data && !entryQuery.isPending && !localizationsQuery.isPending));
    return { website, schema, entry: entryQuery.data, localizations: localizationsQuery.data,
        isNew, editorReady, requiredQueries, hasRequestError: requiredQueries.some((query) => query.isError) };
}

export type EntryEditorData = ReturnType<typeof useEntryEditorData>;
