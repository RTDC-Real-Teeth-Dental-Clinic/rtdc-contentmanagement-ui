import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { cacheSavedEntry, entryKeys } from '../src/features/entries/queries';
import type { ContentEntryResponseDto } from '../src/features/entries/types';

const english: ContentEntryResponseDto = {
    id: 'english', localizationGroupId: null, websiteId: 'site', schemaId: 'articles', locale: 'en', status: 'published',
    slug: 'english-slug', data: { title: 'English title' },
    createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
};
const french: ContentEntryResponseDto = { ...english, id: 'french', locale: 'fr', status: 'draft',
    slug: 'french-slug', data: { title: 'French title' } };

describe('editor cache updates', () => {
    it.each(['draft', 'published'] as const)('updates the saved translation without replacing its original (%s)', (status) => {
        const client = new QueryClient();
        client.setQueryData(entryKeys.detail('english'), english);
        client.setQueryData(entryKeys.localizations('english'), [english, french]);
        const saved = { ...french, status, updatedAt: '2026-02-01T00:00:00Z', data: { title: 'Updated French' } };

        cacheSavedEntry(client, { websiteId: 'site', schemaId: 'articles', entryId: 'english' }, saved, false);

        expect(client.getQueryData(entryKeys.detail('english'))).toEqual(english);
        expect(client.getQueryData(entryKeys.localizations('english'))).toEqual([english, saved]);
        client.clear();
    });

    it('refreshes every page and language of the affected list, preserving other websites and schemas', () => {
        const client = new QueryClient();
        const affected = [entryKeys.list('site', 'articles', 'en', 1), entryKeys.list('site', 'articles', 'fr', 2)];
        const unaffected = [entryKeys.list('other-site', 'articles', 'en', 1), entryKeys.list('site', 'pages', 'en', 1),
            entryKeys.detail('unrelated'), entryKeys.localizations('unrelated')];
        for (const key of [...affected, ...unaffected]) client.setQueryData(key, { marker: 'keep' });
        client.setQueryData(entryKeys.detail('english'), english);
        client.setQueryData(entryKeys.localizations('english'), [english, french]);
        const saved = { ...english, status: 'draft' as const };

        cacheSavedEntry(client, { websiteId: 'site', schemaId: 'articles', entryId: 'english' }, saved, false);

        expect(client.getQueryData(entryKeys.detail('english'))).toEqual(saved);
        for (const key of [...affected, entryKeys.detail('english'), entryKeys.localizations('english')]) {
            expect(client.getQueryState(key)?.isInvalidated).toBe(true);
        }
        for (const key of unaffected) {
            expect(client.getQueryState(key)?.isInvalidated).toBe(false);
            expect(client.getQueryData(key)).toEqual({ marker: 'keep' });
        }
        client.clear();
    });

    it('seeds a newly created entry for navigation and adds new localizations without duplicates', () => {
        const client = new QueryClient();
        cacheSavedEntry(client, { websiteId: 'site', schemaId: 'articles', entryId: 'new' }, english, true);
        expect(client.getQueryData(entryKeys.detail('english'))).toEqual(english);
        client.setQueryData(entryKeys.localizations('english'), [english]);

        const scope = { websiteId: 'site', schemaId: 'articles', entryId: 'english' };
        cacheSavedEntry(client, scope, french, false);
        cacheSavedEntry(client, scope, { ...french, status: 'published' }, false);

        const translations = client.getQueryData<ContentEntryResponseDto[]>(entryKeys.localizations('english'))!;
        expect(translations).toHaveLength(2);
        expect(translations.find((entry) => entry.id === 'french')?.status).toBe('published');
        expect(client.getQueryData(entryKeys.detail('english'))).toEqual(english);
        client.clear();
    });
});
